/**
 * A held Escape closes one layer. The press that closes a field's list is followed, while the key
 * stays down, by repeats sent to whatever has focus then, and the layer around the field (a
 * dialog, a popover panel) would close on the first of them. `holdEscape()` swallows them: from
 * the window's capture phase, ahead of every listener on the document, each repeat is cancelled
 * and stopped until the key comes up (or the window loses focus, which loses the `keyup` too).
 * The next fresh press is the surrounding layer's. Only one hold is armed at a time.
 *
 * `takeListEscape(event)` is what a field calls with an Escape that reached its open list: it
 * cancels and stops the key for the layers around the field and says whether the list closes. A
 * repeat and a key an input method composes with close nothing; a fresh press closes the list and
 * arms the hold. The React package keeps the same rule in `lib/useEscapeGuard.ts`.
 */

let release: (() => void) | null = null;

/** Swallows the repeats of the Escape that is down now, until it comes up. */
export function holdEscape(): void {
    release?.();
    if (typeof window === 'undefined') return;
    const onKeydown = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape') return;
        if (!event.repeat) {
            // A fresh press: the key came up without a `keyup` reaching the window.
            release?.();
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
    };
    const onKeyup = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') release?.();
    };
    const onBlur = (): void => release?.();
    window.addEventListener('keydown', onKeydown, { capture: true });
    window.addEventListener('keyup', onKeyup, { capture: true });
    window.addEventListener('blur', onBlur);
    release = () => {
        window.removeEventListener('keydown', onKeydown, { capture: true });
        window.removeEventListener('keyup', onKeyup, { capture: true });
        window.removeEventListener('blur', onBlur);
        release = null;
    };
}

/** A key an input method is composing with, which belongs to the composition. */
export function composingKey(event: KeyboardEvent): boolean {
    return event.isComposing || event.keyCode === 229;
}

/**
 * Takes an Escape that reached a field's open list: cancels and stops it, and says whether the
 * list closes. A fresh press does, and arms `holdEscape()`; a repeat and a composing key do not.
 * `composing` is for a field that knows more than the event does (the task of a `compositionend`).
 */
export function takeListEscape(event: KeyboardEvent, composing = composingKey(event)): boolean {
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat || composing) return false;
    holdEscape();
    return true;
}
