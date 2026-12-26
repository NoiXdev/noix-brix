/**
 * Typing on the closed trigger: a printable key opens the list and starts the search with it
 * (the select-only combobox's type-ahead), and every other key, state and veto leaves it shut.
 */
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import SearchSelect from './SearchSelect.vue';

const options = [
    { value: 1, label: 'Jana Müller' },
    { value: 2, label: 'Tomas Rivera' },
    { value: 3, label: 'Priya Nair' },
    { value: 4, label: 'Mara Linden' },
];

const mounted: ReturnType<typeof mount>[] = [];

afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
});

/** Mounts in the document and waits a real tick, so a dispatched event is not dropped. */
async function setup(props: Record<string, unknown> = {}) {
    const wrapper = mount(SearchSelect, {
        props: { modelValue: null, options, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await new Promise((resolve) => setTimeout(resolve, 5));
    return wrapper;
}

const triggerEl = (wrapper: ReturnType<typeof mount>) =>
    wrapper.get('[data-testid="search-select-trigger"]').element as HTMLButtonElement;
const searchEl = (wrapper: ReturnType<typeof mount>) =>
    wrapper.find('[data-testid="search-select-search"]');
const labels = (wrapper: ReturnType<typeof mount>) =>
    wrapper.findAll('[data-testid^="search-select-option-"]').map((row) => row.text());

/** Dispatches a keydown on an element and returns it, so its `defaultPrevented` can be read. */
function press(el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    return event;
}

/** Dispatches a key as AltGr sends it: Ctrl and Alt set, and the AltGraph modifier on. */
function altGr(
    send: typeof press,
    el: Element,
    key: string,
    init: KeyboardEventInit = {},
): KeyboardEvent {
    const original = KeyboardEvent.prototype.getModifierState;
    KeyboardEvent.prototype.getModifierState = function (this: KeyboardEvent, name: string) {
        return name === 'AltGraph' || original.call(this, name);
    };
    try {
        return send(el, key, { ctrlKey: true, altKey: true, ...init });
    } finally {
        KeyboardEvent.prototype.getModifierState = original;
    }
}

describe('SearchSelect typing on the closed trigger', () => {
    it('opens the list with a letter in the search field, the caret after it, filtered at once', async () => {
        const wrapper = await setup();
        triggerEl(wrapper).focus();
        const event = press(triggerEl(wrapper), 'm');
        await flushPromises();

        expect(event.defaultPrevented).toBe(true);
        expect(wrapper.emitted('update:open')).toEqual([[true]]);
        const field = searchEl(wrapper).element as HTMLInputElement;
        expect(field.value).toBe('m');
        expect(document.activeElement).toBe(field);
        expect([field.selectionStart, field.selectionEnd]).toEqual([1, 1]);
        expect(labels(wrapper)).toEqual(['Jana Müller', 'Tomas Rivera', 'Mara Linden']);
        // A typed term highlights nothing, as typing in the field does.
        expect(wrapper.find('[data-active]').exists()).toBe(false);
    });

    it('takes a capital and an umlaut, and the search folds the umlaut', async () => {
        const wrapper = await setup();
        press(triggerEl(wrapper), 'Ü');
        await flushPromises();
        expect((searchEl(wrapper).element as HTMLInputElement).value).toBe('Ü');
        expect(labels(wrapper)).toEqual(['Jana Müller']);
    });

    it('opens nothing for a shortcut: Ctrl or Meta with a key, Alt with a letter or digit', async () => {
        const wrapper = await setup();
        const shortcuts: [string, KeyboardEventInit][] = [
            ['m', { ctrlKey: true }],
            ['m', { metaKey: true }],
            ['m', { altKey: true }],
            ['f', { altKey: true }],
            ['7', { altKey: true }],
            ['x', { ctrlKey: true, altKey: true }],
        ];
        for (const [key, init] of shortcuts) {
            const event = press(triggerEl(wrapper), key, init);
            expect(event.defaultPrevented, `${key} ${JSON.stringify(init)}`).toBe(false);
        }
        await flushPromises();
        expect(searchEl(wrapper).exists()).toBe(false);
        expect(wrapper.emitted('update:open')).toBeUndefined();
    });

    it('opens the list for a character AltGr types, which arrives with Ctrl and Alt', async () => {
        const wrapper = await setup();
        const event = altGr(press, triggerEl(wrapper), '@');
        await flushPromises();
        expect(event.defaultPrevented).toBe(true);
        expect((searchEl(wrapper).element as HTMLInputElement).value).toBe('@');
    });

    it('opens the list for a character Option types, which arrives with Alt', async () => {
        const wrapper = await setup();
        const event = press(triggerEl(wrapper), 'ß', { altKey: true });
        await flushPromises();
        expect(event.defaultPrevented).toBe(true);
        expect((searchEl(wrapper).element as HTMLInputElement).value).toBe('ß');
    });

    it('opens the list for a character outside the basic plane', async () => {
        const wrapper = await setup();
        const event = press(triggerEl(wrapper), '🚲');
        await flushPromises();
        expect(event.defaultPrevented).toBe(true);
        expect((searchEl(wrapper).element as HTMLInputElement).value).toBe('🚲');
    });

    it('exposes the seeded term in the named search field that controls the list', async () => {
        const wrapper = await setup({ searchPlaceholder: 'Find a customer' });
        press(triggerEl(wrapper), 'm');
        await flushPromises();
        const field = document.querySelector<HTMLInputElement>(
            'input[aria-label="Find a customer"]',
        );
        expect(field?.value).toBe('m');
        const list = document.getElementById(field?.getAttribute('aria-controls') ?? '');
        expect(list?.getAttribute('role')).toBe('listbox');
        expect(list?.querySelectorAll('[role="option"]')).toHaveLength(3);
    });

    it('opens nothing for Space, Tab, Escape, a dead key, a repeat or a composing key', async () => {
        const wrapper = await setup();
        const keys: [string, KeyboardEventInit][] = [
            [' ', {}],
            ['Tab', {}],
            ['Escape', {}],
            ['Enter', {}],
            ['Dead', {}],
            ['m', { repeat: true }],
            ['m', { isComposing: true }],
            ['Process', { keyCode: 229 }],
            ['Unidentified', {}],
            ['Shift', { shiftKey: true }],
            ['F2', {}],
        ];
        for (const [key, init] of keys) {
            const event = press(triggerEl(wrapper), key, init);
            expect(event.defaultPrevented, key).toBe(false);
        }
        await flushPromises();
        expect(searchEl(wrapper).exists()).toBe(false);
    });

    it('does nothing while disabled or loading', async () => {
        for (const props of [{ disabled: true }, { loading: true }]) {
            const wrapper = await setup(props);
            const event = press(triggerEl(wrapper), 'm');
            await flushPromises();
            expect(event.defaultPrevented, JSON.stringify(props)).toBe(false);
            expect(searchEl(wrapper).exists(), JSON.stringify(props)).toBe(false);
        }
    });

    it("runs the consumer's keydown listener first, whose preventDefault() keeps the list shut", async () => {
        const seen: boolean[] = [];
        const wrapper = mount(
            {
                render: () =>
                    h(SearchSelect, {
                        modelValue: null,
                        options,
                        onKeydown: (event: KeyboardEvent) => {
                            seen.push(event.defaultPrevented);
                            if (event.key === 'x') event.preventDefault();
                        },
                    }),
            },
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await new Promise((resolve) => setTimeout(resolve, 5));

        press(triggerEl(wrapper), 'x');
        await flushPromises();
        expect(searchEl(wrapper).exists()).toBe(false);

        press(triggerEl(wrapper), 'm');
        await flushPromises();
        // Each time the consumer ran before the part had prevented anything.
        expect(seen).toEqual([false, false]);
        expect((searchEl(wrapper).element as HTMLInputElement).value).toBe('m');
    });

    it('adds a fast second key to the first, before the focus has moved', async () => {
        const wrapper = await setup();
        triggerEl(wrapper).focus();
        press(triggerEl(wrapper), 'm');
        // Still on the trigger: the field is drawn, and the focus moved, after the render.
        expect(document.activeElement).toBe(triggerEl(wrapper));
        const second = press(triggerEl(wrapper), 'ü');
        await flushPromises();

        expect(second.defaultPrevented).toBe(true);
        const field = searchEl(wrapper).element as HTMLInputElement;
        expect(field.value).toBe('mü');
        expect(document.activeElement).toBe(field);
        expect([field.selectionStart, field.selectionEnd]).toEqual([2, 2]);
        expect(labels(wrapper)).toEqual(['Jana Müller']);
        expect(wrapper.emitted('update:open')).toEqual([[true]]);
    });

    it('adds a key typed on the trigger while the list is open to the term', async () => {
        const wrapper = await setup();
        press(triggerEl(wrapper), 'm');
        await flushPromises();
        triggerEl(wrapper).focus();
        press(triggerEl(wrapper), 'a');
        await flushPromises();
        const field = searchEl(wrapper).element as HTMLInputElement;
        expect(field.value).toBe('ma');
        expect(document.activeElement).toBe(field);
        expect(labels(wrapper)).toEqual(['Tomas Rivera', 'Mara Linden']);
    });

    it('asks a server for the typed key, not for the empty term', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const wrapper = mount(SearchSelect, {
                props: { modelValue: null, options, serverFilter: true, searchOnOpen: true },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await vi.advanceTimersByTimeAsync(5);
            press(triggerEl(wrapper), 'm');
            await vi.advanceTimersByTimeAsync(300);
            expect(wrapper.emitted('search')).toEqual([['m']]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('asks a server for the whole term when a second key follows on the open list', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const wrapper = mount(SearchSelect, {
                props: { modelValue: null, options, serverFilter: true },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await vi.advanceTimersByTimeAsync(5);
            press(triggerEl(wrapper), 'm');
            await vi.advanceTimersByTimeAsync(300);
            press(triggerEl(wrapper), 'ü');
            await vi.advanceTimersByTimeAsync(300);
            expect(wrapper.emitted('search')).toEqual([['m'], ['mü']]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('asks a server once, for the whole term, when a second key beats the debounce', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const wrapper = mount(SearchSelect, {
                props: { modelValue: null, options, serverFilter: true },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await vi.advanceTimersByTimeAsync(5);
            press(triggerEl(wrapper), 'm');
            await vi.advanceTimersByTimeAsync(50);
            press(triggerEl(wrapper), 'ü');
            await vi.advanceTimersByTimeAsync(300);
            expect(wrapper.emitted('search')).toEqual([['mü']]);
        } finally {
            vi.useRealTimers();
        }
    });
});
