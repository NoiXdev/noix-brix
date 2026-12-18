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
 * the one claimed before it, wherever in the stack a released claim stood. Each call is a claim of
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

/** The pad that takes hardware keys now, or `null` when none is claimed. */
function claimedPad(): Element | null {
    return claims.at(-1)?.pad ?? null;
}

// A control that takes keys of its own: a key pressed on it is its own, never a pad's.
const CONTROL = 'input, textarea, select, button, a[href]';
const EDITABLE = '[contenteditable]:not([contenteditable="false"])';

/** Whether `element` is, or is inside, a control or an editable element. */
function isControl(element: Element): boolean {
    if (element.closest(CONTROL) !== null) return true;
    // `isContentEditable` is the browser's answer; the attribute is read too, for a document
    // (jsdom among them) that does not compute it.
    if (element instanceof HTMLElement && element.isContentEditable === true) return true;
    return element.closest(EDITABLE) !== null;
}

/** Whether the pad is behind a modal: hidden, inert, or outside an open `aria-modal` element. */
function isBehindModal(pad: Element): boolean {
    if (pad.closest('[aria-hidden="true"], [inert]') !== null) return true;
    const modals = pad.ownerDocument.querySelectorAll('[aria-modal="true"]');
    return Array.from(modals).some((modal) => !modal.contains(pad));
}

/** Whether the key event's target leaves the key to something other than the pad. */
function isTakenElsewhere(target: EventTarget | null, pad: Element): boolean {
    if (!(target instanceof Element)) return false;
    if (!pad.contains(target)) return isControl(target);
    // Inside the pad, only its own keys are the pad's: the caller's control in the action cell is
    // judged as a control elsewhere is.
    if (target.closest('[data-slot="numeric-keypad-key"]') !== null) return false;
    return isControl(target);
}

/** Whether the target is one of the pad's own keys. */
function isOwnKey(target: EventTarget | null, pad: Element): boolean {
    if (!(target instanceof Element) || !pad.contains(target)) return false;
    const key = target.closest('[data-slot="numeric-keypad-key"]');
    return key !== null && pad.contains(key);
}

/**
 * What a numeric keypad does with a key pressed anywhere on the page, or `null` when it leaves the
 * key alone.
 *
 * Read from `event.key`, so a separate number pad's digits count with Num Lock on (with it off the
 * browser reports `End`, `ArrowDown` and the like, which are left alone). A digit `0` to `9` is a
 * digit, Backspace takes the last one, Delete clears the value and Enter submits; every other key
 * is left alone. Before that, a key is left alone, in this order, when: `pad` is not the pad
 * claimed last (`claimHardwareKeys`); its default is already prevented; Ctrl, Meta or Alt is held;
 * an input method is composing; its target is a control of its own (an `input`, `textarea`,
 * `select`, `button`, a link with an address, an editable element, or an element inside one) other
 * than one of the pad's own keys, a caller's control in the pad's action cell included; it is Enter
 * or Space on one of the pad's own keys, which presses that key; the pad is inside an
 * `aria-hidden="true"` or `inert` element, or the document holds an `aria-modal="true"` element
 * the pad is not inside; or it is a held repeat of Enter.
 */
export function keypadKeyOf(event: KeyboardEvent, pad: Element): KeypadKey | null {
    if (claimedPad() !== pad) return null;
    if (event.defaultPrevented) return null;
    if (event.ctrlKey || event.metaKey || event.altKey) return null;
    if (event.isComposing) return null;
    if (isTakenElsewhere(event.target, pad)) return null;
    if ((event.key === 'Enter' || event.key === ' ') && isOwnKey(event.target, pad)) return null;
    if (isBehindModal(pad)) return null;
    if (event.key === 'Enter' && event.repeat) return null;
    if (/^[0-9]$/.test(event.key)) return { kind: 'digit', digit: event.key };
    if (event.key === 'Backspace') return { kind: 'backspace' };
    if (event.key === 'Delete') return { kind: 'clear' };
    if (event.key === 'Enter') return { kind: 'submit' };
    return null;
}
