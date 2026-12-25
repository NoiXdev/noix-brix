import { composingKey } from './escapeHold';

/** What the overlay engine writes on each of its dismissable layers. */
const LAYER = '[data-dismissable-layer]';

/**
 * Whether `element` is the topmost open layer of the overlay engine's on its page: the last open
 * `[data-dismissable-layer]` in document order. The engine keeps its own stack, in the order the
 * layers opened, and does not export it, so the document's order stands in for it. The two are
 * not the same order in general: since Vue 3.5 a `Teleport` inserts its anchors into its target
 * when it mounts, so a teleported layer's place in the page follows the order its `Teleport`
 * mounted in, not the order the layers opened. They agree for the layers drawn from inside this
 * one, which is the case the claim is for: such a layer's `Teleport` mounts with this layer's
 * content, after this layer's own, so a layer portalled from a control inside it (a tooltip) is
 * placed after it in the same target, and a layer drawn in place inside it is its descendant, so
 * both come later and win. A layer that is closing (`data-state="closed"`, kept while it animates
 * out) has left the engine's stack and is not counted.
 *
 * Wherever the two orders part, the rule falls back to the behaviour from before the claim: a
 * layer placed later that is lower in the engine's stack, or one that is not in the engine's stack
 * at all but carries the attribute (the rich editor's mention list, a consumer's own
 * `data-dismissable-layer`, an `Editable` root), makes this one stand down, and the engine then
 * closes this one from the window, the key unclaimed.
 */
function isTopLayer(element: Element): boolean {
    const open = [...element.ownerDocument.querySelectorAll(LAYER)].filter(
        (layer) => layer.getAttribute('data-state') !== 'closed',
    );
    return open[open.length - 1] === element;
}

/**
 * Whether an Escape that reached a popover layer's own element, in the bubble phase, is that
 * layer's to claim. The engine closes a layer on Escape from a listener on the `window`, which
 * runs after every listener on the document and never cancels the key, so a container outside
 * the engine (a drawer of the application's own that closes on a `document` keydown) would see
 * an unclaimed Escape and close too. A layer that claims the key on its element instead has to
 * close itself, because the engine dismisses only a key nobody cancelled.
 *
 * It is the layer's when it is an Escape, cancellable (a key that cannot be cancelled cannot be
 * claimed, and is left to the engine), not already claimed by a control inside the layer (a
 * field clearing its text, a list closing), not a key an input method is composing with, when
 * the nearest layer round its target is this element (a layer drawn in place inside it takes its
 * own Escape), and when this element is the topmost open layer (`isTopLayer`): a tooltip
 * portalled from a control inside it is not inside it in the page, and closes alone first, as the
 * engine's topmost-layer rule has it.
 */
export function isLayerEscape(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape' || !event.cancelable || event.defaultPrevented) return false;
    if (composingKey(event)) return false;
    const target = event.target;
    const layer = event.currentTarget;
    return (
        target instanceof Element &&
        layer instanceof Element &&
        target.closest(LAYER) === layer &&
        isTopLayer(layer)
    );
}

/**
 * Runs a listener value as Vue holds it in a component's attributes: a function, or an array of
 * them, in order. A layer that claims an Escape itself calls the engine's `escape-key-down`
 * listeners with it this way, because the engine then emits nothing it could act on.
 */
export function runListeners(value: unknown, ...args: unknown[]): void {
    if (Array.isArray(value)) for (const item of value) runListeners(item, ...args);
    else if (typeof value === 'function') (value as (...rest: unknown[]) => void)(...args);
}
