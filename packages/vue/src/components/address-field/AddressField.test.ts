import { type PostalAddress } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
// The package barrel, what a consumer mounts: the dialog is brix's own `Dialog`, and a test that
// mounted an inner file would run past whatever the barrel did not wire.
import { AddressField } from '../../index';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/**
 * A synthetic event dispatched in the same tick as the render is dropped (Vue ignores an event
 * stamped no later than its listener's attach time), so a hand-dispatched event waits first.
 */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

const hamburg: PostalAddress = {
    street: 'Hafenstraße',
    houseNumber: '12',
    postalCode: '20457',
    city: 'Hamburg',
    country: 'Germany',
};

const PARTS = ['street', 'houseNumber', 'postalCode', 'city', 'country'] as const;

interface Heard {
    updates: unknown[];
}

/** Mounted to the document, with v-model wired back and every emitted value recorded. */
async function mountField(props: Record<string, unknown> = {}) {
    const heard: Heard = { updates: [] };
    const held: { wrapper?: VueWrapper } = {};
    const wrapper: VueWrapper = mount(AddressField, {
        props: {
            modelValue: hamburg,
            ...props,
            'onUpdate:modelValue': (value: unknown) => {
                heard.updates.push(value);
                void held.wrapper?.setProps({ modelValue: value });
            },
        },
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    await settle();
    return { wrapper, heard };
}

const lines = (wrapper: VueWrapper) =>
    wrapper.findAll('[data-testid="address-line"]').map((line) => line.text());
const editButton = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>('[data-testid="address-edit"]');
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`);
const input = (name: string) => part(name)?.querySelector<HTMLInputElement>('input') ?? null;
const buttonNamed = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent?.trim() === text,
    );

async function open(wrapper: VueWrapper) {
    await editButton(wrapper).trigger('click');
    await flushPromises();
    await settle();
}

async function typeInto(name: string, value: string) {
    const field = input(name)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

async function press(text: string) {
    buttonNamed(text)!.click();
    await flushPromises();
    await settle();
}

describe('AddressField, reading', () => {
    it('keeps its one column within the space it is given', async () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { wrapper } = await mountField();
        expect(wrapper.element.classList).toContain('grid-cols-[minmax(0,1fr)]');
    });

    it('reads the parts as lines, the street with its number, the postcode with its city', async () => {
        const { wrapper } = await mountField();
        expect(lines(wrapper)).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
    });

    it('lets the pre-rendered summary win over the parts when it is given', async () => {
        const { wrapper } = await mountField({ summary: 'Postfach 5\nc/o Hafen\n20457 Hamburg' });
        expect(lines(wrapper)).toEqual(['Postfach 5', 'c/o Hafen', '20457 Hamburg']);
    });

    it('drops blank lines from the summary and reads CRLF as a break', async () => {
        const { wrapper } = await mountField({ summary: 'One\r\n\r\n  \r\nTwo' });
        expect(lines(wrapper)).toEqual(['One', 'Two']);
    });

    it('falls back to the parts when the summary is empty or only whitespace', async () => {
        const { wrapper } = await mountField({ summary: ' \n ' });
        expect(lines(wrapper)).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
        await wrapper.setProps({ summary: '' });
        expect(lines(wrapper)).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
    });

    it('shows a summary even when the parts say nothing, and offers to edit it', async () => {
        const { wrapper } = await mountField({ modelValue: null, summary: 'Postfach 5' });
        expect(lines(wrapper)).toEqual(['Postfach 5']);
        expect(editButton(wrapper).text()).toBe('Edit');
        expect(wrapper.text()).not.toContain('No address yet');
    });

    it('stops showing a summary the person has just made out of date, until a new one arrives', async () => {
        const { wrapper } = await mountField({ summary: 'Old street 1\n11111 Oldtown' });
        await open(wrapper);
        await typeInto('street', 'Neue Straße');
        await press('Save');
        expect(lines(wrapper)[0]).toBe('Neue Straße 12');
        await wrapper.setProps({ summary: 'Neue Straße 12\n20457 Hamburg' });
        expect(lines(wrapper)).toEqual(['Neue Straße 12', '20457 Hamburg']);
    });

    it('lets the edit glyph be replaced through the edit-icon slot', () => {
        const wrapper = mount(AddressField, {
            props: { modelValue: hamburg },
            slots: { 'edit-icon': '<b data-testid="mine">e</b>' },
        });
        mounted.push(wrapper);
        const button = editButton(wrapper);
        expect(button.find('[data-testid="mine"]').exists()).toBe(true);
        expect(button.find('svg').exists()).toBe(false);
        const plain = mount(AddressField, { props: { modelValue: hamburg } });
        mounted.push(plain);
        expect(editButton(plain).find('svg').exists()).toBe(true);
    });

    it('says there is no address yet, and offers to add one', async () => {
        const { wrapper } = await mountField({ modelValue: null });
        expect(lines(wrapper)).toEqual([]);
        expect(wrapper.text()).toContain('No address yet');
        expect(editButton(wrapper).text()).toBe('Add');
    });

    it('reads an address with nothing in it as no address', async () => {
        const { wrapper } = await mountField({
            modelValue: { street: '', houseNumber: ' ', postalCode: '', city: '', country: '' },
        });
        expect(wrapper.text()).toContain('No address yet');
        expect(editButton(wrapper).text()).toBe('Add');
    });

    it('reads an address with parts missing as far as it goes', async () => {
        const { wrapper } = await mountField({
            modelValue: { street: 'Hafenstraße', city: null, houseNumber: undefined },
        });
        expect(lines(wrapper)).toEqual(['Hafenstraße']);
        expect(editButton(wrapper).text()).toBe('Edit');
    });

    it('names the lines as a group after the heading, and the button after both', async () => {
        const { wrapper } = await mountField({ label: 'Delivery address' });
        const group = wrapper.get('[role="group"]');
        const heading = wrapper.get(`#${group.attributes('aria-labelledby')}`);
        expect(heading.text()).toBe('Delivery address');
        expect(editButton(wrapper).attributes('aria-label')).toBe('Edit, Delivery address');
    });

    it('draws a pen on the button, hidden from the accessibility tree, whichever word it carries', async () => {
        const { wrapper } = await mountField({ modelValue: null });
        for (const filled of [false, true]) {
            await wrapper.setProps({ modelValue: filled ? hamburg : null });
            const svg = editButton(wrapper).find('svg');
            expect(svg.exists()).toBe(true);
            expect(svg.attributes('aria-hidden')).toBe('true');
            // The pen is the PenLine glyph: its baseline is the first of its two paths.
            expect(svg.find('path').attributes('d')).toBe('M12 20h9');
        }
        expect(editButton(wrapper).attributes('aria-label')).toBe('Edit, Address');
    });

    it('is called Address when it is given no label', async () => {
        const { wrapper } = await mountField();
        const group = wrapper.get('[role="group"]');
        expect(wrapper.get(`#${group.attributes('aria-labelledby')}`).text()).toBe('Address');
    });
});

describe('AddressField, the dialog', () => {
    it('opens with every part filled from the value, each under its own label', async () => {
        const { wrapper } = await mountField();
        expect(dialog()).toBeNull();
        await open(wrapper);
        expect(dialog()).not.toBeNull();
        const expected = ['Street', 'Number', 'Postcode', 'City', 'Country'];
        PARTS.forEach((name, index) => {
            expect(input(name)?.value, name).toBe(hamburg[name]);
            expect(input(name)?.labels?.[0]?.textContent?.trim(), name).toBe(expected[index]);
        });
    });

    it('is titled after the field', async () => {
        const { wrapper } = await mountField({ label: 'Billing address' });
        await open(wrapper);
        expect(dialog()?.textContent).toContain('Billing address');
        expect(dialog()?.getAttribute('aria-labelledby')).toBeTruthy();
    });

    it('gives each part the span of the approved grid: street wide beside a short number, a short postcode beside a wide city, country across', async () => {
        const { wrapper } = await mountField();
        await open(wrapper);
        const spanOf = (name: string) =>
            [...(part(name)?.classList ?? [])].filter((cls) => /^col-span-/.test(cls));
        expect(spanOf('street')).toEqual(['col-span-4']);
        expect(spanOf('houseNumber')).toEqual(['col-span-2']);
        expect(spanOf('postalCode')).toEqual(['col-span-2']);
        expect(spanOf('city')).toEqual(['col-span-4']);
        expect(spanOf('country')).toEqual(['col-span-full']);
        // The rows add up to the six columns of the grid, so a part is never left a gap beside it.
        expect(part('street')?.parentElement?.className).toContain('grid-cols-6');
    });

    it('reads the parts in order: street and number, postcode and city, country', async () => {
        const { wrapper } = await mountField();
        await open(wrapper);
        const order = [...document.querySelectorAll('[data-part]')].map((el) =>
            el.getAttribute('data-part'),
        );
        expect(order).toEqual([...PARTS]);
    });

    it('hands back one value on save, every part a string and the typed ones trimmed', async () => {
        const { wrapper, heard } = await mountField();
        await open(wrapper);
        await typeInto('street', '  Speicherstraße ');
        await typeInto('postalCode', '20459');
        await press('Save');
        expect(heard.updates).toEqual([
            { ...hamburg, street: 'Speicherstraße', postalCode: '20459' },
        ]);
        expect(dialog()).toBeNull();
    });

    // Two bare `.click()` calls in one tick: the dialog is closed on the next flush, so the second
    // press meets a Save that is still there. One opening hands back one value.
    describe('a double press on Save', () => {
        beforeEach(() => {
            vi.useFakeTimers({ toFake: ['performance'] });
        });
        afterEach(() => {
            vi.useRealTimers();
        });

        it('hands back the value once', async () => {
            const { wrapper, heard } = await mountField();
            await open(wrapper);
            await typeInto('city', 'Bremen');

            const save = buttonNamed('Save')!;
            save.click();
            save.click();
            await flushPromises();
            await settle();

            expect(heard.updates).toEqual([{ ...hamburg, city: 'Bremen' }]);
            expect(dialog()).toBeNull();
        });

        it('hands back null once for a cleared address', async () => {
            const { wrapper, heard } = await mountField();
            await open(wrapper);
            for (const name of PARTS) await typeInto(name, '');

            const save = buttonNamed('Save')!;
            save.click();
            save.click();
            await flushPromises();
            await settle();

            expect(heard.updates).toEqual([null]);
        });

        it('hands back nothing for two Saves with nothing changed', async () => {
            const { wrapper, heard } = await mountField();
            await open(wrapper);

            const save = buttonNamed('Save')!;
            save.click();
            save.click();
            await flushPromises();
            await settle();

            expect(heard.updates).toEqual([]);
        });

        it('hands back once for two Enter presses in one tick', async () => {
            const { wrapper, heard } = await mountField();
            await open(wrapper);
            await typeInto('city', 'Bremen');

            const field = input('city')!;
            for (let i = 0; i < 2; i += 1) {
                field.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
                );
            }
            await flushPromises();
            await settle();

            expect(heard.updates).toHaveLength(1);
        });

        it('hands back again when the same field is opened again', async () => {
            const { wrapper, heard } = await mountField();
            await open(wrapper);
            await typeInto('city', 'Bremen');
            const save = buttonNamed('Save')!;
            save.click();
            save.click();
            await flushPromises();
            await settle();

            await open(wrapper);
            await typeInto('city', 'Kiel');
            await press('Save');

            expect(heard.updates).toEqual([
                { ...hamburg, city: 'Bremen' },
                { ...hamburg, city: 'Kiel' },
            ]);
        });

        it('hands back again after the window, on a field that is still open', async () => {
            const { wrapper, heard } = await mountField();
            await open(wrapper);
            await typeInto('city', 'Bremen');
            buttonNamed('Save')!.click();
            // The press at +600 ms meets the dialog still drawn: the first Save's close is on the
            // next flush, and the clock is the only thing that has moved.
            vi.advanceTimersByTime(600);
            buttonNamed('Save')!.click();
            await flushPromises();
            await settle();

            expect(heard.updates).toHaveLength(2);
        });
    });

    it('hands back nothing on cancel, and starts the next opening from what is stored', async () => {
        const { wrapper, heard } = await mountField();
        await open(wrapper);
        await typeInto('city', 'Bremen');
        await press('Cancel');
        expect(heard.updates).toEqual([]);
        expect(dialog()).toBeNull();
        await open(wrapper);
        expect(input('city')?.value).toBe('Hamburg');
    });

    it('hands back nothing when it is closed with Escape or the close button', async () => {
        const { wrapper, heard } = await mountField();
        await open(wrapper);
        await typeInto('city', 'Bremen');
        document.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        await settle();
        expect(dialog()).toBeNull();
        await open(wrapper);
        document.querySelector<HTMLButtonElement>('[data-testid="dialog-close"]')!.click();
        await flushPromises();
        await settle();
        expect(dialog()).toBeNull();
        expect(heard.updates).toEqual([]);
    });

    it('saves from Enter in a part, and not while an input method is composing', async () => {
        const { wrapper, heard } = await mountField();
        await open(wrapper);
        await typeInto('city', 'Bremen');
        input('city')!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
        );
        await flushPromises();
        expect(heard.updates).toEqual([]);
        expect(dialog()).not.toBeNull();
        input('city')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await flushPromises();
        expect(heard.updates).toEqual([{ ...hamburg, city: 'Bremen' }]);
    });

    it('hands back null when every part has been cleared, so a stored address can be removed', async () => {
        const { wrapper, heard } = await mountField();
        await open(wrapper);
        for (const name of PARTS) {
            await typeInto(name, name === 'houseNumber' ? '   ' : '');
        }
        await press('Save');
        expect(heard.updates).toEqual([null]);
        expect(wrapper.text()).toContain('No address yet');
    });

    it('hands back nothing when there was no address and still is none', async () => {
        const { wrapper, heard } = await mountField({ modelValue: null });
        await open(wrapper);
        expect(PARTS.map((name) => input(name)?.value)).toEqual(['', '', '', '', '']);
        await press('Save');
        expect(heard.updates).toEqual([]);
        expect(dialog()).toBeNull();
    });

    it('hands back nothing when an address with nothing in it is saved as it was', async () => {
        const { wrapper, heard } = await mountField({
            modelValue: { street: '', houseNumber: '', postalCode: '', city: '', country: '' },
        });
        await open(wrapper);
        await press('Save');
        expect(heard.updates).toEqual([]);
    });

    it('saves an address that was none, as a whole one', async () => {
        const { wrapper, heard } = await mountField({ modelValue: null });
        await open(wrapper);
        await typeInto('city', 'Hamburg');
        await press('Save');
        expect(heard.updates).toEqual([
            { street: '', houseNumber: '', postalCode: '', city: 'Hamburg', country: '' },
        ]);
    });

    it('opens an address with parts missing with those parts empty, and leaves it alone unless edited', async () => {
        const stored = { street: 'Hafenstraße', city: null };
        const { wrapper, heard } = await mountField({ modelValue: stored });
        await open(wrapper);
        expect(PARTS.map((name) => input(name)?.value)).toEqual(['Hafenstraße', '', '', '', '']);
        await press('Save');
        expect(heard.updates).toEqual([]);
        await open(wrapper);
        await typeInto('postalCode', '20457');
        await press('Save');
        expect(heard.updates).toEqual([
            { street: 'Hafenstraße', houseNumber: '', postalCode: '20457', city: '', country: '' },
        ]);
    });

    it('reads a part that is not a string as empty, in the dialog as it does in the lines', async () => {
        const { wrapper } = await mountField({
            modelValue: { street: 'Hafenstraße', houseNumber: 12 },
        });
        expect(lines(wrapper)).toEqual(['Hafenstraße']);
        await open(wrapper);
        expect(input('houseNumber')?.value).toBe('');
    });

    it('reads the model again at each opening', async () => {
        const { wrapper } = await mountField();
        await wrapper.setProps({ modelValue: { ...hamburg, city: 'Lübeck' } });
        await open(wrapper);
        expect(input('city')?.value).toBe('Lübeck');
    });

    it('puts the focus back on its button when the dialog closes, not where it was when it opened', async () => {
        const { wrapper } = await mountField();
        const elsewhere = document.createElement('button');
        document.body.appendChild(elsewhere);
        elsewhere.focus();
        expect(document.activeElement).toBe(elsewhere);
        await open(wrapper);
        await press('Cancel');
        await settle();
        expect(document.activeElement).toBe(editButton(wrapper).element);
    });
});

describe('AddressField, errors', () => {
    it('shows a per-part error beside its own field, and marks only that field', async () => {
        const { wrapper } = await mountField({ fieldErrors: { postalCode: 'Not a postcode' } });
        await open(wrapper);
        const alert = part('postalCode')?.querySelector('[role="alert"]');
        expect(alert?.textContent).toBe('Not a postcode');
        expect(input('postalCode')?.getAttribute('aria-invalid')).toBe('true');
        expect(input('postalCode')?.getAttribute('aria-describedby')).toBe(alert?.id);
        for (const other of PARTS.filter((name) => name !== 'postalCode')) {
            expect(part(other)?.querySelector('[role="alert"]'), other).toBeNull();
            expect(input(other)?.getAttribute('aria-invalid'), other).toBeNull();
        }
    });

    it('names every rejected part on the field itself while the dialog is closed, by the label its input carries', async () => {
        const { wrapper } = await mountField({
            error: 'The address is not valid',
            fieldErrors: { postalCode: 'Not a postcode', houseNumber: 'Required' },
        });
        const alert = wrapper.get('[role="alert"]');
        expect(alert.text()).toContain('The address is not valid');
        expect(alert.text()).toContain('Postcode: Not a postcode');
        expect(alert.text()).toContain('Number: Required');
        expect(alert.text()).not.toContain('Street');
    });

    it('says it once: the part summary leaves the field while the dialog is open', async () => {
        const { wrapper } = await mountField({
            error: 'The address is not valid',
            fieldErrors: { postalCode: 'Not a postcode' },
        });
        await open(wrapper);
        expect(wrapper.find('[role="alert"]').exists()).toBe(false);
        const all = [...document.querySelectorAll('[role="alert"]')].map((el) => el.textContent);
        expect(all.filter((text) => text?.includes('Not a postcode'))).toHaveLength(1);
        expect(all.filter((text) => text?.includes('The address is not valid'))).toHaveLength(1);
    });

    it('shows nothing when there is no error, and ignores an empty message', async () => {
        const { wrapper } = await mountField({ fieldErrors: { city: '' }, error: '' });
        expect(wrapper.find('[role="alert"]').exists()).toBe(false);
        await open(wrapper);
        expect(document.querySelector('[role="alert"]')).toBeNull();
        expect(input('city')?.getAttribute('aria-invalid')).toBeNull();
    });
});

describe('AddressField, disabled', () => {
    it('disables its button and opens nothing', async () => {
        const { wrapper } = await mountField({ disabled: true });
        expect(editButton(wrapper).element.disabled).toBe(true);
        // A disabled button does not click in a real browser, and `trigger` already skips it, so
        // the event is dispatched by hand: the handler's own guard is what is under test.
        editButton(wrapper).element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await flushPromises();
        await settle();
        expect(dialog()).toBeNull();
    });

    it('closes an open dialog without handing anything back when it becomes disabled', async () => {
        const { wrapper, heard } = await mountField();
        await open(wrapper);
        await typeInto('city', 'Bremen');
        await wrapper.setProps({ disabled: true });
        await flushPromises();
        await settle();
        expect(dialog()).toBeNull();
        expect(heard.updates).toEqual([]);
    });
});

describe('AddressField, wording', () => {
    it('takes its words from the labels contract, and a language provided above it', async () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({
                    addressFieldEmpty: 'Noch keine Adresse',
                    addressFieldAdd: 'Hinzufügen',
                });
                return () => h(AddressField, { modelValue: null });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        expect(wrapper.text()).toContain('Noch keine Adresse');
        expect(wrapper.get('[data-testid="address-edit"]').text()).toBe('Hinzufügen');
    });

    it('overrides member by member, and the rest keep the contract wording', async () => {
        const { wrapper } = await mountField({
            modelValue: null,
            labels: { addressFieldAdd: 'Insert', addressFieldPostalCode: 'ZIP' },
        });
        expect(editButton(wrapper).text()).toBe('Insert');
        expect(wrapper.text()).toContain('No address yet');
        await open(wrapper);
        expect(input('postalCode')?.labels?.[0]?.textContent?.trim()).toBe('ZIP');
        expect(input('street')?.labels?.[0]?.textContent?.trim()).toBe('Street');
    });

    it('does not let a member given as undefined blank the contract wording', async () => {
        const { wrapper } = await mountField({
            modelValue: null,
            labels: { addressFieldAdd: undefined, addressFieldEmpty: undefined },
        });
        expect(editButton(wrapper).text()).toBe('Add');
        expect(wrapper.text()).toContain('No address yet');
        await open(wrapper);
        expect(buttonNamed('Save')).toBeDefined();
        expect(buttonNamed('Cancel')).toBeDefined();
    });

    it('names a rejected part with the overridden label', async () => {
        const { wrapper } = await mountField({
            labels: { addressFieldPostalCode: 'ZIP' },
            fieldErrors: { postalCode: 'Bad' },
        });
        expect(wrapper.get('[role="alert"]').text()).toContain('ZIP: Bad');
    });
});

describe('AddressField, an extra line and a default country', () => {
    const riverside = {
        street: 'Mill Lane',
        houseNumber: '4',
        addition: 'c/o Riverside Cycles\nRear entrance, courtyard',
        postalCode: '10115',
        city: 'Berlin',
        country: 'Germany',
    };
    const textarea = () => part('addition')?.querySelector<HTMLTextAreaElement>('textarea') ?? null;
    async function typeAddition(value: string) {
        const field = textarea()!;
        field.value = value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
    }

    it("keeps today's output without the new props", async () => {
        const { wrapper, heard } = await mountField({ modelValue: riverside });
        expect(lines(wrapper)).toEqual(['Mill Lane 4', '10115 Berlin', 'Germany']);
        await open(wrapper);
        expect(document.querySelectorAll('[role="dialog"] input')).toHaveLength(5);
        expect(part('addition')).toBeNull();
        await typeInto('city', 'Potsdam');
        await press('Save');
        // The five keys, and an addition the stored value carried is dropped on save.
        expect(heard.updates).toEqual([
            {
                street: 'Mill Lane',
                houseNumber: '4',
                postalCode: '10115',
                city: 'Potsdam',
                country: 'Germany',
            },
        ]);
    });

    it('edits an addition in a textarea across the grid', async () => {
        const { wrapper } = await mountField({ modelValue: riverside, withAddition: true });
        await open(wrapper);
        const names = [...document.querySelectorAll('[role="dialog"] [data-part]')].map((el) =>
            el.getAttribute('data-part'),
        );
        expect(names).toEqual([
            'street',
            'houseNumber',
            'addition',
            'postalCode',
            'city',
            'country',
        ]);
        expect(part('addition')!.classList.contains('col-span-full')).toBe(true);
        expect(textarea()!.getAttribute('rows')).toBe('2');
        expect(textarea()!.value).toBe(riverside.addition);
        const label = part('addition')!.querySelector('label')!;
        expect(label.textContent?.trim()).toBe('Additional line');
        expect(label.getAttribute('for')).toBe(textarea()!.id);
    });

    it('shows the addition in the summary', async () => {
        const { wrapper } = await mountField({ modelValue: riverside, withAddition: true });
        expect(lines(wrapper)).toEqual([
            'Mill Lane 4',
            'c/o Riverside Cycles',
            'Rear entrance, courtyard',
            '10115 Berlin',
            'Germany',
        ]);
    });

    it('summarises an address holding only its addition without the default country', async () => {
        const { wrapper } = await mountField({
            modelValue: {
                street: '',
                houseNumber: '',
                addition: 'c/o Riverside Cycles',
                postalCode: '',
                city: '',
                country: 'Germany',
            },
            withAddition: true,
            defaultCountry: 'Germany',
        });
        expect(lines(wrapper)).toEqual(['c/o Riverside Cycles']);
    });

    it('keeps a default country beside other parts and a different country beside an addition', async () => {
        const first = await mountField({
            modelValue: riverside,
            withAddition: true,
            defaultCountry: 'Germany',
        });
        expect(lines(first.wrapper).at(-1)).toBe('Germany');
        const second = await mountField({
            modelValue: {
                ...riverside,
                street: '',
                houseNumber: '',
                postalCode: '',
                city: '',
                country: 'Austria',
            },
            withAddition: true,
            defaultCountry: 'Germany',
        });
        expect(lines(second.wrapper).at(-1)).toBe('Austria');
    });

    it('names the addition in the error summary', async () => {
        const { wrapper } = await mountField({
            modelValue: riverside,
            withAddition: true,
            fieldErrors: { addition: 'Too long.' },
        });
        expect(wrapper.get('[role="alert"]').text()).toContain('Additional line: Too long.');
    });

    it('emits six keys with withAddition', async () => {
        const { wrapper, heard } = await mountField({ modelValue: hamburg, withAddition: true });
        await open(wrapper);
        await typeAddition('  Side door  ');
        await press('Save');
        expect(heard.updates).toEqual([{ ...hamburg, addition: 'Side door' }]);
        await open(wrapper);
        await typeAddition('');
        await typeInto('street', 'Quay Road');
        await press('Save');
        expect(heard.updates[1]).toEqual({ ...hamburg, street: 'Quay Road', addition: '' });
    });

    it('does not save on Enter in the addition', async () => {
        const { wrapper, heard } = await mountField({ modelValue: hamburg, withAddition: true });
        await open(wrapper);
        await settle();
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        textarea()!.dispatchEvent(event);
        await flushPromises();
        expect(event.defaultPrevented).toBe(false);
        expect(heard.updates).toEqual([]);
        expect(dialog()).not.toBeNull();
    });

    it('prefills an empty country on open', async () => {
        const { wrapper } = await mountField({
            modelValue: { ...hamburg, country: '' },
            defaultCountry: 'Germany',
        });
        await open(wrapper);
        expect(input('country')!.value).toBe('Germany');
    });

    it('emits nothing when only the prefilled country differs', async () => {
        const { wrapper, heard } = await mountField({
            modelValue: { ...hamburg, country: '' },
            defaultCountry: 'Germany',
        });
        await open(wrapper);
        await press('Save');
        expect(heard.updates).toEqual([]);
        // Once another part changes, the country is emitted as the dialog showed it.
        await open(wrapper);
        await typeInto('houseNumber', '14');
        await press('Save');
        expect(heard.updates).toEqual([{ ...hamburg, houseNumber: '14', country: 'Germany' }]);
    });

    it('emits null for an address of only the default country', async () => {
        const { wrapper, heard } = await mountField({ defaultCountry: 'Germany' });
        await open(wrapper);
        for (const name of ['street', 'houseNumber', 'postalCode', 'city']) {
            await typeInto(name, '');
        }
        await press('Save');
        expect(heard.updates).toEqual([null]);
    });

    it('reads a stored address of only the default country as no address', async () => {
        const blankButCountry = {
            street: '',
            houseNumber: '',
            postalCode: '',
            city: '',
            country: 'Germany',
        };
        const { wrapper, heard } = await mountField({
            modelValue: blankButCountry,
            defaultCountry: ' Germany ',
        });
        expect(lines(wrapper)).toEqual([]);
        expect(wrapper.text()).toContain('No address yet');
        expect(editButton(wrapper).text()).toContain('Add');
        expect(heard.updates).toEqual([]);
        // Saving it unchanged is still nothing: the stored value was already empty.
        await open(wrapper);
        await press('Save');
        expect(heard.updates).toEqual([]);
    });

    it('keeps a stored country over the default', async () => {
        const { wrapper, heard } = await mountField({
            modelValue: { ...hamburg, country: 'Denmark' },
            defaultCountry: 'Germany',
        });
        expect(lines(wrapper)).toContain('Denmark');
        await open(wrapper);
        expect(input('country')!.value).toBe('Denmark');
        await press('Save');
        expect(heard.updates).toEqual([]);
    });
});

/**
 * Issue 188: the field's dialog over a container of the application's own that closes on a
 * `document` keydown and skips a cancelled key. The first Escape closes the dialog alone.
 */
describe('AddressField over a container that closes on a document Escape', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    it('closes only its dialog, and puts the focus back on the edit button', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const { wrapper, heard } = await mountField();
        editButton(wrapper).element.focus();
        await open(wrapper);
        const focused = document.activeElement as HTMLElement;
        expect(dialog()?.contains(focused)).toBe(true);

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        focused.dispatchEvent(event);
        await flushPromises();
        await settle();

        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(editButton(wrapper).element);
        expect(heard.updates).toEqual([]);
    });
});
