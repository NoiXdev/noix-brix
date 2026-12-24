import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type Component } from 'vue';
import Dialog from './Dialog.vue';
import Button from '../button/Button.vue';
import DatePicker from '../date-picker/DatePicker.vue';
import PopoverPanel from '../popover-panel/PopoverPanel.vue';
import ResultWindow from '../result-window/ResultWindow.vue';
import SearchSelect from '../search-select/SearchSelect.vue';
import Select from '../select/Select.vue';
import SelectContent from '../select/SelectContent.vue';
import SelectItem from '../select/SelectItem.vue';
import SelectTrigger from '../select/SelectTrigger.vue';
import SelectValue from '../select/SelectValue.vue';

/**
 * Issue 212: a press on the scrim while a picker inside the dialog holds its list or panel open.
 * The topmost layer takes the outside press alone: the picker closes and the dialog, and what was
 * typed in it, stays. A second press on the scrim then closes the dialog.
 */

const mounted: VueWrapper[] = [];
const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const byId = (id: string) => document.getElementById(id) as HTMLElement;
const scrim = () => document.querySelector('[data-testid="dialog-overlay"]') as HTMLElement;

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** A mouse press on the scrim: the pointer goes down and the click follows. */
async function pressScrim(): Promise<void> {
    scrim().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    scrim().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    scrim().dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    scrim().dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }));
    scrim().dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }));
    await flushPromises();
    await wait();
}

/** A touch press on the scrim: the engine hears the press on the click after the finger lifts. */
async function touchScrim(): Promise<void> {
    const at = scrim();
    const init = { bubbles: true, button: 0, pointerId: 7, pointerType: 'touch' };
    at.dispatchEvent(new PointerEvent('pointerdown', init));
    at.dispatchEvent(new PointerEvent('pointerup', init));
    at.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }));
    await flushPromises();
    await wait();
}

/** An open dialog holding a text field with typed text and `picker`. */
async function openDialog(picker: () => unknown, props: Record<string, unknown> = {}) {
    const open = ref(true);
    const closes: boolean[] = [];
    const host = defineComponent({
        setup: () => () =>
            h(
                Dialog,
                {
                    title: 'Repair job',
                    open: open.value,
                    'onUpdate:open': (value: boolean) => {
                        closes.push(value);
                        open.value = value;
                    },
                    ...props,
                },
                () => [h('input', { id: 'note', value: 'Rear hub creaks' }), picker()],
            ),
    });
    mounted.push(mount(host, { attachTo: document.body }));
    await flushPromises();
    await wait();
    return { open, closes };
}

const parts = [
    { value: 'chain', label: 'Chain' },
    { value: 'tube', label: 'Inner tube' },
];

function searchSelect() {
    return h(SearchSelect as Component, { options: parts, modelValue: null, label: 'Part' });
}

function popover() {
    return h(PopoverPanel as Component, null, {
        trigger: () => h(Button, { id: 'sizes' }, () => 'Wheel sizes'),
        panel: () => h('p', { id: 'sizes-panel' }, '26, 28 and 29 inch wheels.'),
    });
}

function select() {
    return h(Select as Component, { defaultValue: '28' }, () => [
        h(SelectTrigger as Component, { id: 'size', 'aria-label': 'Wheel size' }, () =>
            h(SelectValue as Component),
        ),
        h(SelectContent as Component, null, () => [
            h(SelectItem as Component, { value: '26' }, () => '26 inch'),
            h(SelectItem as Component, { value: '28' }, () => '28 inch'),
        ]),
    ]);
}

function datePicker() {
    return h(DatePicker as Component, { modelValue: '', 'aria-label': 'Due' });
}

const listOpen = () => document.querySelector('[data-testid="search-select-trigger"]');

describe('a press on the scrim while a picker inside the dialog is open', () => {
    it('closes a search select list alone, and a second press closes the dialog', async () => {
        const { open, closes } = await openDialog(searchSelect);
        (listOpen() as HTMLElement).click();
        await flushPromises();
        await wait();
        expect(listOpen()?.getAttribute('aria-expanded')).toBe('true');

        await pressScrim();
        expect(listOpen()?.getAttribute('aria-expanded')).toBe('false');
        expect(open.value).toBe(true);
        expect(closes).toEqual([]);
        expect((byId('note') as HTMLInputElement).value).toBe('Rear hub creaks');

        await pressScrim();
        expect(closes).toEqual([false]);
        expect(open.value).toBe(false);
    });

    it('closes a popover panel alone, and a second press closes the dialog', async () => {
        const { open, closes } = await openDialog(popover);
        byId('sizes').click();
        await flushPromises();
        await wait();
        expect(document.getElementById('sizes-panel')).not.toBeNull();

        await pressScrim();
        await wait(50);
        expect(byId('sizes').getAttribute('aria-expanded')).toBe('false');
        expect(open.value).toBe(true);
        expect(closes).toEqual([]);

        await pressScrim();
        expect(closes).toEqual([false]);
    });

    it('closes a select list alone, and a second press closes the dialog', async () => {
        const { open, closes } = await openDialog(select);
        const trigger = byId('size');
        trigger.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        await wait();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');

        await pressScrim();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(open.value).toBe(true);
        expect(closes).toEqual([]);

        await pressScrim();
        expect(closes).toEqual([false]);
    });

    it('closes a date picker calendar alone, and a second press closes the dialog', async () => {
        const { open, closes } = await openDialog(datePicker);
        const button = document.querySelector('[data-testid="date-field-open"]') as HTMLElement;
        button.click();
        await flushPromises();
        await wait();
        expect(button.getAttribute('aria-expanded')).toBe('true');

        await pressScrim();
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(open.value).toBe(true);
        expect(closes).toEqual([]);

        await pressScrim();
        expect(closes).toEqual([false]);
    });

    it('closes a popover panel alone on a touch press, and a second one closes the dialog', async () => {
        const { open, closes } = await openDialog(popover);
        byId('sizes').click();
        await flushPromises();
        await wait();
        expect(byId('sizes').getAttribute('aria-expanded')).toBe('true');

        await touchScrim();
        await wait(50);
        expect(byId('sizes').getAttribute('aria-expanded')).toBe('false');
        expect(open.value).toBe(true);
        expect(closes).toEqual([]);

        await touchScrim();
        expect(closes).toEqual([false]);
    });

    // The consumer's own outside listener runs first; its veto is not overridden by the close the
    // surface would ask for once the press is over.
    it("keeps a consumer's veto, though a combobox stays expanded through the press", async () => {
        const { open, closes } = await openDialog(
            () => h('input', { role: 'combobox', 'aria-expanded': 'true', 'aria-label': 'Rim' }),
            { onInteractOutside: (event: Event) => event.preventDefault() },
        );
        await pressScrim();
        await wait(50);
        expect(open.value).toBe(true);
        expect(closes).toEqual([]);
    });

    it('still closes the dialog on the first press when no picker is open', async () => {
        const { closes } = await openDialog(searchSelect);
        await pressScrim();
        expect(closes).toEqual([false]);
    });

    it('keeps a persistent dialog open on both presses', async () => {
        const { open, closes } = await openDialog(popover, { persistent: true });
        byId('sizes').click();
        await flushPromises();
        await wait();
        await pressScrim();
        await pressScrim();
        expect(open.value).toBe(true);
        expect(closes).toEqual([]);
    });

    it('ignores a disclosure that is open in the panel, which is no layer', async () => {
        const { closes } = await openDialog(() =>
            h('button', { type: 'button', 'aria-expanded': 'true' }, 'Notes'),
        );
        await pressScrim();
        expect(closes).toEqual([false]);
    });

    // A command window's field is a combobox whose results are the window's own content, and stays
    // expanded through the press: nothing takes it, so the first press closes the window.
    it('closes a command window on the first press, though its field says it is expanded', async () => {
        const wrapper = mount(ResultWindow as Component, {
            props: {
                open: true,
                query: '',
                sections: [
                    {
                        key: 'jobs',
                        heading: 'Jobs',
                        rows: [{ id: 'j1', label: 'Wheel truing', opens: '/jobs/1' }],
                    },
                ],
            },
            attachTo: document.body,
        });
        mounted.push(wrapper as unknown as VueWrapper);
        await flushPromises();
        await wait();
        const field = document.querySelector('[role="combobox"]') as HTMLElement;
        expect(field.getAttribute('aria-expanded')).toBe('true');

        await pressScrim();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
    });
});
