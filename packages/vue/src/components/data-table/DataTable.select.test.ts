import type { DataTableColumn } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';
import DataTable from './DataTable.vue';

// Rows that choose (`selectOnPress`, issue #350). The React package's suite holds the same cases by
// name.

interface Job {
    id: number;
    job: string;
}
const jobs: Job[] = [1, 2, 3, 4, 5].map((id) => ({ id, job: `W-${id}` }));
const columns: DataTableColumn[] = [
    { key: 'job', label: 'Job' },
    { key: 'bike', label: 'Bike' },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

async function settle(run: () => unknown): Promise<void> {
    run();
    await flushPromises();
    // The listeners a render attaches ignore an event of the same millisecond.
    await new Promise((resolve) => setTimeout(resolve, 2));
}

function draw(given: Record<string, unknown>) {
    if (given.cardsBelow !== undefined) {
        vi.stubGlobal('matchMedia', (media: string) => ({
            matches: media.includes('max-width'),
            media,
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
    }
    const opened = vi.fn();
    const keys = ref<(string | number)[] | undefined>(
        'selectedKeys' in given ? (given.selectedKeys as number[] | undefined) : [],
    );
    const wrapper = mount(
        {
            render: () =>
                h(
                    DataTable as never,
                    {
                        columns,
                        rows: jobs,
                        rowKey: (job: Job) => job.id,
                        columnMenu: false,
                        selectOnPress: true,
                        onRowActivate: opened,
                        ...given,
                        selectedKeys: keys.value,
                        'onUpdate:selectedKeys': (next: number[]) => (keys.value = next),
                    },
                    {
                        'cell:job': ({ row: job }: { row: Job }) => job.job,
                        'cell:bike': () => [
                            h('span', { 'data-testid': 'plain' }, 'Tandem'),
                            h('button', { type: 'button', 'data-testid': 'control' }, 'Call'),
                        ],
                    },
                ),
        },
        { attachTo: document.body },
    );
    mounted.push(wrapper);
    return {
        opened,
        selected: () => keys.value ?? [],
        clear: () => mounted.splice(mounted.indexOf(wrapper), 1).forEach((one) => one.unmount()),
    };
}

/** The body row, or the card, of a job. */
const row = (key: number) => document.querySelector<HTMLElement>(`[data-row-key="${key}"]`)!;
const cell = (key: number) => row(key).querySelector<HTMLElement>('[data-testid="plain"]')!;
const box = (key: number) =>
    document.querySelector<HTMLElement>(`[data-testid="data-table-select-${key}"]`)!;

async function press(target: Element, init: MouseEventInit = {}): Promise<MouseEvent> {
    const options = { bubbles: true, cancelable: true, button: 0, detail: 1, ...init };
    const click = new MouseEvent('click', options);
    await settle(() => {
        const down = new MouseEvent('mousedown', options);
        target.dispatchEvent(down);
        if (!down.defaultPrevented) target.closest<HTMLElement>('[tabindex]')?.focus();
        target.dispatchEvent(new MouseEvent('mouseup', options));
        target.dispatchEvent(click);
    });
    return click;
}
async function key(name: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    await settle(() => document.activeElement!.dispatchEvent(event));
    return event;
}
const focus = (target: HTMLElement) => settle(() => target.focus());

describe.each([
    ['rows', {}],
    ['windowed rows', { virtual: true }],
    ['a tree', { parentKey: () => null, 'aria-label': 'Jobs' }],
    ['cards', { cardsBelow: 'md' as const }],
])('DataTable selectOnPress: %s', (_, shape) => {
    it('chooses with Ctrl or Cmd and lets go again, and opens nothing', async () => {
        const table = draw({ ...shape, rowActivatable: true });
        await press(cell(2), { ctrlKey: true });
        await press(cell(4), { metaKey: true });
        expect(table.selected()).toEqual([2, 4]);
        await press(cell(2), { ctrlKey: true });
        expect(table.selected()).toEqual([4]);
        expect(table.opened).not.toHaveBeenCalled();
        await press(cell(1));
        expect(table.opened).toHaveBeenCalledTimes(1);
        expect(table.selected()).toEqual([4]);
    });

    it('takes a range with Shift, over a refused row, from the last row chosen', async () => {
        const table = draw({ ...shape, selectable: (job: Job) => job.id !== 3 });
        await press(cell(2), { ctrlKey: true });
        await press(cell(5), { shiftKey: true });
        expect(table.selected()).toEqual([2, 4, 5]);
        // The range is set again from the same row, and lets go of what it took.
        await press(cell(1), { shiftKey: true });
        expect([...table.selected()].sort()).toEqual([1, 2]);
        await press(cell(3), { ctrlKey: true });
        expect([...table.selected()].sort()).toEqual([1, 2]);
    });

    it('shares the range with the boxes', async () => {
        const table = draw(shape);
        await press(box(2));
        await press(cell(4), { shiftKey: true });
        expect(table.selected()).toEqual([2, 3, 4]);
        await press(box(3), { shiftKey: true });
        expect(table.selected()).toEqual([2, 3]);
    });

    it('selects no text with Shift', async () => {
        draw(shape);
        const down = new MouseEvent('mousedown', {
            bubbles: true,
            cancelable: true,
            shiftKey: true,
        });
        await settle(() => cell(2).dispatchEvent(down));
        expect(down.defaultPrevented).toBe(true);
    });

    it('chooses with Space and takes a range with Shift and a moving key', async () => {
        const table = draw(shape);
        await focus(row(2));
        expect((await key(' ')).defaultPrevented).toBe(true);
        await key(' ', { repeat: true });
        expect(table.selected()).toEqual([2]);
        await key('ArrowDown', { shiftKey: true });
        await key('ArrowDown', { shiftKey: true });
        expect(table.selected()).toEqual([2, 3, 4]);
        expect(document.activeElement).toBe(row(4));
        await key('ArrowUp', { shiftKey: true });
        expect(table.selected()).toEqual([2, 3]);
        await key('End', { shiftKey: true });
        expect(table.selected()).toEqual([2, 3, 4, 5]);
    });

    it('starts the next range where the focus went', async () => {
        const table = draw(shape);
        await focus(row(1));
        await key(' ');
        await key('ArrowDown');
        await key('ArrowDown');
        await key('ArrowDown', { shiftKey: true });
        expect(table.selected()).toEqual([1, 3, 4]);
    });

    it('chooses every row with Ctrl and A', async () => {
        const table = draw(shape);
        await focus(row(1));
        await key('a', { ctrlKey: true });
        expect(table.selected()).toEqual([1, 2, 3, 4, 5]);
    });

    it('lets go with Escape, and leaves Escape alone without a selection', async () => {
        const table = draw({ ...shape, selectedKeys: [2, 3] });
        await focus(row(2));
        expect((await key('Escape')).defaultPrevented).toBe(true);
        expect(table.selected()).toEqual([]);
        await settle(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' })));
        expect((await key('Escape')).defaultPrevented).toBe(false);
    });
});

describe('DataTable selectOnPress', () => {
    it('leaves the row link to the browser with Ctrl and takes it with Shift', async () => {
        const table = draw({ rowHref: (job: Job) => `/jobs/${job.id}`, rowActivatable: true });
        const link = (at: number) =>
            row(at).querySelector<HTMLElement>('[data-slot="data-table-row-link"]')!;
        let prevented = true;
        const watch = (event: Event) => {
            prevented = event.defaultPrevented;
            event.preventDefault();
        };
        document.addEventListener('click', watch);
        await press(link(2), { ctrlKey: true });
        expect(prevented).toBe(false);
        expect(table.selected()).toEqual([]);
        await press(cell(2), { ctrlKey: true });
        await press(link(4), { shiftKey: true });
        document.removeEventListener('click', watch);
        expect(prevented).toBe(true);
        expect(table.selected()).toEqual([2, 3, 4]);
    });

    it('leaves a control in a row, and an Escape from it, alone', async () => {
        const table = draw({ selectedKeys: [1] });
        const control = row(2).querySelector<HTMLElement>('button[data-testid="control"]')!;
        await press(control, { ctrlKey: true });
        expect(table.selected()).toEqual([1]);
        await focus(control);
        await key(' ');
        expect((await key('Escape')).defaultPrevented).toBe(false);
        expect(table.selected()).toEqual([1]);
    });

    it('reaches a row that does not open, and only when it is on', async () => {
        draw({});
        expect(row(1).getAttribute('tabindex')).toBe('0');
        expect(row(2).getAttribute('tabindex')).toBe('-1');
    });

    it('changes nothing while it is off or no keys are given', async () => {
        const table = draw({ selectOnPress: false });
        expect(row(1).hasAttribute('tabindex')).toBe(false);
        await press(cell(2), { ctrlKey: true });
        await press(cell(3), { shiftKey: true });
        expect(table.selected()).toEqual([]);
        table.clear();
        draw({ selectedKeys: undefined });
        expect(row(1).hasAttribute('tabindex')).toBe(false);
    });
});
