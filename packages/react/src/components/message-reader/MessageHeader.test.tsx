import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MessageAddress } from '@noix-dev/brix-core';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';
import { MessageHeader, type MessageHeaderProps } from './MessageHeader';
import type { MessageAction } from './types';

const NOW = Date.parse('2026-12-18T10:00:00Z');
const FROM: MessageAddress = { name: 'Mara Linden', address: 'mara@spokeworks.example' };
const TO: MessageAddress[] = [
    { name: 'Bench desk', address: 'bench@spokeworks.example' },
    { name: 'Tomás Oyelaran', address: 'tomas@spokeworks.example' },
    { name: 'Hannah Voss', address: 'hannah@spokeworks.example' },
    { name: 'Lena Hartwig', address: 'lena@spokeworks.example' },
    { address: 'parts@spokeworks.example' },
];
const ACTIONS: MessageAction[] = [
    { key: 'reply', label: 'Reply' },
    { key: 'reply-all', label: 'Reply all' },
    { key: 'forward', label: 'Forward' },
    { key: 'archive', label: 'Archive' },
    { key: 'print', label: 'Print' },
    { key: 'delete', label: 'Delete', iconOnly: true },
];

/** A glyph with no size of its own, as an icon component a caller passes may be. */
function FlagGlyph(props: { className?: string; 'aria-hidden'?: boolean | 'true' }) {
    return <svg viewBox="0 0 24 24" data-glyph="flag" {...props} />;
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function draw(props: Partial<MessageHeaderProps> = {}) {
    return render(
        <MessageHeader
            subject="Gravel bike: chain still skipping"
            from={FROM}
            to={TO}
            now={NOW}
            date="2026-12-18T08:42:00Z"
            locale="en-GB"
            timeZone="Europe/Berlin"
            {...props}
        />,
    ).container.firstElementChild as HTMLElement;
}

describe('MessageHeader', () => {
    it('draws the subject as an h2 by default, at the level asked for, and an empty one muted', () => {
        expect(draw().querySelector('[data-slot="message-header-subject"]')!.tagName).toBe('H2');
        cleanup();
        expect(draw({ headingLevel: 1 }).querySelector('h1')!.textContent).toBe(
            'Gravel bike: chain still skipping',
        );
        cleanup();
        const empty = draw({ subject: '  ' }).querySelector(
            '[data-slot="message-header-subject"]',
        )!;
        expect(empty.textContent).toBe('(no subject)');
        expect(empty.classList.contains('italic')).toBe(true);
    });

    it('draws the sender, a decorative face and the date as a time element', () => {
        const header = draw();
        expect(header.textContent).toContain('Mara Linden');
        expect(header.textContent).toContain('mara@spokeworks.example');
        expect(header.querySelector('[data-slot="avatar"]')!.getAttribute('aria-hidden')).toBe(
            'true',
        );
        const time = header.querySelector('time')!;
        expect(time.getAttribute('datetime')).toBe('2026-12-18T08:42:00.000Z');
        expect(time.textContent).toContain('09:42');
    });

    it('folds a long list after three names with one toggle that opens every list', () => {
        function Host() {
            const [expanded, setExpanded] = useState(false);
            return (
                <MessageHeader
                    from={FROM}
                    to={TO}
                    cc={[{ name: 'Samuel Okonkwo', address: 'sam@spokeworks.example' }]}
                    expanded={expanded}
                    onExpandedChange={setExpanded}
                />
            );
        }
        const header = render(<Host />).container;
        const toggle = header.querySelector('[data-slot="message-header-more"]')!;
        expect(toggle.textContent).toBe('and 2 more');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        const ids = [...header.querySelectorAll('dd')].map((dd) => dd.id);
        expect(toggle.getAttribute('aria-controls')).toBe(ids.join(' '));
        expect(header.textContent).not.toContain('Lena Hartwig');
        fireEvent.click(toggle);
        const open = header.querySelector('[data-slot="message-header-more"]')!;
        expect(open).toBe(toggle);
        expect(open.textContent).toBe('Show fewer');
        expect(open.getAttribute('aria-expanded')).toBe('true');
        expect(header.textContent).toContain('Lena Hartwig <lena@spokeworks.example>');
        expect(header.querySelectorAll('[data-slot="message-header-more"]')).toHaveLength(1);
        (open as HTMLElement).focus();
        fireEvent.click(open);
        expect(header.querySelector('[data-slot="message-header-more"]')).toBe(toggle);
        expect(toggle.textContent).toBe('and 2 more');
        expect(document.activeElement).toBe(toggle);
    });

    it('ends a folded list without the toggle in a hidden count, and draws the reader as "me"', () => {
        const header = draw({
            self: 'bench@spokeworks.example',
            cc: [
                { name: 'Samuel Okonkwo', address: 'sam@spokeworks.example' },
                { name: 'Ida Brenner', address: 'ida@spokeworks.example' },
                { name: 'Jonas Field', address: 'jonas@spokeworks.example' },
                { name: 'Priya Nair', address: 'priya@spokeworks.example' },
            ],
        });
        const [to, cc] = [...header.querySelectorAll('dd')];
        expect(to!.querySelector('[data-slot="message-header-more"]')).toBeNull();
        expect(to!.querySelector('.sr-only')!.textContent).toBe(', and 2 more');
        expect(to!.textContent!.startsWith('me,')).toBe(true);
        expect(cc!.querySelector('[data-slot="message-header-more"]')!.textContent).toBe(
            'and 3 more',
        );
    });

    it('draws only the lists it is given, and the attachment count in the meta line', () => {
        const header = draw({ to: [], attachments: 3 });
        expect(header.querySelector('dl')).toBeNull();
        expect(header.querySelector('[data-slot="message-header-meta"]')!.textContent).toBe(
            'Attachments: 3',
        );
        cleanup();
        expect(draw().querySelector('[data-slot="message-header-meta"]')).toBeNull();
    });

    it('draws five actions and the rest in More, and calls onAction with the key', () => {
        const onAction = vi.fn();
        const header = draw({ actions: ACTIONS, onAction });
        const keys = [
            ...header.querySelectorAll('[data-slot="message-header-actions"] [data-action]'),
        ].map((button) => button.getAttribute('data-action'));
        expect(keys).toEqual(['reply', 'reply-all', 'forward', 'archive', 'print', 'more']);
        const more = header.querySelector('[data-action="more"]')!;
        expect(more.getAttribute('aria-label')).toBe('More actions');
        fireEvent.click(header.querySelector('[data-action="reply"]')!);
        expect(onAction.mock.calls.map(([key]) => key)).toEqual(['reply']);
        fireEvent.click(more);
        expect(document.querySelector('[role="menu"]')).toBeNull();
        fireEvent.pointerDown(more, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        const item = document.querySelector('[role="menuitem"][data-action="delete"]')!;
        expect(item).not.toBeNull();
    });

    it('names an icon-only action by its label and keeps a reasoned one focusable', () => {
        const header = draw({
            actions: [
                { key: 'delete', label: 'Delete', iconOnly: true },
                { key: 'forward', label: 'Forward', disabledReason: 'Attachments too large' },
            ],
        });
        expect(header.querySelector('[data-action="delete"]')!.getAttribute('aria-label')).toBe(
            'Delete',
        );
        const forward = header.querySelector('[data-action="forward"]')!;
        expect(forward.hasAttribute('disabled')).toBe(false);
        expect(forward.getAttribute('aria-disabled')).toBe('true');
    });

    it('folds the actions to one and More when its own width is narrow', () => {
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
        const header = draw({ actions: ACTIONS });
        act(() =>
            callback!(
                [{ contentRect: { width: 360 } } as ResizeObserverEntry],
                {} as ResizeObserver,
            ),
        );
        const keys = [
            ...header.querySelectorAll('[data-slot="message-header-actions"] [data-action]'),
        ].map((button) => button.getAttribute('data-action'));
        expect(keys).toEqual(['reply', 'more']);
        expect(header.getAttribute('data-narrow')).toBe('');
    });

    it('moves the actions under the recipients, aligned to the start, when narrow', () => {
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
        const header = draw({ actions: ACTIONS, attachments: 2 });
        const actions = () => header.querySelector('[data-slot="message-header-actions"]')!;
        expect(actions().parentElement?.contains(header.querySelector('h2'))).toBe(true);
        expect(actions().classList.contains('ms-auto')).toBe(true);
        act(() =>
            callback!(
                [{ contentRect: { width: 360 } } as ResizeObserverEntry],
                {} as ResizeObserver,
            ),
        );
        expect(header.querySelectorAll('[data-slot="message-header-actions"]')).toHaveLength(1);
        const order = [...header.children].map((child) => child.getAttribute('data-slot'));
        expect(order.slice(-3)).toEqual([
            'message-header-recipients',
            'message-header-actions',
            'message-header-meta',
        ]);
        expect(actions().classList.contains('ms-0')).toBe(true);
        expect(actions().classList.contains('ms-auto')).toBe(false);
    });

    it('keeps the actions mounted across 480px: a focused action keeps focus, an open More stays open', () => {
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
        const resize = (width: number) =>
            act(() =>
                callback!(
                    [{ contentRect: { width } } as ResizeObserverEntry],
                    {} as ResizeObserver,
                ),
            );
        const header = draw({ actions: ACTIONS });
        const block = header.querySelector('[data-slot="message-header-actions"]')!;
        const reply = header.querySelector<HTMLElement>('[data-action="reply"]')!;
        act(() => reply.focus());
        resize(360);
        expect(header.querySelector('[data-slot="message-header-actions"]')).toBe(block);
        expect(header.querySelector('[data-action="reply"]')).toBe(reply);
        expect(document.activeElement).toBe(reply);
        expect(block.className).toContain('order-1');
        resize(720);
        expect(document.activeElement).toBe(reply);
        const more = header.querySelector('[data-action="more"]')!;
        fireEvent.pointerDown(more, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        expect(document.querySelector('[role="menu"]')).not.toBeNull();
        resize(360);
        expect(header.querySelector('[data-action="more"]')).toBe(more);
        expect(document.querySelector('[role="menu"]')).not.toBeNull();
    });

    // Fails if: a "More" row hands its glyph and its label to the row as two children, which the
    // row's `justify-between` puts at its two ends, or leaves the glyph unsized (#252).
    it("keeps a More row's glyph and label together at its start, the glyph at 14px", () => {
        const header = draw({
            actions: [
                ...ACTIONS,
                { key: 'flag', label: 'Flag', icon: FlagGlyph },
                { key: 'pin', label: 'Pin', icon: FlagGlyph, disabledReason: 'Only one pin' },
                { key: 'mark', label: 'Mark as read' },
            ],
        });
        const more = header.querySelector('[data-action="more"]')!;
        fireEvent.pointerDown(more, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        const row = document.querySelector<HTMLElement>('[role="menuitem"][data-action="flag"]')!;
        expect(row.children).toHaveLength(1);
        const group = row.children[0] as HTMLElement;
        expect(group.className).toBe('flex items-center gap-2.5');
        const glyph = group.querySelector('svg')!;
        expect(glyph.getAttribute('class')).toBe('size-3.5 shrink-0 opacity-80');
        expect(glyph.getAttribute('aria-hidden')).toBe('true');
        expect(group.textContent).toBe('Flag');
        // A reasoned row keeps its reason at the row's end, beside the group; its glyph and words
        // are drawn at half strength.
        const pinned = document.querySelector<HTMLElement>('[role="menuitem"][data-action="pin"]')!;
        expect([...pinned.children].map((child) => child.tagName)).toEqual(['SPAN', 'SPAN']);
        expect(pinned.children[0]!.querySelector('svg')?.getAttribute('class')).toBe(
            'size-3.5 shrink-0 opacity-50',
        );
        expect(pinned.children[1]!.textContent).toBe('Only one pin');
        expect(document.getElementById(pinned.getAttribute('aria-labelledby')!)).toBe(
            pinned.children[0],
        );
        // A row without a glyph draws its label alone, with no group look.
        const plain = document.querySelector<HTMLElement>('[role="menuitem"][data-action="mark"]')!;
        expect(plain.children[0]!.getAttribute('class') ?? '').toBe('');
        expect(plain.textContent).toBe('Mark as read');
    });

    // Fails if: emphasis is not drawn as the primary `sm` button, more than one action takes it,
    // an icon-only action takes it, or it keeps a look inside "More" (#251).
    it('draws the one emphasised action as the primary sm button, the first that asks for it', () => {
        const header = draw({
            actions: [
                { key: 'reply', label: 'Reply', primary: true },
                { key: 'forward', label: 'Forward', primary: true },
                { key: 'flag', label: 'Flag', iconOnly: true, icon: FlagGlyph, primary: true },
            ],
        });
        const look = (key: string) => {
            const button = header.querySelector(`[data-action="${key}"]`)!;
            return [button.getAttribute('data-variant'), button.getAttribute('data-size')];
        };
        expect(look('reply')).toEqual(['default', 'sm']);
        expect(look('forward')).toEqual(['outline', 'sm']);
        expect(look('flag')).toEqual(['ghost', 'icon-sm']);
    });

    it('draws nothing as primary when no action asks for it, nor an icon-only one that does', () => {
        const header = draw({
            actions: [
                { key: 'flag', label: 'Flag', iconOnly: true, icon: FlagGlyph, primary: true },
                { key: 'reply', label: 'Reply' },
            ],
        });
        const variants = [
            ...header.querySelectorAll('[data-slot="message-header-actions"] [data-action]'),
        ].map((button) => button.getAttribute('data-variant'));
        expect(variants).toEqual(['ghost', 'outline']);
    });

    it('keeps the emphasis on the first action when narrow, and none inside More', () => {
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
        const header = draw({ actions: [{ ...ACTIONS[0]!, primary: true }, ...ACTIONS.slice(1)] });
        act(() =>
            callback!(
                [{ contentRect: { width: 360 } } as ResizeObserverEntry],
                {} as ResizeObserver,
            ),
        );
        expect(header.querySelector('[data-action="reply"]')!.getAttribute('data-variant')).toBe(
            'default',
        );
        cleanup();
        vi.unstubAllGlobals();

        const folded = draw({
            actions: [...ACTIONS.slice(0, 5), { key: 'export', label: 'Export', primary: true }],
            visibleActions: 4,
        });
        const more = folded.querySelector('[data-action="more"]')!;
        fireEvent.pointerDown(more, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        const row = document.querySelector<HTMLElement>('[role="menuitem"][data-action="export"]')!;
        expect(row.getAttribute('data-slot')).toBe('menu-item');
        expect(row.hasAttribute('data-variant')).toBe(false);
        expect(row.className).not.toContain('bg-primary');
        const variants = [
            ...folded.querySelectorAll('[data-slot="message-header-actions"] > [data-action]'),
        ].map((button) => button.getAttribute('data-variant'));
        expect(variants).not.toContain('default');
    });

    // Fails if: the narrow header keeps a fixed one action rather than `narrowVisibleActions`,
    // counts icon-only actions apart, or takes a non-finite count as the wide default (#253).
    describe('narrowVisibleActions (#253)', () => {
        const ROW: MessageAction[] = [
            { key: 'reply', label: 'Reply', primary: true },
            { key: 'flag', label: 'Flag', iconOnly: true, icon: FlagGlyph },
            { key: 'delete', label: 'Delete', iconOnly: true, icon: FlagGlyph },
            { key: 'forward', label: 'Forward' },
            { key: 'print', label: 'Print' },
        ];
        function narrowWith(props: Partial<MessageHeaderProps>) {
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
            const header = draw({ actions: ROW, ...props });
            const keys = () =>
                [
                    ...header.querySelectorAll(
                        '[data-slot="message-header-actions"] [data-action]',
                    ),
                ].map((button) => button.getAttribute('data-action'));
            const wide = keys();
            act(() =>
                callback!(
                    [{ contentRect: { width: 336 } } as ResizeObserverEntry],
                    {} as ResizeObserver,
                ),
            );
            vi.unstubAllGlobals();
            return { header, wide, narrow: keys() };
        }

        it('keeps one action by default', () => {
            expect(narrowWith({}).narrow).toEqual(['reply', 'more']);
        });

        it('keeps the count asked for, icon-only actions counted as one each', () => {
            const { header, wide, narrow } = narrowWith({ narrowVisibleActions: 3 });
            expect(wide).toEqual(['reply', 'flag', 'delete', 'forward', 'print']);
            expect(narrow).toEqual(['reply', 'flag', 'delete', 'more']);
            expect(
                header.querySelector('[data-action="reply"]')!.getAttribute('data-variant'),
            ).toBe('default');
            // The row wraps rather than overflows when the count does not fit the width.
            expect(
                header
                    .querySelector('[data-slot="message-header-actions"]')!
                    .classList.contains('flex-wrap'),
            ).toBe(true);
        });

        it('takes a count that is not a finite number as 1, and one below 1 as 1', () => {
            for (const narrowVisibleActions of [Number.NaN, Number.POSITIVE_INFINITY, 0]) {
                expect(narrowWith({ narrowVisibleActions }).narrow).toEqual(['reply', 'more']);
                cleanup();
            }
        });
    });

    describe('an action with children (#250)', () => {
        const MOVE: MessageAction = {
            key: 'move',
            label: 'Move to bench',
            icon: FlagGlyph,
            children: [
                { key: 'bench-one', label: 'Bench one' },
                { key: 'bench-two', label: 'Bench two' },
                { key: 'paint-booth', label: 'Paint booth', disabledReason: 'Booth is full' },
            ],
        };
        const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const row = (key: string) => document.querySelector<HTMLElement>(`[data-action="${key}"]`);
        async function press(target: Element | null, key: string): Promise<void> {
            if (target) fireEvent.keyDown(target, { key });
            await settle();
        }
        /** The engine opens on a primary-button pointer down, where the Vue family opens on the click. */
        async function open(target: Element): Promise<void> {
            fireEvent.pointerDown(target, { button: 0, ctrlKey: false, pointerType: 'mouse' });
            await settle();
        }
        const subPanel = () => document.querySelector('[data-slot="menu-sub-content"]');

        // Fails if: a parent in "More" is drawn as a command row, or the sub-panel does not open
        // on the arrow into it, or a child reports anything but its own key.
        it('draws a sub-menu row in More that opens on ArrowRight and reports the child key', async () => {
            const onAction = vi.fn();
            const header = draw({ actions: [...ACTIONS, MOVE], onAction });
            await open(header.querySelector('[data-action="more"]')!);
            const parent = row('move')!;
            expect(parent.getAttribute('data-slot')).toBe('menu-sub-trigger');
            expect(parent.getAttribute('aria-haspopup')).toBe('menu');
            expect(parent.querySelector('svg[data-glyph]')?.getAttribute('class')).toBe(
                'size-3.5 shrink-0 opacity-80',
            );
            parent.focus();
            await press(parent, 'ArrowRight');
            expect(subPanel()).not.toBeNull();
            expect(document.activeElement).toBe(row('bench-one'));
            await press(row('bench-one'), 'ArrowLeft');
            await settle();
            expect(subPanel()).toBeNull();
            expect(document.activeElement).toBe(row('move'));
            await press(row('move'), 'ArrowRight');
            fireEvent.click(row('bench-two')!);
            await settle();
            expect(onAction.mock.calls.map(([key]) => key)).toEqual(['bench-two']);
            expect(document.querySelector('[role="menu"]')).toBeNull();
        });

        it('follows a right-to-left page: ArrowLeft opens the sub-panel and ArrowRight closes it', async () => {
            document.body.setAttribute('dir', 'rtl');
            try {
                const header = draw({ actions: [...ACTIONS, MOVE] });
                await open(header.querySelector('[data-action="more"]')!);
                row('move')!.focus();
                await press(row('move'), 'ArrowRight');
                expect(subPanel()).toBeNull();
                await press(row('move'), 'ArrowLeft');
                expect(document.activeElement).toBe(row('bench-one'));
                await press(row('bench-one'), 'ArrowRight');
                await settle();
                expect(subPanel()).toBeNull();
                expect(document.activeElement).toBe(row('move'));
            } finally {
                document.body.removeAttribute('dir');
            }
        });

        it('keeps a reasoned child focusable, described by its reason, and choosing nothing', async () => {
            const onAction = vi.fn();
            const header = draw({ actions: [...ACTIONS, MOVE], onAction });
            await open(header.querySelector('[data-action="more"]')!);
            row('move')!.focus();
            await press(row('move'), 'ArrowRight');
            const booth = row('paint-booth')!;
            expect(booth.getAttribute('data-disabled-reason')).toBe('Booth is full');
            expect(
                screen.getByRole('menuitem', { name: 'Paint booth', description: 'Booth is full' }),
            ).toBe(booth);
            fireEvent.click(booth);
            await settle();
            expect(onAction).not.toHaveBeenCalled();
        });

        it('draws a parent with no children disabled, and one with a reason as a reasoned row', async () => {
            const onAction = vi.fn();
            const header = draw({
                onAction,
                actions: [
                    ...ACTIONS,
                    { key: 'empty', label: 'Move to rack', children: [] },
                    { ...MOVE, key: 'held', disabledReason: 'Job is locked' },
                ],
            });
            await open(header.querySelector('[data-action="more"]')!);
            expect(row('empty')!.getAttribute('data-slot')).toBe('menu-sub-trigger');
            expect(row('empty')!.hasAttribute('data-disabled')).toBe(true);
            const held = row('held')!;
            expect(held.getAttribute('data-slot')).toBe('menu-item');
            expect(held.getAttribute('data-disabled-reason')).toBe('Job is locked');
            fireEvent.click(held);
            await settle();
            expect(onAction).not.toHaveBeenCalled();
        });

        // Fails if: a visible action with children reports its own key at once instead of
        // opening a menu of them on its button.
        it('opens a menu of the children on a visible button and reports the child key', async () => {
            const onAction = vi.fn();
            const header = draw({ actions: [MOVE, { key: 'reply', label: 'Reply' }], onAction });
            const button = header.querySelector<HTMLElement>('[data-action="move"]')!;
            expect(button.getAttribute('aria-haspopup')).toBe('menu');
            expect(button.textContent).toBe('Move to bench');
            fireEvent.click(button);
            await settle();
            expect(document.querySelector('[role="menu"]')).toBeNull();
            await open(button);
            expect(document.querySelector('[role="menu"]')).not.toBeNull();
            expect(onAction).not.toHaveBeenCalled();
            fireEvent.click(row('bench-one')!);
            await settle();
            expect(onAction.mock.calls.map(([key]) => key)).toEqual(['bench-one']);
        });

        it('draws a visible parent that is disabled or has no children as a disabled button', () => {
            const header = draw({
                actions: [
                    { ...MOVE, disabled: true },
                    { key: 'empty', label: 'Move to rack', children: [] },
                    { ...MOVE, key: 'held', disabledReason: 'Job is locked' },
                ],
            });
            const move = header.querySelector('[data-action="move"]')!;
            expect(move.hasAttribute('disabled')).toBe(true);
            expect(move.hasAttribute('aria-haspopup')).toBe(false);
            expect(header.querySelector('[data-action="empty"]')!.hasAttribute('disabled')).toBe(
                true,
            );
            const held = header.querySelector('[data-action="held"]')!;
            expect(held.hasAttribute('disabled')).toBe(false);
            expect(held.getAttribute('aria-disabled')).toBe('true');
            expect(held.hasAttribute('aria-haspopup')).toBe(false);
        });

        // Fails if: the visible parent draws no caret, or one in another size or in an ink of its
        // own, or one assistive technology reads.
        it('draws a trailing caret on a visible parent, in its own ink, at 14px', () => {
            const header = draw({ actions: [MOVE, { key: 'reply', label: 'Reply' }] });
            const caret = header.querySelector('[data-action="move"]')!.lastElementChild!;
            expect(caret.tagName.toLowerCase()).toBe('svg');
            expect(caret.getAttribute('class')).toBe('size-3.5 shrink-0');
            expect(caret.getAttribute('aria-hidden')).toBe('true');
            expect(header.querySelector('[data-action="reply"] svg')).toBeNull();
        });

        // Fails if: the visible parent does not say whether its menu is open, does not open on
        // the keys a menu trigger takes, or does not take the focus back after a choice or Escape.
        it('opens a visible parent by keyboard, says so, and takes the focus back', async () => {
            for (const key of ['Enter', ' ', 'ArrowDown']) {
                const onAction = vi.fn();
                const header = draw({
                    actions: [MOVE, { key: 'reply', label: 'Reply' }],
                    onAction,
                });
                const button = header.querySelector<HTMLElement>('[data-action="move"]')!;
                expect(button.getAttribute('aria-expanded')).toBe('false');
                button.focus();
                await press(button, key);
                expect(button.getAttribute('aria-expanded')).toBe('true');
                expect(document.querySelector('[role="menu"]')).not.toBeNull();
                await press(document.activeElement, 'Escape');
                expect(button.getAttribute('aria-expanded')).toBe('false');
                expect(document.activeElement).toBe(button);
                await press(button, key);
                fireEvent.click(row('bench-two')!);
                await settle();
                expect(onAction.mock.calls.map(([key]) => key)).toEqual(['bench-two']);
                expect(document.activeElement).toBe(button);
                cleanup();
            }
        });

        // Fails if: Enter or Space on a parent row in a wide "More" does not open its sub-panel,
        // or "More" opens on a bare click.
        it('opens the sub-panel in a wide More on Enter and on Space', async () => {
            for (const key of ['Enter', ' ']) {
                const onAction = vi.fn();
                const header = draw({ actions: [...ACTIONS, MOVE], onAction });
                const more = header.querySelector('[data-action="more"]')!;
                fireEvent.click(more);
                await settle();
                expect(document.querySelector('[role="menu"]')).toBeNull();
                await open(more);
                row('move')!.focus();
                await press(row('move'), key);
                expect(subPanel()).not.toBeNull();
                expect(document.activeElement).toBe(row('bench-one'));
                expect(onAction).not.toHaveBeenCalled();
                cleanup();
            }
        });

        describe('on a narrow header', () => {
            let resize: (width: number) => Promise<void>;
            function stubResize(): void {
                // The header's observer is the first; the menu's panel builds its own after it.
                let callback: ResizeObserverCallback | undefined;
                vi.stubGlobal(
                    'ResizeObserver',
                    class {
                        constructor(cb: ResizeObserverCallback) {
                            callback ??= cb;
                        }
                        observe() {}
                        unobserve() {}
                        disconnect() {}
                    },
                );
                resize = async (width: number) => {
                    act(() =>
                        callback!(
                            [{ contentRect: { width } } as ResizeObserverEntry],
                            {} as ResizeObserver,
                        ),
                    );
                    await settle();
                };
            }
            const glyph = (Icon: typeof ChevronLeftIcon) => {
                const drawn = render(<Icon />);
                const d = drawn.container.querySelector('path')?.getAttribute('d');
                drawn.unmount();
                return d;
            };
            const back = () => document.querySelector<HTMLElement>('[data-message-header-back]');
            /** The glyph at the end of the parent's row, which points the way in. */
            const forward = () =>
                row('move')!.lastElementChild?.querySelector('path')?.getAttribute('d');
            const rows = () =>
                [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map(
                    (item) => item.getAttribute('data-action') ?? 'back',
                );

            // Fails if: a parent's children open as a sub-panel beside the panel on a narrow
            // header, or the back row is missing, misnamed, or the focus is not moved both ways.
            it('replaces the panel in place, under a back row, and moves the focus both ways', async () => {
                stubResize();
                const onAction = vi.fn();
                const header = draw({
                    actions: [{ key: 'reply', label: 'Reply' }, MOVE],
                    onAction,
                });
                await resize(360);
                await open(header.querySelector('[data-action="more"]')!);
                const parent = row('move')!;
                expect(parent.getAttribute('data-slot')).toBe('menu-item');
                expect(parent.hasAttribute('aria-haspopup')).toBe(false);
                expect(forward()).toBe(glyph(ChevronRightIcon));
                parent.focus();
                await press(parent, 'Enter');
                expect(subPanel()).toBeNull();
                expect(rows()).toEqual(['back', 'bench-one', 'bench-two', 'paint-booth']);
                expect(back()!.getAttribute('aria-label')).toBe('Back to Move to bench');
                expect(back()!.textContent?.trim()).toBe('Move to bench');
                expect(back()!.querySelector('svg path')?.getAttribute('d')).toBe(
                    glyph(ChevronLeftIcon),
                );
                expect(document.activeElement).toBe(row('bench-one'));
                expect(onAction).not.toHaveBeenCalled();
                fireEvent.click(back()!);
                await settle();
                expect(rows()).toEqual(['move']);
                expect(document.activeElement).toBe(row('move'));
                await press(row('move'), 'ArrowRight');
                expect(document.activeElement).toBe(row('bench-one'));
                await press(row('bench-one'), 'ArrowLeft');
                expect(document.activeElement).toBe(row('move'));
                await press(row('move'), ' ');
                fireEvent.click(row('bench-two')!);
                await settle();
                expect(onAction.mock.calls.map(([key]) => key)).toEqual(['bench-two']);
                expect(document.querySelector('[role="menu"]')).toBeNull();
            });

            // Fails if: the parent row's or the back row's glyph, or the arrows, do not follow a
            // right-to-left page.
            it('mirrors both glyphs and the arrows on a right-to-left page', async () => {
                document.body.setAttribute('dir', 'rtl');
                try {
                    stubResize();
                    const header = draw({ actions: [{ key: 'reply', label: 'Reply' }, MOVE] });
                    await resize(360);
                    await open(header.querySelector('[data-action="more"]')!);
                    expect(forward()).toBe(glyph(ChevronLeftIcon));
                    row('move')!.focus();
                    await press(row('move'), 'ArrowRight');
                    expect(back()).toBeNull();
                    await press(row('move'), 'ArrowLeft');
                    expect(back()!.querySelector('svg path')?.getAttribute('d')).toBe(
                        glyph(ChevronRightIcon),
                    );
                    expect(document.activeElement).toBe(row('bench-one'));
                    await press(row('bench-one'), 'ArrowRight');
                    expect(document.activeElement).toBe(row('move'));
                } finally {
                    document.body.removeAttribute('dir');
                }
            });

            // Fails if: the in-place view outlives "More", or Escape inside it leaves "More" open.
            it('closes More from the in-place view on Escape, and opens on the rows again', async () => {
                stubResize();
                const header = draw({ actions: [{ key: 'reply', label: 'Reply' }, MOVE] });
                await resize(360);
                const more = header.querySelector<HTMLElement>('[data-action="more"]')!;
                await open(more);
                row('move')!.focus();
                await press(row('move'), 'Enter');
                await press(document.activeElement, 'Escape');
                expect(document.querySelector('[role="menu"]')).toBeNull();
                expect(document.activeElement).toBe(more);
                await open(more);
                expect(rows()).toEqual(['move']);
            });

            // Fails if: the header narrowing while a shown parent's menu is open leaves the focus
            // on the page once that parent folds into "More".
            it('hands the focus to More when an open parent folds into it', async () => {
                stubResize();
                const header = draw({ actions: [{ key: 'reply', label: 'Reply' }, MOVE] });
                await resize(720);
                const button = header.querySelector<HTMLElement>('[data-action="move"]')!;
                button.focus();
                await press(button, 'Enter');
                expect(document.querySelector('[role="menu"]')).not.toBeNull();
                await resize(360);
                await settle();
                expect(document.activeElement).toBe(header.querySelector('[data-action="more"]'));
            });

            // Eight actions: "More" holds delete, tag and move when wide, and all but reply when
            // narrow, so the parent's row and a plain row are never the panel's first row, which
            // is where a lost focus would fall back to.
            const MANY: MessageAction[] = [...ACTIONS, { key: 'tag', label: 'Tag' }, MOVE];

            // Fails if: the header widening while the in-place view holds the focus leaves it on
            // the page, or on the panel's first row, rather than on the parent's row.
            it('hands the focus to the parent row when the header widens in the in-place view', async () => {
                stubResize();
                const header = draw({ actions: MANY });
                await resize(360);
                await open(header.querySelector('[data-action="more"]')!);
                row('move')!.focus();
                await press(row('move'), 'Enter');
                expect(document.activeElement).toBe(row('bench-one'));
                await resize(720);
                await settle();
                expect(rows()).toEqual(['delete', 'tag', 'move']);
                expect(document.activeElement).toBe(row('move'));
                expect(row('move')!.getAttribute('data-slot')).toBe('menu-sub-trigger');
            });

            // Fails if: a row the focus left before the parent was entered takes it back on
            // widening, rather than the parent's row.
            it('hands the focus to the parent row, not to a row focused before it, on widening', async () => {
                stubResize();
                const header = draw({ actions: MANY });
                await resize(360);
                await open(header.querySelector('[data-action="more"]')!);
                row('tag')!.focus();
                await press(row('tag'), 'ArrowDown');
                expect(document.activeElement).toBe(row('move'));
                await press(row('move'), 'Enter');
                expect(document.activeElement).toBe(row('bench-one'));
                await resize(720);
                await settle();
                expect(document.activeElement).toBe(row('move'));
            });

            // Fails if: crossing 480px redraws a plain row of "More" that is not the first, or
            // moves the focus off it, either way.
            it('keeps the focus on a plain row that is not the first, either way', async () => {
                stubResize();
                const header = draw({ actions: MANY });
                await resize(360);
                await open(header.querySelector('[data-action="more"]')!);
                row('tag')!.focus();
                await resize(720);
                await settle();
                expect(document.activeElement).toBe(row('tag'));
                await resize(360);
                await settle();
                expect(document.activeElement).toBe(row('tag'));
            });

            // Fails if: the header narrowing while a wide sub-panel holds the focus lands it on
            // the panel's first row rather than on the parent's row, now an in-place row.
            it("hands the focus to the parent's row when the header narrows with its sub-panel open", async () => {
                stubResize();
                const header = draw({ actions: MANY });
                await resize(720);
                await open(header.querySelector('[data-action="more"]')!);
                row('move')!.focus();
                await press(row('move'), 'Enter');
                expect(subPanel()).not.toBeNull();
                expect(document.activeElement).toBe(row('bench-one'));
                await resize(360);
                await settle();
                expect(document.activeElement).toBe(row('move'));
                expect(row('move')!.getAttribute('data-slot')).toBe('menu-item');
            });
        });
    });

    it('builds the ids of a reasoned row from its place, whatever its key holds', () => {
        const header = draw({
            actions: [
                ...ACTIONS,
                { key: 'export all', label: 'Export', disabledReason: 'Only for the owner' },
            ],
        });
        const more = header.querySelector('[data-action="more"]')!;
        fireEvent.pointerDown(more, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        const row = document.querySelector<HTMLElement>(
            '[role="menuitem"][data-action="export all"]',
        )!;
        expect(row.getAttribute('aria-labelledby')!.split(/\s+/)).toHaveLength(1);
        expect(row.getAttribute('aria-describedby')!.split(/\s+/)).toHaveLength(1);
        expect(
            screen.getByRole('menuitem', { name: 'Export', description: 'Only for the owner' }),
        ).toBe(row);
    });

    it('keeps a reasoned row in More focusable, described by its reason, and choosing nothing', () => {
        const onAction = vi.fn();
        const header = draw({
            onAction,
            actions: [
                ...ACTIONS,
                { key: 'export', label: 'Export', disabledReason: 'Only for the owner' },
                { key: 'move', label: 'Move', disabled: true },
            ],
        });
        const more = header.querySelector('[data-action="more"]')!;
        fireEvent.pointerDown(more, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        const row = document.querySelector<HTMLElement>('[role="menuitem"][data-action="export"]')!;
        expect(row.getAttribute('data-disabled-reason')).toBe('Only for the owner');
        expect(row.hasAttribute('data-disabled')).toBe(false);
        expect(row.hasAttribute('aria-disabled')).toBe(false);
        const reason = document.getElementById(row.getAttribute('aria-describedby')!);
        expect(reason?.textContent).toBe('Only for the owner');
        // Named by its label alone, so the reason is its description and not read a second time
        // in its name.
        expect(
            screen.getByRole('menuitem', { name: 'Export', description: 'Only for the owner' }),
        ).toBe(row);
        expect(row.querySelector('span > span')?.className).toBe('opacity-50');
        const moved = document.querySelector('[role="menuitem"][data-action="move"]')!;
        expect(moved.hasAttribute('data-disabled')).toBe(true);
        fireEvent.click(row);
        expect(onAction).not.toHaveBeenCalled();
        expect(document.querySelector('[role="menu"]')).not.toBeNull();
    });

    it('hands other props and className to the root, and keeps its own slot', () => {
        const header = draw({
            id: 'reader-head',
            className: 'mb-2',
            ...({ 'data-slot': 'other' } as object),
        });
        expect(header.id).toBe('reader-head');
        expect(header.classList.contains('mb-2')).toBe(true);
        expect(header.getAttribute('data-slot')).toBe('message-header');
    });
});

/** A mouse event as a browser sends it for a press of `button`; `detail` is its click count. */
const mouse = (type: string, init: MouseEventInit = {}) =>
    new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1, ...init });
const keyboard = (type: string, init: KeyboardEventInit) =>
    new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });

// Fails if: `onAction` is given no event, or the engine's own select event or synthetic click in
// place of what the person did; if one press calls twice; or if a middle press calls unasked (#309).
describe('MessageHeader: the event an action carries', () => {
    const ROWS: MessageAction[] = [
        { key: 'reply', label: 'Reply', middlePress: true },
        { key: 'archive', label: 'Archive' },
        { key: 'held', label: 'Forward', middlePress: true, disabledReason: 'Job is locked' },
        { key: 'shut', label: 'Print', middlePress: true, disabled: true },
    ];
    const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
    const row = (key: string) =>
        document.querySelector<HTMLElement>(`[role="menuitem"][data-action="${key}"]`)!;
    /** The header, and what it called with: the key, and the native event under React's. */
    function drawn(props: Partial<MessageHeaderProps> = {}) {
        const calls: [string, Event][] = [];
        const header = draw({
            actions: ROWS,
            onAction: (key, event) => calls.push([key, event.nativeEvent]),
            ...props,
        });
        const at = (key: string) => header.querySelector<HTMLElement>(`[data-action="${key}"]`)!;
        return { calls, at };
    }
    async function openMore() {
        // One action is always a button; the rest are the rows.
        const heard = drawn({
            actions: [{ key: 'first', label: 'Read' }, ...ROWS],
            visibleActions: 1,
        });
        fireEvent.pointerDown(heard.at('more'), { button: 0, pointerType: 'mouse' });
        await settle();
        return heard;
    }
    async function send(target: Element, ...events: Event[]): Promise<void> {
        for (const event of events) fireEvent(target, event);
        await settle();
    }

    it('hands on the click of a row button, with the keys held', async () => {
        const shifts: boolean[] = [];
        const { at } = drawn({ onAction: (_key, event) => shifts.push(event.shiftKey) });
        await send(at('archive'), mouse('click', { shiftKey: true }));
        expect(shifts).toEqual([true]);
    });

    it('hands on the key for a row button pressed by keyboard', async () => {
        const { calls, at } = drawn();
        // The click a browser makes of a key has no click count.
        const enter = keyboard('keydown', { key: 'Enter', ctrlKey: true });
        await send(at('archive'), enter, mouse('click', { detail: 0 }));
        const space = keyboard('keyup', { key: ' ', shiftKey: true });
        await send(
            at('archive'),
            keyboard('keydown', { key: ' ' }),
            space,
            mouse('click', { detail: 0 }),
        );
        expect(calls.map(([key]) => key)).toEqual(['archive', 'archive']);
        expect(calls[0]![1]).toBe(enter);
        expect(calls[1]![1]).toBe(space);
    });

    it('forgets a key that pressed nothing', async () => {
        const { calls, at } = drawn();
        await send(at('archive'), keyboard('keydown', { key: 'Enter' }));
        const click = mouse('click', { detail: 0 });
        await send(at('archive'), click);
        expect(calls[0]![1]).toBe(click);
    });

    it('hands on the key that chose a row of More, once, and closes the menu', async () => {
        for (const key of ['Enter', ' ']) {
            const { calls } = await openMore();
            const event = keyboard('keydown', { key, shiftKey: true });
            await send(row('archive'), event);
            expect(calls.map(([each]) => each)).toEqual(['archive']);
            expect(calls[0]![1]).toBe(event);
            expect(document.querySelector('[role="menu"]')).toBeNull();
            cleanup();
        }
    });

    it('hands on the click of a row of More, and the release of a press begun elsewhere', async () => {
        const pointer = (type: string) => mouse(type, { button: 0 });
        const pressed = (await openMore()).calls;
        const click = mouse('click', { ctrlKey: true });
        await send(row('archive'), pointer('pointerdown'), pointer('pointerup'), click);
        expect(pressed.map(([key]) => key)).toEqual(['archive']);
        expect(pressed[0]![1]).toBe(click);
        cleanup();

        const released = (await openMore()).calls;
        const release = mouse('pointerup', { button: 0, metaKey: true });
        await send(row('archive'), release);
        expect(released.map(([key]) => key)).toEqual(['archive']);
        expect(released[0]![1]).toBe(release);
    });

    it('calls for a middle press of a row button only where the action asks for it', async () => {
        const { calls, at } = drawn();
        const middle = () => mouse('auxclick', { button: 1 });
        for (const key of ['archive', 'held', 'shut']) await send(at(key), middle());
        await send(at('reply'), mouse('auxclick', { button: 2 }));
        expect(calls).toEqual([]);
        const down = mouse('mousedown', { button: 1 });
        const press = middle();
        await send(at('reply'), down, press);
        expect(calls).toHaveLength(1);
        expect(calls[0]![0]).toBe('reply');
        expect(calls[0]![1]).toBe(press);
        // The browser would start scrolling with the wheel.
        expect(down.defaultPrevented).toBe(true);
        const other = mouse('mousedown', { button: 1 });
        await send(at('archive'), other);
        expect(other.defaultPrevented).toBe(false);
    });

    it('calls for a middle press of a row of More only where the action asks for it', async () => {
        const { calls } = await openMore();
        const middle = () => mouse('auxclick', { button: 1 });
        for (const key of ['archive', 'held', 'shut']) await send(row(key), middle());
        await send(row('reply'), mouse('auxclick', { button: 2 }));
        expect(calls).toEqual([]);
        expect(document.querySelector('[role="menu"]')).not.toBeNull();
        const press = middle();
        await send(row('reply'), press);
        expect(calls.map(([key]) => key)).toEqual(['reply']);
        expect(calls[0]![1]).toBe(press);
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });
});
