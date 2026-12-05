import {
    cloneElement,
    type HTMLAttributes,
    type ReactElement,
    type Ref,
    type RefCallback,
} from 'react';
import { cn } from './cn';

type SlotProps = { children: ReactElement } & HTMLAttributes<HTMLElement> & {
        ref?: Ref<HTMLElement>;
    };

/** Point several refs at one node. */
function composeRefs(...refs: (Ref<HTMLElement> | undefined)[]): RefCallback<HTMLElement> {
    return (node) => {
        for (const ref of refs) {
            if (typeof ref === 'function') ref(node);
            else if (ref) ref.current = node;
        }
    };
}

/**
 * Renders its one child with the slot's props merged in: `className` through `cn`, event
 * handlers chained with the child's first, refs composed, every other prop overriding the
 * child's. It is how a component draws itself as the element the caller supplies (`asChild`).
 */
export function Slot({ children, ref, ...slotProps }: SlotProps): ReactElement {
    const childProps = children.props as Record<string, unknown> & {
        ref?: Ref<HTMLElement>;
    };
    const merged: Record<string, unknown> = { ...childProps };

    for (const [name, slotValue] of Object.entries(slotProps)) {
        const childValue = childProps[name];
        if (name === 'className') {
            merged[name] = cn(childValue as string | undefined, slotValue as string | undefined);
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

    merged.ref = composeRefs(childProps.ref, ref);

    return cloneElement(children, merged);
}
