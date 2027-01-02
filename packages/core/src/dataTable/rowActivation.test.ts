import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    holdKeyContextmenu,
    isRowActivatable,
    isRowActivationTarget,
    opensRowMenu,
    rowMenuPoint,
} from './rowActivation';
import { registerMenuTarget } from '../shell/rowMenu';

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
        ['an image', '<td><img alt="Front wheel" src="data:,"></td>', 'img'],
        ['an input', '<td><input></td>', 'input'],
        ['a textarea', '<td><textarea></textarea></td>', 'textarea'],
        ['a select', '<td><select></select></td>', 'select'],
        ['editable text', '<td><div contenteditable="true"><b>x</b></div></td>', 'b'],
    ])('is false inside %s', (_name, html, selector) => {
        const { event, row } = pressOn(html, selector);
        expect(opensRowMenu(event, row)).toBe(false);
    });

    // Fails if: the row's own link keeps the browser's menu although the caller gave it away, or
    // the caller's other links, a field in the link or a press with Shift lose theirs.
    it("gives the row's own link to the row menu with `rowLink`, but not with Shift", () => {
        const options = { rowLink: '[data-own]' };
        const html =
            '<td><a data-own href="/jobs/1"><img alt="" src="data:,"><b>W-1</b></a><a class="other" href="/x">x</a></td>';
        for (const selector of ['[data-own]', 'b', 'img']) {
            const { event, row } = pressOn(html, selector);
            expect(opensRowMenu(event, row), selector).toBe(false);
            expect(opensRowMenu(event, row, options), selector).toBe(true);
        }
        const other = pressOn(html, '.other');
        expect(opensRowMenu(other.event, other.row, options)).toBe(false);
        const field = pressOn('<td><a data-own href="/jobs/1"><input></a></td>', 'input');
        expect(opensRowMenu(field.event, field.row, options)).toBe(false);
        const { row } = pressOn(html, 'b');
        const shifted = new MouseEvent('contextmenu', { bubbles: true, shiftKey: true });
        Object.defineProperty(shifted, 'target', { value: row.querySelector('b') });
        expect(opensRowMenu(shifted, row, options)).toBe(false);
    });

    // Fails if: selected text in the row stops keeping the browser's menu, or a selection the
    // press did not find (the word a right-click selects on macOS) keeps it.
    it('is false only for a selection in the row that the secondary press went down in', () => {
        const { event, row } = pressOn('<td>Ada</td>', 'td');
        const release = registerMenuTarget(row, () => undefined);
        try {
            const range = document.createRange();
            range.selectNodeContents(row);
            document.getSelection()!.addRange(range);
            // No press first: the keyboard's menu key, or a long press.
            expect(opensRowMenu(event, row)).toBe(true);
            row.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
            expect(opensRowMenu(event, row)).toBe(false);
            document.getSelection()!.removeAllRanges();
            const other = document.createRange();
            other.selectNodeContents(document.querySelectorAll('tr')[1]!);
            document.getSelection()!.addRange(other);
            row.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
            expect(opensRowMenu(event, row)).toBe(true);
        } finally {
            release();
        }
    });

    // Fails if: the selection is read at contextmenu time, after the browser selected a word.
    it('is true for a selection made after the press went down', () => {
        const { event, row } = pressOn('<td>Ada</td>', 'td');
        const release = registerMenuTarget(row, () => undefined);
        try {
            row.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
            const range = document.createRange();
            range.selectNodeContents(row);
            document.getSelection()!.addRange(range);
            expect(opensRowMenu(event, row)).toBe(true);
        } finally {
            release();
        }
    });

    // Fails if: an event with no element target opens a menu.
    it('is false for a target that is not an element', () => {
        const event = new MouseEvent('contextmenu');
        expect(opensRowMenu(event, document.body)).toBe(false);
    });
});

describe('rowMenuPoint', () => {
    function rowAt(box: Partial<DOMRect> | null): HTMLElement {
        const row = document.createElement('tr');
        if (box !== null) {
            const rect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, ...box };
            row.getBoundingClientRect = () => rect as DOMRect;
        }
        return row;
    }
    const at = (x: number, y: number) => new MouseEvent('contextmenu', { clientX: x, clientY: y });
    const box = { left: 10, top: 100, right: 610, bottom: 140, width: 600, height: 40 };

    // Fails if: a right-click on the row does not open at the pointer.
    it('is the point for a point inside the row, its edges included', () => {
        expect(rowMenuPoint(at(120, 120), rowAt(box))).toEqual({ x: 120, y: 120 });
        expect(rowMenuPoint(at(10, 140), rowAt(box))).toEqual({ x: 10, y: 140 });
    });

    // Fails if: an event raised from the keyboard, which reports a point of the platform's own
    // choosing, opens at the window's corner or anywhere away from the row.
    it.each([
        [0, 0],
        [120, 90],
        [700, 120],
        [120, 141],
    ])('is null (open at the row) for %s, %s outside the row', (x, y) => {
        expect(rowMenuPoint(at(x, y), rowAt(box))).toBeNull();
    });

    // Fails if: a row with no box (nothing laid out) is judged, and every point counts as outside.
    it('keeps the point for a row with no box', () => {
        expect(rowMenuPoint(at(120, 80), rowAt(null))).toEqual({ x: 120, y: 80 });
        expect(rowMenuPoint(at(0, 0), rowAt(null))).toEqual({ x: 0, y: 0 });
    });
});

describe('holdKeyContextmenu', () => {
    afterEach(() => {
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    function contextmenu(target: EventTarget = document.body): MouseEvent {
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event;
    }

    // Fails if: the platform's own contextmenu for the key press still shows the browser's menu,
    // or reaches a row's handler and opens the menu a second time.
    it('cancels and stops the first contextmenu anywhere, wherever focus has gone', () => {
        const row = document.createElement('div');
        document.body.append(row);
        const heard = vi.fn();
        row.addEventListener('contextmenu', heard);
        holdKeyContextmenu(document);
        const first = contextmenu(row);
        expect(first.defaultPrevented).toBe(true);
        expect(heard).not.toHaveBeenCalled();
        const second = contextmenu(row);
        expect(second.defaultPrevented).toBe(false);
        expect(heard).toHaveBeenCalledTimes(1);
    });

    // Fails if: a pointer right-click right after the key is swallowed.
    it('ends at the next pointerdown', () => {
        holdKeyContextmenu(document);
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(contextmenu().defaultPrevented).toBe(false);
    });

    // Fails if: a contextmenu raised on keyup is not held, or the hold outlives the key.
    it('holds through the keyup and ends a moment after it', () => {
        vi.useFakeTimers();
        holdKeyContextmenu(document);
        document.body.dispatchEvent(
            new KeyboardEvent('keyup', { bubbles: true, key: 'ContextMenu' }),
        );
        vi.advanceTimersByTime(100);
        expect(contextmenu().defaultPrevented).toBe(true);
        holdKeyContextmenu(document);
        document.body.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'F10' }));
        vi.advanceTimersByTime(300);
        expect(contextmenu().defaultPrevented).toBe(false);
    });

    // Fails if: a key whose keyup never arrives leaves every later right-click swallowed.
    it('ends on its own after a few seconds', () => {
        vi.useFakeTimers();
        holdKeyContextmenu(document);
        vi.advanceTimersByTime(5000);
        expect(contextmenu().defaultPrevented).toBe(false);
    });

    // Fails if: two holds on one document swallow two events, or stack their listeners.
    it('keeps one hold per document: a second ends the first', () => {
        holdKeyContextmenu(document);
        holdKeyContextmenu(document);
        expect(contextmenu().defaultPrevented).toBe(true);
        expect(contextmenu().defaultPrevented).toBe(false);
    });

    // Fails if: the returned function does not end the hold.
    it('ends when its returned function is called', () => {
        const release = holdKeyContextmenu(document);
        release();
        expect(contextmenu().defaultPrevented).toBe(false);
    });

    function keyup(key = 'Escape'): void {
        document.body.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key }));
    }

    // Fails if: a later keyup restarts the clock, so a quick chain of keys keeps the hold armed.
    it('keeps the clock of the first keyup: a second keyup does not extend it', () => {
        vi.useFakeTimers();
        holdKeyContextmenu(document);
        keyup('ContextMenu');
        vi.advanceTimersByTime(200);
        keyup();
        vi.advanceTimersByTime(60);
        expect(contextmenu().defaultPrevented).toBe(false);
    });

    // The four ends, each the first of them to come, with later keyups that must not move it.
    describe('ends at the first of its four ends', () => {
        // Fails if: the hold outlives the one event it was armed for, inside a chain of keyups.
        it('(a) the contextmenu it was armed for', () => {
            vi.useFakeTimers();
            holdKeyContextmenu(document);
            keyup('ContextMenu');
            vi.advanceTimersByTime(100);
            expect(contextmenu().defaultPrevented).toBe(true);
            keyup();
            expect(contextmenu().defaultPrevented).toBe(false);
        });

        // Fails if: a pointer press after the keyup leaves the hold to a keyup's clock.
        it('(b) a pointerdown', () => {
            vi.useFakeTimers();
            holdKeyContextmenu(document);
            keyup('ContextMenu');
            document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
            keyup();
            expect(contextmenu().defaultPrevented).toBe(false);
        });

        // Fails if: the 250 ms are counted from the latest keyup rather than the first.
        it('(c) 250 ms after the first keyup, whatever keyups follow', () => {
            vi.useFakeTimers();
            holdKeyContextmenu(document);
            keyup('ContextMenu');
            for (let i = 0; i < 4; i += 1) {
                vi.advanceTimersByTime(50);
                keyup();
            }
            vi.advanceTimersByTime(49);
            expect(contextmenu().defaultPrevented).toBe(true);
            holdKeyContextmenu(document);
            keyup('ContextMenu');
            for (let i = 0; i < 4; i += 1) {
                vi.advanceTimersByTime(60);
                keyup();
            }
            vi.advanceTimersByTime(10);
            expect(contextmenu().defaultPrevented).toBe(false);
        });

        // Fails if: keyups keep a hold armed past its cap of 5 s after the arming.
        it('(d) 5 s after arming, even with a keyup clock still running', () => {
            vi.useFakeTimers();
            holdKeyContextmenu(document);
            vi.advanceTimersByTime(4900);
            keyup('ContextMenu');
            for (let i = 0; i < 3; i += 1) {
                vi.advanceTimersByTime(40);
                keyup();
            }
            vi.advanceTimersByTime(1);
            expect(contextmenu().defaultPrevented).toBe(false);
        });
    });
});

describe('isRowActivatable', () => {
    it('says no when the setting is absent or false', () => {
        expect(isRowActivatable(undefined, { open: true })).toBe(false);
        expect(isRowActivatable(false, { open: true })).toBe(false);
    });

    it('says yes for every row when the setting is true', () => {
        expect(isRowActivatable(true, { open: false })).toBe(true);
    });

    it('asks a predicate about each row', () => {
        const opens = (row: { open: boolean }) => row.open;
        expect(isRowActivatable(opens, { open: false })).toBe(false);
        expect(isRowActivatable(opens, { open: true })).toBe(true);
    });
});
