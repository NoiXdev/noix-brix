import type { DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { DataTable, type DataTableProps } from './DataTable';

// The Vue package's `DataTable.contextmenu.test.ts` holds the same cases by name.

installDomShims();

afterEach(() => {
    cleanup();
    document.dispatchEvent(new Event('pointerdown'));
    document.getSelection()?.removeAllRanges();
    document.body.replaceChildren();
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

const cells: DataTableProps<Job>['cells'] = {
    customer: ({ row }) => <span>{row.customer}</span>,
    bike: ({ row }) => (row.id === 3 ? <a href="/bikes/3">{row.bike}</a> : <span>{row.bike}</span>),
};

type Heard = { row: Job; event: MouseEvent | KeyboardEvent; focused: Element | null };

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function mountJobs(props: Partial<DataTableProps<Job>> = {}, listen = true) {
    const heard: Heard[] = [];
    render(
        <DataTable<Job>
            columns={columns}
            rows={jobs}
            rowKey={(row) => row.id}
            visibleKeys={['customer', 'bike']}
            sort={null}
            columnMenu={false}
            cells={cells}
            {...(listen
                ? {
                      onRowContextmenu: (row: Job, event: MouseEvent | KeyboardEvent) =>
                          heard.push({ row, event, focused: document.activeElement }),
                  }
                : {})}
            {...props}
        />,
    );
    await settle();
    return { heard };
}

const row = (id: number) => document.querySelector<HTMLElement>(`tr[data-row-key="${id}"]`)!;

function rightClick(on: Element): MouseEvent {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    act(() => {
        on.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
        on.dispatchEvent(event);
    });
    return event;
}

function key(on: Element, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    act(() => void on.dispatchEvent(event));
    return event;
}

describe("DataTable hands a row's right-click to the caller", () => {
    // Fails if: a row with no row menu says nothing to the caller, or prevents the browser's menu
    // itself.
    it('emits the row and the event, preventing nothing, with no rowActions', async () => {
        const { heard } = await mountJobs();
        const event = rightClick(row(1).querySelector('span')!);
        expect(heard).toHaveLength(1);
        expect(heard[0]!.row.id).toBe(1);
        expect(heard[0]!.event).toBe(event);
        expect(event.defaultPrevented).toBe(false);
        expect(document.querySelector('[data-slot="menu-content"]')).toBeNull();
    });

    it("emits for a row rowActions gives nothing, and opens the table's own menu elsewhere", async () => {
        const { heard } = await mountJobs({
            rowActions: (each) => (each.id === 2 ? [] : [{ label: 'Open', handler: () => {} }]),
            rowActivatable: true,
        });
        const empty = rightClick(row(2).querySelector('span')!);
        expect(heard.map((each) => each.row.id)).toEqual([2]);
        expect(empty.defaultPrevented).toBe(false);
        const own = rightClick(row(1).querySelector('span')!);
        await settle();
        expect(own.defaultPrevented).toBe(true);
        expect(heard).toHaveLength(1);
        expect(row(1).hasAttribute('data-menu-open')).toBe(true);
    });

    it("keeps the browser's menu on a link and on text selected before the press", async () => {
        const { heard } = await mountJobs();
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
        ['a tree row', { parentKey: (each: Job) => each.parent }],
    ] as [string, Partial<DataTableProps<Job>>][])(
        'gives focus to %s before it emits',
        async (_, props) => {
            const { heard } = await mountJobs(props);
            const outside = document.createElement('button');
            document.body.append(outside);
            outside.focus();
            rightClick(row(3).querySelector('span')!);
            expect(heard).toHaveLength(1);
            expect(heard[0]!.focused).toBe(row(3));
        },
    );

    it('leaves focus where it was for a row that takes none', async () => {
        const { heard } = await mountJobs();
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        rightClick(row(1).querySelector('span')!);
        expect(heard[0]!.focused).toBe(outside);
        expect(document.activeElement).toBe(outside);
    });

    it('changes nothing without a listener', async () => {
        await mountJobs({ rowActivatable: true }, false);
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
            const heard: Heard[] = [];
            await mountJobs({
                rowActivatable: true,
                onRowContextmenu: (each, event) => {
                    heard.push({ row: each, event, focused: document.activeElement });
                    event.preventDefault();
                },
            });
            act(() => row(1).focus());
            const pressed = key(row(1), init);
            expect(heard).toHaveLength(1);
            expect(heard[0]!.row.id).toBe(1);
            expect(heard[0]!.event).toBe(pressed);
            const echo = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
            act(() => void row(1).dispatchEvent(echo));
            expect(echo.defaultPrevented).toBe(true);
            expect(heard).toHaveLength(1);
        },
    );

    it('leaves a keydown the caller does not take, and its contextmenu, to the platform', async () => {
        const { heard } = await mountJobs({ rowActivatable: true });
        act(() => row(1).focus());
        const pressed = key(row(1), { key: 'ContextMenu' });
        expect(pressed.defaultPrevented).toBe(false);
        expect(heard.map((each) => each.event.type)).toEqual(['keydown']);
        const echo = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        act(() => void row(1).dispatchEvent(echo));
        expect(echo.defaultPrevented).toBe(false);
        expect(heard.map((each) => each.event.type)).toEqual(['keydown', 'contextmenu']);
    });

    it("opens the table's own menu from the key on a row that has one, and emits nothing", async () => {
        const { heard } = await mountJobs({
            rowActivatable: true,
            rowActions: () => [{ label: 'Open', handler: () => {} }],
        });
        act(() => row(1).focus());
        const pressed = key(row(1), { key: 'ContextMenu' });
        await settle();
        expect(pressed.defaultPrevented).toBe(true);
        expect(heard).toHaveLength(0);
        expect(row(1).hasAttribute('data-menu-open')).toBe(true);
    });

    // Fails if: a table with no row menu leaves its press watch on the document after it goes.
    it('ends its press watch when it unmounts', async () => {
        await mountJobs();
        const remove = vi.spyOn(document, 'removeEventListener');
        cleanup();
        expect(remove.mock.calls.filter((call) => call[0] === 'pointerdown')).toHaveLength(1);
    });

    // Fails if: a right-click on a node a cell portals out of the row (a panel of its own) is
    // handed on as the row's, which React's tree would bubble to it.
    it('does not hand on a right-click on a node portalled out of a row', async () => {
        const { heard } = await mountJobs({
            cells: {
                ...cells,
                customer: ({ row }) =>
                    createPortal(
                        <span data-testid={`away-${row.id}`}>{row.customer}</span>,
                        document.body,
                    ),
            },
        });
        const away = document.querySelector('[data-testid="away-1"]')!;
        const event = rightClick(away);
        expect(heard).toHaveLength(0);
        expect(event.defaultPrevented).toBe(false);
    });
});
