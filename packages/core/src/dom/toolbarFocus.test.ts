import { afterEach, describe, expect, it } from 'vitest';
import { connectToolbar } from '../index';

let off = () => {};
afterEach(() => {
    off();
    document.body.replaceChildren();
});

const at = (id: string) => document.getElementById(id) as HTMLButtonElement;
const active = () => document.activeElement?.id;
/** The observer answers in a microtask. */
const redrawn = () => new Promise((resolve) => setTimeout(resolve, 0));
const stops = () =>
    [...document.querySelectorAll<HTMLElement>('#bar button')]
        .filter((button) => button.tabIndex === 0)
        .map((button) => button.id);

function bar(names = ['a', 'b', 'c'], direction = 'ltr'): void {
    document.body.innerHTML = `<input id="field"><div id="bar" role="toolbar" style="direction:${direction}"></div>`;
    for (const id of names) add(id);
    off = connectToolbar(document.getElementById('bar')!);
}
function add(id: string): void {
    const button = document.createElement('button');
    button.id = id;
    document.getElementById('bar')!.append(button);
}
function press(key: string, init: KeyboardEventInit = {}): boolean {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    document.activeElement!.dispatchEvent(event);
    return event.defaultPrevented;
}

describe('connectToolbar', () => {
    it('is one tab stop, the first button, and remembers where it was', () => {
        bar();
        expect(stops()).toEqual(['a']);
        at('b').focus();
        at('field').focus();
        expect(stops()).toEqual(['b']);
    });

    it('moves with the arrows and wraps, and goes to the ends with Home and End', () => {
        bar();
        at('a').focus();
        expect(press('ArrowRight')).toBe(true);
        expect(active()).toBe('b');
        press('End');
        expect(active()).toBe('c');
        press('ArrowRight');
        expect(active()).toBe('a');
        press('ArrowLeft');
        expect(active()).toBe('c');
        press('Home');
        expect(active()).toBe('a');
    });

    it('follows the reading direction', () => {
        bar(['a', 'b', 'c'], 'rtl');
        at('a').focus();
        press('ArrowLeft');
        expect(active()).toBe('b');
    });

    it('leaves the other keys, and a key with a modifier, alone', () => {
        bar();
        at('a').focus();
        expect(press('ArrowDown')).toBe(false);
        expect(press('ArrowRight', { altKey: true })).toBe(false);
        at('a').addEventListener('keydown', (event) => event.preventDefault(), { once: true });
        press('ArrowRight');
        expect(active()).toBe('a');
    });

    it('passes over a disabled button and keeps one that says why', () => {
        bar(['a', 'b', 'c', 'd']);
        at('b').disabled = true;
        at('c').setAttribute('aria-disabled', 'true');
        at('a').focus();
        press('ArrowRight');
        expect(active()).toBe('c');
    });

    it('moves the stop on when its button is disabled, and back before it at the end', async () => {
        bar();
        at('b').focus();
        at('field').focus();
        at('b').disabled = true;
        await redrawn();
        expect(stops()).toEqual(['c']);
        at('c').disabled = true;
        await redrawn();
        expect(stops()).toEqual(['a']);
        expect(active()).toBe('field');
    });

    it('hands the focus on when the button that has it is disabled', async () => {
        bar();
        at('b').focus();
        at('b').disabled = true;
        await redrawn();
        expect(active()).toBe('c');
    });

    it('takes in a button that arrives later, and starts when the first one can be used', async () => {
        bar(['a']);
        at('a').disabled = true;
        await redrawn();
        expect(stops()).toEqual([]);
        add('b');
        await redrawn();
        expect(stops()).toEqual(['b']);
    });

    it('gives the buttons back as they were', () => {
        bar();
        off();
        expect(at('b').hasAttribute('tabindex')).toBe(false);
        at('a').focus();
        expect(press('ArrowRight')).toBe(false);
    });
});
