import { afterEach, describe, expect, it, vi } from 'vitest';
import { moveContent, readContentPlace, restoreContentFocus } from './movedContent';

function setUp() {
    document.body.innerHTML =
        '<div id="a"><div id="content"><textarea>hello</textarea><p></p></div></div>' +
        '<div id="b"></div>';
    const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(id)!;
    return {
        a: find('#a'),
        b: find('#b'),
        content: find('#content'),
        field: find<HTMLTextAreaElement>('textarea'),
        list: find('p'),
    };
}

afterEach(() => {
    document.body.innerHTML = '';
});

describe('moveContent', () => {
    it('moves the same nodes and puts the focus, the selection and the scroll back', () => {
        const { b, content, field, list } = setUp();
        field.focus();
        field.setSelectionRange(1, 3);
        list.scrollTop = 40;
        // What a browser drops with a plain move.
        const append = b.appendChild.bind(b);
        b.appendChild = ((node: Node) => {
            append(node);
            field.blur();
            field.setSelectionRange(0, 0);
            list.scrollTop = 0;
            return node;
        }) as typeof b.appendChild;
        moveContent(content, b);
        expect(content.parentElement).toBe(b);
        expect(document.activeElement).toBe(field);
        expect([field.selectionStart, field.selectionEnd]).toEqual([1, 3]);
        expect(list.scrollTop).toBe(40);
    });

    it('leaves content alone that is there already', () => {
        const { a, content } = setUp();
        const append = vi.spyOn(a, 'appendChild');
        moveContent(content, a);
        expect(append).not.toHaveBeenCalled();
    });

    it('uses moveBefore where the browser has it and both ends are on the page', () => {
        const { b, content } = setUp();
        const move = vi.fn((node: Node) => void b.append(node));
        const append = vi.spyOn(b, 'appendChild');
        Object.assign(b, { moveBefore: move });
        moveContent(content, b);
        expect(move).toHaveBeenCalledWith(content, null);
        expect(append).not.toHaveBeenCalled();
        content.remove();
        moveContent(content, b);
        expect(move).toHaveBeenCalledTimes(1);
        expect(append).toHaveBeenCalledTimes(1);
    });
});

describe('readContentPlace', () => {
    it('reads nothing from a focus outside the content', () => {
        const { content } = setUp();
        const place = readContentPlace(content);
        expect(place.active).toBeNull();
        expect(restoreContentFocus(place)).toBe(false);
    });

    it('takes an input whose kind has no selection', () => {
        const { content } = setUp();
        const box = document.createElement('input');
        box.type = 'checkbox';
        content.append(box);
        box.focus();
        const place = readContentPlace(content);
        expect(place).toMatchObject({ active: box, selection: null });
        box.blur();
        expect(restoreContentFocus(place)).toBe(true);
    });
});
