import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref, type Ref } from 'vue';
import { useBreakpoint } from './useBreakpoint';

afterEach(() => {
    vi.unstubAllGlobals();
});

/** A `matchMedia` whose lists the test flips, recording who listens to which query. */
function stubMatchMedia(initial: boolean) {
    const state = { matches: initial };
    const listeners = new Map<string, Set<() => void>>();
    const removed = vi.fn();
    const matchMedia = vi.fn((media: string) => ({
        get matches() {
            return state.matches;
        },
        media,
        onchange: null,
        addEventListener: (_type: string, listener: () => void) => {
            if (!listeners.has(media)) listeners.set(media, new Set());
            listeners.get(media)!.add(listener);
        },
        removeEventListener: (_type: string, listener: () => void) => {
            removed(media);
            listeners.get(media)?.delete(listener);
        },
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    const listening = (media: string) => listeners.get(media)?.size ?? 0;
    const flip = (matches: boolean) => {
        state.matches = matches;
        for (const set of listeners.values()) for (const listener of [...set]) listener();
    };
    return { matchMedia, listening, flip, removed };
}

/** Mounts a component that asks, recording the value it saw in setup. */
function probe(target: Parameters<typeof useBreakpoint>[0], options?: { initial?: boolean }) {
    let value!: Readonly<Ref<boolean>>;
    let inSetup: boolean | undefined;
    const Probe = defineComponent({
        setup() {
            value = useBreakpoint(target, options);
            inSetup = value.value;
            return () => h('span', String(value.value));
        },
    });
    const wrapper = mount(Probe);
    return { wrapper, value: () => value.value, inSetup: () => inSetup };
}

describe('useBreakpoint', () => {
    // Fails if: the composable stops reading synchronously in setup, which the date pickers'
    // narrow layout relies on when they move onto it.
    it('reads the query synchronously without initial', () => {
        const { matchMedia } = stubMatchMedia(true);
        const { inSetup, wrapper } = probe('md');
        expect(matchMedia).toHaveBeenCalledWith('(min-width: 768px)');
        expect(inSetup()).toBe(true);
        expect(wrapper.text()).toBe('true');
    });

    it('follows a change', async () => {
        const { flip } = stubMatchMedia(false);
        const { value, wrapper } = probe('md');
        expect(value()).toBe(false);
        flip(true);
        await nextTick();
        expect(value()).toBe(true);
        expect(wrapper.text()).toBe('true');
    });

    it('stops listening on unmount', () => {
        const { listening, removed } = stubMatchMedia(false);
        const { wrapper } = probe('md');
        expect(listening('(min-width: 768px)')).toBe(1);
        wrapper.unmount();
        expect(removed).toHaveBeenCalledTimes(1);
        expect(listening('(min-width: 768px)')).toBe(0);
    });

    // Fails if: a server-rendered page's first client render reads the real value, which would
    // differ from the markup the server sent.
    it('holds initial until mounted', async () => {
        stubMatchMedia(true);
        const { inSetup, value } = probe('md', { initial: false });
        expect(inSetup()).toBe(false);
        await nextTick();
        expect(value()).toBe(true);
    });

    it('answers false without matchMedia', () => {
        expect(typeof window.matchMedia).not.toBe('function');
        const { value } = probe('md');
        expect(value()).toBe(false);
    });

    it('answers initial without matchMedia', () => {
        const { value } = probe('md', { initial: true });
        expect(value()).toBe(true);
    });

    it('re-subscribes when the target changes', async () => {
        const { matchMedia, listening } = stubMatchMedia(false);
        const target = ref<'sm' | 'lg'>('sm');
        probe(target);
        expect(listening('(min-width: 640px)')).toBe(1);
        target.value = 'lg';
        await nextTick();
        expect(matchMedia).toHaveBeenCalledWith('(min-width: 1024px)');
        expect(listening('(min-width: 640px)')).toBe(0);
        expect(listening('(min-width: 1024px)')).toBe(1);
    });

    it('takes a getter and a media query', () => {
        const { matchMedia } = stubMatchMedia(true);
        const { value } = probe(() => '(orientation: portrait)');
        expect(matchMedia).toHaveBeenCalledWith('(orientation: portrait)');
        expect(value()).toBe(true);
    });

    it('throws on a misspelt name', () => {
        stubMatchMedia(true);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(() => probe('tablet')).toThrow(/sm, md, lg, xl, 2xl/);
        warn.mockRestore();
    });
});
