import { afterEach, describe, expect, it, vi } from 'vitest';
import { isRowActivationTarget } from './rowActivation';

function clickOn(html: string, selector: string): Event {
    const row = document.createElement('tr');
    row.innerHTML = html;
    const event = new MouseEvent('click', { bubbles: true });
    Object.defineProperty(event, 'target', { value: row.querySelector(selector) });
    return event;
}

describe('isRowActivationTarget', () => {
    it('is true for a click on a plain cell or the text inside it', () => {
        expect(isRowActivationTarget(clickOn('<td>Ada</td>', 'td'))).toBe(true);
        expect(isRowActivationTarget(clickOn('<td><span>Ada</span></td>', 'span'))).toBe(true);
    });

    it.each([
        ['a link', '<td><a href="#"><span>Ada</span></a></td>', 'span'],
        ['a button', '<td><button type="button">x</button></td>', 'button'],
        ['a form field', '<td><input></td>', 'input'],
        ['a label', '<td><label>x</label></td>', 'label'],
        ['a menu item', '<td><div role="menuitem">Edit</div></td>', '[role="menuitem"]'],
        ['the actions cell', '<td data-actions-cell><span>⋮</span></td>', 'span'],
        ['the selection cell', '<td data-selection-cell><span></span></td>', 'td'],
        [
            'anything inside the selection cell',
            '<td data-selection-cell><span></span></td>',
            'span',
        ],
    ])('is false for a click on %s', (_, html, selector) => {
        expect(isRowActivationTarget(clickOn(html, selector))).toBe(false);
    });

    it('is false without an element target', () => {
        expect(isRowActivationTarget(new MouseEvent('click'))).toBe(false);
    });

    describe('with a text selection', () => {
        afterEach(() => {
            document.getSelection()?.removeAllRanges();
            document.body.innerHTML = '';
        });

        function table(): { rows: HTMLTableRowElement[]; cells: HTMLElement[] } {
            document.body.innerHTML =
                '<table><tbody><tr><td>Ada</td></tr><tr><td>Grace</td></tr></tbody></table>';
            const rows = [...document.querySelectorAll('tr')];
            return { rows, cells: rows.map((r) => r.querySelector('td') as HTMLElement) };
        }

        // Dispatches a real click on the cell and reads the answer from the row's own listener.
        function answerOnRow(row: HTMLElement, cell: HTMLElement, explicit = false): boolean {
            let answer: boolean | undefined;
            row.addEventListener('click', (event) => {
                answer = explicit
                    ? isRowActivationTarget(event, row)
                    : isRowActivationTarget(event);
            });
            cell.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            return answer as boolean;
        }

        function select(node: Node): void {
            const range = document.createRange();
            range.selectNodeContents(node);
            const selection = document.getSelection()!;
            selection.removeAllRanges();
            selection.addRange(range);
        }

        it('is false when text is selected inside that row', () => {
            const { rows, cells } = table();
            select(cells[0]!);
            expect(answerOnRow(rows[0]!, cells[0]!)).toBe(false);
        });

        it('is true for a collapsed selection (a caret) inside the row', () => {
            const { rows, cells } = table();
            const range = document.createRange();
            range.setStart(cells[0]!.firstChild!, 1);
            range.collapse(true);
            document.getSelection()!.addRange(range);
            expect(answerOnRow(rows[0]!, cells[0]!)).toBe(true);
        });

        it('is true when the selected text is in another row', () => {
            const { rows, cells } = table();
            select(cells[1]!);
            expect(answerOnRow(rows[0]!, cells[0]!)).toBe(true);
        });

        it('is true when the window has no selection object', () => {
            const { rows, cells } = table();
            select(cells[0]!);
            const spy = vi.spyOn(window, 'getSelection').mockReturnValue(null);
            try {
                expect(answerOnRow(rows[0]!, cells[0]!)).toBe(true);
            } finally {
                spy.mockRestore();
            }
        });

        it('reads the row from the second argument when one is given', () => {
            const { rows, cells } = table();
            select(cells[0]!);
            expect(answerOnRow(rows[0]!, cells[0]!, true)).toBe(false);
            select(cells[1]!);
            expect(answerOnRow(rows[0]!, cells[0]!, true)).toBe(true);
        });
    });
});
