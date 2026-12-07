import { describe, expect, it } from 'vitest';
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
});
