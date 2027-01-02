import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    claimRowMenu,
    focusBeforeRowMenu,
    isMenuPress,
    keepsBrowserMenu,
    pressSwitchesMenu,
    registerMenuTarget,
    rowMenuOpenElsewhere,
    rowMenuAnchorPlace,
    scrollClosesRowMenu,
    watchMenuPresses,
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

    // Fails if: a target that is itself a link, as a navigation row is, can never open its menu
    // by a right-click, or a link inside it stops keeping the browser's.
    it('reads a target that is itself a link as no link with `ownLink`', () => {
        document.body.innerHTML = '<a data-testid="row" href="/mail/inbox"><span>Inbox</span></a>';
        const target = document.querySelector<HTMLElement>('[data-testid="row"]')!;
        const event = new MouseEvent('contextmenu');
        Object.defineProperty(event, 'target', { value: target.firstChild });
        expect(keepsBrowserMenu(event, target)).toBe(true);
        expect(keepsBrowserMenu(event, target, { ownLink: true })).toBe(false);
        const wrapped = row('<a data-testid="own" href="/a"><span>A</span></a>');
        const own = wrapped.querySelector<HTMLElement>('[data-testid="own"]')!;
        const inside = new MouseEvent('contextmenu');
        Object.defineProperty(inside, 'target', { value: own.firstChild });
        expect(keepsBrowserMenu(inside, own, { ownLink: true })).toBe(false);
        document.body.innerHTML = '<a href="/a"><b data-testid="t"><span>A</span></b></a>';
        const round = document.querySelector<HTMLElement>('[data-testid="t"]')!;
        const roundEvent = new MouseEvent('contextmenu');
        Object.defineProperty(roundEvent, 'target', { value: round.firstChild });
        expect(keepsBrowserMenu(roundEvent, round, { ownLink: true })).toBe(true);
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

    // Fails if: an element that hands its right-click on (no target registered) loses the
    // selection half of the rule, so "Copy" on selected text goes to the caller's menu.
    it('reads the press for a watch that registers no target', () => {
        const target = row('<span>Front wheel</span>');
        const release = watchMenuPresses(document);
        selectContents(target);
        press(target.firstChild!, { button: 2 });
        const event = new MouseEvent('contextmenu');
        Object.defineProperty(event, 'target', { value: target.firstChild });
        expect(keepsBrowserMenu(event, target)).toBe(true);
        release();
        release();
        selectContents(target);
        press(target.firstChild!, { button: 2 });
        expect(keepsBrowserMenu(event, target)).toBe(false);
    });

    it('keeps watching while a target outlives the watch, and stops with the last', () => {
        const target = row('<span>Front wheel</span>');
        const watch = watchMenuPresses(document);
        const release = registerMenuTarget(target, () => undefined);
        const remove = vi.spyOn(document, 'removeEventListener');
        watch();
        expect(remove.mock.calls.filter((call) => call[0] === 'pointerdown')).toHaveLength(0);
        release();
        expect(remove.mock.calls.filter((call) => call[0] === 'pointerdown')).toHaveLength(1);
    });

    // Fails if: the last watch on one document ending forgets the press another document holds.
    it("keeps one document's press when another document's last watch ends", () => {
        const target = row('<span>Front wheel</span>');
        const other = document.implementation.createHTMLDocument('other');
        const watch = watchMenuPresses(document);
        const otherWatch = watchMenuPresses(other);
        selectContents(target);
        press(target.firstChild!, { button: 2 });
        otherWatch();
        const event = new MouseEvent('contextmenu');
        Object.defineProperty(event, 'target', { value: target.firstChild });
        expect(keepsBrowserMenu(event, target)).toBe(true);
        watch();
        expect(keepsBrowserMenu(event, target)).toBe(false);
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

// The same right-click where the platform hit-tests (`elementsFromPoint`): the target is the one
// the browser finds at the point, with the top layer lifted for that one call, never a box that
// merely lies under it. jsdom has no hit test, so each case says what a browser would find.
describe('the second right-click, asked of the browser', () => {
    const asked: { body: string; layer: string; lower: string }[] = [];

    /** What the browser finds at the point, topmost first; recorded with the inline values then. */
    function findsAt(hits: () => Element[], layer?: HTMLElement, lower?: HTMLElement): void {
        Object.defineProperty(document, 'elementsFromPoint', {
            configurable: true,
            value: () => {
                asked.push({
                    body: document.body.style.pointerEvents,
                    layer: layer?.style.pointerEvents ?? '',
                    lower: lower?.style.pointerEvents ?? '',
                });
                return hits();
            },
        });
    }

    afterEach(() => {
        asked.length = 0;
        delete (document as { elementsFromPoint?: unknown }).elementsFromPoint;
    });

    function openMenu(close = vi.fn()): () => void {
        releases.push(claimRowMenu(close));
        return close;
    }

    const $ = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

    // Fails if: a row scrolled out of its box, whose box lies under a toolbar, opens its menu
    // and takes the browser's menu from a right-click on the toolbar.
    it('opens nothing on a toolbar over a row scrolled out of its box', () => {
        document.body.innerHTML = `
            <div data-testid="toolbar">Bench <button>Filter</button></div>
            <div data-testid="scroller" style="overflow: auto">
                <div data-testid="hidden">Front wheel</div>
                <div data-testid="shown">Rear wheel</div>
            </div>`;
        boxAt($('toolbar'), 0, 0, 400, 100);
        boxAt($('scroller'), 0, 100, 400, 200);
        boxAt($('hidden'), 0, 40, 400, 40);
        boxAt($('shown'), 0, 120, 400, 40);
        const openHidden = vi.fn();
        register($('hidden'), openHidden);
        register($('shown'));
        openMenu();
        document.body.style.pointerEvents = 'none';
        findsAt(() => [$('toolbar'), document.body, document.documentElement]);
        const right = new MouseEvent('pointerdown', { button: 2, clientX: 50, clientY: 60 });
        document.documentElement.dispatchEvent(right);
        expect(pressSwitchesMenu(new CustomEvent('x', { detail: { originalEvent: right } }))).toBe(
            false,
        );
        const event = contextmenu(document.documentElement, 50, 60);
        expect(openHidden).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: a row under a sticky header is found by its box through the header.
    it('opens nothing on a sticky header over a row', () => {
        document.body.innerHTML = `
            <table><thead data-testid="head"><tr><th data-testid="th">Customer</th></tr></thead>
            <tbody><tr data-testid="row"><td>Mara Linden</td></tr></tbody></table>`;
        boxAt($('th'), 0, 0, 400, 40);
        boxAt($('row'), 0, 20, 400, 40);
        const openRow = vi.fn();
        register($('row'), openRow);
        openMenu();
        document.body.style.pointerEvents = 'none';
        findsAt(() => [$('th'), $('head'), document.body]);
        const event = contextmenu(document.documentElement, 200, 30);
        expect(openRow).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: of two targets whose boxes both hold the point, the one registered first wins
    // over the one drawn on top.
    for (const order of ['hidden first', 'card first'] as const) {
        it(`opens the topmost of two overlapping targets (${order})`, () => {
            document.body.innerHTML = `
                <div data-testid="scroller" style="overflow: auto">
                    <div data-testid="hidden">Front wheel</div>
                </div>
                <div data-testid="card"><span data-testid="title">Spare tube</span></div>`;
            boxAt($('scroller'), 0, 100, 400, 200);
            boxAt($('hidden'), 0, 40, 400, 40);
            boxAt($('card'), 0, 20, 400, 80);
            const openHidden = vi.fn();
            const openCard = vi.fn();
            if (order === 'hidden first') {
                register($('hidden'), openHidden);
                register($('card'), openCard);
            } else {
                register($('card'), openCard);
                register($('hidden'), openHidden);
            }
            openMenu();
            document.body.style.pointerEvents = 'none';
            findsAt(() => [$('title'), $('card'), document.body]);
            const event = contextmenu(document.documentElement, 50, 60);
            expect(openCard).toHaveBeenCalledWith({ x: 50, y: 60 });
            expect(openHidden).not.toHaveBeenCalled();
            expect(event.defaultPrevented).toBe(true);
        });
    }

    // Fails if: the hit test runs with the page still inert, or leaves the lift behind it.
    it('lifts the top layer for the one call and restores every value after it', () => {
        document.body.innerHTML = `
            <div data-testid="lower" role="dialog"><div data-testid="behind">Front wheel</div></div>
            <div data-testid="dialog" role="dialog"><div data-testid="c">Spare tube</div></div>`;
        const openC = vi.fn();
        const openBehind = vi.fn();
        register($('behind'), openBehind);
        register($('c'), openC);
        openMenu();
        document.body.style.pointerEvents = 'none';
        $('lower').style.pointerEvents = 'none';
        $('dialog').style.pointerEvents = 'none';
        findsAt(() => [$('c'), $('dialog'), document.body], $('dialog'), $('lower'));
        contextmenu(document.documentElement, 120, 110);
        expect(openC).toHaveBeenCalledWith({ x: 120, y: 110 });
        expect(asked).toEqual([{ body: 'auto', layer: 'auto', lower: 'none' }]);
        expect(document.body.style.pointerEvents).toBe('none');
        expect($('lower').style.pointerEvents).toBe('none');
        expect($('dialog').style.pointerEvents).toBe('none');
        // jsdom keeps no priority on this property, so the priority's restore is read, not pinned.
    });

    // Fails if: a hit test that throws leaves the page lifted.
    it('restores the values when the hit test throws', () => {
        document.body.innerHTML = `<div data-testid="a">Front wheel</div>`;
        register($('a'));
        openMenu();
        document.body.style.pointerEvents = 'none';
        Object.defineProperty(document, 'elementsFromPoint', {
            configurable: true,
            value: () => {
                throw new Error('no layout');
            },
        });
        const right = new MouseEvent('pointerdown', { button: 2, clientX: 10, clientY: 10 });
        expect(() =>
            pressSwitchesMenu(new CustomEvent('x', { detail: { originalEvent: right } })),
        ).toThrow('no layout');
        expect(document.body.style.pointerEvents).toBe('none');
    });

    // Fails if: a row behind a dialog's scrim is switched to through the hit test, or the
    // dialog's own row is not.
    it("keeps a row behind the dialog inert and opens the dialog's own", () => {
        document.body.innerHTML = `
            <div data-testid="a">Front wheel</div>
            <div data-testid="dialog" role="dialog"><div data-testid="c">Spare tube</div></div>`;
        const openA = vi.fn();
        const openC = vi.fn();
        register($('a'), openA);
        register($('c'), openC);
        openMenu();
        document.body.style.pointerEvents = 'none';
        $('dialog').style.pointerEvents = 'none';
        // Where the scrim does not catch the point, the browser finds the row behind it.
        findsAt(() => [$('a'), document.body]);
        const outside = contextmenu(document.documentElement, 20, 20);
        expect(openA).not.toHaveBeenCalled();
        expect(outside.defaultPrevented).toBe(false);
        findsAt(() => [$('c'), $('dialog'), document.body]);
        contextmenu(document.documentElement, 120, 110);
        expect(openC).toHaveBeenCalledTimes(1);
    });

    // Fails if: a link the browser finds in the target is not left its own menu.
    it("leaves the browser's menu on a link the hit test finds in the target", () => {
        document.body.innerHTML = `<div data-testid="a">Front wheel <a data-testid="link" href="/parts/7">spec</a></div>`;
        const openA = vi.fn();
        register($('a'), openA);
        const close = openMenu();
        document.body.style.pointerEvents = 'none';
        findsAt(() => [$('link'), $('a'), document.body]);
        const event = contextmenu(document.documentElement, 10, 10);
        expect(openA).not.toHaveBeenCalled();
        expect(close).toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Without a hit test (a DOM that lays nothing out), the box test holds the point to every
    // ancestor that clips: fails if a row scrolled out of its box is found by its own box alone.
    it('holds the box test to the clipping ancestors where there is no hit test', () => {
        document.body.innerHTML = `
            <div data-testid="scroller" style="overflow-y: auto">
                <div data-testid="hidden">Front wheel</div>
                <div data-testid="shown">Rear wheel</div>
            </div>`;
        boxAt($('scroller'), 0, 100, 400, 200);
        boxAt($('hidden'), 0, 40, 400, 40);
        boxAt($('shown'), 0, 120, 400, 40);
        const openHidden = vi.fn();
        const openShown = vi.fn();
        register($('hidden'), openHidden);
        register($('shown'), openShown);
        openMenu();
        document.body.style.pointerEvents = 'none';
        const event = contextmenu(document.documentElement, 50, 60);
        expect(openHidden).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
        contextmenu(document.documentElement, 50, 130);
        expect(openShown).toHaveBeenCalledWith({ x: 50, y: 130 });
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

describe('scrollClosesRowMenu', () => {
    function page(): {
        wrap: HTMLElement;
        row: HTMLElement;
        field: HTMLInputElement;
        panel: HTMLElement;
    } {
        const wrap = document.createElement('div');
        const row = document.createElement('div');
        const cell = document.createElement('span');
        row.appendChild(cell);
        wrap.appendChild(row);
        const field = document.createElement('input');
        const panel = document.createElement('div');
        panel.setAttribute('data-slot', 'menu-content');
        panel.appendChild(document.createElement('div'));
        document.body.append(field, wrap, panel);
        return { wrap, row, field, panel };
    }

    // Fails if: a page scroll or a scroll container round the row stops closing the menu.
    it('closes for the window, the document and a box that holds the anchor', () => {
        const { wrap, row } = page();
        expect(scrollClosesRowMenu(window, row)).toBe(true);
        expect(scrollClosesRowMenu(document, row)).toBe(true);
        expect(scrollClosesRowMenu(document.body, row)).toBe(true);
        expect(scrollClosesRowMenu(wrap, row)).toBe(true);
    });

    // Fails if: a box beside the anchor (a field resetting its scroll) closes the menu (#191).
    it('stays open for a box beside the anchor, the anchor, a box inside it, and the panel', () => {
        const { row, field, panel } = page();
        expect(scrollClosesRowMenu(field, row)).toBe(false);
        expect(scrollClosesRowMenu(row, row)).toBe(false);
        expect(scrollClosesRowMenu(row.firstElementChild, row)).toBe(false);
        expect(scrollClosesRowMenu(panel, row)).toBe(false);
        expect(scrollClosesRowMenu(panel.firstElementChild, null)).toBe(false);
    });

    // Fails if: a scroll the browser reports a frame late, from before the menu opened, closes it, or
    // one that moved the anchor no longer does (#371).
    it('stays open for a scroll that has not moved the anchor since the menu opened', () => {
        const { wrap, row } = page();
        const at = { top: 120, left: 40 };
        row.getBoundingClientRect = () => at as DOMRect;
        const opened = rowMenuAnchorPlace(row);
        expect(opened).toEqual({ element: row, top: 120, left: 40 });
        for (const target of [window, document, document.body, wrap]) {
            expect(scrollClosesRowMenu(target, row, opened)).toBe(false);
        }
        at.top = 119.6;
        expect(scrollClosesRowMenu(wrap, row, opened)).toBe(false);
        at.top = 118;
        for (const target of [window, document, document.body, wrap]) {
            expect(scrollClosesRowMenu(target, row, opened)).toBe(true);
        }
        at.top = 120;
        at.left = 20;
        expect(scrollClosesRowMenu(wrap, row, opened)).toBe(true);
    });

    it('goes by the tree alone for another anchor, and closes once the anchor has left', () => {
        const { wrap, row } = page();
        const opened = rowMenuAnchorPlace(row);
        const other = document.createElement('div');
        wrap.appendChild(other);
        expect(scrollClosesRowMenu(wrap, other, opened)).toBe(true);
        row.remove();
        expect(scrollClosesRowMenu(wrap, row, opened)).toBe(true);
        expect(rowMenuAnchorPlace(row)).toBeNull();
        expect(rowMenuAnchorPlace(null)).toBeNull();
    });

    // Fails if: a menu with no anchor in the document stops closing on a scroll outside its panel.
    it('closes for any scroll outside the panel without an anchor in the document', () => {
        const { field } = page();
        expect(scrollClosesRowMenu(field, null)).toBe(true);
        expect(scrollClosesRowMenu(field, document.createElement('div'))).toBe(true);
        expect(scrollClosesRowMenu(null, document.createElement('div'))).toBe(true);
    });

    // Fails if: an anchor in a shadow root stops closing on a page scroll, because `contains`
    // does not cross the root.
    it('closes for a scroll round the host of an anchor in an open shadow root', () => {
        const wrap = document.createElement('div');
        const host = document.createElement('div');
        const field = document.createElement('input');
        wrap.appendChild(host);
        document.body.append(field, wrap);
        const root = host.attachShadow({ mode: 'open' });
        const row = document.createElement('div');
        root.appendChild(row);
        expect(scrollClosesRowMenu(document, row)).toBe(true);
        expect(scrollClosesRowMenu(document.body, row)).toBe(true);
        expect(scrollClosesRowMenu(wrap, row)).toBe(true);
        expect(scrollClosesRowMenu(host, row)).toBe(true);
        expect(scrollClosesRowMenu(field, row)).toBe(false);
        expect(scrollClosesRowMenu(row, row)).toBe(false);
    });
});

describe("a second right-click on the row's own link", () => {
    // Fails if: the switch reads the link otherwise than the row's own `contextmenu` does.
    it('moves the menu there with `rowLink`, read at the press, and only closes it with Shift', () => {
        document.body.innerHTML = '<div id="row"><a data-own href="/jobs/1">W-1</a></div>';
        const row = document.getElementById('row')!;
        const link = row.querySelector('a')!;
        const open = vi.fn();
        const options: { rowLink?: string } = {};
        releases.push(registerMenuTarget(row, open, options));
        const close = vi.fn();
        releases.push(claimRowMenu(close));
        contextmenu(link);
        expect([open.mock.calls.length, close.mock.calls.length]).toEqual([0, 1]);
        options.rowLink = '[data-own]';
        expect(contextmenu(link).defaultPrevented).toBe(true);
        expect(open).toHaveBeenCalledTimes(1);
        const shifted = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            shiftKey: true,
        });
        link.dispatchEvent(shifted);
        expect(shifted.defaultPrevented).toBe(false);
        expect(open).toHaveBeenCalledTimes(1);
    });
});
