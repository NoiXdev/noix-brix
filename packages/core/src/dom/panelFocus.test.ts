import { afterEach, describe, expect, it } from 'vitest';
import { movePanelFocus, panelFocusables } from './panelFocus';

// The module's promises, from its docblock: the panel's focusables in DOM order, buttons and
// inputs only, a disabled one skipped, movement that wraps at both ends, entry from outside at
// the first going forwards and the last going backwards, and nothing at all for a panel with
// no focusable or no panel.

afterEach(() => {
    document.body.innerHTML = '';
});

function panelOf(html: string): HTMLElement {
    const panel = document.createElement('div');
    panel.innerHTML = html;
    document.body.append(panel);
    return panel;
}

const byId = (id: string) => document.getElementById(id)!;
const active = () => document.activeElement?.id;

describe('panelFocusables', () => {
    it('lists the buttons and inputs in DOM order, nested ones included', () => {
        const panel = panelOf(`
            <button id="a"></button>
            <div><input id="b" /><span><button id="c"></button></span></div>
            <input id="d" type="search" />
        `);
        expect(panelFocusables(panel).map((el) => el.id)).toEqual(['a', 'b', 'c', 'd']);
    });

    it('counts a role="checkbox" control that renders as a button', () => {
        const panel = panelOf(`<button id="box" role="checkbox" aria-checked="false"></button>`);
        expect(panelFocusables(panel).map((el) => el.id)).toEqual(['box']);
    });

    it('takes nothing that is not a button or an input, focusable or not', () => {
        const panel = panelOf(`
            <a id="link" href="#x">x</a>
            <select id="select"><option>1</option></select>
            <textarea id="area"></textarea>
            <div id="div" tabindex="0"></div>
            <span id="span" role="button" tabindex="0"></span>
            <button id="only"></button>
        `);
        expect(panelFocusables(panel).map((el) => el.id)).toEqual(['only']);
    });

    it('skips a disabled button and a disabled input', () => {
        const panel = panelOf(`
            <button id="a"></button>
            <button id="off" disabled></button>
            <input id="gone" disabled />
            <button id="b"></button>
        `);
        expect(panelFocusables(panel).map((el) => el.id)).toEqual(['a', 'b']);
    });

    it('keeps an aria-disabled control, which is still focusable', () => {
        const panel = panelOf(
            `<button id="a"></button><button id="soft" aria-disabled="true"></button>`,
        );
        expect(panelFocusables(panel).map((el) => el.id)).toEqual(['a', 'soft']);
    });

    it('reads nothing outside the panel', () => {
        document.body.innerHTML = '<button id="outside"></button>';
        const panel = panelOf('<button id="inside"></button>');
        expect(panelFocusables(panel).map((el) => el.id)).toEqual(['inside']);
    });

    it('is an empty list for a panel with no focusable and for no panel', () => {
        expect(panelFocusables(panelOf('<p>Nothing here</p>'))).toEqual([]);
        expect(panelFocusables(null)).toEqual([]);
    });
});

describe('movePanelFocus', () => {
    const three = () => panelOf('<button id="a"></button><input id="b" /><button id="c"></button>');

    it('moves one place forwards and backwards in DOM order', () => {
        const panel = three();
        byId('a').focus();
        movePanelFocus(panel, 1);
        expect(active()).toBe('b');
        movePanelFocus(panel, 1);
        expect(active()).toBe('c');
        movePanelFocus(panel, -1);
        expect(active()).toBe('b');
    });

    it('wraps from the last to the first going forwards', () => {
        const panel = three();
        byId('c').focus();
        movePanelFocus(panel, 1);
        expect(active()).toBe('a');
    });

    it('wraps from the first to the last going backwards', () => {
        const panel = three();
        byId('a').focus();
        movePanelFocus(panel, -1);
        expect(active()).toBe('c');
    });

    it('enters at the first going forwards and at the last going backwards when focus is elsewhere', () => {
        const panel = three();
        document.body.insertAdjacentHTML('afterbegin', '<button id="outside"></button>');
        byId('outside').focus();
        movePanelFocus(panel, 1);
        expect(active()).toBe('a');

        byId('outside').focus();
        movePanelFocus(panel, -1);
        expect(active()).toBe('c');
    });

    it('steps over a disabled control rather than stalling on it, in both directions', () => {
        const panel = panelOf(
            '<button id="a"></button><button id="off" disabled></button><button id="b"></button>',
        );
        byId('a').focus();
        movePanelFocus(panel, 1);
        expect(active()).toBe('b');
        movePanelFocus(panel, -1);
        expect(active()).toBe('a');
    });

    it('keeps focus on the one focusable a panel holds, whichever way it moves', () => {
        const panel = panelOf('<p>Heading</p><button id="only"></button>');
        byId('only').focus();
        movePanelFocus(panel, 1);
        expect(active()).toBe('only');
        movePanelFocus(panel, -1);
        expect(active()).toBe('only');
    });

    it('enters a panel holding one focusable from outside it', () => {
        const panel = panelOf('<button id="only"></button>');
        movePanelFocus(panel, -1);
        expect(active()).toBe('only');
    });

    it('does nothing, and throws nothing, for a panel with no focusable or no panel', () => {
        document.body.innerHTML = '<button id="outside"></button>';
        byId('outside').focus();
        const empty = panelOf('<p>Nothing</p>');
        expect(() => movePanelFocus(empty, 1)).not.toThrow();
        expect(() => movePanelFocus(null, -1)).not.toThrow();
        expect(active()).toBe('outside');
    });

    it('moves more than one place when asked, still wrapping', () => {
        const panel = three();
        byId('b').focus();
        movePanelFocus(panel, 2);
        expect(active()).toBe('a');
        movePanelFocus(panel, -2);
        expect(active()).toBe('b');
    });
});
