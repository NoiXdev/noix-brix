import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    createApp,
    createSSRApp,
    defineComponent,
    h,
    nextTick,
    ref,
    type Component,
    type Ref,
} from 'vue';
import { renderToString } from 'vue/server-renderer';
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

    // Fails if: the first name is checked only inside the watcher. Vue hands a throwing watcher
    // getter to its error handler, which a production build logs instead of rethrowing, so the
    // misspelt name would answer false for ever. Setup is where the caller's own throw belongs.
    it('throws a misspelt name from setup, not from a watcher', () => {
        stubMatchMedia(true);
        const seen: string[] = [];
        const Probe = defineComponent({
            setup() {
                useBreakpoint('tablet');
                return () => h('span');
            },
        });
        const app = createApp(Probe);
        app.config.errorHandler = (_error, _instance, info) => {
            seen.push(info);
        };
        app.mount(document.createElement('div'));
        expect(seen).toEqual(['setup function']);
    });

    // A ref target that turns invalid later can only throw inside the watcher: Vue's error
    // handler gets it, and the value stays what it was.
    it('hands a later invalid target to the error handler', async () => {
        stubMatchMedia(true);
        const target = ref('md');
        const seen: string[] = [];
        let value!: Readonly<Ref<boolean>>;
        const Probe = defineComponent({
            setup() {
                value = useBreakpoint(target);
                return () => h('span');
            },
        });
        const app = createApp(Probe);
        app.config.errorHandler = (_error, _instance, info) => {
            seen.push(info);
        };
        app.mount(document.createElement('div'));
        target.value = 'tablet';
        await nextTick();
        expect(seen).toEqual(['watcher getter']);
        expect(value.value).toBe(true);
    });

    describe('while its component is hydrated', () => {
        /** A component that asks for `md`, recording what it saw in setup. */
        function asker() {
            const seen: boolean[] = [];
            const Asker = defineComponent({
                setup() {
                    const wide = useBreakpoint('md');
                    seen.push(wide.value);
                    return () => h('span', String(wide.value));
                },
            });
            return { Asker, seen };
        }

        /**
         * Renders `root` where there is no `matchMedia`, as a server does, then hydrates that
         * markup with a `matchMedia` that answers true, and returns the warnings and errors it
         * gave.
         */
        async function hydrate(root: Component) {
            const html = await renderToString(createSSRApp(root));
            stubMatchMedia(true);
            const container = document.createElement('div');
            container.innerHTML = html;
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const app = createSSRApp(root);
            app.mount(container);
            const warnings = [...warn.mock.calls, ...error.mock.calls].map((call) =>
                String(call[0]),
            );
            warn.mockRestore();
            error.mockRestore();
            return { app, container, warnings };
        }

        // Fails if: the first client render reads the real answer while it hydrates, so the
        // markup differs from what the server sent and Vue reports a hydration mismatch. Vue
        // gives a hydrated component's vnode its server node before setup runs; if a release
        // stops doing that, this case and the hydration suite's phone and desktop cases fail.
        it('starts from the server answer for a root component and reads on mount', async () => {
            const { Asker, seen } = asker();
            const { app, container, warnings } = await hydrate(Asker);
            expect(seen).toEqual([false, false]);
            expect(warnings).toEqual([]);
            await nextTick();
            expect(container.textContent).toBe('true');
            app.unmount();
        });

        it('starts from the server answer for a nested component', async () => {
            const { Asker, seen } = asker();
            const Root = defineComponent(() => () => h('div', [h('p', 'Bench'), h(Asker)]));
            const { app, container, warnings } = await hydrate(Root);
            expect(seen).toEqual([false, false]);
            expect(warnings).toEqual([]);
            await nextTick();
            expect(container.textContent).toBe('Benchtrue');
            app.unmount();
        });

        // Fails if: a component mounted after hydration is taken for one being hydrated, which
        // would hold its first frame at false where an ordinary client mount reads the answer.
        it('reads at once for a component that a v-if mounts after hydration', async () => {
            const { Asker, seen } = asker();
            const show = ref(false);
            const Root = defineComponent(
                () => () => h('div', [h('p', 'Bench'), show.value ? h(Asker) : null]),
            );
            const { app, container, warnings } = await hydrate(Root);
            expect(seen).toEqual([]);
            expect(warnings).toEqual([]);
            show.value = true;
            await nextTick();
            expect(seen).toEqual([true]);
            expect(container.textContent).toBe('Benchtrue');
            app.unmount();
        });
    });
});
