import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, watch, type PropType } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import Input from '../input/Input.vue';
import RepeatableRows from './RepeatableRows.vue';
import { rowsStack } from './repeatableRowsClasses';
import type { RepeatableRowsColumn, RepeatableRowsField, RowErrors } from './types';

interface Part {
    name: string;
    qty: string;
}

const COLUMNS: RepeatableRowsColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'qty', label: 'Quantity', width: '6rem' },
];
const PARTS: Part[] = [
    { name: 'Brake pads', qty: '2' },
    { name: 'Chain', qty: '1' },
    { name: 'Inner tube', qty: '3' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const emitted: Part[][] = [];

const Host = defineComponent({
    props: {
        start: { type: Array as PropType<Part[]>, default: () => PARTS },
        rowsProps: { type: Object, default: () => ({}) },
    },
    setup(props) {
        const value = ref(props.start.slice());
        return () =>
            h(
                RepeatableRows<Part>,
                {
                    modelValue: value.value,
                    columns: COLUMNS,
                    create: () => ({ name: '', qty: '' }),
                    rowLabel: (row: Part) => row.name,
                    isEmpty: (row: Part) => row.name === '' && row.qty === '',
                    ...props.rowsProps,
                    'onUpdate:modelValue': (next: Part[]) => {
                        emitted.push(next);
                        value.value = next;
                    },
                },
                {
                    row: ({
                        row,
                        update,
                        field,
                    }: {
                        row: Part;
                        update: (next: Part) => void;
                        field: (key: string) => Record<string, string>;
                    }) => [
                        h(Input, {
                            ...field('name'),
                            modelValue: row.name,
                            'onUpdate:modelValue': (name: string | number) =>
                                update({ ...row, name: String(name) }),
                        }),
                        h(Input, {
                            ...field('qty'),
                            modelValue: row.qty,
                            'onUpdate:modelValue': (qty: string | number) =>
                                update({ ...row, qty: String(qty) }),
                        }),
                    ],
                },
            );
    },
});

async function make(rowsProps: Record<string, unknown> = {}, start = PARTS) {
    emitted.length = 0;
    const wrapper = mount(Host, { props: { rowsProps, start }, attachTo: document.body });
    mounted.push(wrapper);
    await wait();
    return wrapper;
}

const byName = (name: string) => {
    const found =
        document.querySelector<HTMLElement>(`[aria-label="${name}"]`) ??
        [...document.querySelectorAll<HTMLElement>('button')].find(
            (button) => button.textContent?.trim() === name,
        );
    if (!found) throw new Error(`nothing named ${name}`);
    return found;
};
const live = () =>
    (document.querySelector('[data-slot="repeatable-rows-live"]')?.textContent ?? '')
        .replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="repeatable-rows-row"]')];

async function press(target: Element, key: string): Promise<KeyboardEvent> {
    const down = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(down);
    target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
    return down;
}
/** Holds a key down past the repeat delay: a keydown, a repeated one, then the keyup. */
async function hold(target: Element, key: string): Promise<void> {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
    const again = document.activeElement ?? target;
    again.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, repeat: true }),
    );
    again.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
}
type RowApi = {
    row: Part;
    update: (next: Part) => void;
    field: (key: string) => Record<string, string>;
};
async function click(target: Element): Promise<void> {
    (target as HTMLElement).click();
    await flushPromises();
    await wait();
}
async function type(target: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
    target.value = text;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
    await wait();
}

describe('RepeatableRows', () => {
    it('draws a group of rows under one grid, with hidden headings', async () => {
        await make();
        const root = document.querySelector<HTMLElement>('[data-slot="repeatable-rows"]')!;
        expect(root.getAttribute('role')).toBe('group');
        const head = document.querySelector<HTMLElement>('[data-slot="repeatable-rows-head"]')!;
        expect(head.getAttribute('aria-hidden')).toBe('true');
        expect(head.textContent).toBe('PartQuantity');
        expect(head.style.gridTemplateColumns).toBe(
            'minmax(0,1fr) 6rem var(--brix-rows-remove, 2rem)',
        );
        expect(rows()).toHaveLength(3);
        expect(rows()[1]!.getAttribute('role')).toBe('group');
        expect(rows()[1]!.getAttribute('aria-label')).toBe('Row 2 of 3');
        expect(rows()[1]!.style.gridTemplateColumns).toBe(
            'minmax(0,1fr) 6rem var(--brix-rows-remove, 2rem)',
        );
        expect(byName('Part, row 2')).toBeInstanceOf(HTMLInputElement);
    });

    it('takes the name of the field it is in', async () => {
        await make({ 'aria-labelledby': 'parts-label' });
        expect(
            document
                .querySelector('[data-slot="repeatable-rows"]')!
                .getAttribute('aria-labelledby'),
        ).toBe('parts-label');
    });

    it('adds a row, focuses its first control and says so', async () => {
        await make();
        await click(byName('Add a row'));
        expect(rows()).toHaveLength(4);
        expect(document.activeElement).toBe(byName('Part, row 4'));
        expect(live()).toBe('Row 4 added');
        // An empty row stays on screen and out of the value.
        expect(emitted.at(-1)).toEqual(PARTS);
        await type(byName('Part, row 4') as HTMLInputElement, 'Cable');
        expect(emitted.at(-1)).toEqual([...PARTS, { name: 'Cable', qty: '' }]);
    });

    it('keeps an empty row in the value with keepEmpty', async () => {
        await make({ keepEmpty: true });
        await click(byName('Add a row'));
        expect(emitted.at(-1)).toEqual([...PARTS, { name: '', qty: '' }]);
    });

    it('removes a row, names it, and moves the focus to the row that took its place', async () => {
        await make();
        await click(byName('Remove row 2: Chain'));
        expect(emitted.at(-1)).toEqual([PARTS[0], PARTS[2]]);
        expect(live()).toBe('Row 2 removed: Chain');
        expect(document.activeElement).toBe(byName('Remove row 2: Inner tube'));
        await click(byName('Remove row 2: Inner tube'));
        // No row below: the row above.
        expect(document.activeElement).toBe(byName('Remove row 1: Brake pads'));
        await click(byName('Remove row 1: Brake pads'));
        // No row at all: the add button, inside the empty state.
        expect(document.activeElement).toBe(byName('Add a row'));
        const empty = document.querySelector('[data-slot="repeatable-rows-empty"]')!;
        expect(empty.textContent).toContain('No rows yet.');
        expect(empty.contains(byName('Add a row'))).toBe(true);
        expect(document.querySelector('[data-slot="repeatable-rows-head"]')).toBeNull();
    });

    it('holds the fewest and the most, and counts them', async () => {
        await make({ min: 3, max: 4 });
        const removes = [
            ...document.querySelectorAll<HTMLButtonElement>(
                '[data-slot="repeatable-rows-remove"] button',
            ),
        ];
        expect(removes.every((button) => button.disabled)).toBe(true);
        expect(document.querySelector('[data-slot="repeatable-rows-count"]')!.textContent).toBe(
            '3 of 4 (at least 3)',
        );
        await click(byName('Add a row'));
        expect((byName('Add a row') as HTMLButtonElement).disabled).toBe(true);
        expect(document.querySelector('[data-slot="repeatable-rows-count"]')!.textContent).toBe(
            '4 of 4 (at least 3)',
        );
    });

    it('wires a field message and a row message to the controls', async () => {
        const validate = (list: Part[]): (RowErrors | undefined)[] =>
            list.map((_row, index) =>
                index === 1
                    ? {
                          row: 'Check this part.',
                          fields: { qty: 'Use a whole number.', name: true },
                      }
                    : undefined,
            );
        await make({ validate }, [PARTS[0]!, { name: 'Chain', qty: 'one' }]);
        const qty = byName('Quantity, row 2');
        expect(qty.getAttribute('aria-invalid')).toBe('true');
        const described = qty.getAttribute('aria-describedby')!.split(' ');
        const texts = described.map((id) => document.getElementById(id)!.textContent);
        expect(texts).toEqual(['Use a whole number.', 'Check this part.']);
        const name = byName('Part, row 2');
        expect(name.getAttribute('aria-invalid')).toBe('true');
        expect(
            name
                .getAttribute('aria-describedby')!
                .split(' ')
                .map((id) => document.getElementById(id)!.textContent),
        ).toEqual(['Check this part.']);
        expect(byName('Part, row 1').hasAttribute('aria-invalid')).toBe(false);
        expect(document.querySelectorAll('[data-slot="repeatable-rows-field-error"]')).toHaveLength(
            1,
        );
    });

    it('re-seeds its rows from a value it did not emit, and not from its own', async () => {
        const wrapper = mount(RepeatableRows<Part>, {
            props: {
                modelValue: PARTS,
                columns: COLUMNS,
                create: () => ({ name: '', qty: '' }),
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await wait();
        await click(byName('Add a row'));
        const own = wrapper.emitted('update:modelValue')!.at(-1)![0] as Part[];
        await wrapper.setProps({ modelValue: own });
        // Its own value back: the empty draft row stays.
        expect(rows()).toHaveLength(4);
        await wrapper.setProps({ modelValue: [PARTS[0]!] });
        expect(rows()).toHaveLength(1);
    });

    it('moves a row with its handle', async () => {
        await make({ reorder: true });
        const handle = byName('Reorder row 3: Inner tube');
        expect(rows()[0]!.style.gridTemplateColumns).toBe(
            'var(--brix-rows-handle, 1.5rem) minmax(0,1fr) 6rem var(--brix-rows-remove, 2rem)',
        );
        handle.focus();
        await press(handle, ' ');
        expect(live()).toBe('Inner tube picked up, position 3 of 3.');
        await press(document.activeElement!, 'ArrowUp');
        expect(document.activeElement!.getAttribute('aria-label')).toBe(
            'Reorder row 2: Inner tube',
        );
        expect(emitted).toHaveLength(0);
        await press(document.activeElement!, ' ');
        expect(emitted.at(-1)!.map((part) => part.name)).toEqual([
            'Brake pads',
            'Inner tube',
            'Chain',
        ]);
        expect(live()).toBe('Inner tube dropped at position 2 of 3.');
    });

    it('puts a row back on Escape and consumes it', async () => {
        await make({ reorder: true });
        const handle = byName('Reorder row 1: Brake pads');
        handle.focus();
        await press(handle, ' ');
        await press(document.activeElement!, 'ArrowDown');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(emitted).toHaveLength(0);
        expect(byName('Reorder row 1: Brake pads')).toBe(document.activeElement);
    });

    it('switches to a text view, keeps unreadable text and locks the rows view', async () => {
        const parse = (text: string) =>
            text.includes('!')
                ? { error: 'Line 1 cannot be read.' }
                : {
                      rows: text
                          .split('\n')
                          .filter(Boolean)
                          .map((line) => ({ name: line, qty: '1' })),
                  };
        const format = (list: Part[]) => list.map((part) => part.name).join('\n');
        await make({ parse, format, label: 'Parts' });
        const view = document.querySelector('[data-slot="repeatable-rows-view"]')!;
        expect(view.querySelector('[role="radiogroup"]')!.getAttribute('aria-label')).toBe(
            'Edit Parts as',
        );
        const [rowsOption, textOption] = [...view.querySelectorAll<HTMLElement>('[role="radio"]')];
        await click(textOption!);
        const text = byName('Parts as text') as HTMLTextAreaElement;
        expect(text.value).toBe('Brake pads\nChain\nInner tube');
        expect(text.className).toContain('font-mono');
        await type(text, 'Saddle\nBell');
        expect(emitted.at(-1)).toEqual([
            { name: 'Saddle', qty: '1' },
            { name: 'Bell', qty: '1' },
        ]);
        await type(text, 'Saddle!');
        expect(text.getAttribute('aria-invalid')).toBe('true');
        const error = document.querySelector('[data-slot="repeatable-rows-text"] [role="alert"]')!;
        expect(error.textContent).toBe('Line 1 cannot be read.');
        expect(text.value).toBe('Saddle!');
        expect((rowsOption as HTMLButtonElement).disabled).toBe(true);
        await type(text, 'Saddle');
        await click(rowsOption!);
        expect(rows()).toHaveLength(1);
        expect((byName('Part, row 1') as HTMLInputElement).value).toBe('Saddle');
    });

    it('draws no view switch without both parse and format', async () => {
        await make({ parse: () => ({ rows: [] }) });
        expect(document.querySelector('[data-slot="repeatable-rows-view"]')).toBeNull();
    });

    it('keeps every key through a parent that echoes a copy', async () => {
        const value = ref(PARTS.slice());
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        RepeatableRows<Part>,
                        {
                            modelValue: value.value,
                            columns: COLUMNS,
                            create: () => ({ name: '', qty: '' }),
                            isEmpty: (row: Part) => row.name === '' && row.qty === '',
                            'onUpdate:modelValue': (next: Part[]) => {
                                value.value = next.map((row) => ({ ...row }));
                            },
                        },
                        {
                            row: ({ row, update, field }: RowApi) =>
                                h(Input, {
                                    ...field('name'),
                                    modelValue: row.name,
                                    'onUpdate:modelValue': (name: string | number) =>
                                        update({ ...row, name: String(name) }),
                                }),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        const keys = () => rows().map((row) => row.dataset.row);
        const before = keys();
        const chain = byName('Part, row 2') as HTMLInputElement;
        chain.focus();
        await type(chain, 'Chain, 11-speed');
        expect(keys()).toEqual(before);
        expect(document.activeElement).toBe(chain);
        await click(byName('Add a row'));
        // The empty row is not in the value, and it stays on screen with the focus in it.
        expect(rows()).toHaveLength(4);
        expect(document.activeElement).toBe(byName('Part, row 4'));
        expect(value.value).toHaveLength(3);
    });

    it('draws a row the parent pushes or splices in place', async () => {
        const value = ref(PARTS.slice());
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(RepeatableRows<Part>, {
                        modelValue: value.value,
                        columns: COLUMNS,
                        create: () => ({ name: '', qty: '' }),
                        'onUpdate:modelValue': (next: Part[]) => (value.value = next),
                    }),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        const before = rows().map((row) => row.dataset.row);
        value.value.push({ name: 'Saddle', qty: '1' });
        await flushPromises();
        expect(rows()).toHaveLength(4);
        expect(
            rows()
                .slice(0, 3)
                .map((row) => row.dataset.row),
        ).toEqual(before);
        value.value.splice(0, 1);
        await flushPromises();
        expect(rows().map((row) => row.dataset.row)).toEqual([
            ...before.slice(1),
            rows()[2]!.dataset.row,
        ]);
        await click(byName('Remove row 1'));
        expect(value.value.map((part) => part.name)).toEqual(['Inner tube', 'Saddle']);
    });

    it('describes the handle with the instructions, and keeps a carry through a copied echo', async () => {
        await make({ reorder: true });
        const handle = byName('Reorder row 3: Inner tube');
        const described = document.getElementById(handle.getAttribute('aria-describedby')!)!;
        expect(described.textContent!.trim()).toBe(
            'Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels.',
        );
        handle.focus();
        await press(handle, ' ');
        await press(document.activeElement!, 'ArrowUp');
        expect(byName('Reorder row 2: Inner tube').getAttribute('aria-pressed')).toBe('true');
    });

    it('ignores a held Space and keeps a dialog open under a held Escape', async () => {
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Parts',
                            description: 'The parts of the job.',
                            'onUpdate:open': (next: boolean) => (open.value = next),
                        },
                        () => h(Host, { rowsProps: { reorder: true } }),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        emitted.length = 0;
        await flushPromises();
        await wait(20);
        const handle = byName('Reorder row 1: Brake pads');
        handle.focus();
        await hold(handle, ' ');
        expect(byName('Reorder row 1: Brake pads').getAttribute('aria-pressed')).toBe('true');
        await press(document.activeElement!, 'ArrowDown');
        await hold(document.activeElement!, 'Escape');
        expect(open.value).toBe(true);
        expect(emitted).toHaveLength(0);
        await hold(document.activeElement!, 'Enter');
        expect(byName('Reorder row 1: Brake pads').getAttribute('aria-pressed')).toBe('true');
    });

    it('moves the focus to the handle a press picks up, and ends a carry on remove', async () => {
        await make({ reorder: true });
        await click(byName('Reorder row 3: Inner tube'));
        expect(document.activeElement).toBe(byName('Reorder row 3: Inner tube'));
        await press(document.activeElement!, 'ArrowUp');
        // A remove while a row is carried takes the row it names, not the one at its index.
        await click(byName('Remove row 1: Brake pads'));
        expect(emitted.at(-1)!.map((part) => part.name)).toEqual(['Chain', 'Inner tube']);
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
    });

    it('ends a carry, and says so, when the carried row is removed by the parent', async () => {
        const value = ref(PARTS.slice());
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(RepeatableRows<Part>, {
                        modelValue: value.value,
                        columns: COLUMNS,
                        create: () => ({ name: '', qty: '' }),
                        rowLabel: (row: Part) => row.name,
                        reorder: true,
                        'onUpdate:modelValue': (next: Part[]) => (value.value = next),
                    }),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        byName('Reorder row 3: Inner tube').focus();
        await press(document.activeElement!, ' ');
        await press(document.activeElement!, 'ArrowUp');
        value.value = value.value.filter((part) => part.name !== 'Inner tube');
        await flushPromises();
        expect(rows()).toHaveLength(2);
        expect(live()).toBe('Inner tube was removed.');
    });

    it('ends a carry on an Escape from a field of the carried row, and the next is the dialog’s', async () => {
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Parts',
                            description: 'The parts of the job.',
                            'onUpdate:open': (next: boolean) => (open.value = next),
                        },
                        () => h(Host, { rowsProps: { reorder: true } }),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        emitted.length = 0;
        await flushPromises();
        await wait(20);
        byName('Reorder row 1: Brake pads').focus();
        await press(document.activeElement!, ' ');
        await press(document.activeElement!, 'ArrowDown');
        // A key sent to a field of the carried row while the handle keeps the focus.
        const escape = await press(byName('Part, row 2'), 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
        expect(live()).toBe('Cancelled. Brake pads is back at position 1 of 3.');
        expect(open.value).toBe(true);
        await press(byName('Part, row 1'), 'Escape');
        expect(open.value).toBe(false);
        expect(emitted).toHaveLength(0);
    });

    it('submits no form around it', async () => {
        const submitted: Event[] = [];
        const parse = () => ({ rows: [] });
        const format = () => '';
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        'form',
                        {
                            onSubmit: (event: Event) => {
                                event.preventDefault();
                                submitted.push(event);
                            },
                        },
                        [h(Host, { rowsProps: { reorder: true, parse, format, label: 'Parts' } })],
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        for (const button of document.querySelectorAll<HTMLButtonElement>('form button')) {
            expect(button.type).toBe('button');
        }
        await click(byName('Reorder row 1: Brake pads'));
        await click(byName('Add a row'));
        await click(byName('Remove row 4'));
        expect(submitted).toHaveLength(0);
    });

    it('names the text view by the field when it has no label of its own', async () => {
        const wrapper = mount(RepeatableRows<Part>, {
            props: {
                modelValue: PARTS,
                columns: COLUMNS,
                create: () => ({ name: '', qty: '' }),
                parse: () => ({ rows: [] }),
                format: (list: Part[]) => list.map((part) => part.name).join('\n'),
            },
            attrs: { 'aria-labelledby': 'parts-label' },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await wait();
        const group = document.querySelector(
            '[data-slot="repeatable-rows-view"] [role="radiogroup"]',
        )!;
        expect(group.getAttribute('aria-labelledby')).toBe('parts-label');
        await click(group.querySelectorAll('[role="radio"]')[1]!);
        const text = document.querySelector('[data-slot="repeatable-rows-text"] textarea')!;
        expect(text.getAttribute('aria-labelledby')).toBe('parts-label');
    });

    it('writes the text again when the parent changes the rows while it is shown', async () => {
        const format = (list: Part[]) => list.map((part) => part.name).join('\n');
        const wrapper = mount(RepeatableRows<Part>, {
            props: {
                modelValue: PARTS,
                columns: COLUMNS,
                create: () => ({ name: '', qty: '' }),
                parse: () => ({ rows: [] }),
                format,
                label: 'Parts',
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await wait();
        await click(
            document.querySelectorAll('[data-slot="repeatable-rows-view"] [role="radio"]')[1]!,
        );
        await wrapper.setProps({ modelValue: [PARTS[1]!] });
        const text = byName('Parts as text') as HTMLTextAreaElement;
        expect(text.value).toBe('Chain');
    });

    /** A parent that decides what the field holds: `answer` is the value it keeps for a change. */
    async function parent(answer: (next: Part[], was: Part[]) => Part[] | null, start = PARTS) {
        const value = ref(start.slice());
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        RepeatableRows<Part>,
                        {
                            modelValue: value.value,
                            columns: COLUMNS,
                            create: () => ({ name: '', qty: '' }),
                            rowLabel: (row: Part) => row.name,
                            isEmpty: (row: Part) => row.name === '' && row.qty === '',
                            'onUpdate:modelValue': (next: Part[]) => {
                                const kept = answer(next, value.value);
                                if (kept !== null) value.value = kept;
                            },
                        },
                        {
                            row: ({ row, update, field }: RowApi) =>
                                h(Input, {
                                    ...field('name'),
                                    modelValue: row.name,
                                    'onUpdate:modelValue': (name: string | number) =>
                                        update({ ...row, name: String(name) }),
                                }),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        return value;
    }
    const names = () =>
        [
            ...document.querySelectorAll<HTMLInputElement>(
                '[data-slot="repeatable-rows-row"] input',
            ),
        ].map((input) => input.value);

    it('shows what a parent that caps the rows keeps, at once', async () => {
        await parent((next) => next.slice(0, 2), PARTS.slice(1));
        await click(byName('Add a row'));
        await type(byName('Part, row 3') as HTMLInputElement, 'Saddle');
        expect(names()).toEqual(['Chain', 'Inner tube']);
    });

    it('shows its own value when the parent refuses a change', async () => {
        await parent(() => null, PARTS.slice(1));
        await type(byName('Part, row 1') as HTMLInputElement, 'Chain, 11-speed');
        expect(names()).toEqual(['Chain', 'Inner tube']);
        await click(byName('Add a row'));
        await type(byName('Part, row 3') as HTMLInputElement, 'Saddle');
        expect(names()).toEqual(['Chain', 'Inner tube']);
    });

    it('changes nothing for an echo equal to what it draws: keys, focus and the empty row', async () => {
        await parent((next) => next.map((row) => ({ ...row })));
        await click(byName('Add a row'));
        const keys = rows().map((row) => row.dataset.row);
        const field = byName('Part, row 2') as HTMLInputElement;
        field.focus();
        await type(field, 'Chain, 11-speed');
        expect(rows().map((row) => row.dataset.row)).toEqual(keys);
        expect(document.activeElement).toBe(field);
        expect(rows()).toHaveLength(4);
    });

    it('resets what was typed since when the parent echoes late, as a controlled field does', async () => {
        const value = await parent(() => null);
        const field = byName('Part, row 2') as HTMLInputElement;
        field.focus();
        await type(field, 'Chain, 11-speed');
        // Nothing came back yet: the field shows the parent's value.
        expect(field.value).toBe('Chain');
        value.value = value.value.map((row, at) =>
            at === 1 ? { ...row, name: 'Chain, 11-speed' } : row,
        );
        await flushPromises();
        expect((byName('Part, row 2') as HTMLInputElement).value).toBe('Chain, 11-speed');
    });

    it('keeps a key for each of two identical rows', async () => {
        await parent((next) => next, [PARTS[1]!, { ...PARTS[1]! }]);
        const [first, second] = rows().map((row) => row.dataset.row);
        await click(byName('Remove row 1: Chain'));
        expect(rows().map((row) => row.dataset.row)).toEqual([second]);
        expect(first).not.toBe(second);
    });

    it('moves the focus to the add button when a server add drops the focused empty row', async () => {
        const value = await parent((next) => next);
        await click(byName('Add a row'));
        expect(document.activeElement).toBe(byName('Part, row 4'));
        value.value = [...value.value, { name: 'Saddle', qty: '1' }];
        await flushPromises();
        await wait();
        expect(names()).toEqual(['Brake pads', 'Chain', 'Inner tube', 'Saddle']);
        expect(document.activeElement).toBe(byName('Add a row'));
    });

    it('focuses the first control a new row can take', async () => {
        const wrapper: VueWrapper = mount(RepeatableRows<Part>, {
            props: {
                modelValue: [],
                columns: COLUMNS,
                create: () => ({ name: '', qty: '' }),
                'onUpdate:modelValue': (next: Part[]) => wrapper.setProps({ modelValue: next }),
            },
            slots: {
                row: ({ field }: { field: (key: string) => RepeatableRowsField }) => [
                    h('input', { type: 'hidden', name: 'id' }),
                    h('input', { disabled: true, 'aria-label': 'Locked' }),
                    h('input', { ...field('name') }),
                ],
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await wait();
        await click(byName('Add a row'));
        expect(document.activeElement).toBe(byName('Part, row 1'));
    });
});

interface Line {
    name: string;
    qty: string;
    note?: string;
}

const STOCK = 'Only 2 in stock.';
const NOTE = 'Fitter’s note';
const lineEmitted: Line[][] = [];

/** A host whose parent value, errors and details can change after it is mounted. */
const LineHost = defineComponent({
    props: {
        start: { type: Array as PropType<Line[]>, default: () => PARTS },
        rowsProps: { type: Object, default: () => ({}) },
        details: { type: Boolean, default: false },
        noteLabel: { type: String, default: undefined },
    },
    setup(props) {
        const value = ref<Line[]>(props.start.slice());
        watch(
            () => props.start,
            (next) => (value.value = next.slice()),
        );
        type Api = {
            row: Line;
            update: (next: Line) => void;
            field: (key: string, label?: string) => RepeatableRowsField;
        };
        return () =>
            h(
                RepeatableRows<Line>,
                {
                    modelValue: value.value,
                    columns: COLUMNS,
                    create: () => ({ name: '', qty: '' }),
                    rowLabel: (row: Line) => row.name,
                    isEmpty: (row: Line) => row.name === '' && row.qty === '',
                    ...props.rowsProps,
                    'onUpdate:modelValue': (next: Line[]) => {
                        lineEmitted.push(next);
                        value.value = next;
                    },
                },
                {
                    row: ({ row, update, field }: Api) => [
                        h(Input, {
                            ...field('name'),
                            modelValue: row.name,
                            'onUpdate:modelValue': (name: string | number) =>
                                update({ ...row, name: String(name) }),
                        }),
                        h(Input, {
                            ...field('qty'),
                            modelValue: row.qty,
                            'onUpdate:modelValue': (qty: string | number) =>
                                update({ ...row, qty: String(qty) }),
                        }),
                    ],
                    ...(props.details
                        ? {
                              details: ({ row, update, field }: Api) => [
                                  h('p', { 'data-testid': 'details-text' }, row.name),
                                  h(Input, {
                                      ...field('note', props.noteLabel),
                                      modelValue: row.note ?? '',
                                      'onUpdate:modelValue': (note: string | number) =>
                                          update({ ...row, note: String(note) }),
                                  }),
                              ],
                          }
                        : {}),
                },
            );
    },
});

async function makeLines(
    rowsProps: Record<string, unknown> = {},
    options: { start?: Line[]; details?: boolean; noteLabel?: string } = {},
) {
    lineEmitted.length = 0;
    const wrapper = mount(LineHost, {
        props: { rowsProps, ...options },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await wait();
    return wrapper;
}

const textsOf = (element: HTMLElement) =>
    (element.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent?.trim());
/** A row's markup with the ids the mount gives it taken out, to compare two mounts. */
const markupOf = (row: HTMLElement) =>
    row.outerHTML.replace(/(id|for|aria-describedby|aria-labelledby|data-row)="[^"]*"/g, '$1=""');

describe('RepeatableRows: details and server errors', () => {
    it('draws a details line under the cells, with the row in its props', async () => {
        await makeLines({}, { details: true });
        const row = rows()[1]!;
        const details = row.querySelector<HTMLElement>('[data-slot="repeatable-rows-details"]')!;
        expect(details.querySelector('[data-testid="details-text"]')!.textContent).toBe('Chain');
        const cells = row.querySelector('[data-slot="repeatable-rows-cells"]')!;
        expect(cells.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING,
        );
        expect(details.style.gridColumn).toBe('1 / 3');
        expect(details.classList.contains('empty:hidden')).toBe(true);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await makeLines({ reorder: true }, { details: true });
        expect(
            rows()[0]!.querySelector<HTMLElement>('[data-slot="repeatable-rows-details"]')!.style
                .gridColumn,
        ).toBe('2 / 4');
    });

    it('draws no details element without the slot', async () => {
        await makeLines();
        expect(document.querySelector('[data-slot="repeatable-rows-details"]')).toBeNull();
        const before = rows().map(markupOf);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await makeLines({ errors: {}, rowKey: (row: Line) => row.name });
        expect(rows().map(markupOf)).toEqual(before);
    });

    it('names a details control by the label given to field', async () => {
        await makeLines({}, { details: true, noteLabel: NOTE });
        expect(byName(`${NOTE}, row 1`)).toBeInstanceOf(HTMLInputElement);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await makeLines({}, { details: true });
        expect(byName('note, row 1')).toBeInstanceOf(HTMLInputElement);
    });

    it('updates the row from a details control', async () => {
        await makeLines({}, { details: true, noteLabel: NOTE });
        await type(byName(`${NOTE}, row 2`) as HTMLInputElement, 'Order a spare.');
        expect(lineEmitted.at(-1)![1]).toEqual({ ...PARTS[1], note: 'Order a spare.' });
    });

    it('shows a server message under its field and marks the control', async () => {
        await makeLines({ errors: { 1: { fields: { qty: STOCK } } } });
        const qty = byName('Quantity, row 2');
        expect(qty.getAttribute('aria-invalid')).toBe('true');
        const id = qty.getAttribute('aria-describedby')!;
        const message = document.getElementById(id)!;
        expect(message.dataset.slot).toBe('repeatable-rows-field-error');
        expect(message.textContent!.trim()).toBe(STOCK);
        expect(byName('Quantity, row 1').hasAttribute('aria-invalid')).toBe(false);
    });

    it('counts the index in the value, not on screen', async () => {
        await makeLines(
            { errors: { 1: { fields: { qty: STOCK } } } },
            { start: [PARTS[0]!, { name: '', qty: '' }, PARTS[1]!, PARTS[2]!] },
        );
        expect(byName('Quantity, row 2').hasAttribute('aria-invalid')).toBe(false);
        expect(byName('Quantity, row 3').getAttribute('aria-invalid')).toBe('true');
        expect(textsOf(byName('Quantity, row 3'))).toEqual([STOCK]);
    });

    it('matches by rowKey instead of the index', async () => {
        const wrapper = await makeLines({
            rowKey: (row: Line) => row.name,
            errors: { Chain: { fields: { qty: STOCK } } },
        });
        expect(textsOf(byName('Quantity, row 2'))).toEqual([STOCK]);
        await wrapper.setProps({
            rowsProps: {
                rowKey: (row: Line) => row.name,
                errors: { 0: { fields: { qty: STOCK } } },
            },
        });
        await wait();
        expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
        expect(document.querySelectorAll('[data-slot="repeatable-rows-field-error"]')).toHaveLength(
            0,
        );
    });

    it('hides a server message once that row changes, and keeps the others', async () => {
        await makeLines({
            errors: { 1: { fields: { qty: STOCK } }, 2: { fields: { qty: 'Out of stock.' } } },
        });
        await type(byName('Quantity, row 2') as HTMLInputElement, '2');
        expect(byName('Quantity, row 2').hasAttribute('aria-invalid')).toBe(false);
        expect(document.body.textContent).not.toContain(STOCK);
        expect(textsOf(byName('Quantity, row 3'))).toEqual(['Out of stock.']);
        await type(byName('Quantity, row 2') as HTMLInputElement, '1');
        expect(byName('Quantity, row 2').hasAttribute('aria-invalid')).toBe(false);
        expect(document.body.textContent).not.toContain(STOCK);
    });

    it('hides a server message when the parent changes that row', async () => {
        const wrapper = await makeLines({
            errors: { 1: { fields: { qty: STOCK } }, 2: { fields: { qty: 'Out of stock.' } } },
        });
        await wrapper.setProps({ start: [PARTS[0]!, { name: 'Chain', qty: '2' }, PARTS[2]!] });
        await wait();
        expect(byName('Quantity, row 2').hasAttribute('aria-invalid')).toBe(false);
        expect(document.body.textContent).not.toContain(STOCK);
        expect(textsOf(byName('Quantity, row 3'))).toEqual(['Out of stock.']);
    });

    it('keeps a server message with its row through a move', async () => {
        await makeLines({ reorder: true, errors: { 1: { fields: { qty: STOCK } } } });
        const handle = byName('Reorder row 2: Chain');
        handle.focus();
        await press(handle, ' ');
        await press(document.activeElement!, 'ArrowUp');
        await press(document.activeElement!, ' ');
        expect(lineEmitted.at(-1)!.map((line) => line.name)).toEqual([
            'Chain',
            'Brake pads',
            'Inner tube',
        ]);
        expect(byName('Quantity, row 1').getAttribute('aria-invalid')).toBe('true');
        expect(textsOf(byName('Quantity, row 1'))).toEqual([STOCK]);
        expect(byName('Quantity, row 2').hasAttribute('aria-invalid')).toBe(false);
    });

    it('shows the same messages again only for a new errors object', async () => {
        const errors = { 1: { fields: { qty: STOCK } } };
        const wrapper = await makeLines({ errors });
        await type(byName('Quantity, row 2') as HTMLInputElement, '2');
        expect(document.body.textContent).not.toContain(STOCK);
        await wrapper.setProps({ rowsProps: { errors } });
        await wait();
        expect(document.body.textContent).not.toContain(STOCK);
        await wrapper.setProps({ rowsProps: { errors: { 1: { fields: { qty: STOCK } } } } });
        await wait();
        expect(textsOf(byName('Quantity, row 2'))).toEqual([STOCK]);
    });

    it('lets validate win over a server message for the same field', async () => {
        const validate = (list: Line[]): (RowErrors | undefined)[] =>
            list.map((_, index) =>
                index === 1 ? { fields: { qty: 'Use a whole number.' } } : undefined,
            );
        await makeLines({
            validate,
            errors: { 1: { row: 'Ask the stockroom.', fields: { qty: STOCK } } },
        });
        expect(textsOf(byName('Quantity, row 2'))).toEqual([
            'Use a whole number.',
            'Ask the stockroom.',
        ]);
        expect(document.body.textContent).not.toContain(STOCK);
        expect(
            rows()[1]!.querySelectorAll('[data-slot="repeatable-rows-field-error"]'),
        ).toHaveLength(1);
    });

    it('draws a details control’s message under the details, only with the slot', async () => {
        const errors = { 0: { fields: { note: 'Too long.' } } };
        await makeLines({ errors }, { details: true, noteLabel: NOTE });
        const control = byName(`${NOTE}, row 1`);
        expect(control.getAttribute('aria-invalid')).toBe('true');
        const message = rows()[0]!.querySelector<HTMLElement>(
            '[data-slot="repeatable-rows-detail-error"]',
        )!;
        expect(message.textContent!.trim()).toBe('Too long.');
        expect(control.getAttribute('aria-describedby')).toBe(message.id);
        expect(message.previousElementSibling!.getAttribute('data-slot')).toBe(
            'repeatable-rows-details',
        );
        expect(message.style.gridColumn).toBe('1 / 3');
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await makeLines({ errors });
        expect(document.querySelector('[data-slot="repeatable-rows-detail-error"]')).toBeNull();
    });

    it('ignores a server key that matches no row', async () => {
        await makeLines({ errors: { 9: { row: 'Gone.', fields: { qty: STOCK } } } });
        expect(rows()).toHaveLength(3);
        expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
        expect(document.body.textContent).not.toContain(STOCK);
    });

    it('matches a numeric rowKey against the key as text', async () => {
        await makeLines({
            rowKey: (row: Line) => Number(row.qty),
            errors: { 3: { fields: { qty: STOCK } } },
        });
        expect(textsOf(byName('Quantity, row 3'))).toEqual([STOCK]);
        expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(1);
    });

    it('keeps a server message with its row when a row above it is removed', async () => {
        await makeLines({ errors: { 1: { fields: { qty: STOCK } } } });
        await click(byName('Remove row 1: Brake pads'));
        expect(lineEmitted.at(-1)!.map((line) => line.name)).toEqual(['Chain', 'Inner tube']);
        expect(textsOf(byName('Quantity, row 1'))).toEqual([STOCK]);
        expect(byName('Quantity, row 2').hasAttribute('aria-invalid')).toBe(false);
    });

    it('reads a new errors object against the value given in the same update', async () => {
        const wrapper = await makeLines({ errors: { 1: { fields: { qty: STOCK } } } });
        await wrapper.setProps({
            start: [PARTS[1]!, PARTS[2]!],
            rowsProps: { errors: { 1: { fields: { qty: 'Out of stock.' } } } },
        });
        await wait();
        expect(rows()).toHaveLength(2);
        expect(byName('Quantity, row 1').hasAttribute('aria-invalid')).toBe(false);
        expect(textsOf(byName('Quantity, row 2'))).toEqual(['Out of stock.']);
        expect(document.body.textContent).not.toContain(STOCK);
    });

    it("lets validate's row message win over the server's", async () => {
        const validate = (list: Line[]): (RowErrors | undefined)[] =>
            list.map((_, index) => (index === 1 ? { row: 'Check the row.' } : undefined));
        await makeLines({
            validate,
            errors: { 1: { row: 'Ask the stockroom.', fields: { qty: STOCK } } },
        });
        expect(textsOf(byName('Quantity, row 2'))).toEqual([STOCK, 'Check the row.']);
        expect(document.body.textContent).not.toContain('Ask the stockroom.');
    });
});

describe('RepeatableRows: move buttons', () => {
    const pairs = () => [
        ...document.querySelectorAll<HTMLElement>('[data-slot="repeatable-rows-move"]'),
    ];
    const head = () => document.querySelector<HTMLElement>('[data-slot="repeatable-rows-head"]')!;
    const names = () => emitted.at(-1)!.map((part) => part.name);

    it('draws no move buttons without moveButtons', async () => {
        await make();
        expect(pairs()).toHaveLength(0);
        expect(head().style.gridTemplateColumns).toBe(
            'minmax(0,1fr) 6rem var(--brix-rows-remove, 2rem)',
        );
        expect(head().children).toHaveLength(3);
    });

    it('adds a move track to the header and every row, between the cells and the remove button', async () => {
        await make({ moveButtons: true });
        const template =
            'minmax(0,1fr) 6rem var(--brix-rows-move, 3.125rem) var(--brix-rows-remove, 2rem)';
        expect(head().style.gridTemplateColumns).toBe(template);
        expect(head().children).toHaveLength(4);
        for (const row of rows()) expect(row.style.gridTemplateColumns).toBe(template);
        expect(pairs()).toHaveLength(3);
        for (const pair of pairs()) {
            expect(pair.previousElementSibling!.getAttribute('data-slot')).toBe(
                'repeatable-rows-cells',
            );
            expect(pair.nextElementSibling!.getAttribute('data-slot')).toBe(
                'repeatable-rows-remove',
            );
            expect(pair.className).toBe('flex h-8 items-center gap-0.5');
            const buttons = pair.querySelectorAll('button');
            expect(buttons).toHaveLength(2);
            for (const button of buttons) {
                expect(button.getAttribute('data-variant')).toBe('ghost');
                expect(button.getAttribute('data-size')).toBe('icon-xs');
                expect(button.querySelector('svg')!.classList.contains('size-4')).toBe(true);
            }
        }
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await make({ moveButtons: true, reorder: true });
        expect(
            head().style.gridTemplateColumns.startsWith('var(--brix-rows-handle, 1.5rem) '),
        ).toBe(true);
    });

    it("names the move buttons by row, with the row's name after a colon", async () => {
        await make({ moveButtons: true });
        expect(byName('Move row 2 up: Chain').tagName).toBe('BUTTON');
        expect(byName('Move row 2 down: Chain').tagName).toBe('BUTTON');
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await make({ moveButtons: true, rowLabel: () => '' });
        expect(byName('Move row 2 up').tagName).toBe('BUTTON');
        expect(byName('Move row 2 down').tagName).toBe('BUTTON');
    });

    it('disables up on the first row and down on the last, and every one when disabled', async () => {
        await make({ moveButtons: true });
        const disabledOf = () =>
            pairs().map((pair) =>
                [...pair.querySelectorAll('button')].map((button) => button.disabled),
            );
        expect(disabledOf()).toEqual([
            [true, false],
            [false, false],
            [false, true],
        ]);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await make({ moveButtons: true }, [PARTS[0]!]);
        expect(disabledOf()).toEqual([[true, true]]);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await make({ moveButtons: true, disabled: true });
        expect(disabledOf().flat()).toEqual([true, true, true, true, true, true]);
    });

    it('moves a row with its buttons, says so, and keeps the focus on the same button', async () => {
        await make({ moveButtons: true });
        const down = byName('Move row 1 down: Brake pads');
        down.focus();
        await click(down);
        expect(names()).toEqual(['Chain', 'Brake pads', 'Inner tube']);
        expect(live()).toBe('Position 2 of 3.');
        expect(document.activeElement).toBe(byName('Move row 2 down: Brake pads'));
    });

    it('hands the focus to the twin when the row reaches an end', async () => {
        await make({ moveButtons: true });
        const down = byName('Move row 1 down: Brake pads');
        down.focus();
        await click(down);
        await click(document.activeElement!);
        expect(names()).toEqual(['Chain', 'Inner tube', 'Brake pads']);
        expect(live()).toBe('Position 3 of 3.');
        expect(document.activeElement).toBe(byName('Move row 3 up: Brake pads'));
    });

    it('moves an empty row in screen order, and the value leaves it out', async () => {
        await make({ moveButtons: true });
        await click(byName('Add a row'));
        await click(byName('Move row 4 up'));
        const third = rows()[2]!.querySelectorAll('input');
        expect([...third].map((input) => input.value)).toEqual(['', '']);
        expect(names()).toEqual(['Brake pads', 'Chain', 'Inner tube']);
    });

    it('ends a carry before a move button moves a row, from where the row really is', async () => {
        await make({ moveButtons: true, reorder: true });
        const handle = byName('Reorder row 1: Brake pads');
        handle.focus();
        await press(handle, ' ');
        await press(document.activeElement!, 'ArrowDown');
        await click(byName('Move row 1 down: Chain'));
        expect(names()).toEqual(['Brake pads', 'Inner tube', 'Chain']);
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
        expect(live()).toBe('Position 3 of 3.');
        expect(document.activeElement).toBe(byName('Move row 3 up: Chain'));
    });

    it('keeps the focus on the moved row when a cancel leaves it where the button pointed', async () => {
        await make({ moveButtons: true, reorder: true });
        const handle = byName('Reorder row 1: Brake pads');
        handle.focus();
        await press(handle, ' ');
        await press(document.activeElement!, 'ArrowDown');
        const up = byName('Move row 2 up: Brake pads');
        up.focus();
        await click(up);
        expect(emitted).toHaveLength(0);
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
        expect(document.activeElement).toBe(byName('Move row 1 down: Brake pads'));
    });

    it("keeps the focus on the moved row when the handle's blur cancels before the click", async () => {
        await make({ moveButtons: true, reorder: true });
        const handle = byName('Reorder row 1: Brake pads');
        handle.focus();
        await press(handle, ' ');
        await press(document.activeElement!, 'ArrowDown');
        const up = byName('Move row 2 up: Brake pads');
        // A pointer's order: the press focuses the button, the blur's cancel runs, then the click.
        up.focus();
        await flushPromises();
        await wait();
        await click(up);
        expect(emitted).toHaveLength(0);
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
        expect(document.activeElement).toBe(byName('Move row 1 down: Brake pads'));
    });

    it('keeps the focus on the same button of a row whose own node moves', async () => {
        await make({ moveButtons: true });
        const up = byName('Move row 3 up: Inner tube');
        up.focus();
        await click(up);
        expect(names()).toEqual(['Brake pads', 'Inner tube', 'Chain']);
        expect(document.activeElement).toBe(byName('Move row 2 up: Inner tube'));
        await click(document.activeElement!);
        expect(names()).toEqual(['Inner tube', 'Brake pads', 'Chain']);
        expect(document.activeElement).toBe(byName('Move row 1 down: Inner tube'));
    });

    it('moves with moveButtons and no handle', async () => {
        await make({ moveButtons: true });
        expect(document.querySelector('[data-slot="repeatable-rows-handle"]')).toBeNull();
        await click(byName('Move row 3 up: Inner tube'));
        expect(names()).toEqual(['Brake pads', 'Inner tube', 'Chain']);
    });

    it('keeps a server message with its row through a button move', async () => {
        await makeLines({ moveButtons: true, errors: { 1: { fields: { qty: STOCK } } } });
        await click(byName('Move row 2 up: Chain'));
        expect(lineEmitted.at(-1)!.map((line) => line.name)).toEqual([
            'Chain',
            'Brake pads',
            'Inner tube',
        ]);
        expect(byName('Quantity, row 1').getAttribute('aria-invalid')).toBe('true');
        expect(textsOf(byName('Quantity, row 1'))).toEqual([STOCK]);
    });
});

describe('RepeatableRows with rows that must stay', () => {
    // A button with a reason shows it in a tooltip on focus, which measures itself.
    class Observer {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
    afterEach(() => vi.unstubAllGlobals());

    const reasonOf = (button: HTMLElement) =>
        (button.getAttribute('aria-describedby') ?? '')
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent ?? '')
            .join(' ')
            .trim();

    it('disables the remove button of a row the caller keeps', async () => {
        await make({
            canRemove: (row: Part, index: number) => row.name !== 'Chain' || index !== 1,
        });
        const kept = byName('Remove row 2: Chain') as HTMLButtonElement;
        expect(kept.disabled).toBe(true);
        expect((byName('Remove row 1: Brake pads') as HTMLButtonElement).disabled).toBe(false);
        await click(byName('Remove row 1: Brake pads'));
        expect(emitted.at(-1)!.map((part) => part.name)).toEqual(['Chain', 'Inner tube']);
        // Asked with the row's place as it is now: no longer the second row, so it may go.
        expect((byName('Remove row 1: Chain') as HTMLButtonElement).disabled).toBe(false);
    });

    it('keeps a button with a reason focusable and described, and removes and says nothing', async () => {
        await make({
            canRemove: (row: Part) => (row.name === 'Chain' ? 'Comes with the bike.' : true),
        });
        const kept = byName('Remove row 2: Chain') as HTMLButtonElement;
        expect(kept.disabled).toBe(false);
        expect(kept.getAttribute('aria-disabled')).toBe('true');
        expect(reasonOf(kept)).toBe('Comes with the bike.');
        kept.focus();
        expect(document.activeElement).toBe(kept);
        await click(kept);
        await press(kept, 'Enter');
        await press(kept, ' ');
        expect(emitted).toHaveLength(0);
        expect(rows()).toHaveLength(3);
        expect(live()).toBe('');
        expect(document.activeElement).toBe(kept);
    });

    it('refuses a removal asked for between two answers of the caller', async () => {
        let keep = false;
        await make({ canRemove: () => !keep });
        keep = true;
        await click(byName('Remove row 2: Chain'));
        expect(emitted).toHaveLength(0);
        expect(live()).toBe('');
    });

    it('reads a blank reason as none', async () => {
        await make({ canRemove: (row: Part) => (row.name === 'Chain' ? ' ' : true) });
        const blank = byName('Remove row 2: Chain') as HTMLButtonElement;
        expect(blank.disabled).toBe(true);
        expect(blank.hasAttribute('aria-describedby')).toBe(false);
    });

    it('gives no reason while the whole field is disabled', async () => {
        await make({ canRemove: () => 'Comes with the bike.', disabled: true });
        const off = byName('Remove row 2: Chain') as HTMLButtonElement;
        expect(off.disabled).toBe(true);
        expect(reasonOf(off)).toBe('');
    });

    it('says the reason at the fewest rows too, and takes the focus after a removal', async () => {
        await make({
            min: 2,
            canRemove: (row: Part) => (row.name === 'Chain' ? 'Comes with the bike.' : true),
        });
        await click(byName('Remove row 1: Brake pads'));
        const kept = byName('Remove row 1: Chain') as HTMLButtonElement;
        expect(document.activeElement).toBe(kept);
        expect(reasonOf(kept)).toBe('Comes with the bike.');
        expect((byName('Remove row 2: Inner tube') as HTMLButtonElement).disabled).toBe(true);
    });

    it('leaves a kept row deleted from the text to the caller, whose parse can refuse it', async () => {
        const read = (text: string) =>
            text
                .split('\n')
                .filter(Boolean)
                .map((name) => ({ name, qty: '1' }));
        await make({
            canRemove: (row: Part) => row.name !== 'Chain',
            parse: (text: string) =>
                read(text).some((part) => part.name === 'Chain')
                    ? { rows: read(text) }
                    : { error: 'The chain has to stay.' },
            format: (list: Part[]) => list.map((part) => part.name).join('\n'),
            label: 'Parts',
        });
        await click(document.querySelectorAll('[role="radio"]')[1]!);
        const text = byName('Parts as text') as HTMLTextAreaElement;
        await type(text, 'Brake pads');
        expect(emitted).toHaveLength(0);
        expect(document.querySelector('[role="alert"]')!.textContent).toBe(
            'The chain has to stay.',
        );
        await type(text, 'Chain');
        expect(emitted.at(-1)).toEqual([{ name: 'Chain', qty: '1' }]);
    });
});

describe('RepeatableRows and its view', () => {
    const read = (text: string) =>
        text.includes('!')
            ? { error: 'Line 1 cannot be read.' }
            : {
                  rows: text
                      .split('\n')
                      .filter(Boolean)
                      .map((name) => ({ name, qty: '1' })),
              };
    const texts = {
        parse: read,
        format: (list: Part[]) => list.map((part) => part.name).join('\n'),
        label: 'Parts',
    };
    const change = async (host: VueWrapper, rowsProps: Record<string, unknown>) => {
        await host.setProps({ rowsProps });
        await wait();
    };
    const option = (at: number) =>
        document.querySelectorAll<HTMLButtonElement>(
            '[data-slot="repeatable-rows-view"] [role="radio"]',
        )[at]!;
    const area = () =>
        document.querySelector<HTMLTextAreaElement>('[data-slot="repeatable-rows-text"] textarea');
    const alert = () => document.querySelector('[role="alert"]')?.textContent;
    const chosen = () => [option(0), option(1)].map((each) => each.getAttribute('aria-checked'));

    it('opens on the text view when asked, and on the rows without a text view', async () => {
        await make({ ...texts, defaultView: 'text' });
        expect(area()!.value).toBe('Brake pads\nChain\nInner tube');
        expect(emitted).toHaveLength(0);
        await click(option(0));
        expect(rows()).toHaveLength(3);
    });

    it('draws the rows for a text view it cannot draw', async () => {
        await make({ defaultView: 'text', view: 'text' });
        expect(rows()).toHaveLength(3);
        expect(area()).toBeNull();
    });

    it('says which view a person chose, once per change', async () => {
        const views: string[] = [];
        await make({ ...texts, 'onUpdate:view': (next: string) => views.push(next) });
        await click(option(0));
        await click(option(1));
        await click(option(1));
        await type(area()!, 'Bell!');
        await click(option(0));
        await type(area()!, 'Bell');
        await click(option(0));
        expect(views).toEqual(['text', 'rows']);
    });

    it('shows the view the caller holds, with the rows as they are now', async () => {
        const views: string[] = [];
        const held = { ...texts, 'onUpdate:view': (next: string) => views.push(next) };
        const host = await make({ ...held, view: 'rows' });
        await click(option(1));
        // The caller has not answered: the rows stay.
        expect(views).toEqual(['text']);
        expect(chosen()).toEqual(['true', 'false']);
        expect(rows()).toHaveLength(3);
        await type(byName('Part, row 1') as HTMLInputElement, 'Bell');
        await change(host, { ...held, view: 'text' });
        expect(area()!.value).toBe('Bell\nChain\nInner tube');
        expect(chosen()).toEqual(['false', 'true']);
        await change(host, { ...held, view: 'rows' });
        expect(rows()).toHaveLength(3);
        expect(views).toEqual(['text']);
    });

    it('opens on a text that cannot be read, and gives no rows for it', async () => {
        const views: string[] = [];
        await make(
            {
                ...texts,
                defaultText: 'Bell!\nChain',
                'onUpdate:view': (next: string) => views.push(next),
            },
            [],
        );
        expect(area()!.value).toBe('Bell!\nChain');
        expect(area()!.getAttribute('aria-invalid')).toBe('true');
        expect(alert()).toBe('Line 1 cannot be read.');
        expect(option(0).disabled).toBe(true);
        expect(emitted).toHaveLength(0);
        expect(views).toEqual([]);
        await type(area()!, 'Bell\nChain');
        expect(emitted.at(-1)!.map((part) => part.name)).toEqual(['Bell', 'Chain']);
        expect(alert()).toBeUndefined();
        await click(option(0));
        expect(rows()).toHaveLength(2);
    });

    it('keeps an unreadable text while the rows are shown, and shows it again', async () => {
        const held = { ...texts, defaultText: 'Bell!' };
        const host = await make({ ...held, view: 'rows' });
        expect(rows()).toHaveLength(3);
        expect(option(0).disabled).toBe(false);
        await type(byName('Part, row 1') as HTMLInputElement, 'Saddle');
        await change(host, { ...held, view: 'text' });
        expect(area()!.value).toBe('Bell!');
        expect(alert()).toBe('Line 1 cannot be read.');
        await change(host, { ...held, view: 'rows' });
        await change(host, { ...held, view: 'text' });
        expect(area()!.value).toBe('Bell!');
        expect(emitted.every((list) => list.every((part) => part.name !== 'Bell!'))).toBe(true);
    });

    it('starts on the rows with an unreadable text when asked to', async () => {
        await make({ ...texts, defaultText: 'Bell!', defaultView: 'rows' });
        expect(rows()).toHaveLength(3);
        await click(option(1));
        expect(area()!.value).toBe('Bell!');
    });

    it('takes the value over a text that can be read', async () => {
        await make({ ...texts, defaultText: 'Bell', defaultView: 'text' });
        expect(area()!.value).toBe('Brake pads\nChain\nInner tube');
        expect(emitted).toHaveLength(0);
    });

    it('puts a carried row back when the caller shows the text', async () => {
        const held = { ...texts, reorder: true };
        const host = await make({ ...held, view: 'rows' });
        const handle = byName('Reorder row 1: Brake pads');
        handle.focus();
        await press(handle, ' ');
        await press(document.activeElement!, 'ArrowDown');
        await change(host, { ...held, view: 'text' });
        expect(area()!.value).toBe('Brake pads\nChain\nInner tube');
        expect(live()).toContain('Brake pads');
        expect(live()).not.toContain('picked up');
        const escape = await press(area()!, 'Escape');
        expect(escape.defaultPrevented).toBe(false);
        expect(emitted).toHaveLength(0);
    });
});

describe('RepeatableRows and its wording', () => {
    it('says what the add button adds, with and without rows', async () => {
        await make({ addLabel: 'Add a part' }, [PARTS[0]!]);
        expect(byName('Add a part').textContent!.trim()).toBe('Add a part');
        await click(byName('Remove row 1: Brake pads'));
        expect(rows()).toHaveLength(0);
        expect(document.activeElement).toBe(byName('Add a part'));
        await click(byName('Add a part'));
        expect(rows()).toHaveLength(1);
    });

    it('names a row by its item in the announcements and the row names', async () => {
        await make({ itemLabel: 'Part', reorder: true, rowLabel: undefined });
        expect(rows()[1]!.getAttribute('aria-label')).toBe('Part 2 of 3');
        await click(byName('Add a row'));
        expect(live()).toBe('Part 4 added');
        await click(byName('Remove row 2'));
        expect(live()).toBe('Part 2 removed');
        const handle = byName('Reorder row 1');
        handle.focus();
        await press(handle, ' ');
        expect(live()).toBe('Part 1 of 3 picked up, position 1 of 3.');
    });

    it('keeps the name of a row after its item', async () => {
        await make({ itemLabel: 'Part' });
        await click(byName('Remove row 2: Chain'));
        expect(live()).toBe('Part 2 removed: Chain');
    });

    it('reads blank words as none', async () => {
        await make({ itemLabel: ' ', addLabel: ' ' });
        expect(rows()[1]!.getAttribute('aria-label')).toBe('Row 2 of 3');
        await click(byName('Add a row'));
        expect(live()).toBe('Row 4 added');
    });
});

describe('RepeatableRows with a visible label', () => {
    const texts = {
        parse: (text: string) => ({
            rows: text.split('\n').map((name) => ({ name, qty: '1' })),
        }),
        format: (list: Part[]) => list.map((part) => part.name).join('\n'),
    };
    const field = () => document.querySelector<HTMLElement>('[data-slot="repeatable-rows"]')!;
    const heading = () => field().querySelector<HTMLElement>('[data-slot="label"]');

    it('draws nothing for the label unless asked, or for a blank one', async () => {
        await make({ label: 'Parts' });
        expect(heading()).toBeNull();
        expect(field().getAttribute('aria-label')).toBe('Parts');
        expect(field().hasAttribute('aria-labelledby')).toBe(false);
    });

    it.each([undefined, ' '])('shows no line for the label %j', async (label) => {
        await make({ label, showLabel: true });
        expect(heading()).toBeNull();
        expect(field().firstElementChild!.getAttribute('data-slot')).toBe('repeatable-rows-head');
    });

    it('names the group by the words it shows, which are no heading and no control label', async () => {
        await make({ label: 'Parts', showLabel: true });
        const words = heading()!;
        expect(words.textContent).toBe('Parts');
        expect(words.tagName).toBe('SPAN');
        expect(field().getAttribute('aria-labelledby')).toBe(words.id);
        expect(field().hasAttribute('aria-label')).toBe(false);
        expect(field().firstElementChild!.contains(words)).toBe(true);
    });

    it('stays over an empty list and over the text, beside the view switch', async () => {
        await make({ label: 'Parts', showLabel: true, ...texts, defaultView: 'text' }, []);
        const line = heading()!.parentElement!;
        expect(line.querySelector('[role="radiogroup"]')!.getAttribute('aria-label')).toBe(
            'Edit Parts as',
        );
        expect(line.nextElementSibling!.querySelector('textarea')).not.toBeNull();
        await click(line.querySelector('[role="radio"]')!);
        expect(heading()!.parentElement!.nextElementSibling!.getAttribute('data-slot')).toBe(
            'repeatable-rows-empty',
        );
    });

    it('leaves the name to the caller who names the group', async () => {
        await make({ label: 'Parts', showLabel: true, 'aria-labelledby': 'outside' });
        expect(field().getAttribute('aria-labelledby')).toBe('outside');
    });

    it('fades with the field', async () => {
        await make({ label: 'Parts', showLabel: true, disabled: true });
        expect(heading()!.className).toContain(' opacity-50');
    });
});

describe('RepeatableRows stacked below a width', () => {
    const row = (at: number) => rows()[at]!;
    const part = (at: number, slot: string) => [
        ...row(at).querySelectorAll<HTMLElement>(`[data-slot="repeatable-rows-${slot}"]`),
    ];
    const line = (element: HTMLElement) => element.style.getPropertyValue('--rr-line');
    const field = () => document.querySelector<HTMLElement>('[data-slot="repeatable-rows"]')!;

    it('draws nothing for it unless asked', async () => {
        await make({ reorder: true });
        expect(field().className).toBe('grid gap-2');
        expect(part(0, 'number')).toHaveLength(0);
        expect(part(0, 'cell-label')).toHaveLength(0);
        expect(part(0, 'cell-line')).toHaveLength(0);
        expect(row(0).style.gridTemplateColumns).not.toBe('');
        expect(row(0).querySelectorAll('[style*="--rr"]')).toHaveLength(0);
    });

    it('measures the field, and gives each row its number and its labels, once for the eye', async () => {
        await make({ stackBelow: 'sm', itemLabel: 'Part' });
        expect(field().classList.contains('@container/repeatable-rows')).toBe(true);
        expect(part(1, 'number').map((each) => each.textContent)).toEqual(['Part 2 of 3']);
        expect(part(1, 'cell-label').map((each) => each.textContent)).toEqual(['Part', 'Quantity']);
        for (const each of [...part(1, 'number'), ...part(1, 'cell-label')]) {
            expect(each.getAttribute('aria-hidden')).toBe('true');
            expect(each.classList.contains('hidden')).toBe(true);
            expect(each.classList.contains('@max-[640px]/repeatable-rows:block')).toBe(true);
        }
        expect(byName('Quantity, row 2')).toBeInstanceOf(HTMLInputElement);
    });

    it('leaves each cell a line of its own, under its label and over its message', async () => {
        await make({
            stackBelow: 'md',
            validate: () => [undefined, { fields: { qty: 'Use a whole number.' }, row: 'Look.' }],
        });
        await type(byName('Quantity, row 2') as HTMLInputElement, 'two');
        expect(part(1, 'cell-label').map(line)).toEqual(['2', '5']);
        expect(part(1, 'cell-line').map(line)).toEqual(['4']);
        expect(part(1, 'field-error').map(line)).toEqual(['7']);
        expect(part(0, 'cell-line').map(line)).toEqual(['4', '7']);
        expect(part(1, 'remove').map(line)).toEqual(['10']);
    });

    it('puts the controls after the details and their messages', async () => {
        await makeLines(
            {
                stackBelow: 'sm',
                moveButtons: true,
                validate: () => [{ fields: { note: 'Too long.' } }],
            },
            { details: true },
        );
        await type(byName('Quantity, row 1') as HTMLInputElement, '4');
        expect(part(0, 'details').map(line)).toEqual(['8']);
        expect(part(0, 'detail-error').map(line)).toEqual(['9']);
        expect(part(0, 'move').map(line)).toEqual(['11']);
        expect(part(0, 'remove').map(line)).toEqual(['11']);
        const order = [...row(0).querySelectorAll('input, button')];
        expect(order.indexOf(byName('Quantity, row 1'))).toBeLessThan(
            order.indexOf(byName('Remove row 1: Brake pads')),
        );
    });

    it('asks the same of every breakpoint', () => {
        const widths = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 } as const;
        const at = (name: keyof typeof widths) =>
            JSON.stringify(rowsStack(name)).replaceAll(`[${widths[name]}px]`, '[W]');
        for (const name of Object.keys(widths) as (keyof typeof widths)[]) {
            expect(at(name)).toBe(at('sm'));
            expect(at(name)).not.toContain('px]/');
        }
    });
});
