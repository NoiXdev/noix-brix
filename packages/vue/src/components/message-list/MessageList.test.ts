import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { MessageListItem, SelectionKey } from '@noix-dev/brix-core';
import { Dialog } from '../dialog';
import { provideUiLabels } from '../../labels';
import MessageList from './MessageList.vue';
import MessageListHead from './MessageListHead.vue';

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

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/** Vue drops an event dispatched in the render's own tick: give it a real moment first. */
const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

interface Host {
    active: { value: SelectionKey | null };
    selected: { value: SelectionKey[] };
    events: { name: string; payload?: unknown }[];
}

function list(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}): Host {
    const active = ref<SelectionKey | null>((props.active as SelectionKey | null) ?? null);
    const selected = ref<SelectionKey[]>((props.selected as SelectionKey[]) ?? []);
    const events: Host['events'] = [];
    const Root = defineComponent({
        setup: () => () =>
            h(
                MessageList,
                {
                    label: 'Workshop',
                    messages: MESSAGES,
                    now: NOW,
                    locale: 'en-GB',
                    timeZone: 'Europe/Berlin',
                    ...props,
                    active: active.value,
                    selected: selected.value,
                    'onUpdate:active': (key: SelectionKey | null) => {
                        active.value = key;
                        events.push({ name: 'active', payload: key });
                    },
                    'onUpdate:selected': (keys: SelectionKey[]) => {
                        selected.value = keys;
                        events.push({ name: 'selected', payload: keys });
                    },
                    onOpen: (key: SelectionKey) => events.push({ name: 'open', payload: key }),
                    onLoadMore: () => events.push({ name: 'load-more' }),
                },
                slots,
            ),
    });
    wrapper = mount(Root, { attachTo: document.body });
    return { active, selected, events };
}

const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const rows = () => $$('[data-slot="message-list-row"]');
const box = () => $('[role="listbox"]')!;

async function press(key: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
    await wait();
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    box().dispatchEvent(event);
    await flushPromises();
    return event;
}

async function click(element: Element, init: MouseEventInit = {}, type = 'click'): Promise<void> {
    await wait();
    element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }));
    await flushPromises();
}

describe('MessageList rows', () => {
    it('draws a resting row with the hover wash and no state', async () => {
        list();
        const row = rows()[4]!;
        expect(row.className).toContain('hover:bg-muted/50');
        expect(row.className).not.toContain('before:bg-primary');
        expect(row.getAttribute('aria-selected')).toBe('false');
        expect(row.hasAttribute('data-active')).toBe(false);
    });

    it('draws the active row on --muted with its bar, kept under the pointer', async () => {
        list({ active: 'm3' });
        const row = rows()[2]!;
        expect(row.hasAttribute('data-active')).toBe(true);
        expect(row.className).toContain('bg-muted hover:bg-muted');
        expect(row.className).toContain('before:w-[3px] before:bg-primary');
        expect(row.className).not.toContain('hover:bg-muted/50');
        expect(box().getAttribute('aria-activedescendant')).toBe(row.id);
    });

    it('draws a checked row on the row wash with its box ticked', async () => {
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

    it('draws an active and checked row as active', async () => {
        list({ active: 'm4', selected: ['m4'] });
        const row = rows()[3]!;
        expect(row.className).toContain('bg-muted hover:bg-muted');
        expect(row.getAttribute('aria-selected')).toBe('true');
    });

    it('draws unread as the dot, the weight and the date in the full ink', async () => {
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

    it('draws the thread count only above one, and the markers in order', async () => {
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

    it('draws three lines by default and two with the preview after the subject', async () => {
        list();
        expect(box().closest('[data-lines]')!.getAttribute('data-lines')).toBe('3');
        const inline = rows()[0]!.querySelector('[data-slot="message-list-preview-inline"]')!;
        expect(inline.className).toContain('hidden');
        expect(inline.textContent).toBe(
            ' — Picked it up on Tuesday and on the first climb the chain jumped twice.',
        );
        expect(
            rows()[0]!.querySelector('[data-slot="message-list-preview"]')!.className,
        ).not.toMatch(/(^| )hidden( |$)/);
        wrapper!.unmount();
        list({ lines: 2 });
        expect(box().closest('[data-lines]')!.getAttribute('data-lines')).toBe('2');
        expect(
            rows()[0]!.querySelector('[data-slot="message-list-preview-inline"]')!.className,
        ).toContain('@max-[400px]/message-list:hidden');
        expect(rows()[0]!.querySelector('[data-slot="message-list-preview"]')!.className).toContain(
            'hidden @max-[400px]/message-list:block',
        );
    });

    it('draws faces only with faces on, every row aligned', async () => {
        list();
        expect($$('[data-slot="avatar"]')).toHaveLength(0);
        wrapper!.unmount();
        list({ faces: true });
        expect($$('[data-slot="avatar"]')).toHaveLength(MESSAGES.length);
        expect($$('[data-slot="avatar"]')[0]!.getAttribute('aria-hidden')).toBe('true');
    });

    it('prints a time today, a day this year and the year before, against now', async () => {
        list();
        const dates = $$('[data-slot="message-list-date"]');
        expect(dates[0]!.textContent).toBe('09:42');
        expect(dates[2]!.textContent).toBe('17 Dec');
        expect(dates[3]!.textContent).toBe('31 Dec 2025');
        expect(dates[3]!.getAttribute('datetime')).toBe('2025-12-31T12:00:00.000Z');
    });

    it('takes a date text from formatDate and keeps the ISO value', async () => {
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

    it('names a row from its fields and describes it by its preview', async () => {
        list();
        const row = rows()[0]!;
        expect(row.getAttribute('aria-label')).toBe(
            'Unread, Mara Linden, Gravel bike: chain still skipping, 09:42, Attachments: 1, 3 in the thread',
        );
        const described = row.getAttribute('aria-describedby')!;
        expect(document.getElementById(described)!.textContent).toBe(MESSAGES[0]!.preview);
        expect(rows()[3]!.hasAttribute('aria-describedby')).toBe(false);
    });

    it("names a row in the provided language's words", async () => {
        const Root = defineComponent({
            setup() {
                provideUiLabels({
                    messageListUnread: 'Ungelesen',
                    messageListThread: '{count} im Verlauf',
                });
                return () =>
                    h(MessageList, {
                        label: 'Werkstatt',
                        messages: MESSAGES,
                        now: NOW,
                        locale: 'de',
                    });
            },
        });
        wrapper = mount(Root, { attachTo: document.body });
        expect(rows()[0]!.getAttribute('aria-label')).toMatch(/^Ungelesen, .*, 3 im Verlauf$/);
    });

    it('builds ids from the position, never from the key', async () => {
        list();
        expect(rows()[1]!.id).toMatch(/-row-1$/);
        expect(rows()[1]!.id).not.toContain('m2');
    });

    it('gives every row its position and the total, or -1 when unknown', async () => {
        list();
        expect(rows()[2]!.getAttribute('aria-posinset')).toBe('3');
        expect(rows()[2]!.getAttribute('aria-setsize')).toBe('-1');
        wrapper!.unmount();
        list({ total: 1240 });
        expect(rows()[2]!.getAttribute('aria-setsize')).toBe('1240');
    });

    it('lands class, style and attributes on the root', async () => {
        list({ class: 'h-96', style: 'color: red', 'data-testid': 'inbox' });
        const root = $('[data-slot="message-list"]')!;
        expect(root.className).toContain('h-96');
        expect(root.getAttribute('data-testid')).toBe('inbox');
        expect(root.getAttribute('style')).toContain('color');
    });
});

describe('MessageList keys', () => {
    it('goes to the first row on ArrowDown and the last on ArrowUp with no active row', async () => {
        const host = list();
        await press('ArrowDown');
        expect(host.active.value).toBe('m1');
        host.active.value = null;
        await nextTick();
        await press('ArrowUp');
        expect(host.active.value).toBe('m5');
    });

    it('moves by one and clamps at both ends', async () => {
        const host = list({ active: 'm1' });
        await press('ArrowUp');
        expect(host.active.value).toBe('m1');
        await press('ArrowDown');
        expect(host.active.value).toBe('m2');
        await press('End');
        expect(host.active.value).toBe('m5');
        await press('ArrowDown');
        expect(host.active.value).toBe('m5');
        await press('Home');
        expect(host.active.value).toBe('m1');
    });

    it('pages by the rows that fit', async () => {
        const host = list({ active: 'm1' });
        const body = $('[data-slot="message-list-body"]')!;
        Object.defineProperty(body, 'clientHeight', { value: 100, configurable: true });
        for (const row of rows()) {
            Object.defineProperty(row, 'offsetHeight', { value: 50, configurable: true });
        }
        await press('PageDown');
        expect(host.active.value).toBe('m3');
        await press('PageDown');
        expect(host.active.value).toBe('m5');
        await press('PageUp');
        expect(host.active.value).toBe('m3');
    });

    it('checks the range from the anchor with Shift, and shrinks it back', async () => {
        const host = list({ active: 'm2' });
        await press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3']);
        await press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3', 'm4']);
        await press('ArrowUp', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3']);
        await press('End', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3', 'm4', 'm5']);
    });

    it('checks the active row with Space, never scrolling, and sets the anchor', async () => {
        const host = list({ active: 'm3' });
        const event = await press(' ');
        expect(event.defaultPrevented).toBe(true);
        expect(host.selected.value).toEqual(['m3']);
        expect(host.active.value).toBe('m3');
        await press('ArrowDown');
        await press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m3', 'm4', 'm5']);
        await press('Home');
        await press(' ');
        expect(host.selected.value).toEqual(['m3', 'm4', 'm5', 'm1']);
    });

    it('checks every loaded row with Ctrl+A, and none on the second press', async () => {
        const host = list();
        const event = await press('a', { ctrlKey: true });
        expect(event.defaultPrevented).toBe(true);
        expect(host.selected.value).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']);
        await press('a', { ctrlKey: true });
        expect(host.selected.value).toEqual([]);
        await press('A', { metaKey: true });
        expect(host.selected.value).toHaveLength(5);
    });

    it('clears a selection on Escape and leaves an Escape with nothing to clear alone', async () => {
        const host = list({ selected: ['m2'] });
        const first = await press('Escape');
        expect(first.defaultPrevented).toBe(true);
        expect(host.selected.value).toEqual([]);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        const second = await press('Escape');
        expect(second.defaultPrevented).toBe(false);
    });

    it('clears a selection inside a dialog without closing it', async () => {
        const open = ref(true);
        const selected = ref<SelectionKey[]>(['m1', 'm2']);
        const Root = defineComponent({
            setup: () => () =>
                h(
                    Dialog,
                    {
                        open: open.value,
                        title: 'Move messages',
                        'onUpdate:open': (next: boolean) => (open.value = next),
                    },
                    () =>
                        h(MessageList, {
                            label: 'Workshop',
                            messages: MESSAGES,
                            now: NOW,
                            selected: selected.value,
                            'onUpdate:selected': (keys: SelectionKey[]) => (selected.value = keys),
                        }),
                ),
        });
        wrapper = mount(Root, { attachTo: document.body });
        await flushPromises();
        await wait(20);
        box().focus();
        await press('Escape');
        await wait(20);
        expect(selected.value).toEqual([]);
        expect(open.value).toBe(true);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        await press('Escape');
        await wait(20);
        expect(open.value).toBe(false);
    });

    it('takes a range over what is checked now after Escape cleared it', async () => {
        const host = list({ active: 'm1' });
        await press(' ');
        await press('ArrowDown');
        await press('ArrowDown');
        await press(' ');
        expect(host.selected.value).toEqual(['m1', 'm3']);
        await press('Escape');
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        expect(host.selected.value).toEqual([]);
        await press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m3', 'm4']);
    });

    it('keeps its anchor under a parent that copies the selection', async () => {
        const selected = ref<SelectionKey[]>([]);
        const active = ref<SelectionKey | null>('m2');
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(MessageList, {
                        label: 'Workshop',
                        messages: MESSAGES,
                        now: NOW,
                        active: active.value,
                        'onUpdate:active': (key: SelectionKey | null) => {
                            active.value = key;
                        },
                        selected: selected.value,
                        'onUpdate:selected': (keys: SelectionKey[]) => {
                            selected.value = [...keys];
                        },
                    }),
            }),
            { attachTo: document.body },
        );
        await press('ArrowDown', { shiftKey: true });
        await press('ArrowDown', { shiftKey: true });
        expect(selected.value).toEqual(['m2', 'm3', 'm4']);
        await press('ArrowUp', { shiftKey: true });
        expect(selected.value).toEqual(['m2', 'm3']);
    });

    it('does not count keys the parent took out in a later range', async () => {
        const host = list({ active: 'm1' });
        await press(' ');
        await press('ArrowDown');
        await press(' ');
        expect(host.selected.value).toEqual(['m1', 'm2']);
        host.selected.value = ['m2'];
        await flushPromises();
        await press('ArrowDown', { shiftKey: true });
        expect(host.selected.value).toEqual(['m2', 'm3']);
    });

    it('leaves an arrow pressed with Alt, Ctrl or Meta to the browser', async () => {
        const host = list({ active: 'm1' });
        for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
            const event = await press('ArrowDown', init);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(host.active.value).toBe('m1');
    });

    it('opens the active row on Enter', async () => {
        const host = list({ active: 'm2' });
        await press('Enter');
        expect(host.events).toContainEqual({ name: 'open', payload: 'm2' });
    });
});

describe('MessageList pointer', () => {
    it('makes a pressed row active', async () => {
        const host = list();
        await click(rows()[3]!);
        expect(host.active.value).toBe('m4');
        expect(host.selected.value).toEqual([]);
    });

    it('toggles a row alone on its box, without moving the active row', async () => {
        const host = list({ active: 'm1' });
        await click(rows()[2]!.querySelector('[data-slot="message-list-check"]')!);
        expect(host.selected.value).toEqual(['m3']);
        expect(host.active.value).toBe('m1');
        await click(rows()[2]!.querySelector('[data-slot="message-list-check"]')!);
        expect(host.selected.value).toEqual([]);
    });

    it('checks the range with Shift and toggles with Ctrl or Cmd, the active row unmoved', async () => {
        const host = list({ active: 'm1' });
        await click(rows()[2]!, { shiftKey: true });
        expect(host.selected.value).toEqual(['m1', 'm2', 'm3']);
        expect(host.active.value).toBe('m1');
        await click(rows()[4]!, { ctrlKey: true });
        expect(host.selected.value).toEqual(['m1', 'm2', 'm3', 'm5']);
        await click(rows()[1]!, { metaKey: true });
        expect(host.selected.value).toEqual(['m1', 'm3', 'm5']);
        expect(host.active.value).toBe('m1');
    });

    it('opens a row on a double press', async () => {
        const host = list();
        await click(rows()[1]!, {}, 'dblclick');
        expect(host.events).toContainEqual({ name: 'open', payload: 'm2' });
    });
});

describe('MessageList head and selection bar', () => {
    const headBox = () => $('[data-slot="message-list-head"] [data-slot="checkbox"]')!;

    it('draws the head box unchecked, indeterminate and checked', async () => {
        list();
        expect(headBox().getAttribute('aria-checked')).toBe('false');
        expect(headBox().getAttribute('aria-label')).toBe('Select all loaded messages');
        wrapper!.unmount();
        list({ selected: ['m1'] });
        expect(headBox().getAttribute('aria-checked')).toBe('mixed');
        wrapper!.unmount();
        list({ selected: ['m1', 'm2', 'm3', 'm4', 'm5'] });
        expect(headBox().getAttribute('aria-checked')).toBe('true');
    });

    it('disables the head box with no rows and while loading', async () => {
        list({ messages: [] });
        expect(headBox().hasAttribute('disabled')).toBe(true);
        wrapper!.unmount();
        list({ loading: true });
        expect(headBox().hasAttribute('disabled')).toBe(true);
    });

    it('checks every loaded row from the head box, then none', async () => {
        const host = list({ selected: ['x9'] });
        await click(headBox());
        expect(host.selected.value).toEqual(['x9', 'm1', 'm2', 'm3', 'm4', 'm5']);
        await click(headBox());
        expect(host.selected.value).toEqual(['x9']);
    });

    it("replaces the caller's head with the bar while rows are checked", async () => {
        list({}, { head: () => h('span', { 'data-testid': 'filter' }, 'Unread only') });
        expect($('[data-testid="filter"]')).not.toBeNull();
        expect($('[data-slot="message-list-selection"]')).toBeNull();
        wrapper!.unmount();
        list(
            { selected: ['m1', 'm3', 'x'] },
            {
                head: () => h('span', { 'data-testid': 'filter' }, 'Unread only'),
                'selection-actions': (scope: { selected: SelectionKey[]; narrow: boolean }) =>
                    h(
                        'span',
                        { 'data-testid': 'actions' },
                        `${scope.selected.length} ${scope.narrow}`,
                    ),
            },
        );
        expect($('[data-testid="filter"]')).toBeNull();
        const bar = $('[data-slot="message-list-selection"]')!;
        expect(bar.textContent).toContain('3 selected');
        expect(bar.querySelector('.font-semibold')!.textContent).toBe('3');
        expect($('[data-testid="actions"]')!.textContent).toBe('3 false');
        expect($('[role="status"]')!.textContent).toBe('3 selected');
    });

    it('clears from the bar and puts focus on the listbox', async () => {
        const host = list({ selected: ['m1'] });
        const clear = $<HTMLButtonElement>('[aria-label="Clear the selection"]')!;
        clear.focus();
        await click(clear);
        expect(host.selected.value).toEqual([]);
        expect(document.activeElement).toBe(box());
    });

    it('draws the note only with every loaded row checked and more to load', async () => {
        const note = { 'selection-note': () => h('span', { 'data-testid': 'note' }, 'All 1,240') };
        list({ selected: ['m1', 'm2', 'm3', 'm4', 'm5'] }, note);
        expect($('[data-testid="note"]')).toBeNull();
        wrapper!.unmount();
        list({ selected: ['m1', 'm2', 'm3', 'm4', 'm5'], hasMore: true }, note);
        expect($('[data-testid="note"]')).not.toBeNull();
        wrapper!.unmount();
        list({ selected: ['m1'], hasMore: true }, note);
        expect($('[data-testid="note"]')).toBeNull();
    });

    it('tells the actions slot it is narrow under 400px of its own width', async () => {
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
        list(
            { selected: ['m1'] },
            {
                'selection-actions': (scope: { narrow: boolean }) =>
                    h('span', { 'data-testid': 'actions' }, String(scope.narrow)),
            },
        );
        expect($('[data-testid="actions"]')!.textContent).toBe('false');
        callback!([{ contentRect: { width: 360 } } as ResizeObserverEntry], {} as ResizeObserver);
        await nextTick();
        expect($('[data-testid="actions"]')!.textContent).toBe('true');
        callback!([{ contentRect: { width: 520 } } as ResizeObserverEntry], {} as ResizeObserver);
        await nextTick();
        expect($('[data-testid="actions"]')!.textContent).toBe('false');
    });

    it('draws no head with externalHead, and a head drawn apart keeps the same rules', async () => {
        list({ externalHead: true });
        expect($('[data-slot="message-list-head"]')).toBeNull();
        wrapper!.unmount();
        const selected = ref<SelectionKey[]>([]);
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(MessageListHead, {
                        messages: MESSAGES,
                        selected: selected.value,
                        'onUpdate:selected': (keys: SelectionKey[]) => (selected.value = keys),
                    }),
            }),
            { attachTo: document.body },
        );
        await click(headBox());
        expect(selected.value).toHaveLength(5);
        const clear = $<HTMLButtonElement>('[aria-label="Clear the selection"]')!;
        clear.focus();
        await click(clear);
        expect(selected.value).toEqual([]);
        expect(document.activeElement).toBe(headBox());
    });
});

describe('MessageList end', () => {
    const end = () => $('[data-slot="message-list-end"]');

    it('draws no end with neither a total nor more to load', async () => {
        list();
        expect(end()).toBeNull();
    });

    it('says how many are shown and asks for more, counted with a page size', async () => {
        const host = list({ total: 1240, hasMore: true, pageSize: 50 });
        expect(end()!.textContent).toContain('Showing 5 of 1,240');
        expect(end()!.querySelector('button')!.textContent!.trim()).toBe('Load 50 more');
        await click(end()!.querySelector('button')!);
        expect(host.events).toContainEqual({ name: 'load-more' });
        wrapper!.unmount();
        list({ hasMore: true });
        expect(end()!.textContent!.trim()).toBe('Load more');
    });

    it('counts no more than are left', async () => {
        list({ total: 7, hasMore: true, pageSize: 50 });
        expect(end()!.querySelector('button')!.textContent!.trim()).toBe('Load 2 more');
    });

    it('draws the busy form and marks the listbox busy', async () => {
        list({ hasMore: true, loadingMore: true, pageSize: 50 });
        expect(end()!.textContent!.trim()).toBe('Loading 50 more…');
        expect(end()!.querySelector('[data-slot="spinner"]')).not.toBeNull();
        expect(box().getAttribute('aria-busy')).toBe('true');
        expect(end()!.querySelector('[role="status"]')).toBeNull();
    });

    it('draws the failed form, with the caller words and a retry that loads again', async () => {
        const host = list({ hasMore: true, loadMoreError: true, pageSize: 50 });
        expect(end()!.querySelector('.text-destructive')!.textContent).toBe(
            'The next 50 could not be loaded.',
        );
        await click(end()!.querySelector('button')!);
        expect(host.events).toContainEqual({ name: 'load-more' });
        wrapper!.unmount();
        list({ hasMore: true, loadMoreError: 'The workshop server is busy.' });
        expect(end()!.querySelector('.text-destructive')!.textContent).toBe(
            'The workshop server is busy.',
        );
        wrapper!.unmount();
        list({ hasMore: true, loadMoreError: true });
        expect(end()!.querySelector('.text-destructive')!.textContent).toBe(
            'The next messages could not be loaded.',
        );
    });

    it('says every message is shown', async () => {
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

    it('asks once per page as the end comes into view, and after an append only when it is seen again', async () => {
        stubObserver();
        const messages = ref(MESSAGES.slice(0, 3));
        const events: string[] = [];
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(MessageList, {
                        label: 'Workshop',
                        messages: messages.value,
                        hasMore: true,
                        autoLoad: true,
                        now: NOW,
                        onLoadMore: () => events.push('load-more'),
                    }),
            }),
            { attachTo: document.body },
        );
        await flushPromises();
        fire!(true);
        fire!(true);
        expect(events).toHaveLength(1);
        messages.value = MESSAGES;
        await flushPromises();
        expect(events).toHaveLength(1);
        fire!(true);
        expect(events).toHaveLength(2);
    });

    it('asks again for a new list of the same length', async () => {
        stubObserver();
        const messages = ref(MESSAGES.slice(0, 3));
        const events: string[] = [];
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(MessageList, {
                        label: 'Workshop',
                        messages: messages.value,
                        hasMore: true,
                        autoLoad: true,
                        now: NOW,
                        onLoadMore: () => events.push('load-more'),
                    }),
            }),
            { attachTo: document.body },
        );
        await flushPromises();
        fire!(true);
        expect(events).toHaveLength(1);
        messages.value = MESSAGES.slice(2, 5);
        await flushPromises();
        expect(events).toHaveLength(1);
        fire!(true);
        expect(events).toHaveLength(2);
    });

    it('observes once autoLoad is turned on after mount', async () => {
        stubObserver();
        const autoLoad = ref(false);
        const events: string[] = [];
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(MessageList, {
                        label: 'Workshop',
                        messages: MESSAGES,
                        hasMore: true,
                        autoLoad: autoLoad.value,
                        now: NOW,
                        onLoadMore: () => events.push('load-more'),
                    }),
            }),
            { attachTo: document.body },
        );
        await flushPromises();
        expect(made).toBe(0);
        autoLoad.value = true;
        await flushPromises();
        expect(made).toBe(1);
        fire!(true);
        expect(events).toEqual(['load-more']);
    });

    it('never asks while busy or failed', async () => {
        stubObserver();
        const host = list({ hasMore: true, autoLoad: true, loadingMore: true });
        await flushPromises();
        fire!(true);
        expect(host.events.filter((e) => e.name === 'load-more')).toHaveLength(0);
        wrapper!.unmount();
        const failed = list({ hasMore: true, autoLoad: true, loadMoreError: true });
        await flushPromises();
        fire!(true);
        expect(failed.events.filter((e) => e.name === 'load-more')).toHaveLength(0);
    });

    it('makes no observer without the prop or without the global', async () => {
        stubObserver();
        list({ hasMore: true });
        await flushPromises();
        expect(made).toBe(0);
        wrapper!.unmount();
        vi.stubGlobal('IntersectionObserver', undefined);
        list({ hasMore: true, autoLoad: true });
        await flushPromises();
        expect(rows()).toHaveLength(5);
    });
});

describe('MessageList states', () => {
    it('draws eight skeleton rows on the first load, no empty listbox, and says so', async () => {
        list({ messages: [], loading: true });
        expect($$('[data-slot="message-list-skeleton-row"]')).toHaveLength(8);
        expect($('[role="listbox"]')).toBeNull();
        const holder = $('[data-slot="message-list-skeleton-row"]')!.parentElement!;
        expect(holder.hasAttribute('aria-label')).toBe(false);
        expect(holder.hasAttribute('aria-busy')).toBe(false);
        expect($('[role="status"]')!.textContent).toBe('Loading messages');
        expect(rows()).toHaveLength(0);
    });

    it('keeps the rows on a reload and marks the listbox busy', async () => {
        list({ loading: true });
        expect(rows()).toHaveLength(5);
        expect(box().getAttribute('aria-busy')).toBe('true');
    });

    it('draws the failed state, whatever the rows, with Try again only when listened for', async () => {
        list({ error: 'The folder could not be read.' });
        expect(rows()).toHaveLength(0);
        expect($('[data-slot="empty-state"]')!.textContent).toContain(
            'The folder could not be read.',
        );
        expect($('[data-slot="empty-state"] button')).toBeNull();
        wrapper!.unmount();
        const retry = vi.fn();
        wrapper = mount(MessageList, {
            props: { label: 'Workshop', messages: [], error: true, onRetry: retry },
            attachTo: document.body,
        });
        await click($('[data-slot="empty-state"] button')!);
        expect(retry).toHaveBeenCalledOnce();
    });

    it('draws the empty state with its default words, the caller words or the slot', async () => {
        list({ messages: [] });
        expect($('[data-slot="empty-state"]')!.textContent).toContain('No messages');
        expect($('[role="listbox"]')).toBeNull();
        wrapper!.unmount();
        list({ messages: [], emptyTitle: 'Nothing unread', emptyText: 'Every message is read.' });
        expect($('[data-slot="empty-state"]')!.textContent).toContain('Nothing unread');
        expect($('[data-slot="empty-state"]')!.textContent).toContain('Every message is read.');
        wrapper!.unmount();
        list({ messages: [] }, { empty: () => h('p', { 'data-testid': 'own' }, 'Own') });
        expect($('[data-testid="own"]')).not.toBeNull();
        expect($('[data-slot="empty-state"]')).toBeNull();
    });
});

describe('MessageList scrolling', () => {
    it('moves nothing on an append, and keeps the active row in view or goes to the top on a new list', async () => {
        const scrolled: string[] = [];
        Element.prototype.scrollIntoView = function (this: Element) {
            scrolled.push(this.id);
        };
        const messages = ref(MESSAGES.slice(0, 3));
        const active = ref<SelectionKey | null>('m2');
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(MessageList, {
                        label: 'Workshop',
                        messages: messages.value,
                        active: active.value,
                        now: NOW,
                    }),
            }),
            { attachTo: document.body },
        );
        await flushPromises();
        const body = $('[data-slot="message-list-body"]')!;
        body.scrollTop = 120;
        messages.value = MESSAGES;
        await flushPromises();
        expect(scrolled).toEqual([]);
        expect(body.scrollTop).toBe(120);
        messages.value = [MESSAGES[4]!, MESSAGES[1]!];
        await flushPromises();
        expect(scrolled).toEqual([rows()[1]!.id]);
        messages.value = [MESSAGES[4]!];
        await flushPromises();
        expect(body.scrollTop).toBe(0);
        delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    });
});

describe('MessageList under a server', () => {
    it('renders with no window reached and hydrates without a warning', async () => {
        const Probe = {
            render: () =>
                h(MessageList, {
                    label: 'Workshop',
                    messages: MESSAGES,
                    now: NOW,
                    locale: 'en-GB',
                    timeZone: 'Europe/Berlin',
                    total: 1240,
                    hasMore: true,
                    active: 'm2',
                    selected: ['m3'],
                    faces: true,
                }),
        };
        const html = await renderToString(createSSRApp(Probe));
        expect(html).toContain('data-slot="message-list-row"');
        expect(html).toContain('09:42');
        const warn = vi.spyOn(console, 'warn');
        const error = vi.spyOn(console, 'error');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(Probe);
        app.config.warnHandler = (message) => console.warn(message);
        app.mount(host);
        await nextTick();
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        app.unmount();
    });
});
