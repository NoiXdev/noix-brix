import { PALETTE } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import * as barrel from '../../index';
import { FormField } from '../form-field';
import ColourPicker from './ColourPicker.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** Mounted to the document (the panel is portalled to <body>), with v-model wired back. */
function mountPicker(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const held: { wrapper?: VueWrapper } = {};
    const wrapper: VueWrapper = mount(ColourPicker, {
        props: {
            modelValue: '',
            ...props,
            'onUpdate:modelValue': (value: string) => held.wrapper?.setProps({ modelValue: value }),
        },
        attrs,
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    return wrapper;
}

const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]')!;
const swatches = () => [...listbox().querySelectorAll<HTMLElement>('[role="option"]')];
const swatch = (hex: string) => swatches().find((s) => s.getAttribute('aria-label') === hex)!;
const selectedSwatches = () =>
    swatches()
        .filter((s) => s.getAttribute('aria-selected') === 'true')
        .map((s) => s.getAttribute('aria-label'));
// The no-colour entry is the last button of the panel, so it is found by place, not by wording.
const noneButton = () =>
    [...document.querySelectorAll<HTMLButtonElement>('[data-slot="popover-panel"] button')].at(-1)!;
const rgb = (hex: string) =>
    `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const disclosure = () =>
    [...document.querySelectorAll<HTMLButtonElement>('[data-slot="popover-panel"] button')].find(
        (b) => b.hasAttribute('aria-controls'),
    )!;
const hexInput = () =>
    document.querySelector<HTMLInputElement>('[data-slot="popover-panel"] input')!;

async function open() {
    trigger().click();
    await flushPromises();
}

const key = (el: Element, name: string) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));

/**
 * Vue ignores an event stamped before its listener was attached, and a field rendered a
 * moment ago can be younger than that stamp: a blur sent at once is dropped now and then.
 * Waiting a tick first keeps the test about the component and not about the clock.
 */
async function blur(el: Element, relatedTarget: Element | null) {
    await new Promise((resolve) => setTimeout(resolve, 5));
    el.dispatchEvent(new FocusEvent('blur', { relatedTarget }));
}

async function type(input: HTMLInputElement, value: string) {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

describe('ColourPicker', () => {
    describe('the field', () => {
        it('shows the chosen colour as a swatch and its hex beside it', () => {
            const wrapper = mountPicker({ modelValue: '#0d4f4f' });
            expect(wrapper.text()).toContain('#0D4F4F');
            const dot = wrapper.get('[data-testid="colour-dot"]').element as HTMLElement;
            expect(dot.style.backgroundColor).toBe('rgb(13, 79, 79)');
            expect(dot.className).not.toContain('border-dashed');
        });

        it('says no colour, and means it: empty is not black', () => {
            const wrapper = mountPicker({ modelValue: '' });
            expect(wrapper.text()).toContain('No colour');
            expect(wrapper.text()).not.toContain('#000000');
            const dot = wrapper.get('[data-testid="colour-dot"]').element as HTMLElement;
            expect(dot.style.backgroundColor).toBe('');
            expect(dot.className).toContain('border-dashed');
        });

        it('describes the trigger by the value it shows, so the value is announced', () => {
            const wrapper = mountPicker({ modelValue: '#0d4f4f', hint: 'Pick one', error: 'Bad' });
            const ids = trigger().getAttribute('aria-describedby')!.split(' ');
            const described = ids.map((id) => document.getElementById(id)?.textContent?.trim());
            expect(described).toEqual(['#0D4F4F', 'Pick one', 'Bad']);
            expect(trigger().getAttribute('aria-invalid')).toBe('true');
            expect(wrapper.find('[role="alert"]').text()).toBe('Bad');
        });

        it('points its label at the trigger, with an id of its own or one it was given', () => {
            const own = mountPicker({ label: 'Category colour' });
            expect(trigger().id).not.toBe('');
            expect(own.get('label').attributes('for')).toBe(trigger().id);

            document.body.innerHTML = '';
            const given = mountPicker({ label: 'Category colour' }, { id: 'cat' });
            expect(trigger().id).toBe('cat');
            expect(given.get('label').attributes('for')).toBe('cat');
        });
    });

    describe('what the page reaches it by', () => {
        it('is exported from the root barrel, because it carries no optional peer', () => {
            expect(barrel.ColourPicker).toBe(ColourPicker);
        });

        it('carries the form-field, label and input slots the page density settings address', () => {
            const wrapper = mountPicker({ label: 'Colour' });
            expect(wrapper.attributes('data-slot')).toBe('form-field');
            expect(wrapper.get('label').attributes('data-slot')).toBe('label');
            expect(wrapper.get('[data-slot="input"]').find('button').exists()).toBe(true);
        });
    });

    describe('the trigger and the panel', () => {
        it('lets every glyph be replaced through its slot, leaving no drawn one behind', async () => {
            const wrapper = mount(ColourPicker, {
                props: { modelValue: '' },
                attachTo: document.body,
                slots: {
                    'chevron-icon': '<b data-testid="chevron">v</b>',
                    'expand-icon': '<b data-testid="expand">+</b>',
                    'collapse-icon': '<b data-testid="collapse">-</b>',
                    'clear-icon': '<b data-testid="clear">x</b>',
                },
            });
            mounted.push(wrapper);
            expect(trigger().querySelector('[data-testid="chevron"]')).not.toBeNull();
            expect(trigger().querySelector('svg')).toBeNull();

            await open();
            const inPanel = (id: string) => panel()!.querySelector(`[data-testid="${id}"]`);
            expect(inPanel('expand')).not.toBeNull();
            expect(inPanel('clear')).not.toBeNull();
            expect(inPanel('collapse')).toBeNull();
            disclosure().click();
            await flushPromises();
            expect(inPanel('collapse')).not.toBeNull();
            expect(inPanel('expand')).toBeNull();
            expect(panel()!.querySelector('svg')).toBeNull();
        });

        it('draws its own glyphs where no slot is given', async () => {
            mountPicker({ modelValue: '' });
            expect(trigger().querySelector('svg')).not.toBeNull();
            await open();
            // The closed disclosure's chevron and the "No colour" entry's cross.
            expect(disclosure().querySelector('svg')).not.toBeNull();
            expect(noneButton().querySelector('svg')).not.toBeNull();
            disclosure().click();
            await flushPromises();
            expect(disclosure().querySelector('svg')).not.toBeNull();
        });

        it('announces a required field on the trigger, which is a button and has no native required', () => {
            mountPicker({ label: 'Colour', required: true });
            expect(trigger().getAttribute('aria-required')).toBe('true');
            document.body.innerHTML = '';
            mountPicker({ label: 'Colour' });
            expect(trigger().hasAttribute('aria-required')).toBe(false);
        });

        it('draws the active swatch ring ungated, because a programmatic focus sets no focus-visible', async () => {
            mountPicker({ modelValue: '' });
            await open();
            const classes = swatch(PALETTE[0]!).className;
            expect(classes).toContain('data-active:ring-foreground');
            expect(classes).not.toContain('group-focus-visible');
        });

        it('draws the custom row field with the resting field edge, not the faint input edge', async () => {
            mountPicker({ modelValue: '#123456' });
            await open();
            const row = hexInput().parentElement!;
            expect(row.classList.contains('border-muted-foreground')).toBe(true);
            expect(row.classList.contains('border-input')).toBe(false);
        });

        it('keeps a consumer aria-expanded, aria-controls and data-state off the trigger', async () => {
            mountPicker(
                {},
                { 'aria-expanded': 'true', 'aria-controls': 'mine', 'data-state': 'open' },
            );
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');
            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
            expect(trigger().getAttribute('data-state')).toBe('open');
        });

        it('names the trigger for the action, and that name is the panel’s name', async () => {
            mountPicker();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a colour');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            await open();
            expect(panel()?.getAttribute('role')).toBe('dialog');
            expect(panel()?.getAttribute('aria-labelledby')).toBe(trigger().id);
        });

        it('names the trigger, and so the panel, after its field as well as the action', async () => {
            mountPicker({ label: 'Category colour' });
            mountPicker({ label: 'Border colour' });
            const [first, second] = [
                ...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'),
            ];
            expect(first!.getAttribute('aria-label')).toBe('Choose a colour, Category colour');
            expect(second!.getAttribute('aria-label')).toBe('Choose a colour, Border colour');
            expect(first!.getAttribute('aria-label')).not.toBe(second!.getAttribute('aria-label'));

            first!.click();
            await flushPromises();
            expect(panel()?.getAttribute('aria-labelledby')).toBe(first!.id);
        });

        it('stays shut when disabled, whatever drives the trigger', async () => {
            mountPicker({ disabled: true });
            expect(trigger().disabled).toBe(true);
            trigger().disabled = false;
            await open();
            expect(panel()).toBeNull();
        });

        it('keeps the contract’s wording for a member `labels` names as undefined', async () => {
            mountPicker({
                labels: {
                    colourPickerChoose: undefined,
                    colourPickerNone: undefined,
                    colourPickerCustom: undefined,
                },
            });
            expect(trigger().getAttribute('aria-label')).toBe('Choose a colour');
            await open();
            expect(noneButton().textContent?.trim()).toBe('No colour');
            expect(disclosure().textContent).toContain('Custom colour');
        });

        it('lets `labels` replace the wording member by member', async () => {
            mountPicker({ labels: { colourPickerNone: 'Transparent' } });
            await open();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a colour');
            expect(noneButton().textContent?.trim()).toBe('Transparent');
            expect(disclosure().textContent).toContain('Custom colour');
        });

        it('takes its wording from a provider above it', async () => {
            const host = defineComponent({
                setup() {
                    provideUiLabels({ colourPickerChoose: 'Farbe wählen' });
                    return () => h(ColourPicker, { modelValue: '' });
                },
            });
            mounted.push(mount(host, { attachTo: document.body }));
            expect(trigger().getAttribute('aria-label')).toBe('Farbe wählen');
        });
    });

    describe('the grid', () => {
        it('offers every palette colour, once, as an option', async () => {
            mountPicker();
            await open();
            expect(swatches().map((s) => s.getAttribute('aria-label'))).toEqual([...PALETTE]);
        });

        it('paints every swatch in the colour its own name gives', async () => {
            mountPicker();
            await open();
            for (const el of swatches()) {
                expect(el.style.backgroundColor, el.id).toBe(rgb(el.getAttribute('aria-label')!));
            }
        });

        it('picks a colour from the grid, and closes', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            await open();
            swatch('#2A9D8F').click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toEqual([['#2A9D8F']]);
            expect(panel()).toBeNull();
            expect(wrapper.text()).toContain('#2A9D8F');
        });

        it('marks the colour in force with aria-selected, and only that', async () => {
            mountPicker({ modelValue: '#2a9d8f' });
            await open();
            expect(selectedSwatches()).toEqual(['#2A9D8F']);
        });

        it('picks no colour, and the field then says so', async () => {
            const wrapper = mountPicker({ modelValue: '#2A9D8F' });
            await open();
            noneButton().click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toEqual([['']]);
            expect(wrapper.text()).toContain('No colour');
        });

        it('clears a stored value that is not a hex, which has no colour yet is not empty', async () => {
            const wrapper = mountPicker({ modelValue: 'red' });
            expect(wrapper.text()).toContain('red');
            await open();
            noneButton().click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toEqual([['']]);
        });

        it('says on the no-colour entry whether it is the value in force', async () => {
            mountPicker({ modelValue: '' });
            await open();
            expect(noneButton().getAttribute('aria-pressed')).toBe('true');
        });

        it('does not emit when the colour picked is the one already held', async () => {
            const wrapper = mountPicker({ modelValue: '#2A9D8F' });
            await open();
            swatch('#2A9D8F').click();
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });
    });

    describe("the consumer's palette and spelling", () => {
        const JOBS = [
            { value: '#c0392b', label: 'Repair red' },
            { value: '#2471a3', label: 'Service blue' },
            { value: '#1e8449', label: 'Tune-up green' },
            { value: '#b9770e', label: 'Parts amber' },
            { value: '#6c3483', label: 'Custom build purple' },
            { value: '#117a65', label: 'Wheel teal' },
            { value: '#5d6d7e', label: 'Storage grey' },
            { value: '#a04000' },
        ];
        const emitted = (wrapper: VueWrapper) =>
            (wrapper.emitted('update:modelValue') ?? []).map((args) => args[0]);

        it("keeps today's output without the new props", async () => {
            const wrapper = mountPicker();
            await open();
            expect(swatches()).toHaveLength(50);
            expect(swatches().map((s) => s.getAttribute('aria-label'))).toEqual([...PALETTE]);
            expect(listbox().classList.contains('grid-cols-10')).toBe(true);
            swatch('#2A9D8F').click();
            await flushPromises();
            expect(emitted(wrapper)).toEqual(['#2A9D8F']);
            expect(wrapper.text()).toContain('#2A9D8F');
        });

        it("draws the consumer's palette", async () => {
            mountPicker({ palette: JOBS });
            await open();
            expect(swatches()).toHaveLength(8);
            // The same ten-column grid: eight swatches fill one row of it.
            expect(listbox().classList.contains('grid-cols-10')).toBe(true);
            expect((swatches()[0] as HTMLElement).style.backgroundColor).toBe(rgb('#C0392B'));
        });

        it('names a swatch by its label', async () => {
            mountPicker({ palette: JOBS });
            await open();
            expect(swatches()[1]!.getAttribute('aria-label')).toBe('Service blue');
        });

        it('names an unlabelled swatch by its hex', async () => {
            mountPicker({ palette: JOBS });
            await open();
            expect(swatches()[7]!.getAttribute('aria-label')).toBe('#A04000');
        });

        it("marks a stored lower-case value's swatch", async () => {
            mountPicker({ palette: JOBS, modelValue: '#1E8449' });
            await open();
            expect(selectedSwatches()).toEqual(['Tune-up green']);
        });

        it("emits the palette's own spelling with preserve", async () => {
            const wrapper = mountPicker({ palette: JOBS, hexCase: 'preserve' });
            await open();
            swatches()[0]!.click();
            await flushPromises();
            expect(emitted(wrapper)).toEqual(['#c0392b']);
            expect(wrapper.text()).toContain('#c0392b');
        });

        it('emits a three-digit and a mixed-case palette entry untouched with preserve', async () => {
            const palette = [{ value: 'abc' }, { value: '#DeF' }, { value: '#0d4F4f' }];
            const wrapper = mountPicker({ palette, hexCase: 'preserve' });
            await open();
            // Announced as the palette spells it too, for a swatch without a label.
            expect(swatches().map((s) => s.getAttribute('aria-label'))).toEqual([
                'abc',
                '#DeF',
                '#0d4F4f',
            ]);
            swatches()[0]!.click();
            await flushPromises();
            await open();
            swatches()[1]!.click();
            await flushPromises();
            await open();
            swatches()[2]!.click();
            await flushPromises();
            expect(emitted(wrapper)).toEqual(['abc', '#DeF', '#0d4F4f']);
        });

        it('spells the same entries as a full hex without hexCase', async () => {
            const palette = [{ value: 'abc' }, { value: '#0d4F4f' }];
            const wrapper = mountPicker({ palette });
            await open();
            swatches()[0]!.click();
            await flushPromises();
            await open();
            swatches()[1]!.click();
            await flushPromises();
            expect(emitted(wrapper)).toEqual(['#AABBCC', '#0D4F4F']);
        });

        it('emits lower case with lower', async () => {
            const wrapper = mountPicker({ hexCase: 'lower' });
            await open();
            swatch('#2a9d8f').click();
            await flushPromises();
            expect(emitted(wrapper)).toEqual(['#2a9d8f']);
            await open();
            disclosure().click();
            await flushPromises();
            await type(hexInput(), 'ABC');
            key(hexInput(), 'Enter');
            await flushPromises();
            expect(emitted(wrapper)).toEqual(['#2a9d8f', '#aabbcc']);
        });

        it('shows a stored value as stored with preserve', async () => {
            const wrapper = mountPicker({ hexCase: 'preserve', modelValue: '#0d4F4f' });
            expect(wrapper.text()).toContain('#0d4F4f');
            await open();
            // A typed custom value keeps its letters, with the hash added and three digits expanded.
            disclosure().click();
            await flushPromises();
            await type(hexInput(), 'aBc');
            key(hexInput(), 'Enter');
            await flushPromises();
            expect(emitted(wrapper)).toEqual(['#aaBBcc']);
        });

        it('does not rewrite a stored value until a pick', async () => {
            const wrapper = mountPicker({ modelValue: '#0d4f4f' });
            await open();
            key(listbox(), 'Escape');
            await flushPromises();
            expect(emitted(wrapper)).toEqual([]);
            await open();
            swatch('#0D4F4F').click();
            await flushPromises();
            expect(emitted(wrapper)).toEqual([]);
            // Under preserve, the swatch that equals a differently spelled stored value emits nothing.
            const preserved = mountPicker({
                hexCase: 'preserve',
                modelValue: '#C0392B',
                palette: JOBS,
            });
            [...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')]
                .at(-1)!
                .click();
            await flushPromises();
            const red = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
                (s) => s.getAttribute('aria-label') === 'Repair red',
            )!;
            red.click();
            await flushPromises();
            expect(emitted(preserved)).toEqual([]);
        });

        it('focuses the custom row when the palette is empty', async () => {
            mountPicker({ palette: [] });
            await open();
            expect(document.querySelector('[role="listbox"]')).toBeNull();
            expect(document.activeElement).toBe(disclosure());
        });
    });

    describe('the custom row', () => {
        it('is closed for a palette colour and opens from the disclosure', async () => {
            mountPicker({ modelValue: '#2A9D8F' });
            await open();
            expect(disclosure().getAttribute('aria-expanded')).toBe('false');
            expect(hexInput()).toBeNull();
            disclosure().click();
            await flushPromises();
            expect(disclosure().getAttribute('aria-expanded')).toBe('true');
            expect(hexInput().getAttribute('aria-label')).toBe('Custom colour');
        });

        it('shows a stored colour outside the palette as chosen, through the custom row', async () => {
            const wrapper = mountPicker({ modelValue: '#123456' });
            expect(wrapper.text()).toContain('#123456');
            await open();
            expect(selectedSwatches()).toEqual([]);
            expect(disclosure().getAttribute('aria-expanded')).toBe('true');
            expect(hexInput().value).toBe('#123456');
        });

        it('commits a hex on Enter, in its normal form, and closes', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            await open();
            disclosure().click();
            await flushPromises();
            await type(hexInput(), 'abc');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            key(hexInput(), 'Enter');
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toEqual([['#AABBCC']]);
            expect(panel()).toBeNull();
        });

        it('rejects a hex it cannot read, without committing it', async () => {
            const wrapper = mountPicker({ modelValue: '#2A9D8F' });
            await open();
            disclosure().click();
            await flushPromises();
            await type(hexInput(), '#GGGGGG');
            key(hexInput(), 'Enter');
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(hexInput().getAttribute('aria-invalid')).toBe('true');
            expect(panel()).not.toBeNull();
        });

        it('keeps the draft while the panel is open, however focus moves', async () => {
            const wrapper = mountPicker({ modelValue: '#2A9D8F' });
            await open();
            disclosure().click();
            await flushPromises();
            await type(hexInput(), '#ff0000');
            // A click on blank space in the panel blurs the field with no related target, and so
            // does a button in a browser that does not focus buttons on click.
            await blur(hexInput(), null);
            await blur(hexInput(), document.body);
            await blur(hexInput(), disclosure());
            expect(panel()).not.toBeNull();
            expect(hexInput().value).toBe('#ff0000');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('drops the draft when the panel closes without Enter, and reopens on the held colour', async () => {
            const wrapper = mountPicker({ modelValue: '#2A9D8F' });
            await open();
            disclosure().click();
            await flushPromises();
            await type(hexInput(), '#ff0000');
            key(hexInput(), 'Escape');
            await flushPromises();
            expect(panel()).toBeNull();

            await open();
            disclosure().click();
            await flushPromises();
            expect(hexInput().value).toBe('#2A9D8F');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('does not commit typed text when Escape dismisses the panel', async () => {
            const wrapper = mountPicker({ modelValue: '#2A9D8F' });
            await open();
            disclosure().click();
            await flushPromises();
            const field = hexInput();
            let blurred = false;
            field.addEventListener('blur', () => (blurred = true));
            field.focus();
            await type(field, '#ff0000');
            key(field, 'Escape');
            await flushPromises();
            // The blur is what once committed the draft. If it never arrives the test would pass
            // for nothing, so its arrival is asserted.
            await vi.waitFor(() => expect(blurred).toBe(true));
            expect(panel()).toBeNull();
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(document.activeElement).toBe(trigger());
        });

        it('emits once on Enter, though the unmounting input blurs before the model updates', async () => {
            // Not wired back: the prop stays as it was, as it does until the parent re-renders.
            const wrapper = mount(ColourPicker, {
                props: { modelValue: '' },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await open();
            disclosure().click();
            await flushPromises();
            const field = hexInput();
            await type(field, '#ff0000');
            key(field, 'Enter');
            await flushPromises();
            await blur(field, document.body);
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toEqual([['#FF0000']]);
        });
    });

    describe('the keyboard', () => {
        it('holds the whole grid as one tab stop, and no swatch takes focus', async () => {
            mountPicker({ modelValue: '#2A9D8F' });
            await open();
            const stops = [...listbox().querySelectorAll<HTMLElement>('*')].filter(
                (el) => el.tabIndex >= 0,
            );
            expect(stops).toEqual([]);
            expect(listbox().tabIndex).toBe(0);
        });

        it('puts focus on the listbox when the panel opens, active cell on the chosen colour', async () => {
            mountPicker({ modelValue: '#2A9D8F' });
            await open();
            expect(document.activeElement).toBe(listbox());
            expect(listbox().getAttribute('aria-activedescendant')).toBe(swatch('#2A9D8F').id);
        });

        it('starts on the first swatch when nothing in the palette is chosen', async () => {
            mountPicker({ modelValue: '' });
            await open();
            expect(listbox().getAttribute('aria-activedescendant')).toBe(swatches()[0]!.id);
        });

        it('walks the grid by one swatch and by one row, picking nothing', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            await open();
            const active = () => listbox().getAttribute('aria-activedescendant');
            key(listbox(), 'ArrowRight');
            await flushPromises();
            expect(active()).toBe(swatches()[1]!.id);
            key(listbox(), 'ArrowDown');
            await flushPromises();
            expect(active()).toBe(swatches()[11]!.id);
            key(listbox(), 'ArrowLeft');
            key(listbox(), 'ArrowUp');
            await flushPromises();
            expect(active()).toBe(swatches()[0]!.id);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('stops at the ends of the grid, and Home and End jump to them', async () => {
            mountPicker({ modelValue: '' });
            await open();
            const active = () => listbox().getAttribute('aria-activedescendant');
            key(listbox(), 'ArrowLeft');
            key(listbox(), 'ArrowUp');
            await flushPromises();
            expect(active()).toBe(swatches()[0]!.id);
            key(listbox(), 'End');
            await flushPromises();
            expect(active()).toBe(swatches()[PALETTE.length - 1]!.id);
            key(listbox(), 'ArrowDown');
            key(listbox(), 'ArrowRight');
            await flushPromises();
            expect(active()).toBe(swatches()[PALETTE.length - 1]!.id);
            key(listbox(), 'Home');
            await flushPromises();
            expect(active()).toBe(swatches()[0]!.id);
        });

        it('picks the active swatch on Enter, and on Space', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            await open();
            key(listbox(), 'ArrowRight');
            key(listbox(), 'Enter');
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toEqual([[PALETTE[1]]]);

            await open();
            key(listbox(), 'End');
            key(listbox(), ' ');
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([PALETTE.at(-1)]);
        });

        it('closes on Escape and gives the focus back to the trigger', async () => {
            mountPicker({ modelValue: '#2A9D8F' });
            await open();
            key(listbox(), 'Escape');
            await flushPromises();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
        });
    });
});

describe('ColourPicker, a required field and a labelled swatch', () => {
    const workshop = [
        { value: '#0D4F4F', label: 'Frame teal' },
        { value: '#C0392B', label: 'Repair red' },
        { value: '#F1C40F' },
    ];
    const panelButtons = () => [
        ...document.querySelectorAll<HTMLButtonElement>('[data-slot="popover-panel"] button'),
    ];
    const valueText = () => trigger().textContent!.replace(/\s+/g, ' ').trim();
    const description = () =>
        trigger()
            .getAttribute('aria-describedby')!
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent?.trim())
            .join(' | ');

    it('offers no "No colour" entry when it is required', async () => {
        mountPicker({ modelValue: '#0D4F4F', required: true });
        await open();
        expect(panelButtons().some((b) => b.textContent?.includes('No colour'))).toBe(false);
        expect(panelButtons().some((b) => b.hasAttribute('aria-pressed'))).toBe(false);
    });

    it('offers the entry again once it is not required', async () => {
        mountPicker({ modelValue: '#0D4F4F' });
        await open();
        expect(panelButtons().some((b) => b.textContent?.includes('No colour'))).toBe(true);
    });

    it('hides the entry when the field it sits in is required, whatever its own prop', async () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(FormField, { label: 'Frame colour', required: true }, () =>
                        h(ColourPicker, { modelValue: '#0D4F4F', required: false }),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await open();
        expect(panelButtons().some((b) => b.textContent?.includes('No colour'))).toBe(false);
    });

    it("trims a label in the swatch's name as in the field", async () => {
        mountPicker({
            modelValue: '#0D4F4F',
            palette: [{ value: '#0D4F4F', label: '  Frame teal  ' }],
        });
        expect(valueText()).toBe('Frame teal · #0D4F4F');
        await open();
        const option = document.querySelector('[role="option"]');
        expect(option?.getAttribute('aria-label')).toBe('Frame teal');
    });

    it('leaves no other way to empty a required field: an empty hex is refused', async () => {
        const wrapper = mountPicker({ modelValue: '#0D4F4F', required: true });
        await open();
        disclosure().click();
        await flushPromises();
        await type(hexInput(), '');
        key(hexInput(), 'Enter');
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(hexInput().getAttribute('aria-invalid')).toBe('true');
    });

    it('still shows an empty value the caller sets as no colour', () => {
        mountPicker({ modelValue: '', required: true });
        expect(valueText()).toBe('No colour');
    });

    it("shows a labelled swatch's label first and its hex after it, muted", () => {
        mountPicker({ modelValue: '#0d4f4f', palette: workshop, label: 'Frame colour' });
        expect(valueText()).toBe('Frame teal · #0D4F4F');
        const hex = document.getElementById(trigger().getAttribute('aria-describedby')!)!;
        expect(hex.textContent).toBe('#0D4F4F');
        expect(hex.parentElement!.parentElement!.textContent).toBe('Frame teal · #0D4F4F');
        expect(hex.parentElement!.className).toBe('text-muted-foreground');
        expect(hex.previousElementSibling!.getAttribute('aria-hidden')).toBe('true');
    });

    it('names the trigger, and so the panel, by the label, and describes it by the hex alone', async () => {
        mountPicker({ modelValue: '#C0392B', palette: workshop, label: 'Frame colour' });
        expect(trigger().getAttribute('aria-label')).toBe(
            'Choose a colour, Frame colour, Repair red',
        );
        expect(description()).toBe('#C0392B');
        await open();
        const named = document.getElementById(panel()!.getAttribute('aria-labelledby')!);
        expect(named).toBe(trigger());
    });

    it('names the trigger by the label without a field label too', () => {
        mountPicker({ modelValue: '#C0392B', palette: workshop });
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Repair red');
    });

    it('stays as it was for a swatch without a label, a custom colour and no colour', async () => {
        const wrapper = mountPicker({
            modelValue: '#F1C40F',
            palette: workshop,
            label: 'Frame colour',
        });
        expect(valueText()).toBe('#F1C40F');
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        await wrapper.setProps({ modelValue: '#123456' });
        expect(valueText()).toBe('#123456');
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        await wrapper.setProps({ modelValue: '' });
        expect(valueText()).toBe('No colour');
        expect(description()).toBe('No colour');
    });

    it('follows the value from one labelled swatch to the next', async () => {
        const wrapper = mountPicker({ modelValue: '#0D4F4F', palette: workshop });
        await open();
        swatch('Repair red').click();
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toEqual([['#C0392B']]);
        expect(valueText()).toBe('Repair red · #C0392B');
    });

    it('spells the hex after the label as hexCase says', () => {
        mountPicker({ modelValue: '#0D4F4F', palette: workshop, hexCase: 'lower' });
        expect(valueText()).toBe('Frame teal · #0d4f4f');
    });
});

describe('ColourPicker, mixing a colour', () => {
    const well = () =>
        document.querySelector<HTMLInputElement>('[data-slot="popover-panel"] input[type="color"]');
    const hexField = () =>
        document.querySelector<HTMLInputElement>('[data-slot="popover-panel"] input[type="text"]')!;

    async function openCustom(props: Record<string, unknown> = {}) {
        const wrapper = mountPicker({ mixable: true, ...props });
        await open();
        if (!hexField()) {
            disclosure().click();
            await flushPromises();
        }
        return wrapper;
    }

    it('puts the system picker where the dot sits, named by the contract', async () => {
        await openCustom();
        const input = well()!;
        expect(input.type).toBe('color');
        expect(input.getAttribute('aria-label')).toBe('Mix your own');
        const box = input.parentElement!;
        expect(box.className).toContain('size-5');
        expect(box.className).toContain('ring-1');
        expect(box.className).toContain('ring-foreground/15');
        // The ring is the keyboard's: a press that opens the system picker draws none.
        expect(box.className).toContain('has-[input:focus-visible]:ring-offset-2');
        expect(box.className).not.toContain('focus-within:');
        // The well comes before the hex field, in the same row.
        expect(box.parentElement).toBe(hexField().parentElement);
        expect(
            box.compareDocumentPosition(hexField()) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it('writes the hex field while mixing, and emits once when the mix is done', async () => {
        const wrapper = await openCustom();
        await type(well()!, '#1f6f78');
        expect(hexField().value).toBe('#1F6F78');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        well()!.dispatchEvent(new Event('change', { bubbles: true }));
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toEqual([['#1F6F78']]);
    });

    it('sets the well from a typed hex', async () => {
        await openCustom();
        await type(hexField(), '#2a2a2a');
        expect(well()!.value).toBe('#2a2a2a');
    });

    it('stays open when focus leaves for the system picker, and closes when it moves outside', async () => {
        await openCustom();
        well()!.focus();
        // A system picker takes the window's focus: the page sees a focusout to nothing and a
        // window blur, and neither a pointer press nor a focusin outside, which is what dismisses.
        well()!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
        window.dispatchEvent(new FocusEvent('blur'));
        await flushPromises();
        expect(panel()).not.toBeNull();
        const outside = document.body.appendChild(document.createElement('button'));
        outside.focus();
        await flushPromises();
        expect(panel()).toBeNull();
    });

    it('holds a colour that is not black while the field is empty, so black can be mixed', async () => {
        const wrapper = await openCustom();
        expect(hexField().value).toBe('');
        expect(well()!.value).not.toBe('#000000');
        await type(well()!, '#000000');
        well()!.dispatchEvent(new Event('change', { bubbles: true }));
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toEqual([['#000000']]);
    });

    it('draws no well without mixable', async () => {
        mountPicker({ modelValue: '#123456' });
        await open();
        expect(well()).toBeNull();
        expect(hexField()).not.toBeNull();
    });

    it('commits nothing on an Enter an input method composes with', async () => {
        const wrapper = await openCustom();
        await type(hexField(), '#2a2a2a');
        hexField().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
        );
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(panel()).not.toBeNull();
    });
});

describe('ColourPicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const props: Partial<InstanceType<typeof ColourPicker>['$props']> = {
            // @ts-expect-error — the trigger writes its own `type`, `button`
            type: 'submit',
        };
        expect(props).toBeTruthy();
    });
});

describe('ColourPicker link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof ColourPicker>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});

/**
 * Issue 187: the picker inside a container of the application's own that closes on a `document`
 * keydown and skips a cancelled key. Opening moves the focus into the panel, and the first Escape
 * there closes the panel alone (`PopoverPanel`'s claim, issue 178).
 */
describe('ColourPicker over a container that closes on a document Escape', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    it('closes only the panel, with the focus back on the trigger', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        mountPicker();
        await open();
        await new Promise((resolve) => setTimeout(resolve, 20));
        const focused = document.activeElement as HTMLElement;
        expect(panel()?.contains(focused)).toBe(true);

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        focused.dispatchEvent(event);
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });
});

describe('ColourPicker, the required marker', () => {
    // Fails if: a field that draws its own label marks it differently from a `FormField` beside it.
    it("draws the FormField's own required marker", () => {
        const MARKER = '[data-slot="form-field-required"]';
        const own = mount(ColourPicker, {
            props: { modelValue: '', label: 'Colour', required: true },
        });
        const field = mount(barrel.FormField, {
            props: { label: 'Colour', required: true },
            slots: { default: '<input />' },
        });
        expect(own.get(`label ${MARKER}`).element.outerHTML).toBe(
            field.get(MARKER).element.outerHTML,
        );
        own.unmount();
        field.unmount();
    });
});
