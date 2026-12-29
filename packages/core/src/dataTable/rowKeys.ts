/** What a key pressed on an activatable body row asks for. */
export type RowKeyAction =
    | { type: 'activate' }
    | {
          /** Move focus to the body row at this position in the drawn rows. */
          type: 'focus';
          index: number;
      };

/**
 * What a key pressed in an activatable body row asks for, or `null` when the row has nothing to
 * do with it. Called from the row's own keydown handler with the event it received, the row's
 * position among the body rows the table has drawn (group headings, expanded panels and progress
 * rows are not counted) and how many there are.
 *
 * `ArrowDown` and `ArrowUp` ask for the next and the previous row and stay on the first and the
 * last (the listbox rule: a table does not wrap); `Home` and `End` ask for the first and the last;
 * `Enter` asks to activate the row. With a `page` size, `PageDown` and `PageUp` move that many
 * rows and stay on the last and the first; without one (every table that is not windowed) they
 * are `null`, so the page scrolls as it always has. `Space` and every other key are `null`, and
 * so is any key
 * pressed with `Alt`, `Control`, `Meta` or `Shift` held, which belongs to the browser or the
 * application, and an `Enter` that is an auto-repeat (`event.repeat`): holding the key opens the
 * row once, where the arrows keep moving while they are held.
 *
 * THE ROW ACTS ONLY ON A KEY PRESSED ON THE ROW ITSELF: the event's `target` must be its
 * `currentTarget`. A key pressed inside a control in the row (a link, a button, the selection
 * box, a field, the open menu of the actions cell) bubbles to the row, belongs to that control
 * and gets `null`, so an Enter on a link follows the link and does not also open the row.
 *
 * The caller calls `preventDefault()` on an action it carries out, which keeps the page from
 * scrolling under an arrow key, and not on a `null`.
 */
export function rowKeyAction(
    event: {
        key: string;
        target: EventTarget | null;
        currentTarget: EventTarget | null;
        altKey?: boolean;
        ctrlKey?: boolean;
        metaKey?: boolean;
        shiftKey?: boolean;
        repeat?: boolean;
    },
    index: number,
    count: number,
    page?: number,
): RowKeyAction | null {
    if (
        event.target === null ||
        event.target !== event.currentTarget ||
        event.altKey === true ||
        event.ctrlKey === true ||
        event.metaKey === true ||
        event.shiftKey === true ||
        count < 1
    ) {
        return null;
    }
    const last = count - 1;
    switch (event.key) {
        case 'Enter':
            return event.repeat === true ? null : { type: 'activate' };
        case 'ArrowDown':
            return { type: 'focus', index: Math.min(index + 1, last) };
        case 'ArrowUp':
            return { type: 'focus', index: Math.max(index - 1, 0) };
        case 'Home':
            return { type: 'focus', index: 0 };
        case 'End':
            return { type: 'focus', index: last };
        case 'PageDown':
            return page === undefined
                ? null
                : { type: 'focus', index: Math.min(index + page, last) };
        case 'PageUp':
            return page === undefined ? null : { type: 'focus', index: Math.max(index - page, 0) };
        default:
            return null;
    }
}

/**
 * The roving tab stop of a table's body rows: `last` when it is among `stops`, else `current` when
 * it is, else the first stop, else `null`. `stops` are the keys of the drawn rows that take focus,
 * in order, `last` is the key of the row that held focus last, or `null`, and `current` is the key
 * of the table's current row (`currentKey`), or `null`: until a row has taken focus, Tab lands on
 * the row whose record is open.
 */
export function rowStopKey<K>(
    stops: readonly K[],
    last: K | null,
    current: K | null = null,
): K | null {
    if (last !== null && stops.includes(last)) {
        return last;
    }
    if (current !== null && stops.includes(current)) {
        return current;
    }
    return stops[0] ?? null;
}
