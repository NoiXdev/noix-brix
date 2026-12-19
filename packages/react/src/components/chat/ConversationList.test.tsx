import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChatConversationItem, ChatKey } from '@noix-dev/brix-core';
import { ConversationList, type ConversationListProps } from './ConversationList';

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

afterEach(() => {
    cleanup();
});

const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const rows = () => $$('[data-slot="conversation-list-row"]');

function list(props: Partial<ConversationListProps> = {}) {
    const host = { active: null as ChatKey | null, events: [] as unknown[] };
    function Root() {
        const [active, setActive] = useState<ChatKey | null>(null);
        const [query, setQuery] = useState(props.query);
        host.active = active;
        return (
            <ConversationList
                label="Chats"
                conversations={CONVERSATIONS}
                now={NOW}
                locale="en-GB"
                timeZone="Europe/Berlin"
                {...props}
                active={active}
                onActiveChange={setActive}
                {...('query' in props ? { query, onQueryChange: setQuery } : {})}
                onOpen={(key) => host.events.push({ name: 'open', payload: key })}
            />
        );
    }
    render(<Root />);
    return host;
}

function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}): boolean {
    let prevented = false;
    act(() => {
        prevented = !fireEvent.keyDown(target, { key, ...init });
    });
    return prevented;
}

describe('ConversationList', () => {
    it('draws a listbox of options, the pinned group above the rest', () => {
        list();
        expect($('[role="listbox"]')!.getAttribute('aria-label')).toBe('Chats');
        expect(
            $$('[role="group"]').map((group) =>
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

    it('moves the active row with the arrows, clamped, and opens it with Enter', () => {
        const host = list();
        const box = $('[role="listbox"]')!;
        press(box, 'ArrowDown');
        expect(host.active).toBe('team');
        press(box, 'ArrowUp');
        expect(host.active).toBe('team');
        press(box, 'End');
        expect(host.active).toBe('bench');
        press(box, 'ArrowDown');
        expect(host.active).toBe('bench');
        expect(box.getAttribute('aria-activedescendant')).toBe(rows()[3]!.id);
        expect(rows()[3]!.hasAttribute('data-active')).toBe(true);
        expect(host.events).toEqual([]);
        press(box, 'Enter');
        expect(host.events).toEqual([{ name: 'open', payload: 'bench' }]);
    });

    it('leaves an arrow with a modifier to the browser', () => {
        const host = list();
        expect(press($('[role="listbox"]')!, 'ArrowDown', { altKey: true })).toBe(false);
        expect(host.active).toBeNull();
    });

    it('moves by type-ahead over the names', () => {
        const host = list();
        press($('[role="listbox"]')!, 'm');
        expect(host.active).toBe('mara');
    });

    it('opens a row on a press', () => {
        const host = list();
        act(() => rows()[2]!.click());
        expect(host.active).toBe('w1043');
        expect(host.events).toEqual([{ name: 'open', payload: 'w1043' }]);
    });

    it('draws the search field as the combobox while the query is bound, and no groups', () => {
        const host = list({ query: 'ma' });
        const field = $<HTMLInputElement>('[data-slot="conversation-list-head"] input')!;
        expect(field.getAttribute('role')).toBe('combobox');
        expect(field.getAttribute('aria-controls')).toBe($('[role="listbox"]')!.id);
        expect($$('[role="group"]')).toHaveLength(0);
        press(field, 'ArrowDown');
        expect(host.active).toBe('team');
        expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0]!.id);
        press(field, 'Enter');
        expect(host.events).toEqual([{ name: 'open', payload: 'team' }]);
    });

    it('says nothing matched a query, and draws the empty state with none', () => {
        list({ query: 'zz', conversations: [] });
        expect(document.body.textContent).toContain('No conversations match “zz”');
        cleanup();
        list({ conversations: [] });
        expect(document.body.textContent).toContain('No conversations');
    });

    it('draws skeleton rows while loading the first time, and says so', () => {
        list({ conversations: [], loading: true });
        expect($$('[data-slot="conversation-list-skeleton-row"]').length).toBeGreaterThan(0);
        expect($('[role="status"]')!.textContent).toBe('Loading conversations');
    });

    it('draws a room tile from the icon render prop', () => {
        list({ icon: () => <svg data-testid="wrench" /> });
        expect(rows()[0]!.querySelector('[data-testid="wrench"]')).not.toBeNull();
    });

    it('lands a consumer class on the root', () => {
        list({ className: 'h-96' });
        expect($('[data-slot="conversation-list"]')!.className).toContain('h-96');
    });
});
