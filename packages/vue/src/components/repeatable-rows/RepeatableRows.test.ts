import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type PropType } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import Input from '../input/Input.vue';
import RepeatableRows from './RepeatableRows.vue';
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
        expect(head.style.gridTemplateColumns).toBe('minmax(0,1fr) 6rem 2rem');
        expect(rows()).toHaveLength(3);
        expect(rows()[1]!.getAttribute('role')).toBe('group');
        expect(rows()[1]!.getAttribute('aria-label')).toBe('Row 2 of 3');
        expect(rows()[1]!.style.gridTemplateColumns).toBe('minmax(0,1fr) 6rem 2rem');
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
            list.map((row, index) =>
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
        expect(rows()[0]!.style.gridTemplateColumns).toBe('1.5rem minmax(0,1fr) 6rem 2rem');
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
