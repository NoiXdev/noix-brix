import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { MessageAddress } from '@noix-dev/brix-core';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';
import MessageHeader from './MessageHeader.vue';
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
const FlagGlyph = defineComponent({
    name: 'FlagGlyph',
    setup: () => () => h('svg', { viewBox: '0 0 24 24', 'data-glyph': 'flag' }),
});

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function render(props: Record<string, unknown> = {}) {
    wrapper = mount(MessageHeader, {
        props: {
            subject: 'Gravel bike: chain still skipping',
            from: FROM,
            to: TO,
            now: NOW,
            date: '2026-12-18T08:42:00Z',
            locale: 'en-GB',
            timeZone: 'Europe/Berlin',
            ...props,
        },
        attachTo: document.body,
    });
    return wrapper;
}

/** The keys `action` was emitted with, in order. */
const keysOf = (header: VueWrapper) => header.emitted('action')?.map((each) => each[0]);

describe('MessageHeader', () => {
    it('draws the subject as an h2 by default, at the level asked for, and an empty one muted', () => {
        expect(render().get('[data-slot="message-header-subject"]').element.tagName).toBe('H2');
        wrapper!.unmount();
        expect(render({ headingLevel: 1 }).get('h1').text()).toBe(
            'Gravel bike: chain still skipping',
        );
        wrapper!.unmount();
        const empty = render({ subject: '  ' }).get('[data-slot="message-header-subject"]');
        expect(empty.text()).toBe('(no subject)');
        expect(empty.classes()).toContain('italic');
    });

    it('draws the sender, a decorative face and the date as a time element', () => {
        const header = render();
        expect(header.text()).toContain('Mara Linden');
        expect(header.text()).toContain('mara@spokeworks.example');
        expect(header.get('[data-slot="avatar"]').attributes('aria-hidden')).toBe('true');
        const time = header.get('time');
        expect(time.attributes('datetime')).toBe('2026-12-18T08:42:00.000Z');
        expect(time.text()).toContain('09:42');
    });

    it('draws a sender with no name as its address alone', () => {
        const header = render({ from: { address: 'parts@spokeworks.example' } });
        const who = header.findAll('[class*="font-semibold"]').map((node) => node.text());
        expect(who).toContain('parts@spokeworks.example');
        expect(header.text().match(/parts@spokeworks\.example/g)?.length).toBeGreaterThanOrEqual(1);
    });

    it('folds a long list after three names with one toggle that opens every list', async () => {
        const header = render({
            cc: [{ name: 'Samuel Okonkwo', address: 'sam@spokeworks.example' }],
        });
        const toggle = header.get('[data-slot="message-header-more"]');
        expect(toggle.text()).toBe('and 2 more');
        expect(toggle.attributes('aria-expanded')).toBe('false');
        const lists = header.findAll('dd').map((dd) => dd.attributes('id'));
        expect(toggle.attributes('aria-controls')).toBe(lists.join(' '));
        expect(header.text()).not.toContain('Lena Hartwig');
        await toggle.trigger('click');
        expect(header.emitted('update:expanded')?.[0]).toEqual([true]);
        await header.setProps({ expanded: true });
        expect(toggle.text()).toBe('Show fewer');
        expect(toggle.attributes('aria-expanded')).toBe('true');
        expect(header.text()).toContain('Lena Hartwig <lena@spokeworks.example>');
        expect(header.findAll('[data-slot="message-header-more"]')).toHaveLength(1);
    });

    it('keeps the toggle the same element, and its focus, as it opens and folds the lists', async () => {
        const header = render();
        const toggle = header.get<HTMLButtonElement>('[data-slot="message-header-more"]').element;
        toggle.focus();
        toggle.click();
        await nextTick();
        expect(header.get('[data-slot="message-header-more"]').element).toBe(toggle);
        expect(toggle.textContent?.trim()).toBe('Show fewer');
        expect(document.activeElement).toBe(toggle);
        toggle.click();
        await nextTick();
        expect(header.get('[data-slot="message-header-more"]').element).toBe(toggle);
        expect(toggle.textContent?.trim()).toBe('and 2 more');
        expect(document.activeElement).toBe(toggle);
    });

    it('ends a folded list without the toggle in a hidden count', () => {
        const header = render({
            to: TO,
            cc: [
                { name: 'Samuel Okonkwo', address: 'sam@spokeworks.example' },
                { name: 'Ida Brenner', address: 'ida@spokeworks.example' },
                { name: 'Jonas Field', address: 'jonas@spokeworks.example' },
                { name: 'Priya Nair', address: 'priya@spokeworks.example' },
            ],
        });
        const [to, cc] = header.findAll('dd');
        expect(to!.find('[data-slot="message-header-more"]').exists()).toBe(false);
        expect(to!.get('.sr-only').text()).toBe(', and 2 more');
        expect(cc!.get('[data-slot="message-header-more"]').text()).toBe('and 3 more');
    });

    it('draws the reader as "me"', () => {
        const header = render({ self: 'bench@spokeworks.example' });
        expect(header.get('dd').text().startsWith('me,')).toBe(true);
    });

    it('draws only the lists it is given, and the attachment count in the meta line', () => {
        const header = render({ to: [], attachments: 3 });
        expect(header.find('dl').exists()).toBe(false);
        expect(header.get('[data-slot="message-header-meta"]').text()).toBe('Attachments: 3');
        wrapper!.unmount();
        expect(render().find('[data-slot="message-header-meta"]').exists()).toBe(false);
    });

    it('draws five actions and the rest in More, and emits the key', async () => {
        const header = render({ actions: ACTIONS });
        const buttons = header.findAll('[data-slot="message-header-actions"] [data-action]');
        expect(buttons.map((button) => button.attributes('data-action'))).toEqual([
            'reply',
            'reply-all',
            'forward',
            'archive',
            'print',
            'more',
        ]);
        expect(header.get('[data-action="more"]').attributes('aria-label')).toBe('More actions');
        await header.get('[data-action="reply"]').trigger('click');
        expect(keysOf(header)).toEqual(['reply']);
    });

    it('names an icon-only action by its label and keeps a reasoned one focusable', () => {
        const header = render({
            actions: [
                { key: 'delete', label: 'Delete', iconOnly: true },
                { key: 'forward', label: 'Forward', disabledReason: 'Attachments too large' },
            ],
        });
        expect(header.get('[data-action="delete"]').attributes('aria-label')).toBe('Delete');
        const forward = header.get('[data-action="forward"]');
        expect(forward.attributes('disabled')).toBeUndefined();
        expect(forward.attributes('aria-disabled')).toBe('true');
    });

    it('folds the actions to one and More when its own width is narrow', async () => {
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
        const header = render({ actions: ACTIONS });
        callback!([{ contentRect: { width: 360 } } as ResizeObserverEntry], {} as ResizeObserver);
        await nextTick();
        const buttons = header.findAll('[data-slot="message-header-actions"] [data-action]');
        expect(buttons.map((button) => button.attributes('data-action'))).toEqual([
            'reply',
            'more',
        ]);
        expect(header.attributes('data-narrow')).toBe('');
        vi.unstubAllGlobals();
    });

    it('moves the actions under the recipients, aligned to the start, when narrow', async () => {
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
        const header = render({ actions: ACTIONS, attachments: 2 });
        const order = () =>
            Array.from(header.element.children as HTMLCollection).map((child) =>
                child.getAttribute('data-slot'),
            );
        const actions = () => header.get('[data-slot="message-header-actions"]');
        expect(actions().element.parentElement?.contains(header.get('h2').element)).toBe(true);
        expect(actions().classes()).toContain('ms-auto');
        callback!([{ contentRect: { width: 360 } } as ResizeObserverEntry], {} as ResizeObserver);
        await nextTick();
        expect(header.findAll('[data-slot="message-header-actions"]')).toHaveLength(1);
        expect(order().slice(-3)).toEqual([
            'message-header-recipients',
            'message-header-actions',
            'message-header-meta',
        ]);
        expect(actions().classes()).toContain('ms-0');
        expect(actions().classes()).not.toContain('ms-auto');
        vi.unstubAllGlobals();
    });

    it('keeps the actions mounted across 480px: a focused action keeps focus, an open More stays open', async () => {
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
        const resize = async (width: number) => {
            callback!([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver);
            await nextTick();
            await flushPromises();
        };
        const header = render({ actions: ACTIONS });
        const block = header.get('[data-slot="message-header-actions"]').element;
        const reply = header.get('[data-action="reply"]').element as HTMLElement;
        reply.focus();
        await resize(360);
        expect(header.get('[data-slot="message-header-actions"]').element).toBe(block);
        expect(header.get('[data-action="reply"]').element).toBe(reply);
        expect(document.activeElement).toBe(reply);
        expect(block.className).toContain('order-1');
        await resize(720);
        expect(document.activeElement).toBe(reply);
        const more = header.get('[data-action="more"]').element;
        await header.get('[data-action="more"]').trigger('click');
        await flushPromises();
        expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
        await resize(360);
        expect(header.get('[data-action="more"]').element).toBe(more);
        expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
        vi.unstubAllGlobals();
    });

    it('keeps a reasoned row in More focusable, described by its reason, and choosing nothing', async () => {
        const header = render({
            actions: [
                ...ACTIONS,
                { key: 'export', label: 'Export', disabledReason: 'Only for the owner' },
                { key: 'move', label: 'Move', disabled: true },
            ],
        });
        await header.get('[data-action="more"]').trigger('click');
        await flushPromises();
        const row = document.body.querySelector<HTMLElement>('[data-action="export"]')!;
        expect(row.getAttribute('data-disabled-reason')).toBe('Only for the owner');
        expect(row.hasAttribute('data-disabled')).toBe(false);
        expect(row.hasAttribute('aria-disabled')).toBe(false);
        const reason = document.getElementById(row.getAttribute('aria-describedby')!);
        expect(reason?.textContent?.trim()).toBe('Only for the owner');
        // Named by its label alone (`aria-labelledby` wins over the content), so the reason is
        // its description and not read a second time in its name.
        const label = document.getElementById(row.getAttribute('aria-labelledby')!);
        expect(label?.textContent?.trim()).toBe('Export');
        expect(row.contains(label)).toBe(true);
        expect(row.querySelector('span > span')?.className).toBe('opacity-50');
        const moved = document.body.querySelector<HTMLElement>('[data-action="move"]')!;
        expect(moved.hasAttribute('aria-labelledby')).toBe(false);
        expect(moved.hasAttribute('data-disabled')).toBe(true);
        row.click();
        await flushPromises();
        expect(header.emitted('action')).toBeUndefined();
        expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
    });

    // Fails if: a "More" row hands its glyph and its label to the row as two children, which the
    // row's `justify-between` puts at its two ends, or leaves the glyph unsized (#252).
    it("keeps a More row's glyph and label together at its start, the glyph at 14px", async () => {
        const header = render({
            actions: [
                ...ACTIONS,
                { key: 'flag', label: 'Flag', icon: FlagGlyph },
                { key: 'pin', label: 'Pin', icon: FlagGlyph, disabledReason: 'Only one pin' },
                { key: 'mark', label: 'Mark as read' },
            ],
        });
        await header.get('[data-action="more"]').trigger('click');
        await flushPromises();
        const row = document.body.querySelector<HTMLElement>('[data-action="flag"]')!;
        expect(row.children).toHaveLength(1);
        const group = row.children[0] as HTMLElement;
        expect(group.className).toBe('flex items-center gap-2.5');
        const glyph = group.querySelector('svg')!;
        expect(glyph.getAttribute('class')).toBe('size-3.5 shrink-0 opacity-80');
        expect(glyph.getAttribute('aria-hidden')).toBe('true');
        expect(group.textContent?.trim()).toBe('Flag');
        // A reasoned row keeps its reason at the row's end, beside the group; its glyph and words
        // are drawn at half strength.
        const pinned = document.body.querySelector<HTMLElement>('[data-action="pin"]')!;
        expect(Array.from(pinned.children).map((child) => child.tagName)).toEqual(['SPAN', 'SPAN']);
        expect(pinned.children[0]!.querySelector('svg')?.getAttribute('class')).toBe(
            'size-3.5 shrink-0 opacity-50',
        );
        expect(pinned.children[1]!.textContent?.trim()).toBe('Only one pin');
        expect(document.getElementById(pinned.getAttribute('aria-labelledby')!)).toBe(
            pinned.children[0],
        );
        // A row without a glyph draws its label alone, with no group look.
        const plain = document.body.querySelector<HTMLElement>('[data-action="mark"]')!;
        expect(plain.children[0]!.getAttribute('class') ?? '').toBe('');
        expect(plain.textContent?.trim()).toBe('Mark as read');
    });

    // Fails if: emphasis is not drawn as the primary `sm` button, more than one action takes it,
    // an icon-only action takes it, or it keeps a look inside "More" (#251).
    it('draws the one emphasised action as the primary sm button, the first that asks for it', () => {
        const header = render({
            actions: [
                { key: 'reply', label: 'Reply', primary: true },
                { key: 'forward', label: 'Forward', primary: true },
                { key: 'flag', label: 'Flag', iconOnly: true, icon: FlagGlyph, primary: true },
            ],
        });
        const look = (key: string) => {
            const button = header.get(`[data-action="${key}"]`);
            return [button.attributes('data-variant'), button.attributes('data-size')];
        };
        expect(look('reply')).toEqual(['default', 'sm']);
        expect(look('forward')).toEqual(['outline', 'sm']);
        expect(look('flag')).toEqual(['ghost', 'icon-sm']);
    });

    it('draws nothing as primary when no action asks for it, nor an icon-only one that does', () => {
        const header = render({
            actions: [
                { key: 'flag', label: 'Flag', iconOnly: true, icon: FlagGlyph, primary: true },
                { key: 'reply', label: 'Reply' },
            ],
        });
        const variants = header
            .findAll('[data-slot="message-header-actions"] [data-action]')
            .map((button) => button.attributes('data-variant'));
        expect(variants).toEqual(['ghost', 'outline']);
    });

    it('keeps the emphasis on the first action when narrow, and none inside More', async () => {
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
        const header = render({
            actions: [{ ...ACTIONS[0]!, primary: true }, ...ACTIONS.slice(1)],
        });
        callback!([{ contentRect: { width: 360 } } as ResizeObserverEntry], {} as ResizeObserver);
        await nextTick();
        expect(header.get('[data-action="reply"]').attributes('data-variant')).toBe('default');
        vi.unstubAllGlobals();
        header.unmount();

        const folded = render({
            actions: [...ACTIONS.slice(0, 5), { key: 'export', label: 'Export', primary: true }],
            visibleActions: 4,
        });
        await folded.get('[data-action="more"]').trigger('click');
        await flushPromises();
        const row = document.body.querySelector<HTMLElement>('[data-action="export"]')!;
        expect(row.getAttribute('data-slot')).toBe('menu-item');
        expect(row.hasAttribute('data-variant')).toBe(false);
        expect(row.className).not.toContain('bg-primary');
        expect(
            folded
                .findAll('[data-slot="message-header-actions"] > [data-action]')
                .map((button) => button.attributes('data-variant')),
        ).not.toContain('default');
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
        async function narrowWith(props: Record<string, unknown>) {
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
            const header = render({ actions: ROW, ...props });
            const keys = () =>
                header
                    .findAll('[data-slot="message-header-actions"] [data-action]')
                    .map((button) => button.attributes('data-action'));
            const wide = keys();
            callback!(
                [{ contentRect: { width: 336 } } as ResizeObserverEntry],
                {} as ResizeObserver,
            );
            await nextTick();
            vi.unstubAllGlobals();
            return { header, wide, narrow: keys() };
        }

        it('keeps one action by default', async () => {
            const { narrow } = await narrowWith({});
            expect(narrow).toEqual(['reply', 'more']);
        });

        it('keeps the count asked for, icon-only actions counted as one each', async () => {
            const { header, wide, narrow } = await narrowWith({ narrowVisibleActions: 3 });
            expect(wide).toEqual(['reply', 'flag', 'delete', 'forward', 'print']);
            expect(narrow).toEqual(['reply', 'flag', 'delete', 'more']);
            expect(header.get('[data-action="reply"]').attributes('data-variant')).toBe('default');
            // The row wraps rather than overflows when the count does not fit the width.
            expect(header.get('[data-slot="message-header-actions"]').classes()).toContain(
                'flex-wrap',
            );
        });

        it('takes a count that is not a finite number as 1, and one below 1 as 1', async () => {
            expect((await narrowWith({ narrowVisibleActions: Number.NaN })).narrow).toEqual([
                'reply',
                'more',
            ]);
            wrapper?.unmount();
            expect(
                (await narrowWith({ narrowVisibleActions: Number.POSITIVE_INFINITY })).narrow,
            ).toEqual(['reply', 'more']);
            wrapper?.unmount();
            expect((await narrowWith({ narrowVisibleActions: 0 })).narrow).toEqual([
                'reply',
                'more',
            ]);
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
        const row = (key: string) =>
            document.body.querySelector<HTMLElement>(`[data-action="${key}"]`);
        async function press(target: Element | null, key: string): Promise<void> {
            target?.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
            );
            await flushPromises();
        }
        async function openMore(header: VueWrapper): Promise<void> {
            await header.get('[data-action="more"]').trigger('click');
            await flushPromises();
        }
        const subPanel = () => document.body.querySelector('[data-slot="menu-sub-content"]');
        const settle = async () => {
            await flushPromises();
            await new Promise((resolve) => setTimeout(resolve, 10));
            await flushPromises();
        };

        // Fails if: a parent in "More" is drawn as a command row, or the sub-panel does not open
        // on the arrow into it, or a child reports anything but its own key.
        it('draws a sub-menu row in More that opens on ArrowRight and reports the child key', async () => {
            const header = render({ actions: [...ACTIONS, MOVE] });
            await openMore(header);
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
            row('bench-two')!.click();
            await flushPromises();
            expect(keysOf(header)).toEqual(['bench-two']);
            expect(document.body.querySelector('[role="menu"]')).toBeNull();
        });

        it('follows a right-to-left page: ArrowLeft opens the sub-panel and ArrowRight closes it', async () => {
            document.body.setAttribute('dir', 'rtl');
            try {
                const header = render({ actions: [...ACTIONS, MOVE] });
                await openMore(header);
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
            const header = render({ actions: [...ACTIONS, MOVE] });
            await openMore(header);
            row('move')!.focus();
            await press(row('move'), 'ArrowRight');
            const booth = row('paint-booth')!;
            expect(booth.getAttribute('data-disabled-reason')).toBe('Booth is full');
            const reason = document.getElementById(booth.getAttribute('aria-describedby')!);
            expect(reason?.textContent?.trim()).toBe('Booth is full');
            expect(
                document.getElementById(booth.getAttribute('aria-labelledby')!)?.textContent,
            ).toBe('Paint booth');
            booth.click();
            await flushPromises();
            expect(header.emitted('action')).toBeUndefined();
        });

        it('draws a parent with no children disabled, and one with a reason as a reasoned row', async () => {
            const header = render({
                actions: [
                    ...ACTIONS,
                    { key: 'empty', label: 'Move to rack', children: [] },
                    { ...MOVE, key: 'held', disabledReason: 'Job is locked' },
                ],
            });
            await openMore(header);
            expect(row('empty')!.getAttribute('data-slot')).toBe('menu-sub-trigger');
            expect(row('empty')!.hasAttribute('data-disabled')).toBe(true);
            const held = row('held')!;
            expect(held.getAttribute('data-slot')).toBe('menu-item');
            expect(held.getAttribute('data-disabled-reason')).toBe('Job is locked');
            held.click();
            await flushPromises();
            expect(header.emitted('action')).toBeUndefined();
        });

        // Fails if: a visible action with children reports its own key at once instead of
        // opening a menu of them on its button.
        it('opens a menu of the children on a visible button and reports the child key', async () => {
            const header = render({ actions: [MOVE, { key: 'reply', label: 'Reply' }] });
            const button = header.get('[data-action="move"]');
            expect(button.attributes('aria-haspopup')).toBe('menu');
            expect(button.text()).toBe('Move to bench');
            await button.trigger('click');
            await flushPromises();
            expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
            expect(header.emitted('action')).toBeUndefined();
            row('bench-one')!.click();
            await flushPromises();
            expect(keysOf(header)).toEqual(['bench-one']);
        });

        it('draws a visible parent that is disabled or has no children as a disabled button', () => {
            const header = render({
                actions: [
                    { ...MOVE, disabled: true },
                    { key: 'empty', label: 'Move to rack', children: [] },
                    { ...MOVE, key: 'held', disabledReason: 'Job is locked' },
                ],
            });
            expect(header.get('[data-action="move"]').attributes('disabled')).toBeDefined();
            expect(header.get('[data-action="move"]').attributes('aria-haspopup')).toBeUndefined();
            expect(header.get('[data-action="empty"]').attributes('disabled')).toBeDefined();
            const held = header.get('[data-action="held"]');
            expect(held.attributes('disabled')).toBeUndefined();
            expect(held.attributes('aria-disabled')).toBe('true');
            expect(held.attributes('aria-haspopup')).toBeUndefined();
        });

        // Fails if: the visible parent draws no caret, or one in another size or in an ink of its
        // own, or one assistive technology reads.
        it('draws a trailing caret on a visible parent, in its own ink, at 14px', () => {
            const header = render({ actions: [MOVE, { key: 'reply', label: 'Reply' }] });
            const button = header.get('[data-action="move"]').element;
            const caret = button.lastElementChild!;
            expect(caret.tagName.toLowerCase()).toBe('svg');
            expect(caret.getAttribute('class')).toBe('size-3.5 shrink-0');
            expect(caret.getAttribute('aria-hidden')).toBe('true');
            expect(header.get('[data-action="reply"]').find('svg').exists()).toBe(false);
        });

        // Fails if: the visible parent does not say whether its menu is open, does not open on
        // the keys a menu trigger takes, or does not take the focus back after a choice or Escape.
        it('opens a visible parent by keyboard, says so, and takes the focus back', async () => {
            for (const key of ['Enter', ' ', 'ArrowDown']) {
                const header = render({ actions: [MOVE, { key: 'reply', label: 'Reply' }] });
                const button = header.get('[data-action="move"]').element as HTMLElement;
                expect(button.getAttribute('aria-expanded')).toBe('false');
                button.focus();
                await press(button, key);
                await settle();
                expect(button.getAttribute('aria-expanded')).toBe('true');
                expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
                await press(document.activeElement, 'Escape');
                await settle();
                expect(button.getAttribute('aria-expanded')).toBe('false');
                expect(document.activeElement).toBe(button);
                await press(button, key);
                await settle();
                row('bench-two')!.click();
                await settle();
                expect(keysOf(header)).toEqual(['bench-two']);
                expect(document.activeElement).toBe(button);
                wrapper!.unmount();
                wrapper = undefined;
                document.body.innerHTML = '';
            }
        });

        // Fails if: Enter or Space on a parent row in a wide "More" does not open its sub-panel.
        it('opens the sub-panel in a wide More on Enter and on Space', async () => {
            for (const key of ['Enter', ' ']) {
                const header = render({ actions: [...ACTIONS, MOVE] });
                await openMore(header);
                row('move')!.focus();
                await press(row('move'), key);
                await settle();
                expect(subPanel()).not.toBeNull();
                expect(document.activeElement).toBe(row('bench-one'));
                expect(header.emitted('action')).toBeUndefined();
                wrapper!.unmount();
                wrapper = undefined;
                document.body.innerHTML = '';
            }
        });

        describe('on a narrow header', () => {
            let resize: (width: number) => Promise<void>;
            afterEach(() => vi.unstubAllGlobals());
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
                        disconnect() {}
                    },
                );
                resize = async (width: number) => {
                    callback!(
                        [{ contentRect: { width } } as ResizeObserverEntry],
                        {} as ResizeObserver,
                    );
                    await settle();
                };
            }
            const glyph = (icon: typeof ChevronLeftIcon) =>
                (mount(icon).element as Element).querySelector('path')?.getAttribute('d');
            const back = () =>
                document.body.querySelector<HTMLElement>('[data-message-header-back]');
            /** The glyph at the end of the parent's row, which points the way in. */
            const forward = () =>
                row('move')!.lastElementChild?.querySelector('path')?.getAttribute('d');
            const rows = () =>
                [...document.body.querySelectorAll('[role="menu"] [role="menuitem"]')].map(
                    (item) => item.getAttribute('data-action') ?? 'back',
                );

            // Fails if: a parent's children open as a sub-panel beside the panel on a narrow
            // header, or the back row is missing, misnamed, or the focus is not moved both ways.
            it('replaces the panel in place, under a back row, and moves the focus both ways', async () => {
                stubResize();
                const header = render({ actions: [{ key: 'reply', label: 'Reply' }, MOVE] });
                await resize(360);
                await openMore(header);
                const parent = row('move')!;
                expect(parent.getAttribute('data-slot')).toBe('menu-item');
                expect(parent.getAttribute('aria-haspopup')).toBeNull();
                expect(forward()).toBe(glyph(ChevronRightIcon));
                parent.focus();
                await press(parent, 'Enter');
                await settle();
                expect(subPanel()).toBeNull();
                expect(rows()).toEqual(['back', 'bench-one', 'bench-two', 'paint-booth']);
                expect(back()!.getAttribute('aria-label')).toBe('Back to Move to bench');
                expect(back()!.textContent?.trim()).toBe('Move to bench');
                expect(back()!.querySelector('svg path')?.getAttribute('d')).toBe(
                    glyph(ChevronLeftIcon),
                );
                expect(document.activeElement).toBe(row('bench-one'));
                expect(header.emitted('action')).toBeUndefined();
                back()!.click();
                await settle();
                expect(rows()).toEqual(['move']);
                expect(document.activeElement).toBe(row('move'));
                await press(row('move'), 'ArrowRight');
                await settle();
                expect(document.activeElement).toBe(row('bench-one'));
                await press(row('bench-one'), 'ArrowLeft');
                await settle();
                expect(document.activeElement).toBe(row('move'));
                await press(row('move'), ' ');
                await settle();
                row('bench-two')!.click();
                await settle();
                expect(keysOf(header)).toEqual(['bench-two']);
                expect(document.body.querySelector('[role="menu"]')).toBeNull();
            });

            // Fails if: the parent row's or the back row's glyph, or the arrows, do not follow a
            // right-to-left page.
            it('mirrors both glyphs and the arrows on a right-to-left page', async () => {
                document.body.setAttribute('dir', 'rtl');
                try {
                    stubResize();
                    const header = render({ actions: [{ key: 'reply', label: 'Reply' }, MOVE] });
                    await resize(360);
                    await openMore(header);
                    expect(forward()).toBe(glyph(ChevronLeftIcon));
                    row('move')!.focus();
                    await press(row('move'), 'ArrowRight');
                    await settle();
                    expect(back()).toBeNull();
                    await press(row('move'), 'ArrowLeft');
                    await settle();
                    expect(back()!.querySelector('svg path')?.getAttribute('d')).toBe(
                        glyph(ChevronRightIcon),
                    );
                    expect(document.activeElement).toBe(row('bench-one'));
                    await press(row('bench-one'), 'ArrowRight');
                    await settle();
                    expect(document.activeElement).toBe(row('move'));
                } finally {
                    document.body.removeAttribute('dir');
                }
            });

            // Fails if: the in-place view outlives "More", or Escape inside it leaves "More" open.
            it('closes More from the in-place view on Escape, and opens on the rows again', async () => {
                stubResize();
                const header = render({ actions: [{ key: 'reply', label: 'Reply' }, MOVE] });
                await resize(360);
                await openMore(header);
                row('move')!.focus();
                await press(row('move'), 'Enter');
                await settle();
                await press(document.activeElement, 'Escape');
                await settle();
                expect(document.body.querySelector('[role="menu"]')).toBeNull();
                expect(document.activeElement).toBe(header.get('[data-action="more"]').element);
                await openMore(header);
                expect(rows()).toEqual(['move']);
            });

            // Fails if: the header narrowing while a shown parent's menu is open leaves the focus
            // on the page once that parent folds into "More".
            it('hands the focus to More when an open parent folds into it', async () => {
                stubResize();
                const header = render({ actions: [{ key: 'reply', label: 'Reply' }, MOVE] });
                await resize(720);
                const button = header.get('[data-action="move"]').element as HTMLElement;
                button.focus();
                await press(button, 'Enter');
                await settle();
                expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
                await resize(360);
                await settle();
                expect(document.activeElement).toBe(header.get('[data-action="more"]').element);
                expect(document.activeElement).not.toBe(document.body);
            });

            // Eight actions: "More" holds delete, tag and move when wide, and all but reply when
            // narrow, so the parent's row and a plain row are never the panel's first row, which
            // is where a lost focus would fall back to.
            const MANY: MessageAction[] = [...ACTIONS, { key: 'tag', label: 'Tag' }, MOVE];

            // Fails if: the header widening while the in-place view holds the focus leaves it on
            // the page, or on the panel's first row, rather than on the parent's row.
            it('hands the focus to the parent row when the header widens in the in-place view', async () => {
                stubResize();
                const header = render({ actions: MANY });
                await resize(360);
                await openMore(header);
                row('move')!.focus();
                await press(row('move'), 'Enter');
                await settle();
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
                const header = render({ actions: MANY });
                await resize(360);
                await openMore(header);
                row('tag')!.focus();
                await press(row('tag'), 'ArrowDown');
                await settle();
                expect(document.activeElement).toBe(row('move'));
                await press(row('move'), 'Enter');
                await settle();
                expect(document.activeElement).toBe(row('bench-one'));
                await resize(720);
                await settle();
                expect(document.activeElement).toBe(row('move'));
            });

            // Fails if: crossing 480px redraws a plain row of "More" that is not the first, or
            // moves the focus off it, either way.
            it('keeps the focus on a plain row that is not the first, either way', async () => {
                stubResize();
                const header = render({ actions: MANY });
                await resize(360);
                await openMore(header);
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
                const header = render({ actions: MANY });
                await resize(720);
                await openMore(header);
                row('move')!.focus();
                await press(row('move'), 'Enter');
                await settle();
                expect(subPanel()).not.toBeNull();
                expect(document.activeElement).toBe(row('bench-one'));
                await resize(360);
                await settle();
                expect(document.activeElement).toBe(row('move'));
                expect(row('move')!.getAttribute('data-slot')).toBe('menu-item');
            });
        });
    });

    it('builds the ids of a reasoned row from its place, whatever its key holds', async () => {
        const header = render({
            actions: [
                ...ACTIONS,
                { key: 'export all', label: 'Export', disabledReason: 'Only for the owner' },
            ],
        });
        await header.get('[data-action="more"]').trigger('click');
        await flushPromises();
        const row = document.body.querySelector<HTMLElement>('[data-action="export all"]')!;
        const named = row.getAttribute('aria-labelledby')!;
        const described = row.getAttribute('aria-describedby')!;
        expect(named.split(/\s+/)).toHaveLength(1);
        expect(described.split(/\s+/)).toHaveLength(1);
        expect(document.getElementById(named)?.textContent?.trim()).toBe('Export');
        expect(document.getElementById(described)?.textContent?.trim()).toBe('Only for the owner');
    });

    it('hands attributes and class to the root', () => {
        const header = render({ id: 'reader-head', class: 'mb-2' });
        expect(header.attributes('id')).toBe('reader-head');
        expect(header.classes()).toContain('mb-2');
    });
});

describe('MessageHeader under a server', () => {
    it('renders with no window reached and hydrates without a warning', async () => {
        const Probe = {
            render: () =>
                h(MessageHeader, {
                    subject: 'Gravel bike',
                    from: FROM,
                    to: TO,
                    now: NOW,
                    date: '2026-12-18T08:42:00Z',
                    locale: 'en-GB',
                    timeZone: 'Europe/Berlin',
                    actions: ACTIONS,
                    attachments: 2,
                }),
        };
        const html = await renderToString(createSSRApp(Probe));
        expect(html).toContain('data-slot="message-header"');
        const warn = vi.spyOn(console, 'warn');
        const error = vi.spyOn(console, 'error');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(Probe);
        app.config.warnHandler = (message) => console.warn(message);
        app.mount(host);
        await flushPromises();
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        app.unmount();
    });
});

/** A mouse event as a browser sends it for a press of `button`; `detail` is its click count. */
const mouse = (type: string, init: MouseEventInit = {}) =>
    new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1, ...init });
const keyboard = (type: string, init: KeyboardEventInit) =>
    new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });

// Fails if: `action` carries no event, or the engine's own select event or synthetic click in
// place of what the person did; if one press emits twice; or if a middle press emits unasked (#309).
describe('MessageHeader: the event an action carries', () => {
    const ROWS: MessageAction[] = [
        { key: 'reply', label: 'Reply', middlePress: true },
        { key: 'archive', label: 'Archive' },
        { key: 'held', label: 'Forward', middlePress: true, disabledReason: 'Job is locked' },
        { key: 'shut', label: 'Print', middlePress: true, disabled: true },
    ];
    const settle = async () => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        await flushPromises();
    };
    const row = (key: string) =>
        document.body.querySelector<HTMLElement>(`[role="menuitem"][data-action="${key}"]`)!;
    async function openMore(): Promise<VueWrapper> {
        // One action is always a button; the rest are the rows.
        const header = render({
            actions: [{ key: 'first', label: 'Read' }, ...ROWS],
            visibleActions: 1,
        });
        await header.get('[data-action="more"]').trigger('click');
        await settle();
        return header;
    }
    async function send(target: Element, ...events: Event[]): Promise<void> {
        for (const event of events) target.dispatchEvent(event);
        await settle();
    }

    it('hands on the click of a row button, with the keys held', async () => {
        const header = render({ actions: ROWS });
        const click = mouse('click', { shiftKey: true });
        await send(header.get('[data-action="archive"]').element, click);
        expect(header.emitted('action')).toEqual([['archive', click]]);
        expect((header.emitted('action')![0]![1] as MouseEvent).shiftKey).toBe(true);
    });

    it('hands on the key for a row button pressed by keyboard', async () => {
        const header = render({ actions: ROWS });
        const button = header.get('[data-action="archive"]').element;
        // The click a browser makes of a key has no click count.
        const enter = keyboard('keydown', { key: 'Enter', ctrlKey: true });
        await send(button, enter, mouse('click', { detail: 0 }));
        const space = keyboard('keyup', { key: ' ', shiftKey: true });
        await send(button, keyboard('keydown', { key: ' ' }), space, mouse('click', { detail: 0 }));
        expect(header.emitted('action')).toEqual([
            ['archive', enter],
            ['archive', space],
        ]);
        expect(header.emitted('action')![0]![1]).toBe(enter);
        expect(header.emitted('action')![1]![1]).toBe(space);
    });

    it('forgets a key that pressed nothing', async () => {
        const header = render({ actions: ROWS });
        const button = header.get('[data-action="archive"]').element;
        await send(button, keyboard('keydown', { key: 'Enter' }));
        const click = mouse('click', { detail: 0 });
        await send(button, click);
        expect(header.emitted('action')![0]![1]).toBe(click);
    });

    it('hands on the key that chose a row of More, once, and closes the menu', async () => {
        for (const key of ['Enter', ' ']) {
            const header = await openMore();
            const event = keyboard('keydown', { key, shiftKey: true });
            await send(row('archive'), event);
            expect(keysOf(header)).toEqual(['archive']);
            expect(header.emitted('action')![0]![1]).toBe(event);
            expect(document.body.querySelector('[role="menu"]')).toBeNull();
            header.unmount();
        }
    });

    it('hands on the click of a row of More, and the release of a press begun elsewhere', async () => {
        const pointer = (type: string) => mouse(type, { button: 0 });
        let header = await openMore();
        const click = mouse('click', { ctrlKey: true });
        await send(row('archive'), pointer('pointerdown'), pointer('pointerup'), click);
        expect(keysOf(header)).toEqual(['archive']);
        expect(header.emitted('action')![0]![1]).toBe(click);
        header.unmount();

        header = await openMore();
        const release = mouse('pointerup', { button: 0, metaKey: true });
        // The engine clicks the row a tick later, off `currentTarget`, which jsdom has cleared by
        // then for an event a script sends; the click is made here in its place.
        const target = row('archive');
        target.dispatchEvent(release);
        await nextTick();
        target.click();
        await settle();
        expect(keysOf(header)).toEqual(['archive']);
        expect(header.emitted('action')![0]![1]).toBe(release);
    });

    it('emits for a middle press of a row button only where the action asks for it', async () => {
        const header = render({ actions: ROWS });
        const at = (key: string) => header.get(`[data-action="${key}"]`).element;
        const middle = () => mouse('auxclick', { button: 1 });
        for (const key of ['archive', 'held', 'shut']) await send(at(key), middle());
        await send(at('reply'), mouse('auxclick', { button: 2 }));
        expect(header.emitted('action')).toBeUndefined();
        const down = mouse('mousedown', { button: 1 });
        const press = middle();
        await send(at('reply'), down, press);
        expect(header.emitted('action')).toHaveLength(1);
        expect(header.emitted('action')![0]).toEqual(['reply', press]);
        expect(header.emitted('action')![0]![1]).toBe(press);
        // The browser would start scrolling with the wheel.
        expect(down.defaultPrevented).toBe(true);
        const other = mouse('mousedown', { button: 1 });
        await send(at('archive'), other);
        expect(other.defaultPrevented).toBe(false);
    });

    it('emits for a middle press of a row of More only where the action asks for it', async () => {
        const header = await openMore();
        const middle = () => mouse('auxclick', { button: 1 });
        for (const key of ['archive', 'held', 'shut']) await send(row(key), middle());
        await send(row('reply'), mouse('auxclick', { button: 2 }));
        expect(header.emitted('action')).toBeUndefined();
        expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
        const press = middle();
        await send(row('reply'), press);
        expect(keysOf(header)).toEqual(['reply']);
        expect(header.emitted('action')![0]![1]).toBe(press);
        expect(document.body.querySelector('[role="menu"]')).toBeNull();
    });
});
