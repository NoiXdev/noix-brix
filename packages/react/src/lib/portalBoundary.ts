import type { SyntheticEvent } from 'react';

/**
 * The React handler props a shell's portal boundary takes: every event React 19 hands along the
 * component tree in the bubble phase, read from react-dom's own registry (its simple events, the
 * animation, transition, double-click and focus events it registers beside them, and the events
 * its change, before-input, composition and select plugins synthesise). That is pointer, mouse,
 * click, key (`onKeyPress` included), focus, input, change, submit and reset, clipboard,
 * composition, selection, wheel, touch, drag, context-menu, animation, transition, toggle, load
 * and error, fullscreen and media events. No `…Capture` name is here, so an ancestor's capture
 * handler still runs (ADR 0024).
 *
 * Left out, because no boundary can stop them: `onScroll` and `onScrollEnd`, which React hands
 * to the target alone; and `onMouseEnter`, `onMouseLeave`, `onPointerEnter` and `onPointerLeave`,
 * which React computes from the component tree as a pointer crosses it and runs outermost first,
 * each as an event of its own. So a component above a shell still gets an enter or a leave as the
 * pointer moves between the panel and the page (ADR 0024 says what a wrapper sees).
 */
export const PORTAL_BOUNDARY_EVENTS = [
    // Pointer, mouse and click.
    'onClick',
    'onDoubleClick',
    'onAuxClick',
    'onContextMenu',
    'onMouseDown',
    'onMouseUp',
    'onMouseMove',
    'onMouseOver',
    'onMouseOut',
    'onPointerDown',
    'onPointerUp',
    'onPointerMove',
    'onPointerOver',
    'onPointerOut',
    'onPointerCancel',
    'onGotPointerCapture',
    'onLostPointerCapture',
    // Keys and focus.
    'onKeyDown',
    'onKeyUp',
    'onKeyPress',
    'onFocus',
    'onBlur',
    // Forms, text entry and the clipboard.
    'onBeforeInput',
    'onInput',
    'onChange',
    'onSubmit',
    'onReset',
    'onInvalid',
    'onSelect',
    'onCompositionStart',
    'onCompositionUpdate',
    'onCompositionEnd',
    'onCopy',
    'onCut',
    'onPaste',
    // Wheel and touch.
    'onWheel',
    'onTouchStart',
    'onTouchMove',
    'onTouchEnd',
    'onTouchCancel',
    // Drag.
    'onDrag',
    'onDragStart',
    'onDragEnd',
    'onDragEnter',
    'onDragExit',
    'onDragLeave',
    'onDragOver',
    'onDrop',
    // Animation and transition.
    'onAnimationStart',
    'onAnimationIteration',
    'onAnimationEnd',
    'onTransitionRun',
    'onTransitionStart',
    'onTransitionEnd',
    'onTransitionCancel',
    // Elements that report their own state: a disclosure, a dialog element, an image, fullscreen.
    'onToggle',
    'onBeforeToggle',
    'onCancel',
    'onClose',
    'onLoad',
    'onError',
    'onResize',
    'onFullscreenChange',
    'onFullscreenError',
    // Media.
    'onAbort',
    'onCanPlay',
    'onCanPlayThrough',
    'onDurationChange',
    'onEmptied',
    'onEncrypted',
    'onEnded',
    'onLoadedData',
    'onLoadedMetadata',
    'onLoadStart',
    'onPause',
    'onPlay',
    'onPlaying',
    'onProgress',
    'onRateChange',
    'onSeeked',
    'onSeeking',
    'onStalled',
    'onSuspend',
    'onTimeUpdate',
    'onVolumeChange',
    'onWaiting',
] as const;

export type PortalBoundaryEvent = (typeof PORTAL_BOUNDARY_EVENTS)[number];

type Handler = (event: SyntheticEvent) => void;

/**
 * Ends React's dispatch of `event` at the element that holds the boundary, and nothing else.
 *
 * `event.stopPropagation()` would also stop the native event, and a portal lands under `body`,
 * where React's own listener for it sits: the native event would then never reach `document`.
 * Every dismissable layer the engine draws tells a press inside from one outside with a
 * `document` listener, which resets a flag its own capture handler sets, so a native stop left
 * the flag standing and the next press outside closed nothing (probed, ADR 0024). A Vue
 * family's teleported content reaches `document` as well. So only React's dispatch is ended:
 * React reads `isPropagationStopped()` before each handler along the component tree, and this
 * is the method its own `stopPropagation()` sets.
 */
export function endReactDispatch(event: SyntheticEvent): void {
    event.isPropagationStopped = () => true;
}

/**
 * The handler props for the outermost element a shell renders inside its portal. React hands an
 * event along the component tree, so without them a press, a key or a focus inside a panel the
 * shell portals to `body` runs the handlers of every component above the shell, although none of
 * them contains it in the DOM; the Vue family's teleported content reaches none (ADR 0024).
 *
 * Each handler runs the consumer's handler of the same name from `consumer` first, with the
 * event, and then ends React's dispatch there: a handler given to the shell's own element still
 * hears what happens inside it, and nothing above that element does. Spread the result **after**
 * the consumer's props, on the same element. Names outside {@link PORTAL_BOUNDARY_EVENTS} in
 * `consumer` are not read and not returned.
 *
 * `crossing` names events the boundary lets through: no handler is returned for them, so the
 * consumer's own (still in its props) runs and the event goes on up the tree. `MenuSubContent`
 * lets `onFocus` and `onBlur` cross, because the engine reads a sub-row's blur on the menu panel.
 */
export function portalBoundaryProps(
    consumer: object = {},
    crossing: readonly PortalBoundaryEvent[] = [],
): Partial<Record<PortalBoundaryEvent, Handler>> {
    const given = consumer as Partial<Record<string, unknown>>;
    const props: Partial<Record<PortalBoundaryEvent, Handler>> = {};
    for (const name of PORTAL_BOUNDARY_EVENTS) {
        if (crossing.includes(name)) continue;
        const own = given[name];
        props[name] = (event) => {
            if (typeof own === 'function') (own as Handler)(event);
            endReactDispatch(event);
        };
    }
    return props;
}
