import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import * as barrel from '../../index';
import { FormField } from '../form-field';
import LocationField from './LocationField.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

/** Vue drops a synthetic event dispatched in the render's own tick: wait real time first. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

type Point = { lat: number; lng: number } | null;

async function mountField(
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
) {
    const heard = {
        values: [] as Point[],
        refusals: [] as (string | null)[],
        errors: [] as string[],
    };
    const wrapper = mount(LocationField, {
        props: {
            'aria-label': 'Pick-up point',
            'onUpdate:modelValue': (value: Point) => heard.values.push(value),
            'onRefusal-change': (message: string | null) => heard.refusals.push(message),
            'onLocate-error': (code: string) => heard.errors.push(code),
            ...props,
        },
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await settle();
    const inputs = () => wrapper.findAll<HTMLInputElement>('[data-slot="location-field-input"]');
    return { wrapper, heard, lat: () => inputs()[0]!, lng: () => inputs()[1]! };
}

async function type(
    input: { element: HTMLInputElement; setValue(v: string): Promise<void> },
    text: string,
) {
    await input.setValue(text);
}

async function blurTo(from: HTMLInputElement, to: Element | null) {
    from.dispatchEvent(new FocusEvent('blur', { relatedTarget: to }));
    await settle();
}

async function enter(input: HTMLInputElement) {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();
}

describe('LocationField', () => {
    it('is exported from the barrel', () => {
        expect(barrel.LocationField).toBe(LocationField);
    });

    it('draws a group with two decimal boxes, each named by its full word and unit', async () => {
        const { wrapper, lat, lng } = await mountField();
        const root = wrapper.get('[data-slot="location-field"]');
        expect(root.attributes('role')).toBe('group');
        expect(root.attributes('aria-label')).toBe('Pick-up point');
        for (const [input, word] of [
            [lat(), 'Latitude'],
            [lng(), 'Longitude'],
        ] as const) {
            expect(input.attributes('inputmode')).toBe('decimal');
            const names = input
                .attributes('aria-labelledby')!
                .split(' ')
                .map((id) => document.getElementById(id)?.textContent);
            expect(names).toEqual([word, 'degrees']);
        }
    });

    it('writes a point on blur once both boxes read, from a point or a comma', async () => {
        const { heard, lat, lng } = await mountField();
        await type(lat(), '50,9375');
        await blurTo(lat().element, lng().element);
        expect(heard.values).toEqual([]);
        await type(lng(), '6.960279');
        await blurTo(lng().element, null);
        expect(heard.values).toEqual([{ lat: 50.9375, lng: 6.960279 }]);
        expect(lat().element.value).toBe('50.9375');
    });

    it('refuses unreadable text and a coordinate out of range, keeping the text', async () => {
        const { heard, lat, lng } = await mountField();
        await type(lat(), 'north');
        await blurTo(lat().element, null);
        expect(heard.refusals.at(-1)).toMatch(/12\.5/);
        expect(lat().element.value).toBe('north');
        expect(
            lat().element.closest('[data-slot="location-field-box"]')!.getAttribute('aria-invalid'),
        ).toBe('true');
        await type(lat(), '91');
        expect(heard.refusals.at(-1)).toBeNull();
        await type(lng(), '6');
        await blurTo(lng().element, null);
        expect(heard.refusals.at(-1)).toMatch(/-90/);
        expect(heard.values).toEqual([]);
    });

    it('refuses one empty box on Enter, and not on a move between the boxes', async () => {
        const { heard, lat, lng } = await mountField();
        await type(lat(), '50.9');
        await blurTo(lat().element, lng().element);
        expect(heard.refusals).toEqual([]);
        await enter(lat().element);
        expect(heard.refusals.at(-1)).toMatch(/both/i);
        expect(lng().attributes('aria-invalid')).toBe('true');
    });

    it('rounds to the precision and says so', async () => {
        const { wrapper, heard, lat, lng } = await mountField({ precision: 2 });
        await type(lat(), '50.93753');
        await type(lng(), '6.9');
        await blurTo(lng().element, null);
        expect(heard.values).toEqual([{ lat: 50.94, lng: 6.9 }]);
        expect(wrapper.text()).toContain('Rounded, decimal places: 2 (typed 50.93753).');
        expect(lat().attributes('aria-describedby')).toBeTruthy();
    });

    it('fills both boxes from a pasted pair', async () => {
        const { wrapper, heard, lat } = await mountField();
        const paste = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
        Object.defineProperty(paste, 'clipboardData', {
            value: { getData: () => '50.937531; 6.960279' },
        });
        lat().element.dispatchEvent(paste);
        await settle();
        expect(paste.defaultPrevented).toBe(true);
        expect(heard.values).toEqual([{ lat: 50.937531, lng: 6.960279 }]);
        expect(wrapper.text()).toMatch(/pasted/i);
    });

    it('shows a value that is not a holdable point empty, and warns', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { lat } = await mountField({ modelValue: { lat: 120, lng: 0 } });
        expect(lat().element.value).toBe('');
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('modelValue'));
    });

    it('clears both boxes, emits null and moves the focus to latitude', async () => {
        const { wrapper, heard, lat } = await mountField({ modelValue: { lat: 50.9, lng: 6.9 } });
        const clear = wrapper.findAll('button').find((b) => b.text() === 'Clear')!;
        expect(clear.attributes('aria-label')).toBe('Clear, Pick-up point');
        await clear.trigger('click');
        await settle();
        expect(heard.values).toEqual([null]);
        expect(document.activeElement).toBe(lat().element);
        expect(wrapper.find('[role="status"]').text()).toBe('Cleared.');
    });

    it('posts name[lat] and name[lng] through hidden inputs', async () => {
        const { wrapper } = await mountField({
            name: 'pickup',
            modelValue: { lat: 50.9, lng: -6.25 },
        });
        const hidden = wrapper.findAll<HTMLInputElement>('input[type="hidden"]');
        expect(hidden.map((i) => [i.attributes('name'), i.element.value])).toEqual([
            ['pickup[lat]', '50.9'],
            ['pickup[lng]', '-6.25'],
        ]);
    });

    it('hands aria-describedby and aria-invalid to both inputs, not the root', async () => {
        const { wrapper, lat, lng } = await mountField({
            'aria-describedby': 'hint',
            'aria-invalid': 'true',
        });
        const root = wrapper.get('[data-slot="location-field"]');
        expect(root.attributes('aria-describedby')).toBeUndefined();
        expect(root.attributes('aria-invalid')).toBeUndefined();
        for (const input of [lat(), lng()]) {
            expect(input.attributes('aria-describedby')).toBe('hint');
            expect(input.attributes('aria-invalid')).toBe('true');
        }
    });

    it('takes the FormField label for the dialog and the Clear button', async () => {
        const Host = defineComponent(
            () => () =>
                h(
                    FormField,
                    { label: 'Pick-up point' },
                    {
                        default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                            h(LocationField, { ...attrs, modelValue: { lat: 1, lng: 2 } }),
                    },
                ),
        );
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        const root = wrapper.get('[data-slot="location-field"]');
        expect(root.attributes('aria-labelledby')).toBeTruthy();
        const clear = wrapper.findAll('button').find((b) => b.text() === 'Clear')!;
        expect(clear.attributes('aria-label')).toBe('Clear, Pick-up point');
    });

    it('draws no actions while read-only, and a dashed box', async () => {
        const { wrapper } = await mountField({
            readonly: true,
            modelValue: { lat: 1, lng: 2 },
            locate: true,
        });
        expect(wrapper.findAll('button')).toHaveLength(0);
        expect(wrapper.get('[data-slot="location-field-box"]').classes()).toContain(
            'border-dashed',
        );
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

        it('is not drawn without geolocation', async () => {
            const { wrapper } = await mountField({ locate: true });
            expect(wrapper.text()).not.toContain('Use my location');
        });

        it('fills the boxes with one fix and says the accuracy', async () => {
            const asked = geolocation((ok) =>
                ok({
                    coords: { latitude: 50.1234567, longitude: 6.9, accuracy: 12.4 },
                } as GeolocationPosition),
            );
            const { wrapper, heard } = await mountField({ locate: true });
            await wrapper
                .findAll('button')
                .find((b) => b.text().includes('Use my location'))!
                .trigger('click');
            await settle();
            expect(asked.mock.calls[0]![2]).toEqual({ timeout: 10000 });
            expect(heard.values).toEqual([{ lat: 50.123457, lng: 6.9 }]);
            expect(wrapper.text()).toMatch(/12/);
        });

        it('draws the failure and calls locate-error with its code', async () => {
            geolocation((_ok, no) => no({ code: 1 } as GeolocationPositionError));
            const { wrapper, heard } = await mountField({ locate: true });
            await wrapper
                .findAll('button')
                .find((b) => b.text().includes('Use my location'))!
                .trigger('click');
            await settle();
            expect(heard.errors).toEqual(['denied']);
            expect(wrapper.find('.text-destructive').exists()).toBe(true);
        });
    });

    describe('the map slot', () => {
        const Stand = (props: { value: Point; update: (v: Point) => void }) =>
            h(
                'button',
                {
                    type: 'button',
                    'data-testid': 'door',
                    onClick: () => props.update({ lat: 50.1234567, lng: 6.5 }),
                },
                'Workshop door',
            );

        it('opens a dialog that applies the draft with Use this location', async () => {
            const { wrapper, heard } = await mountField({}, { map: Stand });
            await wrapper
                .findAll('button')
                .find((b) => b.text().includes('Pick on map'))!
                .trigger('click');
            await settle();
            const dialog = document.querySelector('[data-slot="location-field-dialog"]')!;
            (dialog.querySelector('[data-testid="door"]') as HTMLElement).click();
            await settle();
            expect(heard.values).toEqual([]);
            const apply = [...document.querySelectorAll('button')].find((b) =>
                b.textContent?.includes('Use this location'),
            )!;
            apply.click();
            await settle();
            expect(heard.values).toEqual([{ lat: 50.123457, lng: 6.5 }]);
        });

        it('reads text typed into the dialog boxes when Apply is pressed with no blur', async () => {
            const { wrapper, heard } = await mountField({}, { map: Stand });
            await wrapper
                .findAll('button')
                .find((b) => b.text().includes('Pick on map'))!
                .trigger('click');
            await settle();
            const dialog = document.querySelector('[data-slot="location-field-dialog"]')!;
            const [lat, lng] = [
                ...dialog.querySelectorAll('[data-slot="location-field-input"]'),
            ] as HTMLInputElement[];
            const apply = () =>
                [...document.querySelectorAll('button')].find((b) =>
                    b.textContent?.includes('Use this location'),
                )!;
            expect(apply().disabled).toBe(true);
            for (const [input, typed] of [
                [lat!, '50.95'],
                [lng!, '7'],
            ] as const) {
                input.value = typed;
                input.dispatchEvent(new Event('input', { bubbles: true }));
            }
            await settle();
            expect(apply().disabled).toBe(false);
            apply().click();
            await settle();
            expect(heard.values).toEqual([{ lat: 50.95, lng: 7 }]);
        });

        it('draws the map inline in an isolate box, where a set point is the value', async () => {
            const { wrapper, heard } = await mountField({ mapLayout: 'inline' }, { map: Stand });
            const box = wrapper.get('[data-slot="location-field-map"]');
            expect(box.classes()).toContain('isolate');
            expect(wrapper.text()).not.toContain('Pick on map');
            await box.get('[data-testid="door"]').trigger('click');
            await settle();
            expect(heard.values).toEqual([{ lat: 50.123457, lng: 6.5 }]);
        });

        it('tells the map where it is drawn and whether the field is read-only', async () => {
            const seen: Record<string, unknown>[] = [];
            const Probe = (props: Record<string, unknown>) => {
                seen.push({ ...props });
                return h('span');
            };
            await mountField({ mapLayout: 'inline', readonly: true }, { map: Probe });
            expect(seen.at(-1)).toMatchObject({ layout: 'inline', readonly: true, disabled: true });
            seen.length = 0;
            const { wrapper } = await mountField({}, { map: Probe });
            await wrapper
                .findAll('button')
                .find((b) => b.text().includes('Pick on map'))!
                .trigger('click');
            await settle();
            expect(seen.at(-1)).toMatchObject({
                layout: 'dialog',
                readonly: false,
                disabled: false,
            });
        });
    });

    it('keeps its own value when no modelValue is given', async () => {
        const Host = defineComponent(() => {
            const seen = ref<Point>(null);
            return () =>
                h(LocationField, {
                    'aria-label': 'Pick-up point',
                    'onUpdate:modelValue': (v: Point) => (seen.value = v),
                });
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        const [lat, lng] = wrapper.findAll<HTMLInputElement>('[data-slot="location-field-input"]');
        await lat!.setValue('1');
        await lng!.setValue('2');
        await blurTo(lng!.element, null);
        expect(lat!.element.value).toBe('1');
        expect(wrapper.findAll('button').some((b) => b.text() === 'Clear')).toBe(true);
    });
});
