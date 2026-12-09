import { StrictMode, createRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import * as barrel from '../../index';
import { Dialog } from '../../index';
import { NotificationList } from './NotificationList';
import type { Notification, NotificationFilter } from './notifications';

installDomShims();

interface Entry extends Notification {
    title: string;
}

const items: Entry[] = [
    { id: 'a', title: 'Frame ready', readAt: null },
    { id: 'b', title: 'Wheel delivered', readAt: '2026-11-30T09:00:00Z' },
    { id: 'c', title: 'Brake pads low', readAt: null },
];

const filters: NotificationFilter[] = [
    { key: 'all', label: 'All', count: 3 },
    { key: 'unread', label: 'Unread', count: 2 },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

type ListProps = ComponentProps<typeof NotificationList>;

const row = ({ item }: { item: Notification }) => <span>{(item as Entry).title ?? item.id}</span>;

function mountList(overrides: Partial<ListProps> = {}) {
    const base: ListProps = { items, filters, activeFilter: 'all', row, ...overrides };
    const view = render(<NotificationList {...base} />);
    return {
        ...view,
        update: (next: Partial<ListProps>) =>
            view.rerender(<NotificationList {...base} {...next} />),
    };
}

const byTestid = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const trigger = () =>
    document.body.querySelector<HTMLButtonElement>('[data-slot="notification-list-trigger"]')!;
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const rows = () => [
    ...document.body.querySelectorAll<HTMLElement>('[data-slot="notification-row"]'),
];
const chips = () => [
    ...document.body.querySelectorAll<HTMLElement>('[data-slot="notification-chip"]'),
];
const status = () => byTestid('notification-status');
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const focused = () => document.activeElement;

async function open() {
    fireEvent.click(trigger());
    await settle();
}
async function press(id: string) {
    fireEvent.click(byTestid(id)!);
    await settle();
}
/** A key press; returns false when something called `preventDefault()` on it. */
async function key(target: Element, name: string, init: KeyboardEventInit = {}) {
    const kept = fireEvent.keyDown(target, { key: name, ...init });
    await settle();
    return kept;
}

describe('NotificationList', () => {
    describe('the trigger', () => {
        it('is a button named for the list, with the unread count in its name', () => {
            mountList();
            expect(trigger().tagName).toBe('BUTTON');
            expect(trigger().getAttribute('type')).toBe('button');
            expect(trigger().getAttribute('aria-label')).toBe('Notifications (2 unread)');
        });

        it('carries the layout and focus classes of the bell, unchanged', () => {
            mountList();
            expect(trigger().className).toBe(
                'text-foreground hover:bg-accent focus-visible:ring-ring relative inline-flex size-9 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            );
        });

        it('puts a consumer class and attributes on the trigger, and none on the panel', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            mountList({
                id: 'bell',
                className: 'ml-2',
                'data-testid': 'bell',
                title: 'Inbox',
            } as Partial<ListProps>);
            await open();

            expect(trigger().id).toBe('bell');
            expect(trigger().classList.contains('ml-2')).toBe(true);
            expect(trigger().classList.contains('rounded-full')).toBe(true);
            expect(trigger().getAttribute('title')).toBe('Inbox');
            expect(trigger().getAttribute('aria-label')).toBe('Notifications (2 unread)');
            expect(panel()?.classList.contains('ml-2')).toBe(false);
            expect(panel()?.id).not.toBe('bell');
            expect(panel()?.hasAttribute('data-testid')).toBe(false);
            expect(warn).not.toHaveBeenCalled();
        });

        it('lets a consumer class win over the one it collides with, through tailwind-merge', () => {
            mountList({ className: 'size-12' });
            expect(trigger().classList.contains('size-12')).toBe(true);
            expect(trigger().classList.contains('size-9')).toBe(false);
            expect(trigger().classList.contains('rounded-full')).toBe(true);
        });

        it('follows a consumer attribute that is rebound after mount', () => {
            const view = mountList({ id: 'bell-a', className: 'ml-2' });
            expect(trigger().id).toBe('bell-a');

            view.update({ id: 'bell-b', className: 'ml-2', 'data-ref': 'two' } as never);

            expect(trigger().id).toBe('bell-b');
            expect(trigger().getAttribute('data-ref')).toBe('two');
            expect(trigger().classList.contains('ml-2')).toBe(true);
        });

        it('does not let a consumer overwrite its data-slot, type or accessible name', () => {
            mountList({ 'data-slot': 'mine', type: 'submit' } as never);
            expect(trigger().getAttribute('data-slot')).toBe('notification-list-trigger');
            expect(trigger().getAttribute('type')).toBe('button');
            // A fresh mount, so the query below reads the bell that was given the consumer name.
            cleanup();
            mountList({ 'aria-label': 'Mine' });
            expect(
                document.querySelectorAll('[data-slot="notification-list-trigger"]'),
            ).toHaveLength(1);
            expect(trigger().getAttribute('aria-label')).toBe('Notifications (2 unread)');
        });

        it('lands the ref on the bell button', () => {
            const ref = createRef<HTMLButtonElement>();
            mountList({ ref } as never);
            expect(ref.current).toBe(trigger());
            expect(ref.current?.tagName).toBe('BUTTON');
        });

        it('erases nothing it writes when a consumer prop is undefined', () => {
            mountList({
                type: undefined,
                'data-slot': undefined,
                'aria-label': undefined,
                className: undefined,
                id: undefined,
            } as never);
            expect(trigger().getAttribute('type')).toBe('button');
            expect(trigger().getAttribute('data-slot')).toBe('notification-list-trigger');
            expect(trigger().getAttribute('aria-label')).toBe('Notifications (2 unread)');
            expect(trigger().classList.contains('rounded-full')).toBe(true);
            expect(trigger().id).not.toBe('');
        });

        it('draws no panel until it is opened', async () => {
            mountList();
            expect(panel()).toBeNull();
            await open();
            expect(panel()).not.toBeNull();
        });

        it('says what the panel is doing, whatever aria-expanded, aria-controls or data-state a consumer passes', async () => {
            mountList({
                'aria-expanded': 'true',
                'aria-controls': 'elsewhere',
                'data-state': 'bogus',
            } as never);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().getAttribute('data-state')).toBe('closed');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);

            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('data-state')).toBe('open');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()!.id);
            expect(panel()!.getAttribute('aria-labelledby')).toBe(trigger().id);
        });

        it('lets a consumer onClick run first, and its preventDefault keeps the panel shut', async () => {
            const onClick = vi.fn((event: { preventDefault: () => void }) =>
                event.preventDefault(),
            );
            mountList({ onClick } as never);
            await open();
            expect(onClick).toHaveBeenCalledTimes(1);
            expect(panel()).toBeNull();
        });

        it('counts the unread items and nothing else', () => {
            mountList();
            expect(trigger().querySelector('[data-slot="badge"]')?.textContent).toBe('2');
            expect(trigger().querySelector('[data-slot="badge"]')?.className).toContain(
                'absolute -top-1 -right-1 min-w-5 justify-center px-1',
            );
        });

        it('draws no count when nothing is unread', () => {
            mountList({ items: [items[1]!] });
            expect(trigger().querySelector('[data-slot="badge"]')).toBeNull();
            expect(trigger().getAttribute('aria-label')).toBe('Notifications');
        });

        it('draws no count and the plain name with no items at all', () => {
            mountList({ items: [] });
            expect(trigger().querySelector('[data-slot="badge"]')).toBeNull();
            expect(trigger().getAttribute('aria-label')).toBe('Notifications');
        });

        const many = (unread: number): Entry[] =>
            Array.from({ length: unread }, (_, index) => ({
                id: `n${index}`,
                title: `Item ${index}`,
                readAt: null,
            }));

        it('reads in full when no cap is given', () => {
            mountList({ items: many(120) });
            expect(trigger().querySelector('[data-slot="badge"]')?.textContent).toBe('120');
        });

        it('caps above the cap and reads plainly at it', () => {
            mountList({ items: many(10), cap: 9 });
            expect(trigger().querySelector('[data-slot="badge"]')?.textContent).toBe('9+');
            cleanup();
            mountList({ items: many(9), cap: 9 });
            expect(trigger().querySelector('[data-slot="badge"]')?.textContent).toBe('9');
        });

        it('draws its own bell, and lets a consumer replace it through the bell prop', () => {
            mountList();
            expect(trigger().querySelector('svg')).not.toBeNull();
            cleanup();
            mountList({ bell: <b data-testid="mine">x</b> });
            expect(trigger().querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(trigger().querySelector('svg')).toBeNull();
        });

        it('falls back to its own bell for a bell that draws nothing', () => {
            mountList({ bell: '  ' });
            expect(trigger().querySelector('svg')).not.toBeNull();
            cleanup();
            mountList({ bell: null });
            expect(trigger().querySelector('svg')).not.toBeNull();
        });
    });

    describe('the open state', () => {
        it('reports the open state it is driven by, and the panel shell keeps its own', async () => {
            const onOpenChange = vi.fn();
            mountList({ onOpenChange });
            await open();
            expect(onOpenChange).toHaveBeenCalledWith(true);
            expect(panel()).not.toBeNull();
        });

        it('starts open with defaultOpen', async () => {
            mountList({ defaultOpen: true });
            await settle();
            expect(panel()).not.toBeNull();
        });

        it('is the parent’s when open is given: a press reports and the panel stays as told', async () => {
            const onOpenChange = vi.fn();
            const view = mountList({ open: false, onOpenChange });
            await open();
            expect(onOpenChange).toHaveBeenCalledWith(true);
            expect(panel()).toBeNull();

            view.update({ open: true, onOpenChange });
            await settle();
            expect(panel()).not.toBeNull();
        });

        it('keeps the row event and the panel model apart: onOpen is a row, onOpenChange the panel', async () => {
            const onOpen = vi.fn();
            const onOpenChange = vi.fn();
            mountList({ onOpen, onOpenChange });
            await open();
            expect(onOpen).not.toHaveBeenCalled();
            await press('notification-open-a');
            expect(onOpen).toHaveBeenCalledTimes(1);
            expect(onOpen).toHaveBeenCalledWith('a');
            expect(onOpenChange).toHaveBeenCalledTimes(1);
            expect(onOpenChange).toHaveBeenCalledWith(true);
        });
    });

    describe('the panel', () => {
        it('is the popover shell, aligned to the end, unpadded and 24rem wide', async () => {
            mountList();
            await open();
            expect(panel()!.classList.contains('w-96')).toBe(true);
            expect(panel()!.classList.contains('p-0')).toBe(true);
            expect(panel()!.classList.contains('p-2')).toBe(false);
            expect(panel()!.getAttribute('data-align')).toBe('end');
        });
    });

    describe('the rows', () => {
        it('draws one row per item, in the order given, and the row prop draws the content', async () => {
            mountList();
            await open();
            expect(rows().map((el) => el.textContent)).toEqual([
                expect.stringContaining('Frame ready'),
                expect.stringContaining('Wheel delivered'),
                expect.stringContaining('Brake pads low'),
            ]);
        });

        it('hands the row prop the item it draws', async () => {
            const seen: Notification[] = [];
            mountList({
                row: ({ item }) => {
                    seen.push(item);
                    return <i>{item.id}</i>;
                },
            });
            await open();
            expect(seen.map((item) => item.id)).toContain('b');
            expect(seen.find((item) => item.id === 'b')).toBe(items[1]);
        });

        it('marks an unread row as unread and a read one as read', async () => {
            mountList();
            await open();
            expect(rows().map((el) => el.getAttribute('data-unread'))).toEqual([
                'true',
                'false',
                'true',
            ]);
        });

        it('keeps the row classes and the unread dot as the Vue family draws them', async () => {
            mountList();
            await open();
            expect(rows()[0]!.className).toBe(
                'border-border flex items-stretch border-b last:border-b-0',
            );
            const dot = (index: number) =>
                byTestid(`notification-open-${['a', 'b', 'c'][index]}`)!.querySelector('span')!;
            expect(dot(0).getAttribute('aria-hidden')).toBe('true');
            expect(dot(0).className).toBe('mt-1.5 size-2 shrink-0 rounded-full bg-primary');
            expect(dot(1).className).toBe('mt-1.5 size-2 shrink-0 rounded-full bg-transparent');
        });

        it('reports both the open and the read, in that order, for one gesture on an unread row', async () => {
            const log: string[] = [];
            mountList({
                onOpen: (id) => log.push(`open:${id}`),
                onRead: (id) => log.push(`read:${id}`),
            });
            await open();
            await press('notification-open-a');
            expect(log).toEqual(['open:a', 'read:a']);
        });

        it('reports only the open for a row that is already read', async () => {
            const log: string[] = [];
            mountList({
                onOpen: (id) => log.push(`open:${id}`),
                onRead: (id) => log.push(`read:${id}`),
            });
            await open();
            await press('notification-open-b');
            expect(log).toEqual(['open:b']);
        });

        it('marks one read without opening it, and only on an unread row', async () => {
            const log: string[] = [];
            mountList({
                onOpen: (id) => log.push(`open:${id}`),
                onRead: (id) => log.push(`read:${id}`),
            });
            await open();
            expect(byTestid('notification-read-item-b')).toBeNull();
            await press('notification-read-item-c');
            expect(log).toEqual(['read:c']);
        });

        it('treats a row whose readAt is missing as read: no mark button, only the open', async () => {
            const log: string[] = [];
            mountList({
                items: [{ id: 'x' } as unknown as Notification],
                onOpen: (id) => log.push(`open:${id}`),
                onRead: (id) => log.push(`read:${id}`),
            });
            await open();
            expect(rows()[0]!.getAttribute('data-unread')).toBe('false');
            expect(byTestid('notification-read-item-x')).toBeNull();
            await press('notification-open-x');
            expect(log).toEqual(['open:x']);
            expect(trigger().querySelector('[data-slot="badge"]')).toBeNull();
        });

        it('draws two items whose ids are alike as two rows, each pressing its own id', async () => {
            const log: string[] = [];
            const like: Notification[] = ['1', '01', 'n:1', '1 ', 'row:1'].map((id) => ({
                id,
                readAt: null,
            }));
            mountList({ items: like, onRead: (id) => log.push(id) });
            await open();
            expect(rows()).toHaveLength(5);
            const ids = like.map((item) => byTestid(`notification-open-${item.id}`)?.id);
            expect(new Set(ids).size).toBe(5);
            await press('notification-read-item-n:1');
            expect(log).toEqual(['n:1']);
        });

        it('draws a row and a chip side by side when a filter key equals an item id', async () => {
            const log: string[] = [];
            mountList({
                items: [{ id: 'unread', readAt: null }],
                onFilter: (k) => log.push(`filter:${k}`),
                onOpen: (id) => log.push(`open:${id}`),
            });
            await open();
            await press('notification-filter-unread');
            await press('notification-open-unread');
            expect(log).toEqual(['filter:unread', 'open:unread']);
            expect(rows()).toHaveLength(1);
            expect(chips()).toHaveLength(2);
        });

        it('draws a row when the item list changes under it, and drops the one that went', async () => {
            const view = mountList();
            await open();
            view.update({ items: [items[2]!, { id: 'd', title: 'New', readAt: null }] });
            await settle();
            expect(rows().map((el) => el.textContent)).toEqual([
                expect.stringContaining('Brake pads low'),
                expect.stringContaining('New'),
            ]);
        });
    });

    describe('read-all', () => {
        it('is reachable and reports once', async () => {
            const onReadAll = vi.fn();
            mountList({ onReadAll });
            await open();
            await press('notification-read-all');
            expect(onReadAll).toHaveBeenCalledTimes(1);
            expect(onReadAll).toHaveBeenCalledWith();
        });

        it('is not gated on the unread items it was handed', async () => {
            const onReadAll = vi.fn();
            mountList({ items: [items[1]!], onReadAll });
            await open();
            expect((byTestid('notification-read-all') as HTMLButtonElement).disabled).toBe(false);
            await press('notification-read-all');
            expect(onReadAll).toHaveBeenCalledTimes(1);
        });

        it('keeps its class string as the Vue family writes it', async () => {
            mountList();
            await open();
            expect(byTestid('notification-read-all')!.className).toBe(
                'text-primary hover:bg-accent focus-visible:ring-ring rounded-md px-2 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset',
            );
        });
    });

    describe('the filters', () => {
        it('carries a pressed state, with exactly the active chip pressed', async () => {
            mountList({ activeFilter: 'unread' });
            await open();
            expect(chips().map((chip) => chip.getAttribute('aria-pressed'))).toEqual([
                'false',
                'true',
            ]);
        });

        // Reddened by taking `focus-visible:ring-primary-foreground` off the active branch: the
        // chip's inset ring is then `--ring` over `--primary`, the same colour in five of six pairs.
        // The class lists are compared exactly on the ring colour, so `ring-ring/50` cannot pass.
        it('draws the focus ring of the pressed chip in its own ink, and the others in --ring', async () => {
            mountList({ activeFilter: 'unread' });
            await open();
            const ringColours = (id: string) =>
                [...(byTestid(id)?.classList ?? [])].filter(
                    (name) =>
                        name.startsWith('focus-visible:ring-') && !/ring-(2|inset)$/.test(name),
                );
            expect(ringColours('notification-filter-unread')).toEqual([
                'focus-visible:ring-primary-foreground',
            ]);
            expect(ringColours('notification-filter-all')).toEqual(['focus-visible:ring-ring']);
        });

        it('keeps the chip classes of both states, inset ring included', async () => {
            mountList({ activeFilter: 'unread' });
            await open();
            const base =
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset';
            for (const name of base.split(' ')) {
                expect(byTestid('notification-filter-all')!.classList.contains(name), name).toBe(
                    true,
                );
            }
            for (const name of 'bg-primary text-primary-foreground border-primary font-semibold hover:bg-primary'.split(
                ' ',
            )) {
                expect(byTestid('notification-filter-unread')!.classList.contains(name), name).toBe(
                    true,
                );
            }
            expect(byTestid('notification-filter-all')!.classList.contains('bg-primary')).toBe(
                false,
            );
        });

        it('draws the count on the chip that has one, and a count of 0 as 0', async () => {
            mountList({
                activeFilter: 'unread',
                filters: [
                    ...filters,
                    { key: 'none', label: 'None', count: 0 },
                    { key: 'x', label: 'X' },
                ],
            });
            await open();
            expect(byTestid('notification-filter-unread')?.textContent).toContain('Unread');
            expect(byTestid('notification-filter-unread')?.textContent).toContain('2');
            expect(
                byTestid('notification-filter-none')?.querySelector(
                    '[data-slot="notification-chip-count"]',
                )?.textContent,
            ).toBe('0');
            expect(
                byTestid('notification-filter-x')?.querySelector(
                    '[data-slot="notification-chip-count"]',
                ),
            ).toBeNull();
        });

        it('reports the chip chosen and does not filter the items itself', async () => {
            const onFilter = vi.fn();
            mountList({ activeFilter: 'unread', onFilter });
            await open();
            expect(rows()).toHaveLength(3);
            await press('notification-filter-all');
            expect(onFilter.mock.calls).toEqual([['all']]);
            expect(rows()).toHaveLength(3);
        });

        it('presses no chip for a filter key it does not hold, and draws no chips for no filters', async () => {
            mountList({ activeFilter: 'nonsense' });
            await open();
            expect(chips().map((chip) => chip.getAttribute('aria-pressed'))).toEqual([
                'false',
                'false',
            ]);
            cleanup();
            mountList({ filters: [], activeFilter: 'all' });
            await open();
            expect(chips()).toHaveLength(0);
            expect(byTestid('notification-read-all')).not.toBeNull();
        });
    });

    describe('the empty and loading states', () => {
        it('says so when there is nothing to show', async () => {
            mountList({ items: [] });
            await open();
            expect(status()?.getAttribute('data-state')).toBe('empty');
            expect(status()?.textContent).toContain('No notifications');
            expect(document.body.querySelectorAll('ul')).toHaveLength(0);
            expect(rows()).toHaveLength(0);
        });

        it('says it is loading, instead of claiming emptiness', async () => {
            mountList({ items: [], loading: true });
            await open();
            expect(status()?.getAttribute('data-state')).toBe('loading');
            expect(status()?.textContent).toContain('Loading notifications');
        });

        it('keeps the rows it has while it loads more', async () => {
            mountList({ loading: true });
            await open();
            expect(status()?.getAttribute('data-state')).toBe('loading');
            expect(rows()).toHaveLength(3);
        });

        it('shows the row count, hidden from sight, when it has rows', async () => {
            mountList();
            await open();
            expect(status()?.getAttribute('data-state')).toBe('ready');
            expect(status()?.className).toBe('sr-only');
            expect(status()?.textContent).toContain('3');
        });

        it('draws the empty and loading line in the quiet ink, centred', async () => {
            mountList({ items: [] });
            await open();
            expect(status()?.className).toBe('text-muted-foreground px-3 py-5 text-center text-sm');
        });

        // A live region is announced when its text CHANGES; one inserted already holding its
        // text is announced unreliably. So the same element must stay mounted across the change.
        it('keeps one status element mounted and changes its text when loading ends', async () => {
            const view = mountList({ items: [], loading: true });
            await open();
            const before = status()!;
            expect(before.getAttribute('role')).toBe('status');
            const loadingText = before.textContent;

            view.update({ loading: false });
            await settle();
            expect(status()).toBe(before);
            expect(before.textContent).not.toBe(loadingText);
            expect(before.textContent).toContain('No notifications');
            expect(document.body.querySelectorAll('[role="status"]')).toHaveLength(1);

            view.update({ loading: false, items });
            await settle();
            expect(status()).toBe(before);
            expect(before.textContent).toContain('3');
            expect(before.getAttribute('data-state')).toBe('ready');
        });

        it('lets emptyLabel and loadingLabel replace the contract’s words for one instance', async () => {
            mountList({ items: [], emptyLabel: 'Nothing here', loadingLabel: 'Fetching' });
            await open();
            expect(status()?.textContent).toBe('Nothing here');
            cleanup();
            mountList({
                items: [],
                loading: true,
                emptyLabel: 'Nothing here',
                loadingLabel: 'Fetching',
            });
            await open();
            expect(status()?.textContent).toBe('Fetching');
        });

        // Review Focus 4: no items, a filter that matches none, nothing unread.
        it('with no items: the empty text, mark-all still enabled and reporting, no handler needed, nothing thrown', async () => {
            mountList({ items: [], activeFilter: 'unread' });
            await open();
            expect(status()?.textContent).toContain('No notifications');
            expect((byTestid('notification-read-all') as HTMLButtonElement).disabled).toBe(false);
            // React reports an error thrown in a handler on `window`, never to the caller of
            // `dispatchEvent`, so that is where a throw is looked for.
            const errors: unknown[] = [];
            const onError = (event: ErrorEvent) => {
                errors.push(event.error);
                event.preventDefault();
            };
            window.addEventListener('error', onError);
            try {
                fireEvent.click(byTestid('notification-read-all')!);
                fireEvent.click(byTestid('notification-filter-all')!);
            } finally {
                window.removeEventListener('error', onError);
            }
            expect(errors).toEqual([]);
            expect(panel()).not.toBeNull();
            expect(trigger().querySelector('[data-slot="badge"]')).toBeNull();
        });

        it('with no items, mark-all reports once and nothing else is reported', async () => {
            const log = vi.fn();
            mountList({
                items: [],
                onOpen: () => log('open'),
                onRead: () => log('read'),
                onReadAll: () => log('read-all'),
                onFilter: () => log('filter'),
            });
            await open();
            await press('notification-read-all');
            expect(log.mock.calls).toEqual([['read-all']]);
        });

        it('with a filter that matches none (the consumer hands an empty list): the empty text under a pressed chip', async () => {
            mountList({ items: [], activeFilter: 'unread' });
            await open();
            expect(status()?.getAttribute('data-state')).toBe('empty');
            expect(byTestid('notification-filter-unread')?.getAttribute('aria-pressed')).toBe(
                'true',
            );
        });

        it('with nothing unread: no count, the plain name, no mark-one buttons, mark-all enabled', async () => {
            const onReadAll = vi.fn();
            mountList({ items: [items[1]!], onReadAll });
            await open();
            expect(trigger().getAttribute('aria-label')).toBe('Notifications');
            expect(
                document.body.querySelectorAll('[data-testid^="notification-read-item-b"]'),
            ).toHaveLength(0);
            expect(status()?.getAttribute('data-state')).toBe('ready');
            await press('notification-read-all');
            expect(onReadAll).toHaveBeenCalledTimes(1);
        });
    });

    describe('copy and names', () => {
        const german = (extra: Partial<ListProps> = {}) =>
            render(
                <UiLabelsProvider
                    labels={{
                        notificationsNameUnread: 'Benachrichtigungen ({count} ungelesen)',
                        notificationsName: 'Benachrichtigungen',
                        notificationsReadAll: 'Alle als gelesen markieren',
                        notificationsReadOne: 'Als gelesen markieren',
                    }}
                >
                    <NotificationList
                        items={items}
                        filters={filters}
                        activeFilter="all"
                        row={row}
                        {...extra}
                    />
                </UiLabelsProvider>,
            );

        it('takes the trigger name from the registry with no English left in it', () => {
            german();
            const name = trigger().getAttribute('aria-label');
            expect(name).toBe('Benachrichtigungen (2 ungelesen)');
            expect(name).not.toMatch(/notifications|unread/i);
        });

        it('takes the panel buttons from the registry too', async () => {
            german();
            await open();
            expect(byTestid('notification-read-all')?.textContent).toContain('Alle als gelesen');
            expect(byTestid('notification-read-item-a')?.getAttribute('aria-label')).toBe(
                'Als gelesen markieren',
            );
            expect(byTestid('notification-read-item-a')?.getAttribute('title')).toBe(
                'Als gelesen markieren',
            );
        });

        it('lets a prop override the registry for one instance, and the name whole', async () => {
            mountList({ label: 'Inbox', readAllLabel: 'Clear', readOneLabel: 'Done' });
            expect(trigger().getAttribute('aria-label')).toBe('Inbox');
            await open();
            expect(byTestid('notification-read-all')?.textContent).toContain('Clear');
            expect(byTestid('notification-read-item-a')?.getAttribute('aria-label')).toBe('Done');
        });

        it('gives a row whose id is all its own test id, apart from the mark-all button', async () => {
            mountList({ items: [{ id: 'all', readAt: null }, items[0]!] });
            await open();
            const marks = document.body.querySelectorAll('[data-testid^="notification-read-"]');
            const testids = [...marks].map((el) => el.getAttribute('data-testid'));
            expect(new Set(testids).size).toBe(testids.length);
            expect(byTestid('notification-read-item-all')).not.toBeNull();
            expect(byTestid('notification-read-all')).not.toBe(
                byTestid('notification-read-item-all'),
            );
        });

        it('describes a button by its own row when ids differ only by whitespace', async () => {
            mountList({
                items: [
                    { id: '1', readAt: null },
                    { id: '1 ', readAt: null },
                ],
            });
            await open();
            const buttons = ['1', '1 '].map((id) => byTestid(`notification-read-item-${id}`)!);
            const opens = ['1', '1 '].map((id) => byTestid(`notification-open-${id}`)!);
            buttons.forEach((button, index) => {
                const described = button.getAttribute('aria-describedby') ?? '';
                expect(described).not.toMatch(/\s/);
                expect(document.getElementById(described)).toBe(opens[index]);
            });
        });

        it('points each mark-read button at its own row, so two are distinguishable', async () => {
            mountList();
            await open();
            const targets = ['a', 'c'].map((id) => {
                const described = byTestid(`notification-read-item-${id}`)?.getAttribute(
                    'aria-describedby',
                );
                const target = document.getElementById(described ?? '');
                expect(target, id).toBe(byTestid(`notification-open-${id}`));
                return described;
            });
            expect(targets[0]).not.toBe(targets[1]);
        });

        it('keeps the open buttons’ ids apart between two lists on one page', async () => {
            render(
                <>
                    <NotificationList
                        items={items}
                        filters={filters}
                        activeFilter="all"
                        row={row}
                    />
                    <NotificationList
                        items={items}
                        filters={filters}
                        activeFilter="all"
                        row={row}
                        defaultOpen
                    />
                </>,
            );
            await settle();
            const ids = [
                ...document.body.querySelectorAll('[data-testid^="notification-open-"]'),
            ].map((el) => el.id);
            expect(new Set(ids).size).toBe(ids.length);
            expect(ids.every((id) => id !== '')).toBe(true);
        });

        it('lets a consumer replace the read-one glyph through the check prop', async () => {
            mountList({ check: <b data-testid="mine">v</b> });
            await open();
            const button = byTestid('notification-read-item-a');
            expect(button?.querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(button?.querySelector('svg')).toBeNull();
            expect(
                byTestid('notification-read-item-c')?.querySelector('[data-testid="mine"]'),
            ).not.toBeNull();
            expect(byTestid('notification-read-item-b')).toBeNull();
        });

        it('draws the check by default, and for a check that draws nothing', async () => {
            mountList({ check: false });
            await open();
            expect(byTestid('notification-read-item-a')?.querySelector('svg')).not.toBeNull();
        });

        it('draws nothing for a row without the row prop, and warns once', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            mountList({ row: undefined });
            await open();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('row');
            expect(byTestid('notification-open-a')?.textContent?.trim()).toBe('');
        });

        it('warns once for a missing row under StrictMode, which runs the effect twice', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            render(
                <StrictMode>
                    <NotificationList items={items} filters={filters} activeFilter="all" />
                </StrictMode>,
            );
            expect(warn).toHaveBeenCalledTimes(1);
        });

        it('warns again when the row goes missing a second time', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const base = { items, filters, activeFilter: 'all' };
            const view = render(<NotificationList {...base} />);
            view.rerender(<NotificationList {...base} row={row} />);
            view.rerender(<NotificationList {...base} />);
            expect(warn).toHaveBeenCalledTimes(2);
        });

        it('does not warn about a missing row when there is no item', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            mountList({ row: undefined, items: [] });
            await open();
            expect(warn).not.toHaveBeenCalled();
        });
    });

    // Review Focus 2. What the Vue family does is probed (a mount outside the repository, in jsdom):
    // the panel's first focus lands on the first chip; ArrowDown is left alone and moves nothing;
    // Tab on the last control stays inside the panel and the panel stays open (the engine's focus
    // scope loops, as the Vue shell's does); Shift+Tab on the first control wraps to the last;
    // Escape closes the panel and puts focus back on the bell.
    describe('the keyboard in the panel', () => {
        const tabbables = () =>
            [...panel()!.querySelectorAll<HTMLElement>('button')].filter(
                (el) => !el.hasAttribute('disabled'),
            );

        it('puts the first focus on the first filter chip', async () => {
            mountList();
            await open();
            expect(focused()).toBe(byTestid('notification-filter-all'));
        });

        it('leaves the arrow keys alone: not cancelled, focus does not move', async () => {
            mountList();
            await open();
            const start = focused();
            expect(await key(start!, 'ArrowDown')).toBe(true);
            expect(focused()).toBe(start);
            expect(await key(start!, 'ArrowUp')).toBe(true);
            expect(focused()).toBe(start);
            expect(panel()).not.toBeNull();
        });

        it('does not close on Tab; at the last control it wraps to the first, cancelled, inside the panel', async () => {
            mountList();
            await open();
            const list = tabbables();
            const last = list[list.length - 1]!;
            last.focus();
            expect(await key(last, 'Tab')).toBe(false);
            expect(panel()).not.toBeNull();
            expect(focused()).toBe(list[0]);
            // Tab in the middle of the panel is the browser's: not cancelled, panel stays open.
            expect(await key(list[1]!, 'Tab')).toBe(true);
            expect(panel()).not.toBeNull();
        });

        it('wraps Shift+Tab on the first control to the last, and keeps the panel open', async () => {
            mountList();
            await open();
            const list = tabbables();
            expect(focused()).toBe(list[0]);
            expect(await key(list[0]!, 'Tab', { shiftKey: true })).toBe(false);
            expect(panel()).not.toBeNull();
            expect(focused()).toBe(list[list.length - 1]);
        });

        it('lists its controls in reading order: chips, mark-all, then each row’s open and mark buttons', async () => {
            mountList();
            await open();
            expect(tabbables().map((el) => el.getAttribute('data-testid'))).toEqual([
                'notification-filter-all',
                'notification-filter-unread',
                'notification-read-all',
                'notification-open-a',
                'notification-read-item-a',
                'notification-open-b',
                'notification-open-c',
                'notification-read-item-c',
            ]);
        });

        it('closes on Escape with focus back on the bell, and reports the close', async () => {
            const onOpenChange = vi.fn();
            mountList({ onOpenChange });
            await open();
            await key(focused()!, 'Escape');
            expect(panel()).toBeNull();
            expect(focused()).toBe(trigger());
            expect(onOpenChange).toHaveBeenLastCalledWith(false);
        });

        it('closes on an outside press', async () => {
            mountList();
            await open();
            fireEvent.pointerDown(document.body, { pointerType: 'mouse', button: 0 });
            fireEvent.click(document.body);
            await settle();
            expect(panel()).toBeNull();
        });

        it('takes a bare press on the bell as a close, too', async () => {
            mountList();
            await open();
            await open();
            expect(panel()).toBeNull();
        });

        describe('inside an open dialog', () => {
            function InDialog({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
                const [state] = useState(items);
                return (
                    <Dialog open onOpenChange={onOpenChange} title="Inbox">
                        <NotificationList
                            items={state}
                            filters={filters}
                            activeFilter="all"
                            row={row}
                        />
                    </Dialog>
                );
            }

            it('closes the panel on the first Escape and the dialog on the next', async () => {
                const onOpenChange = vi.fn();
                render(<InDialog onOpenChange={onOpenChange} />);
                await open();
                expect(panel()).not.toBeNull();

                await key(focused()!, 'Escape');
                expect(panel()).toBeNull();
                expect(onOpenChange).not.toHaveBeenCalled();
                expect(focused()).toBe(trigger());

                await key(trigger(), 'Escape');
                expect(onOpenChange).toHaveBeenCalledWith(false);
            });

            it('is not dismissed the dialog by a press inside the panel', async () => {
                const onOpenChange = vi.fn();
                render(<InDialog onOpenChange={onOpenChange} />);
                await open();
                fireEvent.pointerDown(byTestid('notification-open-b')!, {
                    pointerType: 'mouse',
                    button: 0,
                });
                fireEvent.click(byTestid('notification-open-b')!);
                await settle();
                expect(onOpenChange).not.toHaveBeenCalled();
            });

            it('draws the panel on the popover layer', async () => {
                render(<InDialog onOpenChange={() => {}} />);
                await open();
                expect(panel()!.classList.contains('z-50')).toBe(true);
            });
        });
    });

    it('draws no grouping: the rows are one flat list', async () => {
        mountList();
        await open();
        expect(
            document.body.querySelectorAll('[role="group"], [data-slot="notification-group"]'),
        ).toHaveLength(0);
        expect(document.body.querySelectorAll('ul')).toHaveLength(1);
    });

    it('is on the root barrel, and nothing from its types module is a value', () => {
        expect(typeof barrel.NotificationList).toBe('function');
        expect(Object.keys(barrel)).not.toContain('Notification');
        expect(Object.keys(barrel)).not.toContain('NotificationFilter');
    });
});

describe('the count from the application', () => {
    const badge = () => trigger().querySelector('[data-slot="badge"]');
    const eight: Entry[] = Array.from({ length: 8 }, (_, index) => ({
        id: `n${index}`,
        title: `Job #${1042 + index}`,
        readAt: index < 3 ? null : '2026-11-30T09:00:00Z',
    }));

    it('keeps the derived count without unreadCount', () => {
        mountList({ items: eight });
        expect(badge()?.textContent).toBe('3');
        expect(trigger().getAttribute('aria-label')).toBe('Notifications (3 unread)');
    });

    it('shows the server’s count', () => {
        mountList({ items: eight, unreadCount: 30 });
        expect(badge()?.textContent).toBe('30');
        expect(trigger().getAttribute('aria-label')).toBe('Notifications (30 unread)');
    });

    it('caps the server’s count', () => {
        mountList({ items: eight, unreadCount: 30, cap: 9 });
        expect(badge()?.textContent).toBe('9+');
    });

    it('offers mark-all from the server’s count', async () => {
        mountList({ items: [items[1]!], unreadCount: 4 });
        expect(badge()?.textContent).toBe('4');
        await open();
        expect(byTestid('notification-read-all')).not.toBeNull();
    });

    it('hides the count at zero', () => {
        mountList({ unreadCount: 0 });
        expect(badge()).toBeNull();
        expect(trigger().getAttribute('aria-label')).toBe('Notifications');
    });

    it('reads a negative or fractional count safely', () => {
        const negative = mountList({ unreadCount: -2 });
        expect(badge()).toBeNull();
        negative.unmount();
        mountList({ unreadCount: 3.7 });
        expect(badge()?.textContent).toBe('3');
    });

    it('warns about NaN', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        mountList({ unreadCount: Number.NaN });
        expect(badge()).toBeNull();
        expect(warn).toHaveBeenCalled();
        expect(String(warn.mock.calls[0]![0])).toContain('unreadCount');
    });

    // Fails if: an infinite count prints "Infinity" in the badge and the name, or reads otherwise
    // than NaN does.
    it('reads an infinite count as NaN is read', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        for (const given of [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
            const view = mountList({ items: eight, unreadCount: given });
            expect(badge()).toBeNull();
            expect(trigger().getAttribute('aria-label')).toBe('Notifications');
            view.unmount();
        }
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });

    // Fails if: a server field handed on as `null` hides the derived count instead of being absent.
    it('reads null as no count given', () => {
        mountList({ items: eight, unreadCount: null });
        expect(badge()?.textContent).toBe('3');
    });
});
