import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import type { DataTableColumn } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.dispatchEvent(new Event('pointerdown'));
    document.getSelection()?.removeAllRanges();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

interface Job {
    id: number;
    parent: number | null;
    customer: string;
    bike: string;
}

const columns: DataTableColumn[] = [
    { key: 'customer', label: 'Customer' },
    { key: 'bike', label: 'Bike' },
];

const jobs: Job[] = [
    { id: 1, parent: null, customer: 'Mara Linden', bike: 'Tourer' },
    { id: 2, parent: 1, customer: 'Tomás Oyelaran', bike: 'Cargo' },
    { id: 3, parent: null, customer: 'Hannah Voss', bike: 'Fixie' },
];

type Heard = { row: Job; event: MouseEvent | KeyboardEvent; focused: Element | null };

function mountJobs(props: Record<string, unknown> = {}, listen = true) {
    const heard: Heard[] = [];
    const wrapper = mount(DataTable, {
        attachTo: document.body,
        props: {
            columns,
            rows: jobs,
            rowKey: (row: unknown) => (row as Job).id,
            visibleKeys: ['customer', 'bike'],
            sort: null,
            columnMenu: false,
            ...(listen
                ? {
                      onRowContextmenu: (row: Job, event: MouseEvent | KeyboardEvent) =>
                          heard.push({ row, event, focused: document.activeElement }),
                  }
                : {}),
            ...props,
        } as never,
        slots: {
            'cell:customer': ({ row }: { row: Job }) => h('span', row.customer),
            'cell:bike': ({ row }: { row: Job }) =>
                row.id === 3 ? h('a', { href: '/bikes/3' }, row.bike) : h('span', row.bike),
        } as never,
    });
    mounted.push(wrapper);
    return { wrapper, heard };
}

const row = (id: number) => document.querySelector<HTMLElement>(`tr[data-row-key="${id}"]`)!;

function rightClick(on: Element): MouseEvent {
    on.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    on.dispatchEvent(event);
    return event;
}

function key(on: Element, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    on.dispatchEvent(event);
    return event;
}

describe("DataTable hands a row's right-click to the caller", () => {
    // Fails if: a row with no row menu says nothing to the caller, or prevents the browser's menu
    // itself.
    it('emits the row and the event, preventing nothing, with no rowActions', async () => {
        const { wrapper, heard } = mountJobs();
        await flushPromises();
        const event = rightClick(row(1).querySelector('span')!);
        expect(heard).toHaveLength(1);
        expect(heard[0]!.row.id).toBe(1);
        expect(heard[0]!.event).toBe(event);
        expect(event.defaultPrevented).toBe(false);
        expect(wrapper.emitted('rowContextmenu')).toHaveLength(1);
        expect(document.querySelector('[data-slot="menu-content"]')).toBeNull();
    });

    it("emits for a row rowActions gives nothing, and opens the table's own menu elsewhere", async () => {
        const { heard } = mountJobs({
            rowActions: (each: unknown) =>
                (each as Job).id === 2 ? [] : [{ label: 'Open', handler: () => {} }],
            rowActivatable: true,
        });
        await flushPromises();
        const empty = rightClick(row(2).querySelector('span')!);
        expect(heard.map((each) => each.row.id)).toEqual([2]);
        expect(empty.defaultPrevented).toBe(false);
        const own = rightClick(row(1).querySelector('span')!);
        await flushPromises();
        expect(own.defaultPrevented).toBe(true);
        expect(heard).toHaveLength(1);
        expect(row(1).hasAttribute('data-menu-open')).toBe(true);
    });

    it("keeps the browser's menu on a link and on text selected before the press", async () => {
        const { heard } = mountJobs();
        await flushPromises();
        const onLink = rightClick(row(3).querySelector('a')!);
        expect(onLink.defaultPrevented).toBe(false);
        const range = document.createRange();
        range.selectNodeContents(row(1));
        document.getSelection()!.addRange(range);
        rightClick(row(1).querySelector('span')!);
        expect(heard).toHaveLength(0);
    });

    it.each([
        ['an activatable row', { rowActivatable: true }],
        ['a tree row', { parentKey: (each: unknown) => (each as Job).parent }],
    ])('gives focus to %s before it emits', async (_, props) => {
        const { heard } = mountJobs(props);
        await flushPromises();
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        rightClick(row(3).querySelector('span')!);
        expect(heard).toHaveLength(1);
        expect(heard[0]!.focused).toBe(row(3));
    });

    it('leaves focus where it was for a row that takes none', async () => {
        const { heard } = mountJobs();
        await flushPromises();
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        rightClick(row(1).querySelector('span')!);
        expect(heard[0]!.focused).toBe(outside);
        expect(document.activeElement).toBe(outside);
    });

    it('changes nothing without a listener', async () => {
        mountJobs({ rowActivatable: true }, false);
        await flushPromises();
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        const event = rightClick(row(1).querySelector('span')!);
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(outside);
        const pressed = key(row(1), { key: 'ContextMenu' });
        expect(pressed.defaultPrevented).toBe(false);
    });

    it.each([
        ['the ContextMenu key', { key: 'ContextMenu' }],
        ['Shift+F10', { key: 'F10', shiftKey: true }],
    ])(
        'emits %s on a focused row once, and holds the contextmenu that follows',
        async (_, init) => {
            const { heard } = mountJobs({
                rowActivatable: true,
                onRowContextmenu: (each: Job, event: MouseEvent | KeyboardEvent) => {
                    heard.push({ row: each, event, focused: document.activeElement });
                    event.preventDefault();
                },
            });
            await flushPromises();
            row(1).focus();
            const pressed = key(row(1), init);
            expect(heard).toHaveLength(1);
            expect(heard[0]!.row.id).toBe(1);
            expect(heard[0]!.event).toBe(pressed);
            const echo = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
            row(1).dispatchEvent(echo);
            expect(echo.defaultPrevented).toBe(true);
            expect(heard).toHaveLength(1);
        },
    );

    it('leaves a keydown the caller does not take, and its contextmenu, to the platform', async () => {
        const { heard } = mountJobs({ rowActivatable: true });
        await flushPromises();
        row(1).focus();
        const pressed = key(row(1), { key: 'ContextMenu' });
        expect(pressed.defaultPrevented).toBe(false);
        expect(heard.map((each) => each.event.type)).toEqual(['keydown']);
        const echo = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        row(1).dispatchEvent(echo);
        expect(echo.defaultPrevented).toBe(false);
        expect(heard.map((each) => each.event.type)).toEqual(['keydown', 'contextmenu']);
    });

    it("opens the table's own menu from the key on a row that has one, and emits nothing", async () => {
        const { heard } = mountJobs({
            rowActivatable: true,
            rowActions: () => [{ label: 'Open', handler: () => {} }],
        });
        await flushPromises();
        row(1).focus();
        const pressed = key(row(1), { key: 'ContextMenu' });
        await flushPromises();
        expect(pressed.defaultPrevented).toBe(true);
        expect(heard).toHaveLength(0);
        expect(row(1).hasAttribute('data-menu-open')).toBe(true);
    });

    // Fails if: a table with no row menu leaves its press watch on the document after it goes.
    it('ends its press watch when it unmounts', async () => {
        const { wrapper } = mountJobs();
        await flushPromises();
        mounted.splice(mounted.indexOf(wrapper), 1);
        const remove = vi.spyOn(document, 'removeEventListener');
        wrapper.unmount();
        expect(remove.mock.calls.filter((call) => call[0] === 'pointerdown')).toHaveLength(1);
    });
});
