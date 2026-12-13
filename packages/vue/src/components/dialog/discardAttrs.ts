/**
 * The attributes a composing family hands its inner `Dialog`, less the discard question's.
 *
 * `ConfirmDialog`, `AutoFillDialog` and `ImageCropDialog` are each answered with their own
 * buttons, so the plain dialog's `confirmDiscard` and its `discard` listener are not theirs, as
 * the React families leave both out of their props. Passed as attributes, they would fall through
 * to the inner `Dialog` and switch the question on there; so the three turn `inheritAttrs` off and
 * bind what this returns instead, which is every other attribute, in the order it came.
 */
const DISCARD_KEYS = new Set(['confirmDiscard', 'confirm-discard', 'onDiscard']);

export function withoutDiscard(attrs: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs).filter(([key]) => !DISCARD_KEYS.has(key)));
}
