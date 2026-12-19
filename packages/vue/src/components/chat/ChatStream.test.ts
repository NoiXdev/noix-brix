import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import type { ChatMessageItem } from '@noix-dev/brix-core';
import ChatStream from './ChatStream.vue';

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

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const settle = async () => {
    for (let i = 0; i < 6; i += 1) await nextTick();
};
const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const articles = () => $$('[role="article"]');
const log = () => $('[role="log"]')!;

function stream(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const messages = ref<ChatMessageItem[]>((props.messages as ChatMessageItem[]) ?? MESSAGES);
    const live = ref<Record<string, unknown>>({});
    const events: { name: string; payload?: unknown[] }[] = [];
    const listen =
        (name: string) =>
        (...payload: unknown[]) =>
            events.push({ name, payload });
    const Root = defineComponent({
        setup: () => () =>
            h(
                ChatStream,
                {
                    label: 'Messages in Workshop team',
                    me: 'nora',
                    lastSeen: 'c',
                    now: NOW,
                    locale: 'en-GB',
                    timeZone: 'Europe/Berlin',
                    ...props,
                    ...live.value,
                    messages: messages.value,
                    onLoadOlder: listen('load-older'),
                    onSeen: listen('seen'),
                    onReply: listen('reply'),
                },
                slots,
            ),
    });
    wrapper = mount(Root, { attachTo: document.body });
    return { messages, live, events };
}

/** Gives the log a size: jsdom lays nothing out. */
function size(scrollHeight: number, clientHeight: number, scrollTop: number): HTMLElement {
    const box = log();
    Object.defineProperty(box, 'scrollHeight', { configurable: true, value: scrollHeight });
    Object.defineProperty(box, 'clientHeight', { configurable: true, value: clientHeight });
    box.scrollTop = scrollTop;
    return box;
}

async function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}) {
    await wait();
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    await nextTick();
    await nextTick();
    return event;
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

    it('is one tab stop, the last message, moved by the arrows and clamped', async () => {
        stream();
        const stops = () => $$('[data-chat-key][tabindex="0"]').map((item) => item.dataset.chatKey);
        expect(stops()).toEqual(['f']);
        const last = articles().at(-1)!;
        last.focus();
        await press(last, 'ArrowDown');
        expect(document.activeElement).toBe(last);
        await press(last, 'ArrowUp');
        expect((document.activeElement as HTMLElement).dataset.chatKey).toBe('e');
        await press(document.activeElement as HTMLElement, 'Home');
        expect((document.activeElement as HTMLElement).dataset.chatKey).toBe('a');
        await press(document.activeElement as HTMLElement, 'ArrowDown');
        expect((document.activeElement as HTMLElement).dataset.chatKey).toBe('s');
        expect(stops()).toEqual(['s']);
    });

    it('goes into a message with Enter and back with Escape', async () => {
        stream();
        const last = articles().at(-1)!;
        last.focus();
        await press(last, 'Enter');
        const inside = document.activeElement as HTMLElement;
        expect(last.querySelector('[data-slot="chat-message-toolbar"]')!.contains(inside)).toBe(
            true,
        );
        await press(inside, 'Escape');
        expect(document.activeElement).toBe(last);
    });

    it('opens a message menu with Shift+F10 on the message', async () => {
        stream();
        const last = articles().at(-1)!;
        last.focus();
        await press(last, 'F10', { shiftKey: true });
        await settle();
        expect(document.querySelector('[data-testid="chat-copy-text"]')).not.toBeNull();
    });

    it('says one arrival from someone else, after the burst window', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream();
        host.messages.value = [
            ...MESSAGES,
            {
                key: 'g',
                author: jonas,
                date: '2026-12-18T09:00:00Z',
                text: 'Lunch?',
                mentions: ['nora'],
            },
        ];
        await settle();
        vi.advanceTimersByTime(1000);
        await settle();
        expect($('[role="status"]')!.textContent).toBe('Mentions you. Jonas Brecht: Lunch?');
    });

    it('counts arrivals in the pill while scrolled up, and says the count', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream();
        size(2000, 300, 100);
        log().dispatchEvent(new Event('scroll'));
        await settle();
        expect($('[data-slot="chat-jump"]')!.textContent!.trim()).toBe('Jump to latest');
        host.messages.value = [
            ...MESSAGES,
            { key: 'g', author: jonas, date: '2026-12-18T09:00:00Z', text: 'One' },
            { key: 'h', author: pavel, date: '2026-12-18T09:00:10Z', text: 'Two' },
        ];
        await settle();
        expect($('[data-slot="chat-jump"]')!.textContent!.trim()).toBe('2 new');
        expect(log().scrollTop).toBe(100);
        vi.advanceTimersByTime(1000);
        await settle();
        expect($('[role="status"]')!.textContent).toBe('New messages below: 2');
    });

    it('scrolls to the bottom for the reader own new message, wherever the reader was', async () => {
        const host = stream();
        size(2000, 300, 100);
        host.messages.value = [
            ...MESSAGES,
            {
                key: 'g',
                author: nora,
                date: '2026-12-18T09:00:00Z',
                text: 'On my way',
                state: 'sending',
            },
        ];
        await settle();
        expect(log().scrollTop).toBe(2000);
    });

    it('asks for older messages with the button and says what loaded', async () => {
        const host = stream({ hasOlder: true });
        const button = $$('[data-slot="chat-older"] button')[0]!;
        expect(button.textContent!.trim()).toBe('Load older messages');
        button.click();
        expect(host.events.map((event) => event.name)).toContain('load-older');
        host.messages.value = [
            { key: 'y', author: pavel, date: '2026-12-16T08:00:00Z', text: 'Older' },
            { key: 'z', author: pavel, date: '2026-12-16T08:01:00Z', text: 'Older still' },
            ...MESSAGES,
        ];
        await settle();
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

    it('hands focus on when the focused message goes', async () => {
        const host = stream();
        const target = articles().find((article) => article.dataset.chatKey === 'e')!;
        target.focus();
        target.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
        await settle();
        host.messages.value = MESSAGES.filter((message) => message.key !== 'e');
        await settle();
        expect((document.activeElement as HTMLElement).dataset.chatKey).toBe('f');
    });

    it('emits seen with the latest message in view', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream();
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        log().dispatchEvent(new Event('scroll'));
        vi.advanceTimersByTime(1000);
        expect(host.events.filter((event) => event.name === 'seen').at(-1)?.payload).toEqual(['f']);
    });

    it('follows a message pushed onto the same array, and counts it while scrolled up', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream({ messages: [...MESSAGES] });
        size(2000, 300, 100);
        log().dispatchEvent(new Event('scroll'));
        await settle();
        host.messages.value.push({
            key: 'g',
            author: jonas,
            date: '2026-12-18T09:00:00Z',
            text: 'One',
        });
        await settle();
        expect(articles().map((article) => article.dataset.chatKey)).toContain('g');
        expect($('[data-slot="chat-jump"]')!.textContent!.trim()).toBe('1 new');
        vi.advanceTimersByTime(1000);
        await settle();
        expect($('[role="status"]')!.textContent).toBe('New messages below: 1');
    });

    it('says the first message of a conversation that was drawn empty', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream({ messages: [] });
        await settle();
        host.messages.value = [
            { key: 'g', author: jonas, date: '2026-12-18T09:00:00Z', text: 'Morning' },
        ];
        await settle();
        vi.advanceTimersByTime(1000);
        await settle();
        expect($('[role="status"]')!.textContent).toBe('Jonas Brecht: Morning');
    });

    it('takes a first page after loading as a conversation opened, not as arrivals', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const host = stream({ messages: [] });
        host.live.value = { loading: true };
        await settle();
        host.messages.value = [...MESSAGES];
        host.live.value = {};
        await settle();
        vi.advanceTimersByTime(1000);
        await settle();
        expect($('[role="status"]')!.textContent).toBe('');
    });

    it('drops the burst and the seen wait of a conversation it leaves', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        const host = stream();
        log().dispatchEvent(new Event('scroll'));
        host.messages.value = [
            ...MESSAGES,
            { key: 'g', author: jonas, date: '2026-12-18T09:00:00Z', text: 'Lunch?' },
        ];
        await settle();
        host.messages.value = [
            { key: 'x', author: pavel, date: '2026-12-18T09:01:00Z', text: 'Other room' },
            { key: 'y', author: pavel, date: '2026-12-18T09:02:00Z', text: 'Still here' },
        ];
        await settle();
        vi.advanceTimersByTime(2000);
        await settle();
        const seen = host.events.filter((event) => event.name === 'seen');
        expect(seen.map((event) => event.payload?.[0])).not.toContain('g');
        expect(seen.at(-1)?.payload).toEqual(['y']);
        expect($('[role="status"]')!.textContent).toBe('');
    });

    it('does not say an old sentence again once loading falls', async () => {
        const host = stream();
        host.messages.value = MESSAGES.map((message) =>
            message.key === 'e' ? { ...message, state: 'failed' as const } : message,
        );
        await settle();
        await wait();
        expect($('[role="status"]')!.textContent).toBe('Your message was not sent.');
        host.live.value = { loading: true };
        await settle();
        expect($('[role="status"]')!.textContent).toBe('Loading messages');
        host.live.value = {};
        await settle();
        expect($('[role="status"]')!.textContent).toBe('');
    });

    it('reads the days against a clock that moves, without now', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(Date.parse('2026-12-18T23:58:00Z'));
        stream({
            now: undefined,
            messages: [{ key: 'a', author: jonas, date: '2026-12-18T22:50:00Z', text: 'Late' }],
            timeZone: 'UTC',
        });
        await settle();
        expect($('[data-slot="chat-day"]')!.textContent!.trim()).toBe('Today');
        vi.advanceTimersByTime(3 * 60_000);
        await settle();
        expect($('[data-slot="chat-day"]')!.textContent!.trim()).toBe('Yesterday');
    });

    it('draws skeleton messages while it loads the first time', () => {
        stream({ messages: [], loading: true });
        expect($('[data-slot="chat-skeleton"]')).not.toBeNull();
        expect($('[role="status"]')!.textContent).toBe('Loading messages');
    });
});
