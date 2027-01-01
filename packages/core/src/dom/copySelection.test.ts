import { afterEach, describe, expect, it } from 'vitest';
import { selectsWholeText } from './copySelection';

// The rule a copy field's copy by hand is decided by: one range, inside the element or holding it
// at least in part, whose trimmed text is the element's whole trimmed text.

const GROUPED = '4F7A 9C2E 81B0 5D36';

afterEach(() => {
    window.getSelection()?.removeAllRanges();
    document.body.innerHTML = '';
});

/** A `code` with `text`, followed by a sibling paragraph, as a field draws its value. */
function mount(text: string): { code: HTMLElement; after: HTMLElement } {
    const box = document.createElement('div');
    const code = document.createElement('code');
    code.textContent = text;
    const after = document.createElement('button');
    after.textContent = 'Copy';
    box.append(code, after);
    document.body.append(box);
    return { code, after };
}

function select(range: Range): Selection {
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection;
}

describe('selectsWholeText', () => {
    it('takes a range inside the element over all of its text', () => {
        const { code } = mount(GROUPED);
        const range = document.createRange();
        range.setStart(code.firstChild!, 0);
        range.setEnd(code.firstChild!, GROUPED.length);
        expect(selectsWholeText(code, select(range))).toBe(true);
    });

    it('takes the element selected whole', () => {
        const { code } = mount(GROUPED);
        const range = document.createRange();
        range.selectNodeContents(code);
        expect(selectsWholeText(code, select(range))).toBe(true);
    });

    // A triple-click commonly leaves a range that ends at the start of the next node.
    it('takes a range over all of the text that ends just past the element', () => {
        const { code, after } = mount(GROUPED);
        const range = document.createRange();
        range.setStart(code.firstChild!, 0);
        range.setEnd(after, 0);
        const selection = select(range);
        expect(selection.toString()).toBe(GROUPED);
        expect(selectsWholeText(code, selection)).toBe(true);
    });

    it('refuses part of the text', () => {
        const { code } = mount(GROUPED);
        const range = document.createRange();
        range.setStart(code.firstChild!, 0);
        range.setEnd(code.firstChild!, 9);
        expect(selectsWholeText(code, select(range))).toBe(false);
    });

    it('refuses part of the text that ends just past the element', () => {
        const { code, after } = mount(GROUPED);
        const range = document.createRange();
        range.setStart(code.firstChild!, 5);
        range.setEnd(after, 0);
        expect(selectsWholeText(code, select(range))).toBe(false);
    });

    it('refuses the text together with a paragraph after it', () => {
        const { code } = mount(GROUPED);
        const paragraph = document.createElement('p');
        paragraph.textContent = 'Keep this key safe.';
        document.body.append(paragraph);
        const range = document.createRange();
        range.setStart(code, 0);
        range.setEnd(paragraph.firstChild!, paragraph.textContent.length);
        expect(selectsWholeText(code, select(range))).toBe(false);
    });

    it('refuses a collapsed selection', () => {
        const { code } = mount(GROUPED);
        const range = document.createRange();
        range.setStart(code.firstChild!, 0);
        range.collapse(true);
        expect(selectsWholeText(code, select(range))).toBe(false);
    });

    it('refuses an element with no text, or only white space', () => {
        for (const text of ['', '   ']) {
            const { code, after } = mount(text);
            const range = document.createRange();
            range.setStart(code, 0);
            range.setEnd(after.firstChild!, 4);
            expect(selectsWholeText(code, select(range))).toBe(false);
            document.body.innerHTML = '';
        }
    });

    it('refuses a null selection', () => {
        const { code } = mount(GROUPED);
        expect(selectsWholeText(code, null)).toBe(false);
    });

    // jsdom keeps one range at most, so the second is a stand-in that holds the same text twice.
    it('refuses a selection of two ranges', () => {
        const { code } = mount(GROUPED);
        const range = document.createRange();
        range.selectNodeContents(code);
        const two = {
            rangeCount: 2,
            isCollapsed: false,
            getRangeAt: () => range,
            containsNode: () => true,
            toString: () => GROUPED,
        } as unknown as Selection;
        expect(selectsWholeText(code, two)).toBe(false);
    });
});
