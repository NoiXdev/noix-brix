import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as barrel from '../../index';
import { FormField } from '../form-field';
import {
    LocationField,
    type LocationFieldMapSlotProps,
    type LocationFieldProps,
} from './LocationField';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

type Point = { lat: number; lng: number } | null;

function mountField(props: Partial<LocationFieldProps> = {}) {
    const heard = {
        values: [] as Point[],
        refusals: [] as (string | null)[],
        errors: [] as string[],
    };
    const view = render(
        <StrictMode>
            <LocationField
                aria-label="Pick-up point"
                onValueChange={(value) => heard.values.push(value)}
                onRefusalChange={(message) => heard.refusals.push(message)}
                onLocateError={(code) => heard.errors.push(code)}
                {...props}
            />
        </StrictMode>,
    );
    const inputs = () =>
        [
            ...view.container.querySelectorAll('[data-slot="location-field-input"]'),
        ] as HTMLInputElement[];
    return { view, heard, lat: () => inputs()[0]!, lng: () => inputs()[1]! };
}

const button = (root: ParentNode, words: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(words))!;

describe('LocationField', () => {
    it('is exported from the barrel', () => {
        expect(barrel.LocationField).toBe(LocationField);
    });

    it('draws a group with two decimal boxes, each named by its full word and unit', () => {
        const { view, lat, lng } = mountField();
        const root = view.container.querySelector('[data-slot="location-field"]')!;
        expect(root.getAttribute('role')).toBe('group');
        expect(root.getAttribute('aria-label')).toBe('Pick-up point');
        for (const [input, word] of [
            [lat(), 'Latitude'],
            [lng(), 'Longitude'],
        ] as const) {
            expect(input.getAttribute('inputmode')).toBe('decimal');
            const names = input
                .getAttribute('aria-labelledby')!
                .split(' ')
                .map((id) => document.getElementById(id)?.textContent);
            expect(names).toEqual([word, 'degrees']);
        }
    });

    it('writes a point on blur once both boxes read, from a point or a comma', () => {
        const { heard, lat, lng } = mountField();
        fireEvent.change(lat(), { target: { value: '50,9375' } });
        fireEvent.blur(lat(), { relatedTarget: lng() });
        expect(heard.values).toEqual([]);
        fireEvent.change(lng(), { target: { value: '6.960279' } });
        fireEvent.blur(lng());
        expect(heard.values).toEqual([{ lat: 50.9375, lng: 6.960279 }]);
        expect(lat().value).toBe('50.9375');
    });

    it('refuses unreadable text and a coordinate out of range, keeping the text', () => {
        const { heard, lat, lng } = mountField();
        fireEvent.change(lat(), { target: { value: 'north' } });
        fireEvent.blur(lat());
        expect(heard.refusals.at(-1)).toMatch(/12\.5/);
        expect(lat().value).toBe('north');
        expect(
            lat().closest('[data-slot="location-field-box"]')!.getAttribute('aria-invalid'),
        ).toBe('true');
        fireEvent.change(lat(), { target: { value: '91' } });
        expect(heard.refusals.at(-1)).toBeNull();
        fireEvent.change(lng(), { target: { value: '6' } });
        fireEvent.blur(lng());
        expect(heard.refusals.at(-1)).toMatch(/-90/);
        expect(heard.values).toEqual([]);
    });

    it('refuses one empty box on Enter, and not on a move between the boxes', () => {
        const { heard, lat, lng } = mountField();
        fireEvent.change(lat(), { target: { value: '50.9' } });
        fireEvent.blur(lat(), { relatedTarget: lng() });
        expect(heard.refusals).toEqual([]);
        fireEvent.keyDown(lat(), { key: 'Enter' });
        expect(heard.refusals.at(-1)).toMatch(/both/i);
        expect(lng().getAttribute('aria-invalid')).toBe('true');
    });

    it('rounds to the precision and says so', () => {
        const { view, heard, lat, lng } = mountField({ precision: 2 });
        fireEvent.change(lat(), { target: { value: '50.93753' } });
        fireEvent.change(lng(), { target: { value: '6.9' } });
        fireEvent.blur(lng());
        expect(heard.values).toEqual([{ lat: 50.94, lng: 6.9 }]);
        expect(view.container.textContent).toContain(
            'Rounded, decimal places: 2 (typed 50.93753).',
        );
        expect(lat().getAttribute('aria-describedby')).toBeTruthy();
    });

    it('fills both boxes from a pasted pair', () => {
        const { view, heard, lat } = mountField();
        const pasted = fireEvent.paste(lat(), {
            clipboardData: { getData: () => '50.937531; 6.960279' },
        });
        expect(pasted).toBe(false);
        expect(heard.values).toEqual([{ lat: 50.937531, lng: 6.960279 }]);
        expect(view.container.textContent).toMatch(/pasted/i);
    });

    it('shows a value that is not a holdable point empty, and warns', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { lat } = mountField({ value: { lat: 120, lng: 0 } });
        expect(lat().value).toBe('');
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('value'));
    });

    it('clears both boxes, calls back with null and moves the focus to latitude', () => {
        const { view, heard, lat } = mountField({ defaultValue: { lat: 50.9, lng: 6.9 } });
        const clear = button(view.container, 'Clear');
        expect(clear.getAttribute('aria-label')).toBe('Clear, Pick-up point');
        fireEvent.click(clear);
        expect(heard.values).toEqual([null]);
        expect(document.activeElement).toBe(lat());
        expect(view.container.querySelector('[role="status"]')!.textContent).toBe('Cleared.');
    });

    it('posts name[lat] and name[lng] through hidden inputs', () => {
        const { view } = mountField({ name: 'pickup', value: { lat: 50.9, lng: -6.25 } });
        const hidden = [
            ...view.container.querySelectorAll('input[type="hidden"]'),
        ] as HTMLInputElement[];
        expect(hidden.map((i) => [i.name, i.value])).toEqual([
            ['pickup[lat]', '50.9'],
            ['pickup[lng]', '-6.25'],
        ]);
    });

    it('hands aria-describedby and aria-invalid to both inputs, not the root', () => {
        const { view, lat, lng } = mountField({
            'aria-describedby': 'hint',
            'aria-invalid': 'true',
        });
        const root = view.container.querySelector('[data-slot="location-field"]')!;
        expect(root.hasAttribute('aria-describedby')).toBe(false);
        expect(root.hasAttribute('aria-invalid')).toBe(false);
        for (const input of [lat(), lng()]) {
            expect(input.getAttribute('aria-describedby')).toBe('hint');
            expect(input.getAttribute('aria-invalid')).toBe('true');
        }
    });

    it('takes the FormField label for the Clear button', () => {
        const view = render(
            <FormField label="Pick-up point">
                {({ attrs }) => <LocationField {...attrs} defaultValue={{ lat: 1, lng: 2 }} />}
            </FormField>,
        );
        const root = view.container.querySelector('[data-slot="location-field"]')!;
        expect(root.getAttribute('aria-labelledby')).toBeTruthy();
        expect(button(view.container, 'Clear').getAttribute('aria-label')).toBe(
            'Clear, Pick-up point',
        );
    });

    it('draws no actions while read-only, and a dashed box', () => {
        const { view } = mountField({ readOnly: true, value: { lat: 1, lng: 2 }, locate: true });
        expect(view.container.querySelectorAll('button')).toHaveLength(0);
        expect(
            view.container.querySelector('[data-slot="location-field-box"]')!.className,
        ).toContain('border-dashed');
    });

    describe('Use my location', () => {
        function geolocation(run: (ok: PositionCallback, no: PositionErrorCallback) => void) {
            const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>((ok, no) =>
                run(ok, no!),
            );
            Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
            Object.defineProperty(navigator, 'geolocation', {
                value: { getCurrentPosition },
                configurable: true,
            });
            return getCurrentPosition;
        }
        afterEach(() => {
            delete (navigator as { geolocation?: unknown }).geolocation;
            Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
        });

        it('is not drawn without geolocation', () => {
            const { view } = mountField({ locate: true });
            expect(view.container.textContent).not.toContain('Use my location');
        });

        it('fills the boxes with one fix and says the accuracy', () => {
            const asked = geolocation((ok) =>
                ok({
                    coords: { latitude: 50.1234567, longitude: 6.9, accuracy: 12.4 },
                } as GeolocationPosition),
            );
            const { view, heard } = mountField({ locate: true });
            fireEvent.click(button(view.container, 'Use my location'));
            expect(asked.mock.calls[0]![2]).toEqual({ timeout: 10000 });
            expect(heard.values).toEqual([{ lat: 50.123457, lng: 6.9 }]);
            expect(view.container.textContent).toMatch(/12/);
        });

        it('draws the failure and calls onLocateError with its code', () => {
            geolocation((_ok, no) => no({ code: 1 } as GeolocationPositionError));
            const { view, heard } = mountField({ locate: true });
            fireEvent.click(button(view.container, 'Use my location'));
            expect(heard.errors).toEqual(['denied']);
            expect(view.container.querySelector('.text-destructive')).not.toBeNull();
        });
    });

    describe('the map render prop', () => {
        const Stand = ({ update }: LocationFieldMapSlotProps) => (
            <button
                type="button"
                data-testid="door"
                onClick={() => update({ lat: 50.1234567, lng: 6.5 })}
            >
                Workshop door
            </button>
        );

        it('opens a dialog that applies the draft with Use this location', () => {
            const { view, heard } = mountField({ map: (props) => <Stand {...props} /> });
            fireEvent.click(button(view.container, 'Pick on map'));
            const dialog = document.querySelector('[data-slot="location-field-dialog"]')!;
            fireEvent.click(dialog.querySelector('[data-testid="door"]')!);
            expect(heard.values).toEqual([]);
            act(() => {
                button(document, 'Use this location').click();
            });
            expect(heard.values).toEqual([{ lat: 50.123457, lng: 6.5 }]);
        });

        it('reads text typed into the dialog boxes when Apply is pressed with no blur', () => {
            const { view, heard } = mountField({ map: (props) => <Stand {...props} /> });
            fireEvent.click(button(view.container, 'Pick on map'));
            const dialog = document.querySelector('[data-slot="location-field-dialog"]')!;
            const [lat, lng] = [
                ...dialog.querySelectorAll('[data-slot="location-field-input"]'),
            ] as HTMLInputElement[];
            expect(button(document, 'Use this location').disabled).toBe(true);
            fireEvent.change(lat!, { target: { value: '50.95' } });
            fireEvent.change(lng!, { target: { value: '7' } });
            expect(button(document, 'Use this location').disabled).toBe(false);
            act(() => {
                button(document, 'Use this location').click();
            });
            expect(heard.values).toEqual([{ lat: 50.95, lng: 7 }]);
        });

        it('draws the map inline in an isolate box, where a set point is the value', () => {
            const { view, heard } = mountField({
                mapLayout: 'inline',
                map: (props) => <Stand {...props} />,
            });
            const box = view.container.querySelector('[data-slot="location-field-map"]')!;
            expect(box.className).toContain('isolate');
            expect(view.container.textContent).not.toContain('Pick on map');
            fireEvent.click(box.querySelector('[data-testid="door"]')!);
            expect(heard.values).toEqual([{ lat: 50.123457, lng: 6.5 }]);
        });

        it('tells the map where it is drawn and whether the field is read-only', () => {
            const seen: LocationFieldMapSlotProps[] = [];
            const probe = (props: LocationFieldMapSlotProps) => {
                seen.push(props);
                return null;
            };
            const first = mountField({ mapLayout: 'inline', readOnly: true, map: probe });
            expect(seen.at(-1)).toMatchObject({ layout: 'inline', readOnly: true, disabled: true });
            first.view.unmount();
            seen.length = 0;
            const { view } = mountField({ map: probe });
            fireEvent.click(button(view.container, 'Pick on map'));
            expect(seen.at(-1)).toMatchObject({
                layout: 'dialog',
                readOnly: false,
                disabled: false,
            });
        });
    });

    it('keeps its own value when no value is given', () => {
        const { view, lat, lng } = mountField();
        fireEvent.change(lat(), { target: { value: '1' } });
        fireEvent.change(lng(), { target: { value: '2' } });
        fireEvent.blur(lng());
        expect(lat().value).toBe('1');
        expect(button(view.container, 'Clear')).toBeTruthy();
    });
});
