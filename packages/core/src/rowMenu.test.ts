import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    claimRowMenu,
    focusBeforeRowMenu,
    isMenuPress,
    keepsBrowserMenu,
    pressSwitchesMenu,
    registerMenuTarget,
    rowMenuOpenElsewhere,
} from './rowMenu';

const releases: (() => void)[] = [];

afterEach(() => {
    releases.splice(0).forEach((release) => release());
    document.getSelection()?.removeAllRanges();
    document.body.innerHTML = '';
    document.body.style.pointerEvents = '';
    vi.restoreAllMocks();
});

function boxAt(el: Element, left: number, top: number, width = 200, height = 40): void {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        x: left,
        y: top,
        left,
        top,
        right: left + width,
        bottom: top + height,
        width,
        height,
        toJSON: () => ({}),
    } as DOMRect);
}

function onPlatform(platform: string): void {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
}

function press(on: EventTarget, init: MouseEventInit): void {
    on.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, ...init }));
}

function contextmenu(on: EventTarget, x = 0, y = 0): MouseEvent {
    const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
    });
    on.dispatchEvent(event);
    return event;
}

function register(el: Element, open: () => boolean | void = () => undefined): void {
    releases.push(registerMenuTarget(el, open));
}

function selectContents(el: Node): void {
    const range = document.createRange();
    range.selectNodeContents(el);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
}

describe('isMenuPress', () => {
    it('is true for the secondary button anywhere', () => {
        onPlatform('Win32');
        expect(isMenuPress(new MouseEvent('pointerdown', { button: 2 }))).toBe(true);
        expect(isMenuPress(new MouseEvent('pointerdown', { button: 0 }))).toBe(false);
    });

    // Fails if: ctrl+left outside macOS is held for a contextmenu that never follows.
    it('takes ctrl+left as a menu press on an Apple platform only', () => {
        const ctrlLeft = new MouseEvent('pointerdown', { button: 0, ctrlKey: true });
        onPlatform('Win32');
        expect(isMenuPress(ctrlLeft)).toBe(false);
        vi.restoreAllMocks();
        onPlatform('Linux x86_64');
        expect(isMenuPress(ctrlLeft)).toBe(false);
        vi.restoreAllMocks();
        onPlatform('MacIntel');
        expect(isMenuPress(ctrlLeft)).toBe(true);
    });
});

describe('keepsBrowserMenu', () => {
    function row(html: string): HTMLElement {
        document.body.innerHTML = `<div data-testid="row">${html}</div><p data-testid="other">Grace</p>`;
        return document.querySelector<HTMLElement>('[data-testid="row"]')!;
    }

    it.each([
        ['a link', '<a href="/jobs/1"><span>W-1</span></a>', 'span'],
        ['an image', '<img alt="Front wheel" src="data:,">', 'img'],
        ['an input', '<input>', 'input'],
        ['a textarea', '<textarea></textarea>', 'textarea'],
        ['a select', '<select></select>', 'select'],
        ['editable text', '<div contenteditable="true"><b>x</b></div>', 'b'],
    ])('keeps it inside %s', (_name, html, selector) => {
        const target = row(html);
        const event = new MouseEvent('contextmenu');
        Object.defineProperty(event, 'target', { value: target.querySelector(selector) });
        expect(keepsBrowserMenu(event, target)).toBe(true);
    });

    // Fails if: the word a right-click selects on macOS (made after the press went down) hands
    // the browser's menu to an ordinary right-click on text.
    it('opens ours for a selection the gesture made after its press', () => {
        const target = row('<span>Front wheel</span>');
        register(target);
        press(target.firstChild!, { button: 2 });
        selectContents(target);
        const event = new MouseEvent('contextmenu');
        Object.defineProperty(event, 'target', { value: target.firstChild });
        expect(keepsBrowserMenu(event, target)).toBe(false);
    });

    it('keeps it for a selection that existed at the press and reaches into the target', () => {
        const target = row('<span>Front wheel</span>');
        register(target);
        selectContents(target);
        press(target.firstChild!, { button: 2 });
        const event = new MouseEvent('contextmenu');
        Object.defineProperty(event, 'target', { value: target.firstChild });
        expect(keepsBrowserMenu(event, target)).toBe(true);
    });

    it('opens ours for a selection in another element', () => {
        const target = row('<span>Front wheel</span>');
        register(target);
        selectContents(document.querySelector('[data-testid="other"]')!);
        press(target.firstChild!, { button: 2 });
        const event = new MouseEvent('contextmenu');
        Object.defineProperty(event, 'target', { value: target.firstChild });
        expect(keepsBrowserMenu(event, target)).toBe(false);
    });

    // Fails if: a contextmenu with no secondary press before it (the menu key, Shift+F10, a long
    // press) reads the selection and keeps the browser's menu.
    it('opens ours when no secondary press preceded the event', () => {
        const target = row('<span>Front wheel</span>');
        register(target);
        selectContents(target);
        const event = new MouseEvent('contextmenu');
        Object.defineProperty(event, 'target', { value: target.firstChild });
        expect(keepsBrowserMenu(event, target)).toBe(false);

        press(target.firstChild!, { button: 2 });
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu' }));
        expect(keepsBrowserMenu(event, target)).toBe(false);

        press(target.firstChild!, { button: 2 });
        press(target.firstChild!, { button: 0 });
        expect(keepsBrowserMenu(event, target)).toBe(false);
    });

    // Fails if: a press beside the selection (a right-click on another word of the same row)
    // keeps the browser's menu where the platform gives the selection's boxes.
    it('reads the press against the boxes of the selection where it has them', () => {
        const target = row('<span>Front wheel</span>');
        register(target);
        const rects = vi.fn(() => [{ left: 10, right: 60, top: 0, bottom: 20 }]);
        Object.defineProperty(Range.prototype, 'getClientRects', {
            configurable: true,
            value: rects,
        });
        try {
            selectContents(target);
            const event = new MouseEvent('contextmenu');
            Object.defineProperty(event, 'target', { value: target.firstChild });
            press(target.firstChild!, { button: 2, clientX: 30, clientY: 10 });
            expect(keepsBrowserMenu(event, target)).toBe(true);
            press(target.firstChild!, { button: 2, clientX: 120, clientY: 10 });
            expect(keepsBrowserMenu(event, target)).toBe(false);
        } finally {
            delete (Range.prototype as unknown as Record<string, unknown>).getClientRects;
        }
    });

    it('watches no press while no target is registered', () => {
        const add = vi.spyOn(document, 'addEventListener');
        const target = row('<span>Front wheel</span>');
        expect(add).not.toHaveBeenCalled();
        const release = registerMenuTarget(target, () => undefined);
        expect(add.mock.calls.filter((call) => call[0] === 'pointerdown')).toHaveLength(1);
        const remove = vi.spyOn(document, 'removeEventListener');
        release();
        expect(remove.mock.calls.filter((call) => call[0] === 'pointerdown')).toHaveLength(1);
    });
});

describe('the second right-click', () => {
    function page(): { a: HTMLElement; b: HTMLElement; dialog: HTMLElement; c: HTMLElement } {
        document.body.innerHTML = `
            <div id="app">
                <div data-testid="a">Front wheel <a data-testid="link" href="/parts/7">spec</a></div>
                <div data-testid="b">Rear wheel</div>
            </div>
            <div role="dialog" data-testid="dialog"><div data-testid="c">Spare tube</div></div>`;
        const $ = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
        return { a: $('a'), b: $('b'), dialog: $('dialog'), c: $('c') };
    }

    function openMenu(close = vi.fn()): () => void {
        const release = claimRowMenu(close);
        releases.push(release);
        return close;
    }

    // The page made inert by a modal menu: the event reaches the root element.
    function inert(): void {
        document.body.style.pointerEvents = 'none';
    }

    // Fails if: the target of a right-click on an inert page is not found by its box.
    it('opens the target whose box holds the point, by geometry, without a hit test', () => {
        const { a, b } = page();
        boxAt(a, 0, 0);
        boxAt(b, 0, 50);
        const openA = vi.fn();
        const openB = vi.fn();
        register(a, openA);
        register(b, openB);
        const close = openMenu();
        inert();
        const event = contextmenu(document.documentElement, 40, 60);
        expect(openB).toHaveBeenCalledWith({ x: 40, y: 60 });
        expect(openA).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(true);
        expect(close).not.toHaveBeenCalled();
    });

    // Fails if: a dialog's own targets cannot be switched to while a menu is open over it, or a
    // row behind the dialog's scrim is.
    it('takes the targets of the topmost layer only', () => {
        const { a, c, dialog } = page();
        boxAt(a, 0, 0, 400, 400);
        boxAt(c, 100, 100);
        const openA = vi.fn();
        const openC = vi.fn();
        register(a, openA);
        register(c, openC);
        openMenu();
        inert();
        // What the menu engines write on a dialog's panel while a menu opened in it is open.
        dialog.style.pointerEvents = 'none';
        contextmenu(document.documentElement, 120, 110);
        expect(openC).toHaveBeenCalledWith({ x: 120, y: 110 });
        const outside = contextmenu(document.documentElement, 20, 20);
        expect(openA).not.toHaveBeenCalled();
        expect(outside.defaultPrevented).toBe(false);
    });

    it('opens the innermost of two nested targets', () => {
        const { a } = page();
        const link = a.querySelector('[data-testid="link"]')!;
        const inner = document.createElement('span');
        a.prepend(inner);
        boxAt(a, 0, 0);
        boxAt(inner, 0, 0, 20, 20);
        boxAt(link, 300, 300, 10, 10);
        const openA = vi.fn();
        const openInner = vi.fn();
        register(a, openA);
        register(inner, openInner);
        openMenu();
        inert();
        contextmenu(document.documentElement, 5, 5);
        expect(openInner).toHaveBeenCalled();
        expect(openA).not.toHaveBeenCalled();
    });

    it("closes the open menu and leaves the browser's menu on a link in the target", () => {
        const { a } = page();
        const link = a.querySelector('[data-testid="link"]')!;
        boxAt(a, 0, 0);
        boxAt(link, 100, 0, 40, 20);
        const openA = vi.fn();
        register(a, openA);
        const close = openMenu();
        inert();
        const event = contextmenu(document.documentElement, 110, 10);
        expect(close).toHaveBeenCalled();
        expect(openA).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it("closes the open menu and leaves the browser's menu where the target opens nothing", () => {
        const { a } = page();
        boxAt(a, 0, 0);
        register(a, () => false);
        const close = openMenu();
        inert();
        const event = contextmenu(document.documentElement, 10, 10);
        expect(close).toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it('leaves a right-click on the open panel alone', () => {
        const { a } = page();
        boxAt(a, 0, 0);
        const openA = vi.fn();
        register(a, openA);
        const close = openMenu();
        const panel = document.createElement('div');
        panel.setAttribute('data-slot', 'menu-content');
        document.body.append(panel);
        const event = contextmenu(panel, 10, 10);
        expect(openA).not.toHaveBeenCalled();
        expect(close).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: a consumer's listener on the target can veto the switch, or the listener stops
    // the event before it.
    it("runs ahead of a consumer's listener, ignores its veto and does not stop the event", () => {
        const { a } = page();
        const openA = vi.fn();
        register(a, openA);
        openMenu();
        const heard: boolean[] = [];
        a.addEventListener('contextmenu', (event) => {
            heard.push(event.defaultPrevented);
            event.preventDefault();
        });
        contextmenu(a, 10, 10);
        expect(heard).toEqual([true]);
        expect(openA).toHaveBeenCalledTimes(1);
    });

    it('listens only while a menu holds the slot', () => {
        const { a } = page();
        const openA = vi.fn();
        register(a, openA);
        contextmenu(a);
        expect(openA).not.toHaveBeenCalled();
        const release = claimRowMenu(vi.fn());
        contextmenu(a);
        expect(openA).toHaveBeenCalledTimes(1);
        release();
        contextmenu(a);
        expect(openA).toHaveBeenCalledTimes(1);
    });

    it('holds an open menu for a secondary press aimed at a target, by geometry', () => {
        onPlatform('Win32');
        const { a } = page();
        boxAt(a, 0, 0);
        register(a);
        inert();
        const right = new MouseEvent('pointerdown', { button: 2, clientX: 10, clientY: 10 });
        document.documentElement.dispatchEvent(right);
        expect(pressSwitchesMenu(new CustomEvent('x', { detail: { originalEvent: right } }))).toBe(
            true,
        );
        const elsewhere = new MouseEvent('pointerdown', { button: 2, clientX: 500, clientY: 500 });
        document.documentElement.dispatchEvent(elsewhere);
        expect(
            pressSwitchesMenu(new CustomEvent('x', { detail: { originalEvent: elsewhere } })),
        ).toBe(false);
        // Ctrl+left outside macOS is an ordinary click, which dismisses.
        const ctrlLeft = new MouseEvent('pointerdown', { button: 0, ctrlKey: true, clientX: 10 });
        document.documentElement.dispatchEvent(ctrlLeft);
        expect(
            pressSwitchesMenu(new CustomEvent('x', { detail: { originalEvent: ctrlLeft } })),
        ).toBe(false);
    });
});

describe('the one open menu', () => {
    it('closes the menu that held the slot, and says which holds it', () => {
        const first = vi.fn();
        const second = vi.fn();
        releases.push(claimRowMenu(first));
        expect(rowMenuOpenElsewhere(first)).toBe(false);
        releases.push(claimRowMenu(second));
        expect(first).toHaveBeenCalledTimes(1);
        expect(rowMenuOpenElsewhere(first)).toBe(true);
        expect(rowMenuOpenElsewhere(second)).toBe(false);
    });

    // Fails if: a menu opened while focus sits in another menu's panel (a switch) takes that
    // panel's row as the place to go back to, which leaves the document with it.
    it("reads what held focus, or the closing menu's own return target from inside its panel", () => {
        document.body.innerHTML = `
            <button type="button" data-testid="before">Jobs</button>
            <div data-slot="menu-content"><div role="menuitem" tabindex="-1">Rename</div></div>`;
        const before = document.querySelector<HTMLElement>('[data-testid="before"]')!;
        before.focus();
        expect(focusBeforeRowMenu(document)).toBe(before);
        const release = claimRowMenu(vi.fn(), () => before);
        document.querySelector<HTMLElement>('[role="menuitem"]')!.focus();
        expect(focusBeforeRowMenu(document)).toBe(before);
        // The closing menu took its panel, and the focus, out of the page while it holds the slot.
        (document.activeElement as HTMLElement).blur();
        expect(focusBeforeRowMenu(document)).toBe(before);
        release();
        expect(focusBeforeRowMenu(document)).toBeNull();
        // Released already, while its panel still holds the focus: the menu that claimed last.
        document.querySelector<HTMLElement>('[role="menuitem"]')!.focus();
        expect(focusBeforeRowMenu(document)).toBe(before);
    });
});
