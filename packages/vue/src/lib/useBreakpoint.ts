import { breakpointQuery, type BreakpointName } from '@noix-dev/brix-core';
import { isHydrating } from './hydrating';
import {
    getCurrentInstance,
    onMounted,
    onScopeDispose,
    readonly,
    ref,
    toValue,
    watch,
    type MaybeRefOrGetter,
    type Ref,
} from 'vue';

/** `window.matchMedia`, or `undefined` on the server and where it does not exist (jsdom). */
function matcher(): ((query: string) => MediaQueryList) | undefined {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia.bind(window)
        : undefined;
}

/**
 * Whether the viewport matches a breakpoint or a media query, kept current as it changes.
 * `useBreakpoint('md')` is "at least a tablet" (`(min-width: 768px)`, mobile first like a Tailwind
 * `md:` variant), so a phone is `!useBreakpoint('md').value`. The names are core's `BREAKPOINTS`;
 * a string that starts with `(` is a media query of its own, and anything else throws, from the
 * call itself, in every build. A ref or getter `target` that turns invalid later can only throw
 * inside Vue's watcher, so that throw goes to the application's error handler (a production build
 * logs it) and the value stays what it was.
 *
 * On the server, and wherever `window.matchMedia` does not exist (jsdom included), the value is
 * `options.initial ?? false`. Without `initial`, a client mount reads the query synchronously in
 * setup, so the first render already has the real answer. With `initial`, and for any component
 * being hydrated from a server's markup, the first client render uses `initial ?? false` as well
 * and the real value arrives on mount, which keeps the markup of a server-rendered page identical
 * to what the server sent until hydration is done. It follows the
 * query's `change` event, stops listening when the calling scope is disposed, and asks again when
 * a ref or getter `target` changes.
 *
 * For a structure that differs between a phone and a wider screen, swap it with `v-if` on this
 * value rather than drawing two copies and hiding one with CSS (`md:hidden` beside `hidden
 * md:block`). Both hidden copies stay in the document: every text in them exists twice, assistive
 * technology may reach the wrong one, and a text-based test locator becomes ambiguous.
 */
export function useBreakpoint(
    target: MaybeRefOrGetter<BreakpointName | string>,
    options: { initial?: boolean } = {},
): Readonly<Ref<boolean>> {
    // A component being hydrated starts from the server's answer whatever `initial` says: the
    // markup it hydrates was written without a viewport.
    const deferred = options.initial !== undefined || isHydrating();
    const fallback = options.initial ?? false;
    const matches = ref(fallback);
    let list: MediaQueryList | undefined;
    let mounted = !deferred || getCurrentInstance() === null;

    const update = () => {
        if (mounted && list !== undefined) matches.value = list.matches;
    };
    const stop = () => {
        list?.removeEventListener('change', update);
        list = undefined;
    };

    // The first target is checked here, in the caller's own setup, so a misspelt name throws to
    // the caller in every build. Inside the watcher a throw would go to Vue's error handler,
    // which a production build only logs, and the name would answer false for ever.
    breakpointQuery(toValue(target));

    watch(
        () => breakpointQuery(toValue(target)),
        (query) => {
            stop();
            const match = matcher();
            if (match === undefined) return;
            list = match(query);
            list.addEventListener('change', update);
            update();
        },
        { immediate: true },
    );

    if (!mounted) {
        onMounted(() => {
            mounted = true;
            update();
        });
    }
    onScopeDispose(stop);

    return readonly(matches);
}
