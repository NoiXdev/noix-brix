import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { NotificationList } from './NotificationList';
import type { Notification } from './notifications';

installDomShims();

interface Entry extends Notification {
    title: string;
}

const items: Entry[] = [
    { id: 'a', title: 'Frame ready', readAt: null },
    { id: 'b', title: 'Wheel delivered', readAt: '2026-11-30T09:00:00Z' },
    { id: 'c', title: 'Brake pads low', readAt: null },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

type ListProps = ComponentProps<typeof NotificationList>;

const row = ({ item }: { item: Notification }) => <span>{(item as Entry).title}</span>;

function mountList(overrides: Partial<ListProps> = {}) {
    const base: ListProps = { items, filters: [], activeFilter: 'all', row, ...overrides };
    const view = render(<NotificationList {...base} />);
    return {
        ...view,
        update: (next: Partial<ListProps>) =>
            view.rerender(<NotificationList {...base} {...next} />),
    };
}

const byTestid = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="popover-panel"]')!;
const all = (prefix: string) => [
    ...document.body.querySelectorAll<HTMLElement>(`[data-testid^="${prefix}"]`),
];
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function open() {
    fireEvent.click(
        document.body.querySelector<HTMLElement>('[data-slot="notification-list-trigger"]')!,
    );
    await settle();
}

describe('NotificationList, mark as unread and dismiss', () => {
    it("draws today's markup without the two props", async () => {
        const plain = mountList();
        await open();
        const today = panel().innerHTML;
        plain.unmount();
        document.body.innerHTML = '';

        mountList({ unreadable: false, dismissible: false });
        await open();
        // The ids carry the instance's own prefix, so they are read apart from the rest.
        const strip = (html: string) => html.replace(/_r_\w+_-open/g, 'open');
        expect(strip(panel().innerHTML)).toBe(strip(today));
        expect(all('notification-unread-item-')).toEqual([]);
        expect(all('notification-dismiss-item-')).toEqual([]);
    });

    it('draws mark-as-unread on a read row only, with unreadable', async () => {
        mountList({ unreadable: true });
        await open();
        expect(all('notification-unread-item-').map((el) => el.dataset.testid)).toEqual([
            'notification-unread-item-b',
        ]);
        expect(all('notification-read-item-').map((el) => el.dataset.testid)).toEqual([
            'notification-read-item-a',
            'notification-read-item-c',
        ]);
        const button = byTestid('notification-unread-item-b')!;
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-label')).toBe('Mark as unread');
        expect(button.getAttribute('title')).toBe('Mark as unread');
        expect(button.getAttribute('aria-describedby')).toBe(byTestid('notification-open-b')!.id);
        // The row's existing action column: the same look as the mark-read button.
        expect(button.className).toBe(byTestid('notification-read-item-a')!.className);
        expect(button.querySelector('svg')?.getAttribute('class')).toBe('size-3.5');
    });

    it('draws a dismiss button after every row, with dismissible', async () => {
        mountList({ dismissible: true });
        await open();
        expect(all('notification-dismiss-item-').map((el) => el.dataset.testid)).toEqual([
            'notification-dismiss-item-a',
            'notification-dismiss-item-b',
            'notification-dismiss-item-c',
        ]);
        const button = byTestid('notification-dismiss-item-a')!;
        expect(button.getAttribute('aria-label')).toBe('Dismiss');
        expect(button.getAttribute('title')).toBe('Dismiss');
        expect(button.getAttribute('aria-describedby')).toBe(byTestid('notification-open-a')!.id);
        expect(button.className).toBe(byTestid('notification-read-item-a')!.className);
        // After the read action, last in its row.
        expect(button.parentElement!.lastElementChild).toBe(button);
        expect(button.previousElementSibling).toBe(byTestid('notification-read-item-a'));
        expect(all('notification-unread-item-')).toEqual([]);
    });

    it('draws both actions in order on a read row with both props', async () => {
        mountList({ unreadable: true, dismissible: true });
        await open();
        const line = byTestid('notification-open-b')!.parentElement!;
        expect([...line.children].map((el) => el.getAttribute('data-testid'))).toEqual([
            'notification-open-b',
            'notification-unread-item-b',
            'notification-dismiss-item-b',
        ]);
    });

    it('reports the id with onUnread and with onDismiss, and nothing else', async () => {
        const onUnread = vi.fn();
        const onDismiss = vi.fn();
        const onOpen = vi.fn();
        const onRead = vi.fn();
        mountList({ unreadable: true, dismissible: true, onUnread, onDismiss, onOpen, onRead });
        await open();
        fireEvent.click(byTestid('notification-unread-item-b')!);
        fireEvent.click(byTestid('notification-dismiss-item-c')!);
        expect(onUnread.mock.calls).toEqual([['b']]);
        expect(onDismiss.mock.calls).toEqual([['c']]);
        expect(onOpen).not.toHaveBeenCalled();
        expect(onRead).not.toHaveBeenCalled();
    });

    it('takes the glyphs from the unread and dismiss props', async () => {
        mountList({
            unreadable: true,
            dismissible: true,
            unread: <i data-glyph="unread" />,
            dismiss: <i data-glyph="dismiss" />,
        });
        await open();
        expect(
            byTestid('notification-unread-item-b')!.querySelector('[data-glyph="unread"]'),
        ).not.toBeNull();
        expect(
            byTestid('notification-dismiss-item-b')!.querySelector('[data-glyph="dismiss"]'),
        ).not.toBeNull();
    });

    it('draws an envelope with a dot and an x by default', async () => {
        mountList({ unreadable: true, dismissible: true, unread: null, dismiss: '' });
        await open();
        const envelope = byTestid('notification-unread-item-b')!.querySelector('svg')!;
        expect(envelope.querySelector('rect')).not.toBeNull();
        expect(envelope.querySelector('circle')?.getAttribute('fill')).toBe('currentColor');
        const cross = byTestid('notification-dismiss-item-b')!.querySelector('svg')!;
        expect(cross.getAttribute('class')).toBe('size-3.5');
    });

    it('keeps one button in place as a row turns unread, so focus stays on it', async () => {
        const view = mountList({ unreadable: true, open: true });
        await settle();
        const button = byTestid('notification-unread-item-b')!;
        act(() => button.focus());
        view.update({
            items: items.map((item) => (item.id === 'b' ? { ...item, readAt: null } : item)),
        });
        await settle();
        expect(byTestid('notification-read-item-b')).toBe(button);
        expect(document.activeElement).toBe(button);
        expect(button.getAttribute('aria-label')).toBe('Mark as read');
    });
});

describe('NotificationList, focus when a row leaves', () => {
    async function mountDriven(start: Entry[]) {
        const view = mountList({ items: start, dismissible: true, open: true });
        await settle();
        return (next: Entry[]) => view.update({ items: next });
    }

    it("moves to the next row's open button when the focused row is dismissed", async () => {
        const change = await mountDriven(items);
        act(() => byTestid('notification-dismiss-item-a')!.focus());
        change(items.filter((item) => item.id !== 'a'));
        await settle();
        expect(document.activeElement).toBe(byTestid('notification-open-b'));
    });

    it("moves to the previous row's open button when the last row leaves", async () => {
        const change = await mountDriven(items);
        act(() => byTestid('notification-open-c')!.focus());
        change(items.filter((item) => item.id !== 'c'));
        await settle();
        expect(document.activeElement).toBe(byTestid('notification-open-b'));
    });

    it('skips rows that leave with it, in both directions', async () => {
        const change = await mountDriven(items);
        act(() => byTestid('notification-dismiss-item-b')!.focus());
        change(items.filter((item) => item.id === 'a'));
        await settle();
        expect(document.activeElement).toBe(byTestid('notification-open-a'));
    });

    it('moves to the panel when no row is left', async () => {
        const change = await mountDriven([items[0]!]);
        act(() => byTestid('notification-dismiss-item-a')!.focus());
        change([]);
        await settle();
        expect(document.activeElement).toBe(panel());
    });

    it('leaves focus alone when another row leaves', async () => {
        const change = await mountDriven(items);
        const kept = byTestid('notification-dismiss-item-c')!;
        act(() => kept.focus());
        change(items.filter((item) => item.id !== 'a'));
        await settle();
        expect(document.activeElement).toBe(kept);
    });

    it('leaves focus alone when it has moved out of the rows', async () => {
        const change = await mountDriven(items);
        act(() => byTestid('notification-dismiss-item-a')!.focus());
        const readAll = byTestid('notification-read-all')!;
        act(() => readAll.focus());
        change([]);
        await settle();
        expect(document.activeElement).toBe(readAll);
    });
});
