import { useState, type ComponentProps } from 'react';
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
    { id: 's', title: '3 jobs are waiting for parts', readAt: null, expandable: true },
    { id: 'b', title: 'Wheel delivered', readAt: '2026-11-30T09:00:00Z', expandable: true },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

type ListProps = ComponentProps<typeof NotificationList>;

const row = ({ item }: { item: Notification }) => <span>{(item as Entry).title}</span>;
const details = ({ item }: { item: Notification }) => (
    <a href={`#${item.id}`} data-testid={`link-${item.id}`}>
        Jobs for {(item as Entry).title}
    </a>
);

function mountList(overrides: Partial<ListProps> = {}) {
    const base: ListProps = { items, filters: [], activeFilter: 'all', row, details, ...overrides };
    const view = render(<NotificationList {...base} />);
    return {
        ...view,
        update: (next: Partial<ListProps>) =>
            view.rerender(<NotificationList {...base} {...next} />),
    };
}

const byTestid = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="popover-panel"]')!;
const status = () => byTestid('notification-status')!;
const trigger = () =>
    document.body.querySelector<HTMLElement>('[data-slot="notification-list-trigger"]')!;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
// The ids carry the instance's own prefix, and the shell's ids its own counter, so both are read
// apart from the rest.
const strip = (html: string) => html.replace(/_r_\w+_/g, 'id');

async function open() {
    fireEvent.click(trigger());
    await settle();
}

/** The trigger and the panel as drawn, with the row alone and rows that do not open. */
async function markupOf(props: Partial<ListProps>) {
    const plain = items.map(({ id, title, readAt }) => ({ id, title, readAt }));
    const view = render(
        <NotificationList items={plain} filters={[]} activeFilter="all" row={row} {...props} />,
    );
    await open();
    const html = { trigger: strip(trigger().outerHTML), panel: strip(panel().innerHTML) };
    view.unmount();
    document.body.innerHTML = '';
    return html;
}

describe("NotificationList's panel additions, off", () => {
    it("draws today's markup with none of them", async () => {
        const today = await markupOf({});
        const off = await markupOf({
            error: false,
            hideReadAll: false,
            expanded: [],
            after: null,
            headAction: '',
            details,
        });
        expect(off).toEqual(today);
        // A stale id in the model draws nothing either.
        expect(await markupOf({ expanded: ['a', 'gone'] })).toEqual(today);
    });
});

describe('NotificationList, the error line', () => {
    it('says so in the one status line, keeps given rows and draws no foot', async () => {
        mountList({ error: true, unreadCount: 30 });
        await open();
        const line = status();
        expect(line.getAttribute('role')).toBe('status');
        expect(line.dataset.state).toBe('error');
        expect(line.textContent).toBe('Notifications could not be loaded.');
        expect(line.className).toContain('text-destructive');
        expect(line.className).not.toContain('sr-only');
        expect(line.nextElementSibling?.tagName).toBe('UL');
        expect(document.body.querySelectorAll('[data-slot="notification-row"]')).toHaveLength(3);
        expect(byTestid('notification-foot')).toBeNull();
        expect(byTestid('notification-retry')).toBeNull();
    });

    it('draws Try again only for onRetry, and calls it', async () => {
        const onRetry = vi.fn();
        const onOpen = vi.fn();
        mountList({ error: true, onRetry, onOpen });
        await open();
        const retry = byTestid('notification-retry')!;
        expect(retry.tagName).toBe('BUTTON');
        expect(retry.getAttribute('type')).toBe('button');
        expect(retry.dataset.slot).toBe('notification-retry');
        expect(retry.textContent).toBe('Try again');
        expect(retry.parentElement).toBe(status());
        expect(retry.className).toContain('text-primary');
        expect(retry.className).toContain('focus-visible:ring-inset');
        fireEvent.click(retry);
        expect(onRetry).toHaveBeenCalledTimes(1);
        expect(onOpen).not.toHaveBeenCalled();
    });

    it('takes the two overrides', async () => {
        mountList({
            error: true,
            errorLabel: 'The bench is offline.',
            retryLabel: 'Load again',
            onRetry: () => undefined,
        });
        await open();
        expect(status().textContent).toBe('The bench is offline.Load again');
        expect(byTestid('notification-retry')!.textContent).toBe('Load again');
    });

    it('reads as loading while loading, with no retry', async () => {
        mountList({ error: true, loading: true, onRetry: () => undefined });
        await open();
        expect(status().dataset.state).toBe('loading');
        expect(status().textContent).toBe('Loading notifications');
        expect(byTestid('notification-retry')).toBeNull();
    });

    it('says so with no rows at all', async () => {
        mountList({ error: true, items: [] });
        await open();
        expect(status().dataset.state).toBe('error');
        expect(status().textContent).toBe('Notifications could not be loaded.');
        expect(document.body.querySelector('ul')).toBeNull();
    });
});

describe('NotificationList, a row that opens in place', () => {
    it('makes the row a disclosure that names its region', async () => {
        mountList();
        await open();
        const button = byTestid('notification-open-s')!;
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.hasAttribute('aria-controls')).toBe(false);
        expect(byTestid('notification-details-s')).toBeNull();
        const chevron = button.querySelector<HTMLElement>('[data-slot="notification-chevron"]')!;
        expect(chevron.getAttribute('aria-hidden')).toBe('true');
        expect(button.lastElementChild).toBe(chevron);
        fireEvent.click(button);
        await settle();
        const region = byTestid('notification-details-s')!;
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(button.getAttribute('aria-controls')).toBe(region.id);
        expect(region.getAttribute('role')).toBe('region');
        expect(region.getAttribute('aria-labelledby')).toBe(button.id);
        expect(region.dataset.slot).toBe('notification-details');
        expect(region.tagName).toBe('DIV');
        expect(region.parentElement).toBe(button.parentElement);
        expect(region.parentElement!.lastElementChild).toBe(region);
        expect(region.querySelector('[data-testid="link-s"]')).not.toBeNull();
        expect(chevron.className).toContain('rotate-180');
    });

    it('toggles on a press and calls no onOpen; opening an unread row reads it once', async () => {
        const onRead = vi.fn();
        const onOpen = vi.fn();
        const onExpandedChange = vi.fn();
        mountList({ onRead, onOpen, onExpandedChange });
        await open();
        const button = byTestid('notification-open-s')!;
        fireEvent.click(button);
        await settle();
        expect(onRead.mock.calls).toEqual([['s']]);
        expect(onExpandedChange.mock.calls).toEqual([[['s']]]);
        fireEvent.click(button);
        await settle();
        expect(byTestid('notification-details-s')).toBeNull();
        expect(onExpandedChange.mock.calls).toEqual([[['s']], [[]]]);
        expect(onRead.mock.calls).toEqual([['s']]);
        expect(onOpen).not.toHaveBeenCalled();
    });

    it('calls nothing but the model when a read row opens', async () => {
        const onRead = vi.fn();
        const onOpen = vi.fn();
        mountList({ onRead, onOpen });
        await open();
        fireEvent.click(byTestid('notification-open-b')!);
        await settle();
        expect(onRead).not.toHaveBeenCalled();
        expect(onOpen).not.toHaveBeenCalled();
        expect(byTestid('notification-details-b')).not.toBeNull();
    });

    it('starts from defaultExpanded', async () => {
        mountList({ defaultExpanded: ['b'], open: true });
        await settle();
        expect(byTestid('notification-details-b')).not.toBeNull();
        expect(byTestid('notification-details-s')).toBeNull();
    });

    it('follows the model when the caller owns it', async () => {
        let set: (next: string[]) => void = () => undefined;
        let seen: string[] = [];
        function Parent() {
            const [expanded, setExpanded] = useState<string[]>(['b']);
            set = setExpanded;
            seen = expanded;
            return (
                <NotificationList
                    items={items}
                    filters={[]}
                    activeFilter="all"
                    open
                    row={row}
                    details={details}
                    expanded={expanded}
                    onExpandedChange={setExpanded}
                />
            );
        }
        render(<Parent />);
        await settle();
        expect(byTestid('notification-details-b')).not.toBeNull();
        fireEvent.click(byTestid('notification-open-s')!);
        await settle();
        expect(seen).toEqual(['b', 's']);
        expect(byTestid('notification-details-s')).not.toBeNull();
        act(() => set([]));
        await settle();
        expect(byTestid('notification-details-b')).toBeNull();
        expect(byTestid('notification-details-s')).toBeNull();
    });

    it('ignores an id that names no expandable row, and leaves a plain row as it is', async () => {
        const onOpen = vi.fn();
        const onRead = vi.fn();
        const onExpandedChange = vi.fn();
        mountList({ expanded: ['a', 'gone'], onOpen, onRead, onExpandedChange });
        await open();
        const plain = byTestid('notification-open-a')!;
        expect(plain.hasAttribute('aria-expanded')).toBe(false);
        expect(plain.querySelector('[data-slot="notification-chevron"]')).toBeNull();
        expect(document.body.querySelector('[data-slot="notification-details"]')).toBeNull();
        fireEvent.click(plain);
        expect(onOpen.mock.calls).toEqual([['a']]);
        expect(onRead.mock.calls).toEqual([['a']]);
        expect(onExpandedChange).not.toHaveBeenCalled();
    });

    it('drops the region of a row that leaves or stops being expandable', async () => {
        const view = mountList({ open: true, expanded: ['s', 'b'] });
        await settle();
        expect(document.body.querySelectorAll('[data-slot="notification-details"]')).toHaveLength(
            2,
        );
        view.update({ items: [items[0]!, { ...items[2]!, expandable: false }] });
        await settle();
        expect(document.body.querySelector('[data-slot="notification-details"]')).toBeNull();
        expect(byTestid('notification-open-b')!.hasAttribute('aria-expanded')).toBe(false);
    });

    it("takes the chevron's glyph from its prop", async () => {
        mountList({ chevron: <i data-glyph="chevron" /> });
        await open();
        const chevron = byTestid('notification-open-s')!.querySelector(
            '[data-slot="notification-chevron"]',
        )!;
        expect(chevron.querySelector('[data-glyph="chevron"]')).not.toBeNull();
    });

    it('works with the row actions beside it', async () => {
        mountList({ dismissible: true, expanded: ['s'] });
        await open();
        const item = byTestid('notification-open-s')!.parentElement!;
        expect([...item.children].map((el) => el.getAttribute('data-testid'))).toEqual([
            'notification-open-s',
            'notification-read-item-s',
            'notification-dismiss-item-s',
            'notification-details-s',
        ]);
        expect(item.className).toContain('flex-wrap');
    });
});

describe('NotificationList, the section after the list', () => {
    const after = (
        <a href="#all" data-testid="after-link">
            Harbour Road
        </a>
    );

    it('is drawn in every state, last in the panel', async () => {
        for (const props of [
            { loading: true },
            { items: [] },
            { error: true },
            { unreadCount: 30 },
        ]) {
            const view = mountList({ ...props, after });
            await open();
            const section = panel().querySelector<HTMLElement>(
                '[data-slot="notification-list-after"]',
            )!;
            expect(section, JSON.stringify(props)).not.toBeNull();
            expect(panel().lastElementChild).toBe(section);
            expect(section.tagName).toBe('DIV');
            expect(section.className).toContain('border-t');
            expect(section.querySelector('[data-testid="after-link"]')).not.toBeNull();
            view.unmount();
            document.body.innerHTML = '';
        }
    });

    it('comes after the foot line', async () => {
        mountList({ unreadCount: 30, after });
        await open();
        const section = panel().querySelector('[data-slot="notification-list-after"]')!;
        expect(section.previousElementSibling).toBe(byTestid('notification-foot'));
    });

    it('is a section named by its heading with afterLabel', async () => {
        mountList({ afterLabel: 'Other workshops', after });
        await open();
        const section = panel().querySelector<HTMLElement>(
            '[data-slot="notification-list-after"]',
        )!;
        expect(section.tagName).toBe('SECTION');
        const heading = section.firstElementChild as HTMLElement;
        expect(heading.textContent).toBe('Other workshops');
        expect(section.getAttribute('aria-labelledby')).toBe(heading.id);
        expect(heading.id).not.toBe('');
        expect(heading.className).toContain('text-muted-foreground');
    });

    it('draws nothing for afterLabel alone', async () => {
        mountList({ afterLabel: 'Other workshops' });
        await open();
        expect(panel().querySelector('[data-slot="notification-list-after"]')).toBeNull();
    });
});

describe("NotificationList, the head's own action", () => {
    const action = (
        <a href="#settings" data-testid="head-link">
            Settings
        </a>
    );

    it('draws it after the mark-all button', async () => {
        mountList({ headAction: action });
        await open();
        const readAll = byTestid('notification-read-all')!;
        expect(readAll.nextElementSibling).toBe(byTestid('head-link'));
        expect(readAll.parentElement!.parentElement!.lastElementChild).toBe(readAll.parentElement);
    });

    it('takes the mark-all button away with hideReadAll', async () => {
        mountList({ hideReadAll: true, headAction: action });
        await open();
        expect(byTestid('notification-read-all')).toBeNull();
        expect(byTestid('head-link')).not.toBeNull();
    });

    it('draws no mark-all and no action with hideReadAll alone', async () => {
        mountList({ hideReadAll: true });
        await open();
        expect(byTestid('notification-read-all')).toBeNull();
        expect(panel().firstElementChild!.children).toHaveLength(1);
    });
});

describe('NotificationList, focus that left for the page', () => {
    it('is not moved when the row it left goes', async () => {
        const view = mountList({ open: true, dismissible: true });
        await settle();
        const button = byTestid('notification-open-a')!;
        act(() => button.focus());
        act(() => button.blur());
        expect(document.activeElement).toBe(document.body);
        view.update({ items: items.filter((item) => item.id !== 'a') });
        await settle();
        expect(document.activeElement).toBe(document.body);
    });
});

describe('NotificationList, the marker on the bell', () => {
    const marker = () =>
        trigger().querySelector<HTMLElement>('[data-slot="notification-list-marker"]');

    it('draws the dot only for a text that is not empty', () => {
        const view = mountList({ marker: 'new messages from the workshop' });
        const dot = marker()!;
        expect(dot.getAttribute('aria-hidden')).toBe('true');
        expect(dot.className).toContain('bg-primary');
        expect(dot.className).toContain('left-0.75');
        // Physical, as the count's `-right-1` is, so the two stay diagonal in right-to-left.
        expect(dot.className).not.toContain('start-');
        expect(dot.className).toContain('bottom-0.75');
        expect(trigger().lastElementChild).toBe(dot);
        view.update({ marker: '' });
        expect(marker()).toBeNull();
        view.update({ marker: '   ' });
        expect(marker()).toBeNull();
    });

    it('joins the name after the count, with and without one', () => {
        const view = mountList({ marker: 'new messages from the workshop' });
        expect(trigger().getAttribute('aria-label')).toBe(
            'Notifications (2 unread), new messages from the workshop',
        );
        view.update({ items: items.map((item) => ({ ...item, readAt: '2026-12-01T09:00:00Z' })) });
        expect(trigger().getAttribute('aria-label')).toBe(
            'Notifications, new messages from the workshop',
        );
    });

    it('joins a given label too, with and without a count', () => {
        const view = mountList({ label: 'Bench news', marker: 'new from the workshop' });
        expect(trigger().getAttribute('aria-label')).toBe('Bench news, new from the workshop');
        view.update({ items: [] });
        expect(trigger().getAttribute('aria-label')).toBe('Bench news, new from the workshop');
    });

    it("draws today's bell without a marker", async () => {
        const today = await markupOf({});
        expect(await markupOf({ marker: '' })).toEqual(today);
        expect(await markupOf({ marker: '   ' })).toEqual(today);
    });
});

describe('NotificationList, focus after a retry', () => {
    it('moves to the panel when the focused retry button goes for loading', async () => {
        const holder: { view?: ReturnType<typeof mountList> } = {};
        holder.view = mountList({
            open: true,
            error: true,
            onRetry: () => holder.view!.update({ loading: true }),
        });
        await settle();
        const retry = byTestid('notification-retry')!;
        act(() => retry.focus());
        fireEvent.click(retry);
        await settle();
        expect(byTestid('notification-retry')).toBeNull();
        expect(document.activeElement).toBe(panel());
    });

    it('moves to the panel when the error clears under it', async () => {
        const view = mountList({ open: true, error: true, onRetry: () => undefined });
        await settle();
        act(() => byTestid('notification-retry')!.focus());
        view.update({ error: false });
        await settle();
        expect(document.activeElement).toBe(panel());
    });

    it('leaves focus alone when it is elsewhere', async () => {
        const view = mountList({ open: true, error: true, onRetry: () => undefined });
        await settle();
        act(() => byTestid('notification-retry')!.focus());
        const readAll = byTestid('notification-read-all')!;
        act(() => readAll.focus());
        view.update({ loading: true });
        await settle();
        expect(document.activeElement).toBe(readAll);
    });
});

describe('NotificationList, props that draw nothing', () => {
    it('draws no head group and no after block for them', async () => {
        const plain = mountList();
        await open();
        const today = strip(panel().innerHTML);
        plain.unmount();
        document.body.innerHTML = '';
        mountList({ headAction: <></>, after: [] });
        await open();
        expect(strip(panel().innerHTML)).toBe(today);
        expect(panel().querySelector('[data-slot="notification-list-after"]')).toBeNull();
        expect(byTestid('notification-read-all')!.parentElement).toBe(panel().firstElementChild);
    });
});

describe('NotificationList, a marker with spaces around it', () => {
    it('joins the name trimmed', () => {
        mountList({ marker: '  new from the workshop  ' });
        expect(trigger().getAttribute('aria-label')).toBe(
            'Notifications (2 unread), new from the workshop',
        );
    });
});
