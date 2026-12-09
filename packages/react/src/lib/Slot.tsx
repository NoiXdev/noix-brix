import {
    cloneElement,
    type CSSProperties,
    useCallback,
    type HTMLAttributes,
    type ReactElement,
    type Ref,
    type RefCallback,
} from 'react';

type SlotProps = { children: ReactElement } & HTMLAttributes<HTMLElement> & {
        ref?: Ref<HTMLElement>;
    };

/** What a ref callback may return under React 19: nothing, or a cleanup. */
type RefResult = void | (() => void);

/**
 * Point several refs at one node. Returns ONE cleanup that undoes each ref the way React 19
 * would have: a callback ref that returned a cleanup has it run, any other callback ref is
 * called with `null`, an object ref is set to `null`.
 */
export function useComposedRef(
    a: Ref<HTMLElement> | undefined,
    b: Ref<HTMLElement> | undefined,
): RefCallback<HTMLElement> {
    return useCallback(
        (node: HTMLElement | null) => {
            const undo: (() => void)[] = [];
            for (const ref of [a, b]) {
                if (typeof ref === 'function') {
                    const result = (ref as (n: HTMLElement | null) => RefResult)(node);
                    undo.push(typeof result === 'function' ? result : () => void ref(null));
                } else if (ref) {
                    ref.current = node;
                    undo.push(() => {
                        ref.current = null;
                    });
                }
            }
            return () => {
                for (const fn of undo) fn();
            };
        },
        [a, b],
    );
}

/**
 * Renders its one child with the slot's props merged in. It is how a component draws itself
 * as the element the caller supplies (`asChild`). Like the Vue twin (reka-ui's `Slot`, which
 * merges with Vue's `mergeProps`), it keeps both class strings, both style objects and both
 * handlers instead of choosing one. It deliberately differs on precedence and order: in Vue
 * the child's plain props and style keys win and the slot's class and handler come first;
 * here the slot's win and the child's class and handler come first.
 *
 * - `className`: both survive, joined as plain strings, the child's first and the slot's
 *   after. Nothing is resolved by tailwind-merge, so a child's `h-12` stays beside a
 *   button's `h-8`, as in Vue. The child comes first so that, where two utilities of one
 *   group really conflict, the slot's (the component's own) is the later in the string.
 * - `style`: objects are merged; on a conflicting key the slot's value wins.
 * - event handlers: both run, the child's first.
 * - `ref`: both refs receive the node; the composed ref is stable while both refs are, and
 *   its cleanup undoes each one.
 * - every other prop: the slot's value overrides the child's.
 */
export function Slot({ children, ref, ...slotProps }: SlotProps): ReactElement {
    const childProps = children.props as Record<string, unknown> & {
        ref?: Ref<HTMLElement>;
    };
    const composed = useComposedRef(childProps.ref, ref);
    const merged: Record<string, unknown> = { ...childProps };

    for (const [name, slotValue] of Object.entries(slotProps)) {
        const childValue = childProps[name];
        if (name === 'className') {
            merged[name] = [childValue, slotValue].filter(Boolean).join(' ') || undefined;
        } else if (name === 'style') {
            merged[name] = { ...(childValue as CSSProperties), ...(slotValue as CSSProperties) };
        } else if (
            /^on[A-Z]/.test(name) &&
            typeof slotValue === 'function' &&
            typeof childValue === 'function'
        ) {
            merged[name] = (...args: unknown[]) => {
                (childValue as (...a: unknown[]) => void)(...args);
                (slotValue as (...a: unknown[]) => void)(...args);
            };
        } else if (slotValue !== undefined) {
            merged[name] = slotValue;
        }
    }

    merged.ref = composed;

    return cloneElement(children, merged);
}
