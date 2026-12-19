import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import type { ChatConversationItem, ChatKey } from '@noix-dev/brix-core';
import ConversationList from './ConversationList.vue';

const NOW = Date.parse('2026-12-18T10:00:00Z');

const CONVERSATIONS: ChatConversationItem[] = [
    {
        key: 'team',
        name: 'Workshop team',
        kind: 'room',
        last: {
            author: 'Jonas',
            text: 'The truing stand is free again',
            date: '2026-12-18T08:41:00Z',
        },
        unread: 4,
        mentions: 1,
        pinned: true,
    },
    {
        key: 'mara',
        name: 'Mara Linden',
        kind: 'direct',
        faces: [{ name: 'Mara Linden', presence: 'available' }],
        last: { own: true, text: 'Thursday 9:00 works', date: '2026-12-17T16:00:00Z' },
    },
    {
        key: 'w1043',
        name: 'W-1043 · Gravel bike',
        kind: 'room',
        record: 'Repair job W-1043',
        last: { author: 'Pavel', text: 'Chain ordered', date: '2026-12-15T12:00:00Z' },
    },
    {
        key: 'bench',
        name: 'Bench crew',
        kind: 'group',
        faces: [{ name: 'Ivo Pankratz' }, { name: 'Nora Albers' }],
        last: { author: 'Ivo', text: 'Done for today', date: '2026-12-18T07:00:00Z' },
        unread: 120,
        muted: true,
    },
];

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const rows = () => $$('[data-slot="conversation-list-row"]');

function list(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const active = ref<ChatKey | null>((props.active as ChatKey | null) ?? null);
    const query = ref<string | undefined>(props.query as string | undefined);
    const events: { name: string; payload?: unknown }[] = [];
    const Root = defineComponent({
        setup: () => () =>
            h(
                ConversationList,
                {
                    label: 'Chats',
                    conversations: CONVERSATIONS,
                    now: NOW,
                    locale: 'en-GB',
                    timeZone: 'Europe/Berlin',
                    ...props,
                    active: active.value,
                    'onUpdate:active': (key: ChatKey | null) => (active.value = key),
                    ...('query' in props
                        ? {
                              query: query.value,
                              'onUpdate:query': (value: string | undefined) =>
                                  (query.value = value),
                          }
                        : {}),
                    onOpen: (key: ChatKey) => events.push({ name: 'open', payload: key }),
                } as Record<string, unknown> as never,
                slots,
            ),
    });
    wrapper = mount(Root, { attachTo: document.body });
    return { active, query, events };
}

async function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}) {
    await wait();
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    await nextTick();
    return event;
}

describe('ConversationList', () => {
    it('draws a listbox of options, the pinned group above the rest', () => {
        list();
        const box = $('[role="listbox"]')!;
        expect(box.getAttribute('aria-label')).toBe('Chats');
        const groups = $$('[role="group"]');
        expect(
            groups.map((group) =>
                document
                    .getElementById(group.getAttribute('aria-labelledby')!)!
                    .textContent!.trim(),
            ),
        ).toEqual(['Pinned', 'Conversations']);
        expect(rows().map((row) => row.getAttribute('aria-selected'))).toEqual([
            'false',
            'false',
            'false',
            'false',
        ]);
    });

    it('names a row in the contract order, with the presence word of a direct row', () => {
        list();
        expect(rows()[0]!.getAttribute('aria-label')).toBe(
            'Workshop team, room, 4 unread, Mentions: 1, Jonas: The truing stand is free again, 09:41',
        );
        expect(rows()[1]!.getAttribute('aria-label')).toBe(
            'Mara Linden, Available, You: Thursday 9:00 works, Yesterday',
        );
        expect(rows()[2]!.getAttribute('aria-label')).toContain('Repair job W-1043');
        expect(rows()[3]!.getAttribute('aria-label')).toContain('muted');
    });

    it('draws unread as weight, ink and a count, capped at 99+, and a muted count outlined', () => {
        list();
        const [team, , , bench] = rows();
        expect(team!.querySelector('[data-slot="conversation-list-count"]')!.textContent).toBe('4');
        expect(team!.querySelector('[data-slot="conversation-list-mention"]')).not.toBeNull();
        const name = (row: HTMLElement) =>
            row.querySelector('[data-slot="conversation-list-name"]')!;
        expect(name(team!).className).toContain('font-bold');
        const muted = bench!.querySelector('[data-slot="conversation-list-count"]')!;
        expect(muted.textContent).toBe('99+');
        expect(muted.className).toContain('ring-border');
        expect(bench!.querySelector('[data-marker="muted"]')).not.toBeNull();
        expect(name(bench!).className).not.toContain('font-bold');
    });

    it('moves the active row with the arrows, clamped, and opens it with Enter', async () => {
        const host = list();
        const box = $('[role="listbox"]')!;
        await press(box, 'ArrowDown');
        expect(host.active.value).toBe('team');
        await press(box, 'ArrowUp');
        expect(host.active.value).toBe('team');
        await press(box, 'End');
        expect(host.active.value).toBe('bench');
        await press(box, 'ArrowDown');
        expect(host.active.value).toBe('bench');
        expect(box.getAttribute('aria-activedescendant')).toBe(rows()[3]!.id);
        expect(rows()[3]!.hasAttribute('data-active')).toBe(true);
        expect(host.events).toEqual([]);
        await press(box, 'Enter');
        expect(host.events).toEqual([{ name: 'open', payload: 'bench' }]);
    });

    it('leaves an arrow with a modifier to the browser', async () => {
        const host = list();
        const event = await press($('[role="listbox"]')!, 'ArrowDown', { altKey: true });
        expect(event.defaultPrevented).toBe(false);
        expect(host.active.value).toBeNull();
    });

    it('moves by type-ahead over the names', async () => {
        const host = list();
        await press($('[role="listbox"]')!, 'm');
        expect(host.active.value).toBe('mara');
    });

    it('opens a row on a press', async () => {
        const host = list();
        rows()[2]!.click();
        await nextTick();
        expect(host.active.value).toBe('w1043');
        expect(host.events).toEqual([{ name: 'open', payload: 'w1043' }]);
    });

    it('draws the search field as the combobox while the query is bound, and no groups', async () => {
        const host = list({ query: 'ma' });
        const field = $<HTMLInputElement>('[data-slot="conversation-list-head"] input')!;
        expect(field.getAttribute('role')).toBe('combobox');
        expect(field.getAttribute('aria-controls')).toBe($('[role="listbox"]')!.id);
        expect($$('[role="group"]')).toHaveLength(0);
        await press(field, 'ArrowDown');
        expect(host.active.value).toBe('team');
        expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0]!.id);
        await press(field, 'Enter');
        expect(host.events).toEqual([{ name: 'open', payload: 'team' }]);
    });

    it('says nothing matched a query, and draws the empty state with none', () => {
        list({ query: 'zz', conversations: [] });
        expect(document.body.textContent).toContain('No conversations match “zz”');
        wrapper?.unmount();
        list({ conversations: [] });
        expect(document.body.textContent).toContain('No conversations');
    });

    it('draws skeleton rows while loading the first time, and says so', () => {
        list({ conversations: [], loading: true });
        expect($$('[data-slot="conversation-list-skeleton-row"]').length).toBeGreaterThan(0);
        expect($('[role="status"]')!.textContent).toBe('Loading conversations');
    });

    it('draws a room tile from the icon slot', () => {
        list({}, { icon: () => h('svg', { 'data-testid': 'wrench' }) });
        expect(rows()[0]!.querySelector('[data-testid="wrench"]')).not.toBeNull();
    });
});
