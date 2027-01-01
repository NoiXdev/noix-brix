import { rowKeyAction } from './rowKeys';
import { isRowActivationTarget } from './rowActivation';

/**
 * What a press on a body row chooses, where the table chooses rows as a grid of tiles does
 * (`selectOnPress`): `'toggle'` for Ctrl or Cmd, `'range'` for Shift, `null` for a press that
 * chooses nothing and keeps its own meaning.
 *
 * Only a primary press counts, on the plain cells `isRowActivationTarget` names, and never with Alt.
 * The row's own link (`link`, a selector) is the browser's with Ctrl or Cmd, a new tab, and part of
 * the row with Shift. A text selection does not get in the way, because Shift made it or a press
 * that chooses ends it: it is dropped.
 */
export function rowSelectPress(
    event: MouseEvent,
    row: Element,
    link = '[data-slot="data-table-row-link"]',
): 'toggle' | 'range' | null {
    const command = event.ctrlKey || event.metaKey;
    if (event.button !== 0 || event.altKey || (!command && !event.shiftKey)) return null;
    if (!(event.target instanceof Element)) return null;
    const onLink = event.target.closest(link) !== null;
    if (onLink && !event.shiftKey) return null;
    // Asked with a row nothing is selected in: the text selection is not the question here.
    if (!onLink && !isRowActivationTarget(event, row.ownerDocument.createComment(''))) return null;
    row.ownerDocument.defaultView?.getSelection()?.removeAllRanges();
    return event.shiftKey ? 'range' : 'toggle';
}

/** What a key on a focused body row asks of the selection. */
export type RowSelectKey =
    | { type: 'toggle' }
    /** The range goes to the body row at this position, and the focus with it. */
    | { type: 'range'; index: number };

/**
 * What a key pressed on a focused body row chooses, or `null`: Space chooses the row or lets it go,
 * and Shift with a key that moves (`rowKeyAction`) takes the range along. Ctrl, Cmd and Alt are the
 * browser's. An auto-repeated Space asks for it again: the caller acts on the first only.
 */
export function rowSelectKey(
    event: Parameters<typeof rowKeyAction>[0],
    index: number,
    count: number,
    page?: number,
): RowSelectKey | null {
    if (event.target === null || event.target !== event.currentTarget) return null;
    if (event.altKey === true || event.ctrlKey === true || event.metaKey === true) return null;
    if (event.key === ' ') return { type: 'toggle' };
    if (event.shiftKey !== true) return null;
    const { key, target, currentTarget } = event;
    const action = rowKeyAction({ key, target, currentTarget }, index, count, page);
    return action?.type === 'focus' ? { type: 'range', index: action.index } : null;
}
