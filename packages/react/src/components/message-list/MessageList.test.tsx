import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MessageListItem, SelectionKey } from '@noix-dev/brix-core';
import { UiLabelsProvider } from '../../labels';
import { Dialog } from '../dialog';
import { MessageList, type MessageListProps } from './MessageList';
import { MessageListHead } from './MessageListHead';

const NOW = Date.parse('2026-12-18T10:00:00Z');

const MESSAGES: MessageListItem[] = [
    {
        key: 'm1',
        sender: 'Mara Linden',
        subject: 'Gravel bike: chain still skipping',
        preview: 'Picked it up on Tuesday and on the first climb the chain jumped twice.',
        date: '2026-12-18T08:42:00Z',
        unread: true,
        attachments: 1,
        threadCount: 3,
    },
    {
        key: 'm2',
        sender: 'Tomás Oyelaran',
        subject: 'Re: Rear derailleur on back order',
        preview: 'Thursday works for me.',
        date: '2026-12-18T07:15:00Z',
        unread: true,
        reply: 'answered',
        threadCount: 4,
    },
    {
        key: 'm3',
        sender: 'Hannah Voss',
        subject: 'Cargo bike collection on Tuesday',
        preview: 'My partner will collect it.',
        date: '2026-12-17T12:00:00Z',
        flagged: true,
        reply: 'answered',
    },
    {
        key: 'm4',
        sender: 'Samuel Okonkwo',
        subject: 'Lights and cables: the bill, itemised',
        date: '2025-12-31T12:00:00Z',
        attachments: 2,
        reply: 'forwarded',
    },
    {
        key: 'm5',
        sender: 'Lena Hartwig',
        subject: 'Tandem wheel build',
        preview: 'Any news on the hub bearing set?',
        date: '2026-12-16T12:00:00Z',
    },
];

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

interface Host {
    active: { value: SelectionKey | null };
    selected: { value: SelectionKey[] };
    events: { name: string; payload?: unknown }[];
}

type Extra = Partial<MessageListProps>;

function list(
    props: Extra = {},
): Host & { rerender: (next: Extra) => void; select: (keys: SelectionKey[]) => void } {
    let set: ((keys: SelectionKey[]) => void) | undefined;
    const host: Host = {
        active: { value: props.active ?? null },
        selected: { value: props.selected ?? [] },
        events: [],
    };
    function Root({ extra }: { extra: Extra }) {
        const [active, setActive] = useState<SelectionKey | null>(extra.active ?? null);
        const [selected, setSelected] = useState<SelectionKey[]>(extra.selected ?? []);
        set = setSelected;
        host.active.value = active;
        host.selected.value = selected;
        return (
            <MessageList
                label="Workshop"
                messages={MESSAGES}
                now={NOW}
                locale="en-GB"
                timeZone="Europe/Berlin"
                onOpen={(key) => host.events.push({ name: 'open', payload: key })}
                onLoadMore={() => host.events.push({ name: 'load-more' })}
                {...extra}
                active={active}
                selected={selected}
                onActiveChange={(key) => {
                    host.active.value = key;
                    setActive(key);
                }}
                onSelectedChange={(keys) => {
                    host.selected.value = keys;
                    setSelected(keys);
                }}
            />
        );
    }
    const view = render(<Root extra={props} />);
    return {
        ...host,
        rerender: (next) => view.rerender(<Root extra={{ ...props, ...next }} />),
        select: (keys) => act(() => set!(keys)),
    };
}

const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const rows = () => $$('[data-slot="message-list-row"]');
const box = () => $('[role="listbox"]')!;

function press(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => {
        box().dispatchEvent(event);
    });
    return event;
}

function click(element: Element, init: MouseEventInit = {}): void {
    fireEvent.click(element, init);
}

describe('MessageList rows', () => {
    it('draws a resting row with the hover wash and no state', () => {
        list();
        const row = rows()[4]!;
        expect(row.className).toContain('hover:bg-muted/50');
        expect(row.className).not.toContain('before:bg-primary');
        expect(row.getAttribute('aria-selected')).toBe('false');
        expect(row.hasAttribute('data-active')).toBe(false);
    });

    it('draws the active row on --muted with its bar, kept under the pointer', () => {
        list({ active: 'm3' });
        const row = rows()[2]!;
        expect(row.hasAttribute('data-active')).toBe(true);
        expect(row.className).toContain('bg-muted hover:bg-muted');
        expect(row.className).toContain('before:w-[3px] before:bg-primary');
        expect(row.className).not.toContain('hover:bg-muted/50');
        expect(box().getAttribute('aria-activedescendant')).toBe(row.id);
    });

    it('draws a checked row on the row wash with its box ticked', () => {
        list({ selected: ['m4'] });
        const row = rows()[3]!;
        expect(row.getAttribute('aria-selected')).toBe('true');
        expect(row.className).toContain('bg-muted/50');
        const check = row.querySelector('[data-slot="message-list-check"]')!;
        expect(check.className).toContain('border-primary bg-primary');
        expect(check.querySelector('svg')!.getAttribute('class')).not.toContain('invisible');
        expect(
            rows()[4]!.querySelector('[data-slot="message-list-check"] svg')!.getAttribute('class'),
        ).toContain('invisible');
    });

    it('draws an active and checked row as active', () => {
        list({ active: 'm4', selected: ['m4'] });
        const row = rows()[3]!;
        expect(row.className).toContain('bg-muted hover:bg-muted');
        expect(row.getAttribute('aria-selected')).toBe('true');
    });

    it('draws unread as the dot, the weight and the date in the full ink', () => {
        list();
        const row = rows()[0]!;
        expect(row.hasAttribute('data-unread')).toBe(true);
        expect(row.querySelector('.size-2')!.className).toContain('bg-primary');
        expect(rows()[2]!.querySelector('.size-2')!.className).not.toContain('bg-primary');
        expect(
            row.querySelector('[data-slot="message-list-row-body"] .truncate')!.className,
        ).toContain('font-bold');
        expect($$('[data-slot="message-list-date"]')[0]!.className).toContain(
            'text-foreground font-semibold',
        );
        expect($$('[data-slot="message-list-date"]')[2]!.className).toContain(
            'text-muted-foreground',
        );
    });

    it('draws the thread count only above one, and the markers in order', () => {
        list();
        expect(rows()[0]!.textContent).toContain('3');
        expect(rows()[2]!.querySelector('.tabular-nums.rounded-full')).toBeNull();
        const marks = (index: number) =>
            [...rows()[index]!.querySelectorAll('[data-marker]')].map((m) =>
                m.getAttribute('data-marker'),
            );
        expect(marks(0)).toEqual(['attachments']);
        expect(marks(2)).toEqual(['answered', 'flagged']);
        expect(marks(3)).toEqual(['attachments', 'forwarded']);
        expect(rows()[4]!.querySelector('[data-slot="message-list-markers"]')).toBeNull();
    });

    it('draws three lines by default and two with the preview after the subject', () => {
        const host = list();
        expect(box().closest('[data-lines]')!.getAttribute('data-lines')).toBe('3');
        const inline = rows()[0]!.querySelector('[data-slot="message-list-preview-inline"]')!;
        expect(inline.className).toContain('hidden');
        expect(inline.textContent).toBe(
            ' — Picked it up on Tuesday and on the first climb the chain jumped twice.',
        );
        expect(
            rows()[0]!.querySelector('[data-slot="message-list-preview"]')!.className,
        ).not.toMatch(/(^| )hidden( |$)/);
        host.rerender({ lines: 2 });
        expect(box().closest('[data-lines]')!.getAttribute('data-lines')).toBe('2');
        expect(
            rows()[0]!.querySelector('[data-slot="message-list-preview-inline"]')!.className,
        ).toContain('@max-[400px]/message-list:hidden');
        expect(rows()[0]!.querySelector('[data-slot="message-list-preview"]')!.className).toContain(
            'hidden @max-[400px]/message-list:block',
        );
    });

    it('draws faces only with faces on, every row aligned', () => {
        const host = list();
        expect($$('[data-slot="avatar"]')).toHaveLength(0);
        host.rerender({ faces: true });
        expect($$('[data-slot="avatar"]')).toHaveLength(MESSAGES.length);
        expect($$('[data-slot="avatar"]')[0]!.getAttribute('aria-hidden')).toBe('true');
    });

    it('prints a time today, a day this year and the year before, against now', () => {
        list();
        const dates = $$('[data-slot="message-list-date"]');
        expect(dates[0]!.textContent).toBe('09:42');
        expect(dates[2]!.textContent).toBe('17 Dec');
        expect(dates[3]!.textContent).toBe('31 Dec 2025');
        expect(dates[3]!.getAttribute('datetime')).toBe('2025-12-31T12:00:00.000Z');
    });

    it('takes a date text from formatDate and keeps the ISO value', () => {
        const formatDate = vi.fn<(date: Date, context: { locale: string }) => string>(
            (date) => `day ${date.getUTCDate()}`,
        );
        list({ formatDate });
        const dates = $$('[data-slot="message-list-date"]');
        expect(dates[2]!.textContent).toBe('day 17');
        expect(dates[2]!.getAttribute('datetime')).toBe('2026-12-17T12:00:00.000Z');
        expect(formatDate.mock.calls[0]![1]).toMatchObject({
            locale: 'en-GB',
            timeZone: 'Europe/Berlin',
        });
        expect(rows()[2]!.getAttribute('aria-label')).toContain('day 17');
    });

    it('names a row from its fields and describes it by its preview', () => {
        list();
        const row = rows()[0]!;
        expect(row.getAttribute('aria-label')).toBe(
            'Unread, Mara Linden, Gravel bike: chain still skipping, 09:42, Attachments: 1, 3 in the thread',
        );
        const described = row.getAttribute('aria-describedby')!;
        expect(document.getElementById(described)!.textContent).toBe(MESSAGES[0]!.preview);
        expect(rows()[3]!.hasAttribute('aria-describedby')).toBe(false);
    });

    it("names a row in the provided language's words", () => {
        render(
            <UiLabelsProvider
                labels={{ messageListUnread: 'Ungelesen', messageListThread: '{count} im Verlauf' }}
            >
                <MessageList label="Werkstatt" messages={MESSAGES} now={NOW} locale="de" />
            </UiLabelsProvider>,
        );
        expect(rows()[0]!.getAttribute('aria-label')).toMatch(/^Ungelesen, .*, 3 im Verlauf$/);
    });

    it('builds ids from the position, never from the key', () => {
        list();
        expect(rows()[1]!.id).toMatch(/-row-1$/);
        expect(rows()[1]!.id).not.toContain('m2');
    });

    it('gives every row its position and the total, or -1 when unknown', () => {
        const host = list();
        expect(rows()[2]!.getAttribute('aria-posinset')).toBe('3');
        expect(rows()[2]!.getAttribute('aria-setsize')).toBe('-1');
        host.rerender({ total: 1240 });
        expect(rows()[2]!.getAttribute('aria-setsize')).toBe('1240');
    });

    it('lands class, style and attributes on the root', () => {
        list({ className: 'h-96', style: { color: 'red' }, ...{ 'data-testid': 'inbox' } });
        const root = $('[data-slot="message-list"]')!;
        expect(root.className).toContain('h-96');
        expect(root.getAttribute('data-testid')).toBe('inbox');
        expect(root.getAttribute('style')).toContain('color');
    });
});

describe('MessageList keys', () => {
    it('goes to the first row on ArrowDown and the last on ArrowUp with no active row', () => {
        const host = list();
        press('ArrowDown');
        expect(host.active.value).toBe('m1');
        cleanup();
        const again = list();
        press('ArrowUp');
        expect(again.active.value).toBe('m5');
    });

    it('moves by one and clamps at both ends', () => {
        const host = list({ active: 'm1' });
        press('ArrowUp');
        expect(host.active.value).toBe('m1');
        press('ArrowDown');
        expect(host.active.value).toBe('m2');
        press('End');
        expect(host.active.value).toBe('m5');
        press('ArrowDown');
        expect(host.active.value).toBe('m5');
        press('Home');
        expect(host.active.value).toBe('m1');
    });

    it('pages by the rows that fit', () => {
        const host = list({ active: 'm1' });
        const body = $('[data-slot="message-list-body"]')!;
        Object.defineProperty(body, 'clientHeight', { value: 100, configurable: true });
        for (const row of rows()) {
            Object.defineProperty(row, 'offsetHeight', { value: 50, configurable: true });
        }
        press('PageDown');
        expect(host.active.value).toBe('m3');
        press('PageDown');
        expect(host.active.value).toBe('m5');
        press('PageUp');
        expect(host.active.value).toBe('m3');
    });

    it('checks the range from the anchor with Shift, and shrinks it back', () => {
        const host = list({ active: 'm2' });
        press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3']);
        press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3', 'm4']);
        press('ArrowUp', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3']);
        press('End', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3', 'm4', 'm5']);
    });

    it('checks the active row with Space, never scrolling, and sets the anchor', () => {
        const host = list({ active: 'm3' });
        const event = press(' ');
        expect(event.defaultPrevented).toBe(true);
        expect(host.selected.value).toEqual(['m3']);
        expect(host.active.value).toBe('m3');
        press('ArrowDown');
        press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m3', 'm4', 'm5']);
        press('Home');
        press(' ');
        expect(host.selected.value).toEqual(['m3', 'm4', 'm5', 'm1']);
    });

    it('checks every loaded row with Ctrl+A, and none on the second press', () => {
        const host = list();
        const event = press('a', { ctrlKey: true });
        expect(event.defaultPrevented).toBe(true);
        expect(host.selected.value).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']);
        press('a', { ctrlKey: true });
        expect(host.selected.value).toEqual([]);
        press('A', { metaKey: true });
        expect(host.selected.value).toHaveLength(5);
    });

    it('clears a selection on Escape and leaves an Escape with nothing to clear alone', () => {
        const host = list({ selected: ['m2'] });
        const first = press('Escape');
        expect(first.defaultPrevented).toBe(true);
        expect(host.selected.value).toEqual([]);
        act(() => {
            window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        });
        const second = press('Escape');
        expect(second.defaultPrevented).toBe(false);
    });

    it('clears a selection inside a dialog without closing it', async () => {
        const asked: boolean[] = [];
        const seen: { selected: SelectionKey[] } = { selected: ['m1', 'm2'] };
        function Host({ children }: { children?: ReactNode }) {
            const [open, setOpen] = useState(true);
            const [selected, setSelected] = useState<SelectionKey[]>(['m1', 'm2']);
            seen.selected = selected;
            return (
                <Dialog
                    open={open}
                    onOpenChange={(next) => {
                        asked.push(next);
                        setOpen(next);
                    }}
                    title="Move messages"
                >
                    <MessageList
                        label="Workshop"
                        messages={MESSAGES}
                        now={NOW}
                        selected={selected}
                        onSelectedChange={setSelected}
                    />
                    {children}
                </Dialog>
            );
        }
        render(<Host />);
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        act(() => box().focus());
        press('Escape');
        expect(seen.selected).toEqual([]);
        expect(asked).toEqual([]);
        act(() => {
            window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        });
        press('Escape');
        expect(asked).toEqual([false]);
    });

    it('takes a range over what is checked now after Escape cleared it', () => {
        const host = list({ active: 'm1' });
        press(' ');
        press('ArrowDown');
        press('ArrowDown');
        press(' ');
        expect(host.selected.value).toEqual(['m1', 'm3']);
        press('Escape');
        act(() => {
            window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        });
        expect(host.selected.value).toEqual([]);
        press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m3', 'm4']);
    });

    it('keeps its anchor under a parent that copies the selection', () => {
        const seen: { selected: SelectionKey[] } = { selected: [] };
        function Copying() {
            const [active, setActive] = useState<SelectionKey | null>('m2');
            const [selected, setSelected] = useState<SelectionKey[]>([]);
            seen.selected = selected;
            return (
                <MessageList
                    label="Workshop"
                    messages={MESSAGES}
                    now={NOW}
                    active={active}
                    onActiveChange={setActive}
                    selected={selected}
                    onSelectedChange={(keys) => setSelected([...keys])}
                />
            );
        }
        render(<Copying />);
        press('ArrowDown', { shiftKey: true });
        press('ArrowDown', { shiftKey: true });
        expect(seen.selected).toEqual(['m2', 'm3', 'm4']);
        press('ArrowUp', { shiftKey: true });
        expect(seen.selected).toEqual(['m2', 'm3']);
    });

    it('does not count keys the parent took out in a later range', () => {
        const host = list({ active: 'm1' });
        press(' ');
        press('ArrowDown');
        press(' ');
        expect(host.selected.value).toEqual(['m1', 'm2']);
        host.select(['m2']);
        expect(host.selected.value).toEqual(['m2']);
        press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3']);
    });

    it('brings the active row back into view on a key that clamps', () => {
        const scrolled: string[] = [];
        Element.prototype.scrollIntoView = function (this: Element) {
            scrolled.push(this.id);
        };
        try {
            list({ active: 'm5' });
            press('ArrowDown');
            expect(scrolled).toEqual([rows()[4]!.id]);
            press('End');
            expect(scrolled).toEqual([rows()[4]!.id, rows()[4]!.id]);
        } finally {
            delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
        }
    });

    it("takes the document's lang when no locale is given", () => {
        expect(new Intl.DateTimeFormat().resolvedOptions().locale).not.toMatch(/^de/);
        document.documentElement.lang = 'de-DE';
        try {
            render(
                <MessageList
                    label="Werkstatt"
                    messages={MESSAGES}
                    now={NOW}
                    timeZone="Europe/Berlin"
                    total={1240}
                />,
            );
            expect($$('[data-slot="message-list-date"]')[2]!.textContent).toBe('17. Dez.');
            expect($('[data-slot="message-list-end"]')!.textContent).toContain('1.240');
        } finally {
            document.documentElement.lang = '';
        }
    });

    it('leaves an arrow pressed with Alt, Ctrl or Meta to the browser', () => {
        const host = list({ active: 'm1' });
        for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
            const event = press('ArrowDown', init);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(host.active.value).toBe('m1');
    });

    it('opens the active row on Enter', () => {
        const host = list({ active: 'm2' });
        press('Enter');
        expect(host.events).toContainEqual({ name: 'open', payload: 'm2' });
    });
});

describe('MessageList pointer', () => {
    it('makes a pressed row active', () => {
        const host = list();
        click(rows()[3]!);
        expect(host.active.value).toBe('m4');
        expect(host.selected.value).toEqual([]);
    });

    it('toggles a row alone on its box, without moving the active row', () => {
        const host = list({ active: 'm1' });
        click(rows()[2]!.querySelector('[data-slot="message-list-check"]')!);
        expect(host.selected.value).toEqual(['m3']);
        expect(host.active.value).toBe('m1');
        click(rows()[2]!.querySelector('[data-slot="message-list-check"]')!);
        expect(host.selected.value).toEqual([]);
    });

    it('checks the range with Shift and toggles with Ctrl or Cmd, the active row unmoved', () => {
        const host = list({ active: 'm1' });
        click(rows()[2]!, { shiftKey: true });
        expect(host.selected.value).toEqual(['m1', 'm2', 'm3']);
        expect(host.active.value).toBe('m1');
        click(rows()[4]!, { ctrlKey: true });
        expect(host.selected.value).toEqual(['m1', 'm2', 'm3', 'm5']);
        click(rows()[1]!, { metaKey: true });
        expect(host.selected.value).toEqual(['m1', 'm3', 'm5']);
        expect(host.active.value).toBe('m1');
    });

    it('opens a row on a double press', () => {
        const host = list();
        fireEvent.doubleClick(rows()[1]!);
        expect(host.events).toContainEqual({ name: 'open', payload: 'm2' });
    });
});

describe('MessageList head and selection bar', () => {
    const headBox = () => $('[data-slot="message-list-head"] [data-slot="checkbox"]')!;

    it('draws the head box unchecked, indeterminate and checked', () => {
        list();
        expect(headBox().getAttribute('aria-checked')).toBe('false');
        expect(headBox().getAttribute('aria-label')).toBe('Select all loaded messages');
        cleanup();
        list({ selected: ['m1'] });
        expect(headBox().getAttribute('aria-checked')).toBe('mixed');
        cleanup();
        list({ selected: ['m1', 'm2', 'm3', 'm4', 'm5'] });
        expect(headBox().getAttribute('aria-checked')).toBe('true');
    });

    it('disables the head box with no rows and while loading', () => {
        list({ messages: [] });
        expect(headBox().hasAttribute('disabled')).toBe(true);
        cleanup();
        list({ loading: true });
        expect(headBox().hasAttribute('disabled')).toBe(true);
    });

    it('checks every loaded row from the head box, then none', () => {
        const host = list({ selected: ['x9'] });
        click(headBox());
        expect(host.selected.value).toEqual(['x9', 'm1', 'm2', 'm3', 'm4', 'm5']);
        click(headBox());
        expect(host.selected.value).toEqual(['x9']);
    });

    it("replaces the caller's head with the bar while rows are checked", () => {
        const head = <span data-testid="filter">Unread only</span>;
        list({ head });
        expect($('[data-testid="filter"]')).not.toBeNull();
        expect($('[data-slot="message-list-selection"]')).toBeNull();
        cleanup();
        list({
            selected: ['m1', 'm3', 'x'],
            head,
            selectionActions: ({ selected, narrow }) => (
                <span data-testid="actions">{`${selected.length} ${narrow}`}</span>
            ),
        });
        expect($('[data-testid="filter"]')).toBeNull();
        const bar = $('[data-slot="message-list-selection"]')!;
        expect(bar.textContent).toContain('3 selected');
        expect(bar.querySelector('.font-semibold')!.textContent).toBe('3');
        expect($('[data-testid="actions"]')!.textContent).toBe('3 false');
        expect($('[role="status"]')!.textContent).toBe('3 selected');
    });

    it('clears from the bar and puts focus on the listbox', () => {
        const host = list({ selected: ['m1'] });
        const clear = $<HTMLButtonElement>('[aria-label="Clear the selection"]')!;
        act(() => clear.focus());
        click(clear);
        expect(host.selected.value).toEqual([]);
        expect(document.activeElement).toBe(box());
    });

    it('draws the note only with every loaded row checked and more to load', () => {
        const selectionNote = <span data-testid="note">All 1,240</span>;
        list({ selected: ['m1', 'm2', 'm3', 'm4', 'm5'], selectionNote });
        expect($('[data-testid="note"]')).toBeNull();
        cleanup();
        list({ selected: ['m1', 'm2', 'm3', 'm4', 'm5'], hasMore: true, selectionNote });
        expect($('[data-testid="note"]')).not.toBeNull();
        cleanup();
        list({ selected: ['m1'], hasMore: true, selectionNote });
        expect($('[data-testid="note"]')).toBeNull();
    });

    it('tells the actions slot it is narrow under 400px of its own width', () => {
        let callback: ResizeObserverCallback | undefined;
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(cb: ResizeObserverCallback) {
                    callback = cb;
                }
                observe() {}
                disconnect() {}
            },
        );
        list({
            selected: ['m1'],
            selectionActions: ({ narrow }) => <span data-testid="actions">{String(narrow)}</span>,
        });
        expect($('[data-testid="actions"]')!.textContent).toBe('false');
        act(() =>
            callback!(
                [{ contentRect: { width: 360 } } as ResizeObserverEntry],
                {} as ResizeObserver,
            ),
        );
        expect($('[data-testid="actions"]')!.textContent).toBe('true');
        act(() =>
            callback!(
                [{ contentRect: { width: 520 } } as ResizeObserverEntry],
                {} as ResizeObserver,
            ),
        );
        expect($('[data-testid="actions"]')!.textContent).toBe('false');
    });

    it('draws no head with externalHead, and a head drawn apart keeps the same rules', () => {
        list({ externalHead: true });
        expect($('[data-slot="message-list-head"]')).toBeNull();
        cleanup();
        const seen: { selected: SelectionKey[] } = { selected: [] };
        function Apart() {
            const [selected, setSelected] = useState<SelectionKey[]>([]);
            seen.selected = selected;
            return (
                <MessageListHead
                    messages={MESSAGES}
                    selected={selected}
                    onSelectedChange={setSelected}
                />
            );
        }
        render(<Apart />);
        click(headBox());
        expect(seen.selected).toHaveLength(5);
        const clear = $<HTMLButtonElement>('[aria-label="Clear the selection"]')!;
        act(() => clear.focus());
        click(clear);
        expect(seen.selected).toEqual([]);
        expect(document.activeElement).toBe(headBox());
    });
});

describe('MessageList end', () => {
    const end = () => $('[data-slot="message-list-end"]');

    it('draws no end with neither a total nor more to load', () => {
        list();
        expect(end()).toBeNull();
    });

    it('says how many are shown and asks for more, counted with a page size', () => {
        const host = list({ total: 1240, hasMore: true, pageSize: 50 });
        expect(end()!.textContent).toContain('Showing 5 of 1,240');
        expect(end()!.querySelector('button')!.textContent!.trim()).toBe('Load 50 more');
        click(end()!.querySelector('button')!);
        expect(host.events).toContainEqual({ name: 'load-more' });
        cleanup();
        list({ hasMore: true });
        expect(end()!.textContent!.trim()).toBe('Load more');
    });

    it('counts no more than are left', () => {
        list({ total: 7, hasMore: true, pageSize: 50 });
        expect(end()!.querySelector('button')!.textContent!.trim()).toBe('Load 2 more');
    });

    it('draws the busy form and marks the listbox busy', () => {
        list({ hasMore: true, loadingMore: true, pageSize: 50 });
        expect(end()!.textContent!.trim()).toBe('Loading 50 more…');
        expect(end()!.querySelector('[data-slot="spinner"]')).not.toBeNull();
        expect(box().getAttribute('aria-busy')).toBe('true');
        expect(end()!.querySelector('[role="status"]')).toBeNull();
    });

    it('draws the failed form, with the caller words and a retry that loads again', () => {
        const host = list({ hasMore: true, loadMoreError: true, pageSize: 50 });
        expect(end()!.querySelector('.text-destructive')!.textContent).toBe(
            'The next 50 could not be loaded.',
        );
        click(end()!.querySelector('button')!);
        expect(host.events).toContainEqual({ name: 'load-more' });
        cleanup();
        list({ hasMore: true, loadMoreError: 'The workshop server is busy.' });
        expect(end()!.querySelector('.text-destructive')!.textContent).toBe(
            'The workshop server is busy.',
        );
        cleanup();
        list({ hasMore: true, loadMoreError: true });
        expect(end()!.querySelector('.text-destructive')!.textContent).toBe(
            'The next messages could not be loaded.',
        );
    });

    it('says every message is shown', () => {
        list({ total: 5 });
        expect(end()!.textContent!.trim()).toBe('All 5 shown.');
    });
});

describe('MessageList autoLoad', () => {
    let fire: ((visible: boolean) => void) | undefined;
    let made = 0;
    function stubObserver() {
        made = 0;
        vi.stubGlobal(
            'IntersectionObserver',
            class {
                constructor(cb: IntersectionObserverCallback) {
                    made += 1;
                    fire = (visible) =>
                        cb(
                            [{ isIntersecting: visible } as IntersectionObserverEntry],
                            {} as IntersectionObserver,
                        );
                }
                observe() {}
                disconnect() {}
            },
        );
    }

    it('asks once per page as the end comes into view, and after an append only when it is seen again', () => {
        stubObserver();
        const host = list({ messages: MESSAGES.slice(0, 3), hasMore: true, autoLoad: true });
        const asked = () => host.events.filter((e) => e.name === 'load-more');
        act(() => fire!(true));
        act(() => fire!(true));
        expect(asked()).toHaveLength(1);
        host.rerender({ messages: MESSAGES });
        expect(asked()).toHaveLength(1);
        act(() => fire!(true));
        expect(asked()).toHaveLength(2);
    });

    it('asks again for a new list of the same length', () => {
        stubObserver();
        const host = list({ messages: MESSAGES.slice(0, 3), hasMore: true, autoLoad: true });
        const asked = () => host.events.filter((e) => e.name === 'load-more');
        act(() => fire!(true));
        expect(asked()).toHaveLength(1);
        host.rerender({ messages: MESSAGES.slice(2, 5) });
        expect(asked()).toHaveLength(1);
        act(() => fire!(true));
        expect(asked()).toHaveLength(2);
    });

    it('observes once autoLoad is turned on after mount', () => {
        stubObserver();
        const host = list({ hasMore: true });
        expect(made).toBe(0);
        host.rerender({ autoLoad: true });
        expect(made).toBe(1);
        act(() => fire!(true));
        expect(host.events.filter((e) => e.name === 'load-more')).toHaveLength(1);
    });

    it('never asks while busy or failed', () => {
        stubObserver();
        const host = list({ hasMore: true, autoLoad: true, loadingMore: true });
        act(() => fire!(true));
        expect(host.events.filter((e) => e.name === 'load-more')).toHaveLength(0);
        cleanup();
        const failed = list({ hasMore: true, autoLoad: true, loadMoreError: true });
        act(() => fire!(true));
        expect(failed.events.filter((e) => e.name === 'load-more')).toHaveLength(0);
    });

    it('makes no observer without the prop or without the global', () => {
        stubObserver();
        list({ hasMore: true });
        expect(made).toBe(0);
        cleanup();
        vi.stubGlobal('IntersectionObserver', undefined);
        list({ hasMore: true, autoLoad: true });
        expect(rows()).toHaveLength(5);
    });
});

describe('MessageList states', () => {
    it('draws eight skeleton rows on the first load, no empty listbox, and says so', () => {
        list({ messages: [], loading: true });
        expect($$('[data-slot="message-list-skeleton-row"]')).toHaveLength(8);
        expect($('[role="listbox"]')).toBeNull();
        const holder = $('[data-slot="message-list-skeleton-row"]')!.parentElement!;
        expect(holder.hasAttribute('aria-label')).toBe(false);
        expect(holder.hasAttribute('aria-busy')).toBe(false);
        expect($('[role="status"]')!.textContent).toBe('Loading messages');
        expect(rows()).toHaveLength(0);
    });

    it('keeps the rows on a reload and marks the listbox busy', () => {
        list({ loading: true });
        expect(rows()).toHaveLength(5);
        expect(box().getAttribute('aria-busy')).toBe('true');
    });

    it('draws the failed state, whatever the rows, with Try again only when listened for', () => {
        list({ error: 'The folder could not be read.' });
        expect(rows()).toHaveLength(0);
        expect($('[data-slot="empty-state"]')!.textContent).toContain(
            'The folder could not be read.',
        );
        expect($('[data-slot="empty-state"] button')).toBeNull();
        cleanup();
        const retry = vi.fn();
        render(<MessageList label="Workshop" messages={[]} error onRetry={retry} />);
        click($('[data-slot="empty-state"] button')!);
        expect(retry).toHaveBeenCalledOnce();
    });

    it('draws the empty state with its default words, the caller words or the slot', () => {
        list({ messages: [] });
        expect($('[data-slot="empty-state"]')!.textContent).toContain('No messages');
        expect($('[role="listbox"]')).toBeNull();
        cleanup();
        list({ messages: [], emptyTitle: 'Nothing unread', emptyText: 'Every message is read.' });
        expect($('[data-slot="empty-state"]')!.textContent).toContain('Nothing unread');
        expect($('[data-slot="empty-state"]')!.textContent).toContain('Every message is read.');
        cleanup();
        list({ messages: [], empty: <p data-testid="own">Own</p> });
        expect($('[data-testid="own"]')).not.toBeNull();
        expect($('[data-slot="empty-state"]')).toBeNull();
    });
});

describe('MessageList scrolling', () => {
    it('moves nothing on an append, and keeps the active row in view or goes to the top on a new list', () => {
        const scrolled: string[] = [];
        Element.prototype.scrollIntoView = function (this: Element) {
            scrolled.push(this.id);
        };
        const host = list({ messages: MESSAGES.slice(0, 3), active: 'm2' });
        const body = $('[data-slot="message-list-body"]')!;
        body.scrollTop = 120;
        host.rerender({ messages: MESSAGES });
        expect(scrolled).toEqual([]);
        expect(body.scrollTop).toBe(120);
        host.rerender({ messages: [MESSAGES[4]!, MESSAGES[1]!] });
        expect(scrolled).toEqual([rows()[1]!.id]);
        host.rerender({ messages: [MESSAGES[4]!] });
        expect(body.scrollTop).toBe(0);
        delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    });
});
