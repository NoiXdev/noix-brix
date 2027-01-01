// The keys a numeric keypad takes from a hardware keyboard while it is on the page, and which pad
// takes them. Framework-free, so both component packages forward by one rule list and one suite.

/** A key a numeric keypad takes from a hardware keyboard. */
export type KeypadKey =
    | { kind: 'digit'; digit: string }
    | { kind: 'backspace' }
    | { kind: 'clear' }
    | { kind: 'submit' };

/** One claim: a token of its own, so a pad claimed twice is released claim by claim. */
interface Claim {
    pad: Element;
}

// Module state: the claims, oldest first. The last one takes the keys.
const claims: Claim[] = [];

/**
 * Makes `pad` the keypad that takes hardware keys, over any claimed before it, until the returned
 * function releases it.
 *
 * The claims are a stack: the pad claimed last takes the keys, and releasing it gives them back to
 * the one claimed before it, wherever in the stack a released claim stood. A claimed pad nobody can
 * see (out of the document, `hidden` or `display: none`) is passed over while it is unseen, so the
 * keys go to the newest claim that is on screen. Each call is a claim of
 * its own, so a pad claimed twice (a component mounted twice in a row, or its switch turned off
 * and on) keeps the keys until both are released, and releasing one claim twice is harmless.
 */
export function claimHardwareKeys(pad: Element): () => void {
    const claim: Claim = { pad };
    claims.push(claim);
    return () => {
        const at = claims.indexOf(claim);
        if (at !== -1) claims.splice(at, 1);
    };
}

/**
 * The pad that takes hardware keys now: the one claimed last that anyone can see, or `null` when
 * there is none. A pad out of sight (`isOutOfSight`) keeps its claim but passes the keys on to the
 * pad claimed before it, and takes them back as soon as it is seen again.
 */
function claimedPad(): Element | null {
    for (let at = claims.length - 1; at >= 0; at -= 1) {
        const pad = claims[at]!.pad;
        if (!isOutOfSight(pad)) return pad;
    }
    return null;
}

// A control that takes keys of its own: a key pressed on it is its own, never a pad's.
const CONTROL = 'input, textarea, select, button, a[href], summary';
const EDITABLE = '[contenteditable]:not([contenteditable="false"])';

// A widget that takes keys of its own while it holds the focus, though it is no native control: a
// row of a tree, a grid or a list, a menu's row, a tab, and any element the caller put in the tab
// order. Read on the focused element itself, never on its ancestors, so a key pressed with the
// focus on the page's body, or on a heading focused with `tabindex="-1"`, still reaches the pad.
const KEYED_ROLES = new Set([
    'button',
    'checkbox',
    'combobox',
    'grid',
    'gridcell',
    'link',
    'listbox',
    'menu',
    'menubar',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'option',
    'radio',
    'radiogroup',
    'row',
    'scrollbar',
    'searchbox',
    'slider',
    'spinbutton',
    'switch',
    'tab',
    'tablist',
    'textbox',
    'tree',
    'treegrid',
    'treeitem',
]);

/** The element's parent, across a shadow root to its host. */
function parentAcross(element: Element): Element | null {
    if (element.parentElement !== null) return element.parentElement;
    const root = element.getRootNode();
    return root instanceof ShadowRoot ? root.host : null;
}

/** The nearest of `element` and its ancestors, across shadow roots, that matches `selector`. */
function closestAcross(element: Element, selector: string): Element | null {
    for (let at: Element | null = element; at !== null; at = parentAcross(at)) {
        if (at.matches(selector)) return at;
    }
    return null;
}

/** Whether `outer` is `inner` or holds it, across shadow roots. */
function holdsAcross(outer: Element, inner: Element): boolean {
    for (let at: Element | null = inner; at !== null; at = parentAcross(at)) {
        if (at === outer) return true;
    }
    return false;
}

/** Whether `element` is, or is inside, a control or an editable element. */
function isControl(element: Element): boolean {
    if (element.closest(CONTROL) !== null) return true;
    // `isContentEditable` is the browser's answer; the attribute is read too, for a document
    // (jsdom among them) that does not compute it.
    if (element instanceof HTMLElement && element.isContentEditable === true) return true;
    return element.closest(EDITABLE) !== null;
}

/** Whether the focused `element` is a widget that takes keys of its own (`KEYED_ROLES`). */
function isKeyedWidget(element: Element, pad: Element): boolean {
    // An element that holds the pad (a tab panel in the tab order, say) hands its keys on to it.
    if (holdsAcross(element, pad)) return false;
    const role = element.getAttribute('role')?.trim().split(/\s+/)[0];
    if (role !== undefined && KEYED_ROLES.has(role)) return true;
    const tabIndex = element.getAttribute('tabindex');
    return tabIndex !== null && Number.parseInt(tabIndex, 10) >= 0;
}

/** Whether nobody can see the pad: not in the document, or drawn with no box. */
function isOutOfSight(pad: Element): boolean {
    if (!pad.isConnected) return true;
    const check = (pad as Element & { checkVisibility?: () => boolean }).checkVisibility;
    if (typeof check === 'function') return !check.call(pad);
    // A document without `checkVisibility` (jsdom among them): the pad or an ancestor is
    // `hidden` or drawn with `display: none`.
    const view = pad.ownerDocument.defaultView;
    for (let at: Element | null = pad; at !== null; at = parentAcross(at)) {
        if (at.hasAttribute('hidden')) return true;
        if (view?.getComputedStyle(at).display === 'none') return true;
    }
    return false;
}

/** Whether the pad is behind a modal: hidden, inert, or outside an open `aria-modal` element. */
function isBehindModal(pad: Element): boolean {
    if (closestAcross(pad, '[aria-hidden="true"], [inert]') !== null) return true;
    // The document's modals, and those in every shadow root between the pad and the document.
    const scopes = new Set<Document | ShadowRoot>([pad.ownerDocument]);
    for (let at: Element | null = pad; at !== null; at = parentAcross(at)) {
        const root = at.getRootNode();
        if (root instanceof ShadowRoot) scopes.add(root);
    }
    return Array.from(scopes).some((scope) =>
        Array.from(scope.querySelectorAll('[aria-modal="true"]')).some(
            (modal) => !holdsAcross(modal, pad),
        ),
    );
}

/** Whether the key's target leaves the key to something other than the pad. */
function isTakenElsewhere(target: Element | null, pad: Element): boolean {
    if (target === null) return false;
    if (!holdsAcross(pad, target)) return isControl(target) || isKeyedWidget(target, pad);
    // Inside the pad, only its own keys are the pad's: the caller's control in the action cell is
    // judged as a control elsewhere is.
    if (target.closest('[data-slot="numeric-keypad-key"]') !== null) return false;
    return isControl(target);
}

/** Whether the target is one of the pad's own keys. */
function isOwnKey(target: Element | null, pad: Element): boolean {
    if (target === null || !holdsAcross(pad, target)) return false;
    const key = target.closest('[data-slot="numeric-keypad-key"]');
    return key !== null && pad.contains(key);
}

/**
 * The element the key was pressed on: the first of the event's composed path, so a key pressed in
 * a shadow root is judged on its own element rather than on the host the window sees.
 */
function keyTarget(event: KeyboardEvent): Element | null {
    const first = event.composedPath?.()[0] ?? event.target;
    return first instanceof Element ? first : null;
}

/**
 * What a numeric keypad does with a key pressed anywhere on the page, or `null` when it leaves the
 * key alone.
 *
 * Read from `event.key`, so a separate number pad's digits count with Num Lock on (with it off the
 * browser reports `End`, `ArrowDown` and the like, which are left alone). A digit `0` to `9` is a
 * digit, Backspace takes the last one, Delete clears the value and Enter submits; every other key
 * is left alone. Before that, a key is left alone, in this order, when: `pad` is not the pad
 * claimed last of those anyone can see (`claimHardwareKeys`); its default is already prevented; Ctrl, Meta or Alt is held;
 * an input method is composing; its target is a control of its own (an `input`, `textarea`,
 * `select`, `button`, a link with an address, a `summary`, an editable element, or an element
 * inside one) other than one of the pad's own keys, a caller's control in the pad's action cell
 * included; its target, outside the pad and not holding it, is a widget that takes keys of its
 * own: an element with a widget's role (a tree's, a grid's or a list's row or cell, an option, a
 * menu's row, a tab, a checkbox, a slider and the like) or with a `tabindex` of 0 or more; it is
 * Enter or Space on one of the pad's own keys, which presses that key; the pad is not in the
 * document or is drawn with no box (`hidden`, `display: none`, or inside either); the pad is
 * inside an `aria-hidden="true"` or `inert` element, or the document or a shadow root the pad is
 * in holds an `aria-modal="true"` element the pad is not inside; or it is a held repeat of Enter.
 * The target is the first element of the event's composed path, and every ancestor test crosses
 * a shadow root to its host, so a pad and a field in shadow roots are judged as in the document.
 */
export function keypadKeyOf(event: KeyboardEvent, pad: Element): KeypadKey | null {
    if (claimedPad() !== pad) return null;
    if (event.defaultPrevented) return null;
    if (event.ctrlKey || event.metaKey || event.altKey) return null;
    if (event.isComposing) return null;
    const target = keyTarget(event);
    if (isTakenElsewhere(target, pad)) return null;
    if ((event.key === 'Enter' || event.key === ' ') && isOwnKey(target, pad)) return null;
    if (isOutOfSight(pad) || isBehindModal(pad)) return null;
    if (event.key === 'Enter' && event.repeat) return null;
    if (/^[0-9]$/.test(event.key)) return { kind: 'digit', digit: event.key };
    if (event.key === 'Backspace') return { kind: 'backspace' };
    if (event.key === 'Delete') return { kind: 'clear' };
    if (event.key === 'Enter') return { kind: 'submit' };
    return null;
}
