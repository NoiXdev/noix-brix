import { afterEach, describe, expect, it, vi } from 'vitest';
import { isRowActivationTarget, opensRowMenu } from './rowActivation';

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

describe('opensRowMenu', () => {
    afterEach(() => {
        document.getSelection()?.removeAllRanges();
        document.body.innerHTML = '';
    });

    function pressOn(html: string, selector: string): { event: Event; row: HTMLElement } {
        document.body.innerHTML = `<table><tbody><tr>${html}</tr><tr><td>Grace</td></tr></tbody></table>`;
        const row = document.querySelector('tr') as HTMLElement;
        const event = new MouseEvent('contextmenu', { bubbles: true });
        Object.defineProperty(event, 'target', { value: row.querySelector(selector) });
        return { event, row };
    }

    // Fails if: a right-click on a plain cell or on a button no longer opens the row's menu.
    it('is true on a plain cell and on a button', () => {
        const plain = pressOn('<td><span>Ada</span></td>', 'span');
        expect(opensRowMenu(plain.event, plain.row)).toBe(true);
        const button = pressOn('<td><button type="button">x</button></td>', 'button');
        expect(opensRowMenu(button.event, button.row)).toBe(true);
    });

    // Fails if: the row's menu covers the browser's own on a link or a field.
    it.each([
        ['a link', '<td><a href="/jobs/1"><span>W-1</span></a></td>', 'span'],
        ['an input', '<td><input></td>', 'input'],
        ['a textarea', '<td><textarea></textarea></td>', 'textarea'],
        ['a select', '<td><select></select></td>', 'select'],
        ['editable text', '<td><div contenteditable="true"><b>x</b></div></td>', 'b'],
    ])('is false inside %s', (_name, html, selector) => {
        const { event, row } = pressOn(html, selector);
        expect(opensRowMenu(event, row)).toBe(false);
    });

    // Fails if: selected text in the row stops keeping the browser's menu.
    it('is false while text is selected in the row, and true for text in another row', () => {
        const { event, row } = pressOn('<td>Ada</td>', 'td');
        const range = document.createRange();
        range.selectNodeContents(row);
        document.getSelection()!.addRange(range);
        expect(opensRowMenu(event, row)).toBe(false);
        document.getSelection()!.removeAllRanges();
        const other = document.createRange();
        other.selectNodeContents(document.querySelectorAll('tr')[1]!);
        document.getSelection()!.addRange(other);
        expect(opensRowMenu(event, row)).toBe(true);
    });

    // Fails if: an event with no element target opens a menu.
    it('is false for a target that is not an element', () => {
        const event = new MouseEvent('contextmenu');
        expect(opensRowMenu(event, document.body)).toBe(false);
    });
});
