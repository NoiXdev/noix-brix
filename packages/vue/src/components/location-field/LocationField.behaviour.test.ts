import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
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

function track(component: ReturnType<typeof defineComponent>) {
    const wrapper = mount(component, { attachTo: document.body });
    mounted.push(wrapper);
    return wrapper;
}

async function mountField(
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
) {
    const heard = { values: [] as Point[], refusals: [] as (string | null)[] };
    const wrapper = mount(LocationField, {
        props: {
            'aria-label': 'Pick-up point',
            'onUpdate:modelValue': (value: Point) => heard.values.push(value),
            'onRefusal-change': (message: string | null) => heard.refusals.push(message),
            ...props,
        },
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await settle();
    return { wrapper, heard };
}

const inputsIn = (root: ParentNode) =>
    [...root.querySelectorAll('[data-slot="location-field-input"]')] as HTMLInputElement[];
const boxesIn = (root: ParentNode) =>
    [...root.querySelectorAll('[data-slot="location-field-box"]')] as HTMLElement[];
const buttonIn = (root: ParentNode, words: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(words))!;

async function typeInto(input: HTMLInputElement, text: string) {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
}
async function leave(input: HTMLInputElement) {
    input.dispatchEvent(new FocusEvent('blur', { relatedTarget: null }));
    await settle();
}
async function enter(input: HTMLInputElement) {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();
}

describe('LocationField inside a FormField', () => {
    function fieldHost(given: { error?: string } = {}) {
        const refusal = ref<string | null>(null);
        const Host = defineComponent(
            () => () =>
                h(
                    FormField,
                    {
                        label: 'Pick-up point',
                        error: given.error ?? refusal.value ?? undefined,
                        required: true,
                    },
                    {
                        default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                            h(LocationField, {
                                ...attrs,
                                'onRefusal-change': (m: string | null) => (refusal.value = m),
                            }),
                    },
                ),
        );
        return track(Host);
    }

    it('puts the invalid edge on the refused box only, when the error is its refusal', async () => {
        const wrapper = fieldHost();
        await settle();
        const [lat, lng] = inputsIn(wrapper.element);
        await typeInto(lat!, 'north');
        await leave(lat!);
        expect(wrapper.text()).toContain('Type a number such as 12.5.');
        const [latBox, lngBox] = boxesIn(wrapper.element);
        expect(latBox!.getAttribute('aria-invalid')).toBe('true');
        expect(lat!.getAttribute('aria-invalid')).toBe('true');
        expect(lngBox!.getAttribute('aria-invalid')).toBeNull();
        expect(lng!.getAttribute('aria-invalid')).toBeNull();
    });

    it("marks both boxes for the caller's own error, with no refusal of the field's", async () => {
        const wrapper = fieldHost({ error: 'Outside the delivery area.' });
        await settle();
        for (const input of inputsIn(wrapper.element)) {
            expect(input.getAttribute('aria-invalid')).toBe('true');
        }
    });

    it('points the label at the latitude input and hands aria-required to both inputs', async () => {
        const wrapper = fieldHost();
        await settle();
        const label = wrapper.element.querySelector('label')!;
        const [lat, lng] = inputsIn(wrapper.element);
        const root = wrapper.get('[data-slot="location-field"]');
        expect(label.htmlFor).toBe(lat!.id);
        expect(lat!.id).not.toBe('');
        expect(root.attributes('id')).toBeUndefined();
        expect(root.attributes('aria-required')).toBeUndefined();
        expect(root.attributes('aria-labelledby')).toBe(label.id);
        expect(lat!.getAttribute('aria-required')).toBe('true');
        expect(lng!.getAttribute('aria-required')).toBe('true');
    });
});

describe('LocationField values and attributes', () => {
    it('keeps typed text and its refusal when a parent passes a new literal each render', async () => {
        const Host = defineComponent(() => {
            const point = ref({ lat: 50.9, lng: 6.9 });
            const refusal = ref<string | null>(null);
            return () =>
                h('div', [
                    h(LocationField, {
                        'aria-label': 'Pick-up point',
                        modelValue: { lat: point.value.lat, lng: point.value.lng },
                        'onRefusal-change': (m: string | null) => (refusal.value = m),
                    }),
                    h('p', { 'data-testid': 'said' }, refusal.value ?? ''),
                ]);
        });
        const wrapper = track(Host);
        await settle();
        const [lat] = inputsIn(wrapper.element);
        await typeInto(lat!, 'north');
        await leave(lat!);
        expect(wrapper.get('[data-testid="said"]').text()).toBe('Type a number such as 12.5.');
        expect(lat!.value).toBe('north');
        expect(lat!.getAttribute('aria-invalid')).toBe('true');
    });

    it('keeps the written text through an echo, and a later value wins over a keystroke', async () => {
        const { wrapper, heard } = await mountField({ modelValue: null });
        const [lat, lng] = inputsIn(wrapper.element);
        await typeInto(lat!, '50,95');
        await typeInto(lng!, '7');
        await enter(lng!);
        expect(heard.values).toEqual([{ lat: 50.95, lng: 7 }]);
        await wrapper.setProps({ modelValue: { lat: 50.95, lng: 7 } });
        await settle();
        expect([lat!.value, lng!.value]).toEqual(['50.95', '7']);
        await typeInto(lat!, '51');
        await wrapper.setProps({ modelValue: { lat: 10, lng: 20 } });
        await settle();
        expect(lat!.value).toBe('10');
    });

    it('rounds typed text on its digits: past 15 of them, just under and just over a half', async () => {
        const { wrapper, heard } = await mountField({ modelValue: null });
        const [lat, lng] = inputsIn(wrapper.element);
        await typeInto(lat!, '50.1234564999999999');
        await typeInto(lng!, '6.1234565000000001');
        await enter(lng!);
        expect(heard.values).toEqual([{ lat: 50.123456, lng: 6.123457 }]);
        expect(wrapper.text()).toContain('(typed 50.1234564999999999)');
    });

    it('says refusal-change null on a parent value and on unmount', async () => {
        const { wrapper, heard } = await mountField({ modelValue: null });
        const [lat] = inputsIn(wrapper.element);
        await typeInto(lat!, '95');
        await leave(lat!);
        expect(heard.refusals).toEqual(['Latitude is between -90 and 90.']);
        await wrapper.setProps({ modelValue: { lat: 1, lng: 2 } });
        await settle();
        expect(heard.refusals).toEqual(['Latitude is between -90 and 90.', null]);
        await typeInto(lat!, 'x');
        await leave(lat!);
        mounted.splice(mounted.indexOf(wrapper), 1);
        wrapper.unmount();
        expect(heard.refusals.at(-1)).toBeNull();
    });

    it('puts the form on both hidden inputs and posts a commit before any re-render', async () => {
        const { wrapper } = await mountField({ name: 'pickup', form: 'job-form' });
        const hidden = [
            ...wrapper.element.querySelectorAll('input[type="hidden"]'),
        ] as HTMLInputElement[];
        expect(hidden.map((input) => input.getAttribute('form'))).toEqual(['job-form', 'job-form']);
        const [lat, lng] = inputsIn(wrapper.element);
        lat!.value = '50.9';
        lat!.dispatchEvent(new Event('input', { bubbles: true }));
        lng!.value = '6.9';
        lng!.dispatchEvent(new Event('input', { bubbles: true }));
        lng!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        expect(hidden.map((input) => input.value)).toEqual(['50.9', '6.9']);
    });

    it('lays the labels override over the defaults', async () => {
        const { wrapper } = await mountField({
            modelValue: { lat: 1, lng: 2 },
            labels: { locationFieldClear: 'Wipe', locationFieldLatitudeShort: 'N' },
        });
        expect(buttonIn(wrapper.element, 'Wipe').getAttribute('aria-label')).toBe(
            'Wipe, Pick-up point',
        );
        expect(boxesIn(wrapper.element)[0]!.textContent).toContain('N');
    });

    it('lands other attributes and listeners on the root', async () => {
        const heard: string[] = [];
        const { wrapper } = await mountField({
            title: 'Where the bike is collected',
            'data-job': '4711',
            onKeydown: (event: KeyboardEvent) => heard.push(event.key),
        });
        const root = wrapper.get('[data-slot="location-field"]');
        expect(root.attributes('title')).toBe('Where the bike is collected');
        expect(root.attributes('data-job')).toBe('4711');
        inputsIn(wrapper.element)[0]!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'a', bubbles: true }),
        );
        expect(heard).toEqual(['a']);
    });

    it('says the same sentence again: Clear twice changes the live region', async () => {
        const { wrapper } = await mountField({ modelValue: { lat: 1, lng: 2 } });
        const region = () =>
            wrapper.element.querySelector('[data-slot="location-field"] > [role="status"]')!
                .textContent!;
        buttonIn(wrapper.element, 'Clear').click();
        await settle();
        const first = region();
        expect(first.trim()).toBe('Cleared.');
        const [lat, lng] = inputsIn(wrapper.element);
        await typeInto(lat!, '1');
        await typeInto(lng!, '2');
        buttonIn(wrapper.element, 'Clear').click();
        await settle();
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

    it('is not drawn on the server, where nothing can be pressed before mount', async () => {
        const html = await renderToString(
            createSSRApp({
                render: () => h(LocationField, { 'aria-label': 'Pick-up point', locate: true }),
            }),
        );
        expect(html).toContain('data-slot="location-field"');
        expect(html).not.toContain('Use my location');
    });

    it('is not drawn without a secure context', async () => {
        offerGeolocation(false);
        const { wrapper } = await mountField({ locate: true });
        expect(wrapper.text()).not.toContain('Use my location');
    });

    it('is busy while the browser looks: loading, aria-disabled and the busy line', async () => {
        const { wrapper } = await mountField({ locate: true });
        buttonIn(wrapper.element, 'Use my location').click();
        await settle();
        const locate = buttonIn(wrapper.element, 'Use my location');
        expect(locate.getAttribute('aria-busy')).toBe('true');
        expect(locate.getAttribute('aria-disabled')).toBe('true');
        expect(wrapper.text()).toContain('Finding your location…');
        locate.click();
        await settle();
        expect(answers).toHaveLength(1);
    });

    it.each([
        [3, 'Finding your location took too long.'],
        [2, 'Your location could not be found.'],
    ])('draws failure %i with the sentence that fits the field', async (code, first) => {
        const plain = await mountField({ locate: true });
        buttonIn(plain.wrapper.element, 'Use my location').click();
        await settle();
        answers[0]!.no({ code } as GeolocationPositionError);
        await settle();
        expect(plain.wrapper.text()).toContain(`${first} Type the coordinates.`);

        const withMap = await mountField({ locate: true }, { map: () => h('div', 'A map') });
        buttonIn(withMap.wrapper.element, 'Use my location').click();
        await settle();
        answers[1]!.no({ code } as GeolocationPositionError);
        await settle();
        expect(withMap.wrapper.text()).toContain(
            `${first} Type the coordinates or pick them on the map.`,
        );
    });

    it('drops an answer that arrives after unmount', async () => {
        const { wrapper, heard } = await mountField({ locate: true });
        buttonIn(wrapper.element, 'Use my location').click();
        await settle();
        mounted.splice(mounted.indexOf(wrapper), 1);
        wrapper.unmount();
        answers[0]!.ok(fix(50, 7));
        expect(heard.values).toEqual([]);
    });

    it('drops a locate still under way when Clear is pressed', async () => {
        const { wrapper, heard } = await mountField({
            locate: true,
            modelValue: { lat: 1, lng: 2 },
        });
        buttonIn(wrapper.element, 'Use my location').click();
        await settle();
        buttonIn(wrapper.element, 'Clear').click();
        await settle();
        answers[0]!.ok(fix(50, 7));
        await settle();
        expect(heard.values).toEqual([null]);
        expect(inputsIn(wrapper.element).map((input) => input.value)).toEqual(['', '']);
    });
});

describe('LocationField: the map dialog', () => {
    const Stand = (props: { update: (v: Point) => void }) =>
        h(
            'button',
            {
                type: 'button',
                'data-testid': 'door',
                onClick: () => props.update({ lat: 50.5, lng: 6.5 }),
            },
            'Workshop door',
        );
    const dialog = () => document.querySelector('[data-slot="location-field-dialog"]');
    const apply = () => buttonIn(document, 'Use this location');

    async function opened(props: Record<string, unknown> = {}) {
        const field = await mountField(props, { map: Stand });
        buttonIn(field.wrapper.element, 'Pick on map').click();
        await settle();
        return field;
    }

    it('drops the draft on Cancel and on Escape, and returns the focus to Pick on map', async () => {
        const { wrapper, heard } = await opened({ modelValue: { lat: 1, lng: 2 } });
        (dialog()!.querySelector('[data-testid="door"]') as HTMLElement).click();
        await settle();
        buttonIn(document, 'Cancel').click();
        await settle();
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
        expect(document.activeElement).toBe(buttonIn(wrapper.element, 'Pick on map'));

        buttonIn(wrapper.element, 'Pick on map').click();
        await settle();
        expect(inputsIn(dialog()!).map((input) => input.value)).toEqual(['1', '2']);
        (dialog()!.querySelector('[data-testid="door"]') as HTMLElement).click();
        await settle();
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        await settle();
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
    });

    it('closes an unchanged draft without emitting', async () => {
        const { heard } = await opened({ modelValue: { lat: 1, lng: 2 } });
        apply().click();
        await settle();
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
    });

    it('drops a second press of Use this location', async () => {
        const { heard } = await opened({ modelValue: null });
        (dialog()!.querySelector('[data-testid="door"]') as HTMLElement).click();
        await settle();
        const button = apply();
        button.click();
        button.click();
        await settle();
        expect(heard.values).toEqual([{ lat: 50.5, lng: 6.5 }]);
    });

    it('disables Use this location while a refusal stands, and describes the inputs by it', async () => {
        await opened();
        const [lat] = inputsIn(dialog()!);
        await typeInto(lat!, 'north');
        await leave(lat!);
        expect(apply().disabled).toBe(true);
        const error = [...dialog()!.querySelectorAll('p')].find((p) =>
            p.textContent?.includes('Type a number such as 12.5.'),
        )!;
        expect(lat!.getAttribute('aria-describedby')).toContain(error.id);
        const region = dialog()!.querySelector('[role="status"]')!;
        expect(region.textContent!.trim()).toBe('Type a number such as 12.5.');
    });

    it('keeps one status region in the dialog, mounted before anything is said', async () => {
        await opened();
        const regions = dialog()!.querySelectorAll('[role="status"]');
        expect(regions).toHaveLength(1);
        expect(regions[0]!.getAttribute('aria-live')).toBe('polite');
        expect(regions[0]!.textContent).toBe('');
        const [lat, lng] = inputsIn(dialog()!);
        await typeInto(lat!, '50.12345678');
        await typeInto(lng!, '7');
        await enter(lng!);
        expect(dialog()!.querySelectorAll('[role="status"]')[0]).toBe(regions[0]);
        expect(regions[0]!.textContent).toContain('Rounded');
        const lines = [...dialog()!.querySelectorAll('p')].find((p) =>
            p.textContent?.includes('Rounded'),
        )!;
        expect(lat!.getAttribute('aria-describedby')).toBe(lines.parentElement!.id);
    });

    it('shuts when the field is disabled, and stays shut when it is enabled again', async () => {
        const { wrapper, heard } = await opened({ modelValue: { lat: 1, lng: 2 } });
        (dialog()!.querySelector('[data-testid="door"]') as HTMLElement).click();
        await settle();
        await wrapper.setProps({ disabled: true });
        await settle();
        expect(dialog()).toBeNull();
        await wrapper.setProps({ disabled: false });
        await nextTick();
        await settle();
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
    });

    it('shuts when the field turns read-only, and stays shut afterwards', async () => {
        const { wrapper } = await opened({ modelValue: { lat: 1, lng: 2 } });
        await wrapper.setProps({ readonly: true });
        await settle();
        expect(dialog()).toBeNull();
        await wrapper.setProps({ readonly: false });
        await settle();
        expect(dialog()).toBeNull();
    });
});
