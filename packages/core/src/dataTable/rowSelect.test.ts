import { afterEach, describe, expect, it } from 'vitest';
import { rowSelectKey, rowSelectPress } from './rowSelect';

afterEach(() => {
    document.body.innerHTML = '';
});

describe('rowSelectPress', () => {
    function press(where: string, init: MouseEventInit) {
        document.body.innerHTML =
            '<div id="row"><i>plain</i><a data-slot="data-table-row-link" href="#"><b>name</b></a>' +
            '<u data-selection-cell></u><em><button>do</button></em></div>';
        const row = document.querySelector('#row')!;
        let answer: unknown = 'unasked';
        row.addEventListener('click', (event) => {
            event.preventDefault();
            answer = rowSelectPress(event as MouseEvent, row);
        });
        row.querySelector(where)!.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true, ...init }),
        );
        return answer;
    }

    it('toggles with Ctrl or Cmd and takes a range with Shift', () => {
        expect(press('i', { ctrlKey: true })).toBe('toggle');
        expect(press('i', { metaKey: true })).toBe('toggle');
        expect(press('i', { shiftKey: true })).toBe('range');
        expect(press('i', { shiftKey: true, ctrlKey: true })).toBe('range');
    });
    it('leaves a plain press, Alt and another button alone', () => {
        expect(press('i', {})).toBeNull();
        expect(press('i', { ctrlKey: true, altKey: true })).toBeNull();
        expect(press('i', { ctrlKey: true, button: 1 })).toBeNull();
    });
    it('leaves the row link to the browser with Ctrl, and takes it with Shift', () => {
        expect(press('b', { metaKey: true })).toBeNull();
        expect(press('b', { shiftKey: true })).toBe('range');
    });
    it('leaves a control and the box cell alone', () => {
        expect(press('button', { ctrlKey: true })).toBeNull();
        expect(press('u', { shiftKey: true })).toBeNull();
    });
    it('chooses over a text selection, and drops it', () => {
        document.body.innerHTML = '<div id="row"><i>plain</i></div>';
        const row = document.querySelector('#row')!;
        getSelection()!.selectAllChildren(row);
        const event = new MouseEvent('click', { shiftKey: true });
        Object.defineProperty(event, 'target', { value: row.firstElementChild });
        expect(rowSelectPress(event, row)).toBe('range');
        expect(getSelection()!.isCollapsed).toBe(true);
    });
});

describe('rowSelectKey', () => {
    const row = new EventTarget();
    const key = (name: string, more: object = {}, page?: number) =>
        rowSelectKey({ key: name, target: row, currentTarget: row, ...more }, 2, 5, page);

    it('toggles with Space, and extends with Shift and a key that moves', () => {
        expect(key(' ')).toEqual({ type: 'toggle' });
        expect(key('ArrowDown', { shiftKey: true })).toEqual({ type: 'range', index: 3 });
        expect(key('Home', { shiftKey: true })).toEqual({ type: 'range', index: 0 });
        expect(key('PageDown', { shiftKey: true }, 10)).toEqual({ type: 'range', index: 4 });
    });
    it('leaves the rest alone', () => {
        expect(key('ArrowDown')).toBeNull();
        expect(key('Enter', { shiftKey: true })).toBeNull();
        expect(key('PageDown', { shiftKey: true })).toBeNull();
        expect(key('ArrowDown', { shiftKey: true, ctrlKey: true })).toBeNull();
        expect(key(' ', { metaKey: true })).toBeNull();
        expect(key(' ', { target: new EventTarget() })).toBeNull();
    });
});
