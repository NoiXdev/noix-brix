import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormField } from '../form-field';
import { LocationField, type LocationFieldProps } from './LocationField';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

type Point = { lat: number; lng: number } | null;

function mountField(props: Partial<LocationFieldProps> = {}) {
    const heard = { values: [] as Point[], refusals: [] as (string | null)[] };
    const draw = (more: Partial<LocationFieldProps>) => (
        <StrictMode>
            <LocationField
                aria-label="Pick-up point"
                onValueChange={(value) => heard.values.push(value)}
                onRefusalChange={(message) => heard.refusals.push(message)}
                {...props}
                {...more}
            />
        </StrictMode>
    );
    const view = render(draw({}));
    return {
        view,
        heard,
        rerender: (more: Partial<LocationFieldProps>) => view.rerender(draw(more)),
    };
}

const inputsIn = (root: ParentNode) =>
    [...root.querySelectorAll('[data-slot="location-field-input"]')] as HTMLInputElement[];
const boxesIn = (root: ParentNode) =>
    [...root.querySelectorAll('[data-slot="location-field-box"]')] as HTMLElement[];
const buttonIn = (root: ParentNode, words: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(words))!;

const typeInto = (input: HTMLInputElement, text: string) =>
    fireEvent.change(input, { target: { value: text } });
const leave = (input: HTMLInputElement) => fireEvent.blur(input, { relatedTarget: null });
const enter = (input: HTMLInputElement) => fireEvent.keyDown(input, { key: 'Enter' });

describe('LocationField inside a FormField', () => {
    function FieldHost({ error }: { error?: string }) {
        const [refusal, setRefusal] = useState<string | null>(null);
        return (
            <FormField label="Pick-up point" error={error ?? refusal ?? undefined} required>
                {(field) => <LocationField {...field.attrs} onRefusalChange={setRefusal} />}
            </FormField>
        );
    }

    it('puts the invalid edge on the refused box only, when the error is its refusal', () => {
        const view = render(<FieldHost />);
        const [lat, lng] = inputsIn(view.container);
        typeInto(lat!, 'north');
        leave(lat!);
        expect(view.container.textContent).toContain('Type a number such as 12.5.');
        const [latBox, lngBox] = boxesIn(view.container);
        expect(latBox!.getAttribute('aria-invalid')).toBe('true');
        expect(lat!.getAttribute('aria-invalid')).toBe('true');
        expect(lngBox!.getAttribute('aria-invalid')).toBeNull();
        expect(lng!.getAttribute('aria-invalid')).toBeNull();
    });

    it("marks both boxes for the caller's own error, with no refusal of the field's", () => {
        const view = render(<FieldHost error="Outside the delivery area." />);
        for (const input of inputsIn(view.container)) {
            expect(input.getAttribute('aria-invalid')).toBe('true');
        }
    });

    it('points the label at the latitude input and hands aria-required to both inputs', () => {
        const view = render(<FieldHost />);
        const label = view.container.querySelector('label')!;
        const [lat, lng] = inputsIn(view.container);
        const root = view.container.querySelector('[data-slot="location-field"]')!;
        expect(label.htmlFor).toBe(lat!.id);
        expect(lat!.id).not.toBe('');
        expect(root.getAttribute('id')).toBeNull();
        expect(root.getAttribute('aria-required')).toBeNull();
        expect(root.getAttribute('aria-labelledby')).toBe(label.id);
        expect(lat!.getAttribute('aria-required')).toBe('true');
        expect(lng!.getAttribute('aria-required')).toBe('true');
    });
});

describe('LocationField values and attributes', () => {
    it('keeps typed text and its refusal when a parent passes a new literal each render', () => {
        function Host() {
            const [refusal, setRefusal] = useState<string | null>(null);
            return (
                <div>
                    <LocationField
                        aria-label="Pick-up point"
                        value={{ lat: 50.9, lng: 6.9 }}
                        onRefusalChange={setRefusal}
                    />
                    <p data-testid="said">{refusal ?? ''}</p>
                </div>
            );
        }
        const view = render(<Host />);
        const [lat] = inputsIn(view.container);
        typeInto(lat!, 'north');
        leave(lat!);
        expect(view.getByTestId('said').textContent).toBe('Type a number such as 12.5.');
        expect(lat!.value).toBe('north');
        expect(lat!.getAttribute('aria-invalid')).toBe('true');
    });

    it('keeps the written text through an echo, and a later value wins over a keystroke', () => {
        const { view, heard, rerender } = mountField({ value: null });
        const [lat, lng] = inputsIn(view.container);
        typeInto(lat!, '50,95');
        typeInto(lng!, '7');
        enter(lng!);
        expect(heard.values).toEqual([{ lat: 50.95, lng: 7 }]);
        rerender({ value: { lat: 50.95, lng: 7 } });
        expect([lat!.value, lng!.value]).toEqual(['50.95', '7']);
        typeInto(lat!, '51');
        rerender({ value: { lat: 10, lng: 20 } });
        expect(lat!.value).toBe('10');
    });

    it('rounds typed text on its digits: past 15 of them, just under and just over a half', () => {
        const { view, heard } = mountField({ value: null });
        const [lat, lng] = inputsIn(view.container);
        typeInto(lat!, '50.1234564999999999');
        typeInto(lng!, '6.1234565000000001');
        enter(lng!);
        expect(heard.values).toEqual([{ lat: 50.123456, lng: 6.123457 }]);
        expect(view.container.textContent).toContain('(typed 50.1234564999999999)');
    });

    it('says refusal-change null on a parent value and on unmount', () => {
        const { view, heard, rerender } = mountField({ value: null });
        const [lat] = inputsIn(view.container);
        typeInto(lat!, '95');
        leave(lat!);
        expect(heard.refusals).toEqual(['Latitude is between -90 and 90.']);
        rerender({ value: { lat: 1, lng: 2 } });
        expect(heard.refusals).toEqual(['Latitude is between -90 and 90.', null]);
        typeInto(lat!, 'x');
        leave(lat!);
        view.unmount();
        expect(heard.refusals.at(-1)).toBeNull();
    });

    it('puts the form on both hidden inputs and posts a commit before any re-render', () => {
        const { view } = mountField({ name: 'pickup', form: 'job-form' });
        const hidden = [
            ...view.container.querySelectorAll('input[type="hidden"]'),
        ] as HTMLInputElement[];
        expect(hidden.map((input) => input.getAttribute('form'))).toEqual(['job-form', 'job-form']);
        const [lat, lng] = inputsIn(view.container);
        typeInto(lat!, '50.9');
        typeInto(lng!, '6.9');
        let posted: string[] = [];
        // Heard after React's own handler and before the re-render the commit schedules.
        const read = () => (posted = hidden.map((input) => input.value));
        document.addEventListener('keydown', read);
        enter(lng!);
        document.removeEventListener('keydown', read);
        expect(posted).toEqual(['50.9', '6.9']);
    });

    it('lays the labels override over the defaults', () => {
        const { view } = mountField({
            value: { lat: 1, lng: 2 },
            labels: { locationFieldClear: 'Wipe', locationFieldLatitudeShort: 'N' },
        });
        expect(buttonIn(view.container, 'Wipe').getAttribute('aria-label')).toBe(
            'Wipe, Pick-up point',
        );
        expect(boxesIn(view.container)[0]!.textContent).toContain('N');
    });

    it('lands other props and handlers on the root', () => {
        const heard: string[] = [];
        const { view } = mountField({
            title: 'Where the bike is collected',
            ...({ 'data-job': '4711' } as object),
            onKeyDown: (event) => heard.push(event.key),
        });
        const root = view.container.querySelector('[data-slot="location-field"]')!;
        expect(root.getAttribute('title')).toBe('Where the bike is collected');
        expect(root.getAttribute('data-job')).toBe('4711');
        fireEvent.keyDown(inputsIn(view.container)[0]!, { key: 'a' });
        expect(heard).toEqual(['a']);
    });

    it('says the same sentence again: Clear twice changes the live region', () => {
        const { view } = mountField({ value: { lat: 1, lng: 2 } });
        const region = () =>
            view.container.querySelector('[data-slot="location-field"] > [role="status"]')!
                .textContent!;
        fireEvent.click(buttonIn(view.container, 'Clear'));
        const first = region();
        expect(first.trim()).toBe('Cleared.');
        const [lat, lng] = inputsIn(view.container);
        typeInto(lat!, '1');
        typeInto(lng!, '2');
        fireEvent.click(buttonIn(view.container, 'Clear'));
        expect(region().trim()).toBe('Cleared.');
        expect(region()).not.toBe(first);
    });
});

describe('LocationField: Use my location', () => {
    let answers: { ok: PositionCallback; no: PositionErrorCallback }[];
    function offerGeolocation(secure = true) {
        answers = [];
        Object.defineProperty(window, 'isSecureContext', { value: secure, configurable: true });
        Object.defineProperty(navigator, 'geolocation', {
            value: {
                getCurrentPosition: (ok: PositionCallback, no: PositionErrorCallback) =>
                    answers.push({ ok, no }),
            },
            configurable: true,
        });
    }
    const fix = (latitude: number, longitude: number) =>
        ({ coords: { latitude, longitude, accuracy: 8 } }) as GeolocationPosition;
    beforeEach(() => offerGeolocation());
    afterEach(() => {
        delete (navigator as { geolocation?: unknown }).geolocation;
        Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    });

    it('is not drawn on the server, where nothing can be pressed before hydration', () => {
        const html = renderToString(<LocationField aria-label="Pick-up point" locate />);
        expect(html).toContain('data-slot="location-field"');
        expect(html).not.toContain('Use my location');
    });

    it('is not drawn without a secure context', () => {
        offerGeolocation(false);
        const { view } = mountField({ locate: true });
        expect(view.container.textContent).not.toContain('Use my location');
    });

    it('is busy while the browser looks: loading, aria-disabled and the busy line', () => {
        const { view } = mountField({ locate: true });
        fireEvent.click(buttonIn(view.container, 'Use my location'));
        const locate = buttonIn(view.container, 'Use my location');
        expect(locate.getAttribute('aria-busy')).toBe('true');
        expect(locate.getAttribute('aria-disabled')).toBe('true');
        expect(view.container.textContent).toContain('Finding your location…');
        fireEvent.click(locate);
        expect(answers).toHaveLength(1);
    });

    it.each([
        [3, 'Finding your location took too long.'],
        [2, 'Your location could not be found.'],
    ])('draws failure %i with the sentence that fits the field', (code, first) => {
        const plain = mountField({ locate: true });
        fireEvent.click(buttonIn(plain.view.container, 'Use my location'));
        act(() => answers[0]!.no({ code } as GeolocationPositionError));
        expect(plain.view.container.textContent).toContain(`${first} Type the coordinates.`);

        const withMap = mountField({ locate: true, map: <div>A map</div> });
        fireEvent.click(buttonIn(withMap.view.container, 'Use my location'));
        act(() => answers[1]!.no({ code } as GeolocationPositionError));
        expect(withMap.view.container.textContent).toContain(
            `${first} Type the coordinates or pick them on the map.`,
        );
    });

    it('drops an answer that arrives after unmount', () => {
        const { view, heard } = mountField({ locate: true });
        fireEvent.click(buttonIn(view.container, 'Use my location'));
        view.unmount();
        answers[0]!.ok(fix(50, 7));
        expect(heard.values).toEqual([]);
    });

    it('drops a locate still under way when Clear is pressed', () => {
        const { view, heard } = mountField({ locate: true, defaultValue: { lat: 1, lng: 2 } });
        fireEvent.click(buttonIn(view.container, 'Use my location'));
        fireEvent.click(buttonIn(view.container, 'Clear'));
        act(() => answers.at(-1)!.ok(fix(50, 7)));
        expect(heard.values).toEqual([null]);
        expect(inputsIn(view.container).map((input) => input.value)).toEqual(['', '']);
    });
});

describe('LocationField: the map dialog', () => {
    const map = ({ update }: { update: (v: Point) => void }): ReactNode => (
        <button type="button" data-testid="door" onClick={() => update({ lat: 50.5, lng: 6.5 })}>
            Workshop door
        </button>
    );
    const dialog = () => document.querySelector('[data-slot="location-field-dialog"]');
    const apply = () => buttonIn(document, 'Use this location');
    const door = () => dialog()!.querySelector('[data-testid="door"]') as HTMLElement;

    function opened(props: Partial<LocationFieldProps> = {}) {
        const field = mountField({ map, ...props });
        fireEvent.click(buttonIn(field.view.container, 'Pick on map'));
        return field;
    }

    it('drops the draft on Cancel and on Escape, and returns the focus to Pick on map', async () => {
        const { view, heard } = opened({ value: { lat: 1, lng: 2 } });
        fireEvent.click(door());
        fireEvent.click(buttonIn(document, 'Cancel'));
        // The focus scope hands the focus back on a timer after it unmounts.
        await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
        expect(document.activeElement).toBe(buttonIn(view.container, 'Pick on map'));

        fireEvent.click(buttonIn(view.container, 'Pick on map'));
        expect(inputsIn(dialog()!).map((input) => input.value)).toEqual(['1', '2']);
        fireEvent.click(door());
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
    });

    it('closes an unchanged draft without emitting', () => {
        const { heard } = opened({ value: { lat: 1, lng: 2 } });
        fireEvent.click(apply());
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
    });

    it('drops a second press of Use this location', () => {
        const { heard } = opened({ value: null });
        fireEvent.click(door());
        const button = apply();
        // Both presses land before React draws the dialog shut, as a fast double press does.
        act(() => {
            button.click();
            button.click();
        });
        expect(heard.values).toEqual([{ lat: 50.5, lng: 6.5 }]);
    });

    it('disables Use this location while a refusal stands, and describes the inputs by it', () => {
        opened();
        const [lat] = inputsIn(dialog()!);
        typeInto(lat!, 'north');
        leave(lat!);
        expect(apply().disabled).toBe(true);
        const error = [...dialog()!.querySelectorAll('p')].find((p) =>
            p.textContent?.includes('Type a number such as 12.5.'),
        )!;
        expect(lat!.getAttribute('aria-describedby')).toContain(error.id);
        const region = dialog()!.querySelector('[role="status"]')!;
        expect(region.textContent!.trim()).toBe('Type a number such as 12.5.');
    });

    it('keeps one status region in the dialog, mounted before anything is said', () => {
        opened();
        const regions = dialog()!.querySelectorAll('[role="status"]');
        expect(regions).toHaveLength(1);
        expect(regions[0]!.getAttribute('aria-live')).toBe('polite');
        expect(regions[0]!.textContent).toBe('');
        const [lat, lng] = inputsIn(dialog()!);
        typeInto(lat!, '50.12345678');
        typeInto(lng!, '7');
        enter(lng!);
        expect(dialog()!.querySelectorAll('[role="status"]')[0]).toBe(regions[0]);
        expect(regions[0]!.textContent).toContain('Rounded');
        const lines = [...dialog()!.querySelectorAll('p')].find((p) =>
            p.textContent?.includes('Rounded'),
        )!;
        expect(lat!.getAttribute('aria-describedby')).toBe(lines.parentElement!.id);
    });

    it('shuts when the field is disabled, and stays shut when it is enabled again', () => {
        const { heard, rerender } = opened({ value: { lat: 1, lng: 2 } });
        fireEvent.click(door());
        rerender({ disabled: true });
        expect(dialog()).toBeNull();
        rerender({ disabled: false });
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
    });

    it('shuts when the field turns read-only, and stays shut afterwards', () => {
        const { rerender } = opened({ value: { lat: 1, lng: 2 } });
        rerender({ readOnly: true });
        expect(dialog()).toBeNull();
        rerender({ readOnly: false });
        expect(dialog()).toBeNull();
    });
});
