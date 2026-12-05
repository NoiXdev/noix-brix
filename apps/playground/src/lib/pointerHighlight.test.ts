import { afterEach, describe, expect, test } from 'vitest';
import { pointerHighlight } from './pointerHighlight';

/**
 * The module exists to make one failure impossible: a walk that reads a row nothing
 * highlighted and reports the page clean. So the cases are the two answers it can give — the
 * highlight took, or it did not — over a row that behaves like each of the four components it
 * drives. Nothing here needs a component: what is being tested is that the throw happens, and
 * that a row which listens to one of the three events is enough to prevent it.
 */
const rows: HTMLElement[] = [];

function row(listen?: { on: string; mark: string }): HTMLElement {
    const el = document.createElement('li');
    document.body.append(el);
    rows.push(el);
    if (listen) {
        el.addEventListener(listen.on, () => el.setAttribute(listen.mark, ''));
    }

    return el;
}

afterEach(() => {
    for (const el of rows.splice(0)) el.remove();
});

describe('pointerHighlight', () => {
    test.each([
        ['a menu row and SelectItem, on pointermove', 'pointermove', 'data-highlighted'],
        ['a search select row, on mousemove', 'mousemove', 'data-active'],
        ['a combobox row, on mouseenter', 'mouseenter', 'data-active'],
    ])('lights %s', async (_label, on, mark) => {
        const el = row({ on, mark });
        await expect(pointerHighlight(el, mark, 'the row')).resolves.toBeUndefined();
        expect(el.hasAttribute(mark)).toBe(true);
    });

    /**
     * The whole point. A row that stays dark is not the surface the state claims to be about,
     * and the walk prints a throw as "Not measured" — which is an answer, where a clean panel
     * over an unlit row is the false all-clear this module was written to end.
     */
    test('throws when the row stays dark, naming the row and the attribute', async () => {
        const el = row();
        await expect(
            pointerHighlight(el, 'data-highlighted', 'the first menu row'),
        ).rejects.toThrow(/the pointer over the first menu row left no data-highlighted/);
    });

    /**
     * `mouseenter` does not bubble, so a row that listens for it is only reached by a dispatch
     * at the row itself. Sending it at an ancestor is how a first draft of this module left
     * the combobox unlit while the other three passed.
     */
    test('reaches a row that only listens for the event that does not bubble', async () => {
        const parent = document.createElement('ul');
        document.body.append(parent);
        rows.push(parent);
        const el = document.createElement('li');
        parent.append(el);
        el.addEventListener('mouseenter', () => el.setAttribute('data-active', ''));
        await expect(pointerHighlight(el, 'data-active', 'the row')).resolves.toBeUndefined();
    });

    /**
     * The note is the caller's, not the mark's: only `SelectItem` reads its highlight from a
     * focus event, and a menu row's reader must not be sent after a cause that does not apply.
     */
    test('appends the caller’s own explanation, and nothing when there is none', async () => {
        await expect(
            pointerHighlight(
                row(),
                'data-highlighted',
                'the option row',
                'reka needs a focus event',
            ),
        ).rejects.toThrow(/\(reka needs a focus event\)$/);
        await expect(pointerHighlight(row(), 'data-highlighted', 'the menu row')).rejects.toThrow(
            /was not measured$/,
        );
    });
});
