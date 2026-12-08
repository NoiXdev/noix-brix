import { callWithAsyncErrorHandling, getCurrentInstance } from 'vue';

/** A listener as a component writes it: it gets the event and returns nothing it relies on. */
export type Listener = (event: Event) => void;

/** A component's own listener for one event: a function, or an array of them as Vue merges them. */
export type OwnListener = Listener | readonly OwnListener[];

/** Vue's `ErrorCodes.NATIVE_EVENT_HANDLER`, the label an error from a DOM listener carries. */
const NATIVE_EVENT_HANDLER = 5;

const LISTENER_KEY = /^on[A-Z]/;

/**
 * Splits a component's attributes into its listeners (`onClick`, `onKeydown`, ...) and the rest.
 * A modifier suffix stays part of the key (`onClickCapture`), so it is a listener of its own.
 */
export function splitListeners(attrs: Record<string, unknown>): {
    listeners: Record<string, unknown>;
    rest: Record<string, unknown>;
} {
    const listeners: Record<string, unknown> = {};
    const rest: Record<string, unknown> = {};
    for (const key of Object.keys(attrs)) {
        (LISTENER_KEY.test(key) ? listeners : rest)[key] = attrs[key];
    }
    return { listeners, rest };
}

function flatten(value: unknown, into: Listener[]): Listener[] {
    if (Array.isArray(value)) {
        for (const item of value) flatten(item, into);
    } else if (typeof value === 'function') {
        into.push(value as Listener);
    }
    return into;
}

/**
 * Binds a component's own listeners so that, where the consumer put one on the same event of the
 * same element, the consumer's runs first and the own one after it.
 *
 * Vue's fallthrough has no such order: it merges the two into an array whose order depends on
 * where the attributes were spread. This returns attributes to bind with `v-bind` (or to give to
 * `h()`): `attrs` with every key that `own` also has replaced by ONE function, which runs the
 * consumer's handler or handlers in order and then the own one (or own ones: an own array runs
 * whole, in its order). Keys only in `own` are added,
 * everything else in `attrs` passes through by identity.
 *
 * Both get the same arguments, unchanged: a DOM event, or whatever a component that declares the
 * emit passes (nothing, a plain value, an object). Only an event is looked at. The own handler is
 * skipped when a consumer's handler calls `stopImmediatePropagation()` on an event (detected as
 * Vue's own invoker does, by wrapping the method for the duration of the call) or throws;
 * `preventDefault()` has no effect on it. A promise returned by a handler is handed to the
 * component's error handler when the helper runs inside a component (in a template or a render
 * function); outside one, a rejection is rethrown as an unhandled rejection.
 */
export function consumerFirst(
    attrs: Record<string, unknown>,
    own: Record<string, OwnListener | undefined>,
): Record<string, unknown> {
    const instance = getCurrentInstance();
    const result: Record<string, unknown> = { ...attrs };

    for (const key of Object.keys(own)) {
        const ownHandler = own[key];
        if (!ownHandler) continue;
        const consumer = flatten(attrs[key], []);
        if (consumer.length === 0) {
            result[key] = ownHandler;
            continue;
        }
        // The own side may be an array too, where Vue merged two listeners of one name before
        // they got here (an engine part's own and one that kept the engine's route): every one of
        // them runs, in its order, after the consumer's.
        const handlers = flatten(ownHandler, consumer.slice());
        result[key] = (...args: unknown[]): void => {
            const event = args[0];
            // A component that declares the emit calls this with its own payload: nothing, a plain
            // value or an object. There is no propagation to stop then, and nothing is wrapped.
            if (!isEvent(event)) {
                for (const handler of handlers) run(handler, instance, args);
                return;
            }
            // As Vue's own invoker does for an array, a handler that stops the event immediately
            // stops every handler after it, the consumer's and the own alike.
            let stopped = false;
            const original = event.stopImmediatePropagation;
            event.stopImmediatePropagation = function (this: Event): void {
                stopped = true;
                original.call(event);
            };
            try {
                for (const handler of handlers) {
                    run(handler, instance, args);
                    if (stopped) return;
                }
            } finally {
                event.stopImmediatePropagation = original;
            }
        };
    }
    return result;
}

/**
 * A DOM event: the only payload that is wrapped. An `Event` of this window, or one of another
 * (an iframe's), told apart by the tag the platform gives every event interface
 * (`[object KeyboardEvent]`); a plain object or a class instance that merely carries a
 * `stopImmediatePropagation` is neither, and is passed on untouched.
 */
function isEvent(value: unknown): value is Event {
    if (typeof value !== 'object' || value === null) return false;
    if (typeof Event !== 'undefined' && value instanceof Event) return true;
    return (
        /^\[object \w*Event\]$/.test(Object.prototype.toString.call(value)) &&
        typeof (value as { stopImmediatePropagation?: unknown }).stopImmediatePropagation ===
            'function'
    );
}

function run(handler: Listener, instance: ReturnType<typeof getCurrentInstance>, args: unknown[]) {
    // A synchronous throw is left to propagate: it stops the rest, and Vue's invoker around the
    // composed function reports it. Only a returned promise needs a hand-off here.
    const returned: unknown = (handler as (...args: unknown[]) => unknown)(...args);
    if (!isThenable(returned)) return;
    if (instance) {
        callWithAsyncErrorHandling(() => returned, instance, NATIVE_EVENT_HANDLER);
    } else {
        returned.then(undefined, (error: unknown) => {
            throw error;
        });
    }
}

/** A promise as Vue's own invoker sees one: an object or function with a callable `then`. */
function isThenable(value: unknown): value is PromiseLike<unknown> {
    return (
        (typeof value === 'object' || typeof value === 'function') &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}
