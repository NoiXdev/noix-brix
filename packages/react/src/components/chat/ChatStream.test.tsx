import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessageItem } from '@noix-dev/brix-core';
import { ChatStream, type ChatStreamProps } from './ChatStream';

const NOW = Date.parse('2026-12-18T10:00:00Z');
const jonas = { id: 'jonas', name: 'Jonas Brecht' };
const nora = { id: 'nora', name: 'Nora Albers' };
const pavel = { id: 'pavel', name: 'Pavel Idris' };

const MESSAGES: ChatMessageItem[] = [
    { key: 'a', author: jonas, date: '2026-12-17T15:00:00Z', text: 'The stand is free.' },
    { key: 's', kind: 'system', author: nora, date: '2026-12-17T15:10:00Z', text: 'added Ivo' },
    { key: 'b', author: jonas, date: '2026-12-18T08:30:00Z', text: 'Who has the wrench?' },
    { key: 'c', author: jonas, date: '2026-12-18T08:31:00Z', text: 'The 5 Nm one.' },
    { key: 'd', author: nora, date: '2026-12-18T08:33:00Z', text: 'I do.', state: 'delivered' },
    { key: 'e', author: nora, date: '2026-12-18T08:34:00Z', text: 'Bringing it.', state: 'read' },
    { key: 'f', author: pavel, date: '2026-12-18T08:40:00Z', text: 'Thanks.' },
];

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const articles = () => $$('[role="article"]');
const log = () => $('[role="log"]')!;
const active = () => document.activeElement as HTMLElement;

function stream(props: Partial<ChatStreamProps> = {}) {
    const events: { name: string; payload: unknown[] }[] = [];
    const listen =
        (name: string) =>
        (...payload: unknown[]) =>
            events.push({ name, payload });
    const draw = (messages: ChatMessageItem[], extra: Partial<ChatStreamProps> = {}) => (
        <ChatStream
            label="Messages in Workshop team"
            me="nora"
            lastSeen="c"
            now={NOW}
            locale="en-GB"
            timeZone="Europe/Berlin"
            {...props}
            {...extra}
            messages={messages}
            onLoadOlder={listen('load-older')}
            onSeen={listen('seen')}
            onReply={listen('reply')}
        />
    );
    const view = render(draw(props.messages ?? MESSAGES));
    return {
        events,
        set: (messages: ChatMessageItem[], extra: Partial<ChatStreamProps> = {}) =>
            act(() => view.rerender(draw(messages, extra))),
    };
}

/** Gives the log a size: jsdom lays nothing out. */
function size(scrollHeight: number, clientHeight: number, scrollTop: number): HTMLElement {
    const box = log();
    Object.defineProperty(box, 'scrollHeight', { configurable: true, value: scrollHeight });
    Object.defineProperty(box, 'clientHeight', { configurable: true, value: clientHeight });
    box.scrollTop = scrollTop;
    return box;
}

function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}): void {
    act(() => {
        fireEvent.keyDown(target, { key, ...init });
    });
}

describe('ChatStream', () => {
    it('is a silent log, named, with a polite status of its own', () => {
        stream();
        expect(log().getAttribute('aria-live')).toBe('off');
        expect(log().getAttribute('aria-label')).toBe('Messages in Workshop team');
        expect($('[role="status"]')!.getAttribute('aria-live')).toBe('polite');
    });

    it('draws day dividers, the new divider and groups', () => {
        stream();
        expect($$('[data-slot="chat-day"]').map((day) => day.textContent!.trim())).toEqual([
            'Yesterday',
            'Today',
        ]);
        const order = $$('[data-slot="chat-day"], [data-slot="chat-new"], [data-chat-key]').map(
            (element) => element.dataset.chatKey ?? element.dataset.slot,
        );
        expect(order).toEqual([
            'chat-day',
            'a',
            's',
            'chat-day',
            'b',
            'c',
            'd',
            'e',
            'chat-new',
            'f',
        ]);
        const authors = articles().map(
            (article) =>
                article.querySelector('[data-slot="chat-message-author"]')?.textContent ?? '',
        );
        expect(authors).toEqual([
            'Jonas Brecht',
            'Jonas Brecht',
            '',
            'Nora Albers',
            '',
            'Pavel Idris',
        ]);
    });

    it('marks own messages and draws the state on the latest own one only', () => {
        stream();
        const own = articles().filter((article) => article.hasAttribute('data-own'));
        expect(own.map((article) => article.dataset.chatKey)).toEqual(['d', 'e']);
        expect($$('[data-slot="chat-state"]')).toHaveLength(1);
        expect(own[1]!.querySelector('[data-slot="chat-state"]')!.textContent!.trim()).toBe('Read');
    });

    it('starts the description with the divider words drawn before a message', () => {
        stream();
        const first = articles().find((article) => article.dataset.chatKey === 'f')!;
        expect(document.getElementById(first.getAttribute('aria-describedby')!)!.textContent).toBe(
            'New',
        );
    });

    it('is one tab stop, the last message, moved by the arrows and clamped', () => {
        stream();
        const stops = () => $$('[data-chat-key][tabindex="0"]').map((item) => item.dataset.chatKey);
        expect(stops()).toEqual(['f']);
        const last = articles().at(-1)!;
        act(() => last.focus());
        press(last, 'ArrowDown');
        expect(document.activeElement).toBe(last);
        press(last, 'ArrowUp');
        expect(active().dataset.chatKey).toBe('e');
        press(active(), 'Home');
        expect(active().dataset.chatKey).toBe('a');
        press(active(), 'ArrowDown');
        expect(active().dataset.chatKey).toBe('s');
        expect(stops()).toEqual(['s']);
    });

    it('goes into a message with Enter and back with Escape', () => {
        stream();
        const last = articles().at(-1)!;
        act(() => last.focus());
        press(last, 'Enter');
        const inside = active();
        expect(last.querySelector('[data-slot="chat-message-toolbar"]')!.contains(inside)).toBe(
            true,
        );
        press(inside, 'Escape');
        expect(document.activeElement).toBe(last);
    });

    it('opens a message menu with Shift+F10 on the message', () => {
        stream();
        const last = articles().at(-1)!;
        act(() => last.focus());
        press(last, 'F10', { shiftKey: true });
        expect(document.querySelector('[data-testid="chat-copy-text"]')).not.toBeNull();
    });

    it('says one arrival from someone else, after the burst window', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream();
        host.set([
            ...MESSAGES,
            {
                key: 'g',
                author: jonas,
                date: '2026-12-18T09:00:00Z',
                text: 'Lunch?',
                mentions: ['nora'],
            },
        ]);
        // The burst window, and the status's own write a moment after it.
        act(() => vi.advanceTimersByTime(1010));
        expect($('[role="status"]')!.textContent).toBe('Mentions you. Jonas Brecht: Lunch?');
    });

    it('counts arrivals in the pill while scrolled up, and says the count', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream();
        size(2000, 300, 100);
        act(() => {
            fireEvent.scroll(log());
        });
        expect($('[data-slot="chat-jump"]')!.textContent!.trim()).toBe('Jump to latest');
        host.set([
            ...MESSAGES,
            { key: 'g', author: jonas, date: '2026-12-18T09:00:00Z', text: 'One' },
            { key: 'h', author: pavel, date: '2026-12-18T09:00:10Z', text: 'Two' },
        ]);
        expect($('[data-slot="chat-jump"]')!.textContent!.trim()).toBe('2 new');
        expect(log().scrollTop).toBe(100);
        act(() => vi.advanceTimersByTime(1010));
        expect($('[role="status"]')!.textContent).toBe('New messages below: 2');
    });

    it('scrolls to the bottom for the reader own new message, wherever the reader was', () => {
        const host = stream();
        size(2000, 300, 100);
        act(() => {
            fireEvent.scroll(log());
        });
        host.set([
            ...MESSAGES,
            {
                key: 'g',
                author: nora,
                date: '2026-12-18T09:00:00Z',
                text: 'On my way',
                state: 'sending',
            },
        ]);
        expect(log().scrollTop).toBe(2000);
    });

    it('asks for older messages with the button and says what loaded', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream({ hasOlder: true });
        const button = $$('[data-slot="chat-older"] button')[0]!;
        expect(button.textContent!.trim()).toBe('Load older messages');
        act(() => button.click());
        expect(host.events.map((event) => event.name)).toContain('load-older');
        host.set([
            { key: 'y', author: pavel, date: '2026-12-16T08:00:00Z', text: 'Older' },
            { key: 'z', author: pavel, date: '2026-12-16T08:01:00Z', text: 'Older still' },
            ...MESSAGES,
        ]);
        act(() => vi.advanceTimersByTime(10));
        expect($('[role="status"]')!.textContent).toBe('Older messages loaded: 2');
    });

    it('draws the start when nothing older exists, and the typing line', () => {
        stream({ typing: ['Ingrid Sorokin', 'Pavel Idris'] });
        expect($('[data-slot="chat-start"]')!.textContent!.trim()).toBe(
            'This is the start of the conversation.',
        );
        expect($('[data-slot="chat-typing"]')!.textContent!.trim()).toBe(
            'Ingrid Sorokin and Pavel Idris are typing…',
        );
    });

    it('hands focus on when the focused message goes', () => {
        const host = stream();
        const target = articles().find((article) => article.dataset.chatKey === 'e')!;
        act(() => target.focus());
        host.set(MESSAGES.filter((message) => message.key !== 'e'));
        expect(active().dataset.chatKey).toBe('f');
    });

    it('calls onSeen with the latest message in view', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream();
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        act(() => {
            fireEvent.scroll(log());
        });
        act(() => vi.advanceTimersByTime(1000));
        expect(host.events.filter((event) => event.name === 'seen').at(-1)?.payload).toEqual(['f']);
    });

    it('says the first message of a conversation that was drawn empty', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream({ messages: [] });
        host.set([{ key: 'g', author: jonas, date: '2026-12-18T09:00:00Z', text: 'Morning' }]);
        act(() => vi.advanceTimersByTime(1010));
        expect($('[role="status"]')!.textContent).toBe('Jonas Brecht: Morning');
    });

    it('takes a first page after loading as a conversation opened, not as arrivals', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream({ messages: [], loading: true });
        host.set(MESSAGES, { loading: false });
        act(() => vi.advanceTimersByTime(1010));
        expect($('[role="status"]')!.textContent).toBe('');
    });

    it('drops the burst and the seen wait of a conversation it leaves', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        const host = stream();
        act(() => {
            fireEvent.scroll(log());
        });
        host.set([
            ...MESSAGES,
            { key: 'g', author: jonas, date: '2026-12-18T09:00:00Z', text: 'Lunch?' },
        ]);
        host.set([
            { key: 'x', author: pavel, date: '2026-12-18T09:01:00Z', text: 'Other room' },
            { key: 'y', author: pavel, date: '2026-12-18T09:02:00Z', text: 'Still here' },
        ]);
        act(() => vi.advanceTimersByTime(2010));
        const seen = host.events.filter((event) => event.name === 'seen');
        expect(seen.map((event) => event.payload[0])).not.toContain('g');
        expect(seen.at(-1)?.payload).toEqual(['y']);
        expect($('[role="status"]')!.textContent).toBe('');
    });

    it('does not say an old sentence again once loading falls', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream();
        const failedE = MESSAGES.map((message) =>
            message.key === 'e' ? { ...message, state: 'failed' as const } : message,
        );
        host.set(failedE);
        act(() => vi.advanceTimersByTime(10));
        expect($('[role="status"]')!.textContent).toBe('Your message was not sent.');
        host.set(failedE, { loading: true });
        expect($('[role="status"]')!.textContent).toBe('Loading messages');
        host.set(failedE, { loading: false });
        expect($('[role="status"]')!.textContent).toBe('');
    });

    it('draws skeleton messages while it loads the first time', () => {
        stream({ messages: [], loading: true });
        expect($('[data-slot="chat-skeleton"]')).not.toBeNull();
        expect($('[role="status"]')!.textContent).toBe('Loading messages');
    });

    it('lands a consumer class on the root', () => {
        stream({ className: 'h-96' });
        expect($('[data-slot="chat-stream"]')!.className).toContain('h-96');
    });
});
