import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blockDocument } from './blockDocument';

function layer(html: string): { top: HTMLElement; panel: HTMLElement } {
    const top = document.createElement('div');
    top.innerHTML = `<div data-panel tabindex="-1">${html}</div>`;
    document.body.append(top);
    return { top, panel: top.querySelector<HTMLElement>('[data-panel]')! };
}

const key = (target: EventTarget, name: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    target.dispatchEvent(event);
    return event;
};

describe('blockDocument', () => {
    let app: HTMLElement;
    let opener: HTMLButtonElement;

    beforeEach(() => {
        document.body.innerHTML = '<div id="app"><button id="opener">Save job</button></div>';
        app = document.getElementById('app')!;
        opener = document.getElementById('opener') as HTMLButtonElement;
        opener.focus();
    });
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('makes the rest of the page inert and gives it back', () => {
        const already = document.createElement('div');
        already.setAttribute('inert', '');
        document.body.append(already);
        const { top, panel } = layer('<button>Try now</button>');

        const blocked = blockDocument(panel);
        expect(app.hasAttribute('inert')).toBe(true);
        expect(top.hasAttribute('inert')).toBe(false);

        blocked.release();
        expect(app.hasAttribute('inert')).toBe(false);
        // What was inert before is not the block's to give back.
        expect(already.hasAttribute('inert')).toBe(true);
    });

    it('holds a layer drawn inside the page one level at a time', async () => {
        // A frame inside the page holds the layer, beside the bench list; the page has a sidebar.
        document.body.innerHTML = `<div id="app">
            <nav id="side"><button>Jobs</button></nav>
            <main id="main"><ul id="bench"><li><button>Bike</button></li></ul>
                <div id="frame"><div id="layer"><div data-panel tabindex="-1">
                    <button id="retry">Try now</button></div></div><span id="live"></span></div>
            </main></div>`;
        const at = (id: string) => document.getElementById(id)!;
        const panel = document.querySelector<HTMLElement>('[data-panel]')!;
        const blocked = blockDocument(panel, [at('live')], at('layer'));
        expect(['side', 'bench'].map((id) => at(id).hasAttribute('inert'))).toEqual([true, true]);
        expect(
            ['app', 'main', 'frame', 'layer', 'live'].map((id) => at(id).hasAttribute('inert')),
        ).toEqual([false, false, false, false, false]);
        expect(document.activeElement).toBe(at('retry'));

        // What arrives beside the layer's ancestors later is held as well.
        const late = document.createElement('div');
        at('main').append(late);
        await Promise.resolve();
        expect(late.hasAttribute('inert')).toBe(true);

        // Focus that lands outside the layer, though inside the page's root, is pulled back.
        at('app')
            .querySelector<HTMLButtonElement>('#bench button')!
            .dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
        expect(document.activeElement).toBe(at('retry'));

        blocked.release();
        expect(['side', 'bench'].map((id) => at(id).hasAttribute('inert'))).toEqual([false, false]);
        expect(late.hasAttribute('inert')).toBe(false);
    });

    it('keeps the elements it is told to keep', () => {
        const live = document.createElement('span');
        document.body.append(live);
        const { panel } = layer('');
        const blocked = blockDocument(panel, [live]);
        expect(live.hasAttribute('inert')).toBe(false);
        blocked.release();
    });

    it('makes what arrives on the page while it holds inert as well', async () => {
        const { panel } = layer('');
        const blocked = blockDocument(panel);
        const toast = document.createElement('div');
        document.body.append(toast);
        await Promise.resolve();
        expect(toast.hasAttribute('inert')).toBe(true);
        blocked.release();
        expect(toast.hasAttribute('inert')).toBe(false);
    });

    it('moves the focus to the first control, or to the panel, and back on release', () => {
        const withAction = layer('<button>Try now</button>');
        let blocked = blockDocument(withAction.panel);
        expect(document.activeElement?.textContent).toBe('Try now');
        blocked.release();
        expect(document.activeElement).toBe(opener);
        withAction.top.remove();

        const bare = layer('<p>Checking the connection.</p>');
        blocked = blockDocument(bare.panel);
        expect(document.activeElement).toBe(bare.panel);
        blocked.release();
        expect(document.activeElement).toBe(opener);
    });

    it('takes Escape from everything under it', () => {
        const { panel } = layer('<button>Try now</button>');
        const underneath = vi.fn();
        document.addEventListener('keydown', underneath, { capture: true });
        const blocked = blockDocument(panel);

        const escape = key(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(underneath).not.toHaveBeenCalled();

        blocked.release();
        key(opener, 'Escape');
        expect(underneath).toHaveBeenCalledTimes(1);
        document.removeEventListener('keydown', underneath, { capture: true });
    });

    it('keeps Tab inside the panel', () => {
        const { panel } = layer('<button id="a">Try now</button><button id="b">Details</button>');
        const blocked = blockDocument(panel);
        const [first, last] = panel.querySelectorAll('button');

        last!.focus();
        expect(key(last!, 'Tab').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(first);
        expect(key(first!, 'Tab', { shiftKey: true }).defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(last);
        // Between the two, the browser's own Tab moves on.
        first!.focus();
        expect(key(first!, 'Tab').defaultPrevented).toBe(false);
        blocked.release();
    });

    it('pulls the focus back when it lands outside', () => {
        const { panel } = layer('<button>Try now</button>');
        const blocked = blockDocument(panel);
        opener.focus();
        expect(document.activeElement?.textContent).toBe('Try now');
        blocked.release();
    });

    it('keeps the events inside the layer from reaching the document', () => {
        const { panel } = layer('<button>Try now</button>');
        const outside = vi.fn();
        for (const type of ['pointerdown', 'click', 'keydown', 'focusin']) {
            document.addEventListener(type, outside);
        }
        const blocked = blockDocument(panel);
        const button = panel.querySelector('button')!;
        const own = vi.fn();
        button.addEventListener('click', own);

        button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        button.click();
        key(button, 'k', { ctrlKey: true });
        expect(own).toHaveBeenCalledTimes(1);
        expect(outside).not.toHaveBeenCalled();

        blocked.release();
        outside.mockClear();
        button.click();
        expect(outside).toHaveBeenCalledTimes(1);
        for (const type of ['pointerdown', 'click', 'keydown', 'focusin']) {
            document.removeEventListener(type, outside);
        }
    });

    it('holds until the last of two holds is released, in either order', async () => {
        const first = layer('<button>Try now</button>');
        const a = blockDocument(first.panel);
        const second = layer('<button>Sign in</button>');
        const b = blockDocument(second.panel);
        await Promise.resolve();
        // The later hold is the one on top: its layer is reachable, the earlier one's is not.
        expect(second.top.hasAttribute('inert')).toBe(false);
        expect(first.top.hasAttribute('inert')).toBe(true);
        expect(app.hasAttribute('inert')).toBe(true);
        expect(document.activeElement?.textContent).toBe('Sign in');

        a.release();
        await Promise.resolve();
        expect(app.hasAttribute('inert')).toBe(true);
        expect(second.top.hasAttribute('inert')).toBe(false);
        expect(document.activeElement?.textContent).toBe('Sign in');

        b.release();
        expect(app.hasAttribute('inert')).toBe(false);
        expect(first.top.hasAttribute('inert')).toBe(false);
    });

    it('gives the earlier hold its layer back when the later one lifts', async () => {
        const first = layer('<button>Try now</button>');
        const a = blockDocument(first.panel);
        const second = layer('<button>Sign in</button>');
        const b = blockDocument(second.panel);
        await Promise.resolve();

        // Only the hold on top keeps the keyboard: Tab wraps in its panel, not in the other.
        const signIn = second.panel.querySelector('button')!;
        key(signIn, 'Tab');
        expect(document.activeElement).toBe(signIn);

        b.release();
        expect(first.top.hasAttribute('inert')).toBe(false);
        expect(app.hasAttribute('inert')).toBe(true);
        expect(document.activeElement?.textContent).toBe('Try now');
        a.release();
        expect(app.hasAttribute('inert')).toBe(false);
    });

    it('gives the focus back without scrolling', () => {
        const { panel } = layer('<button>Try now</button>');
        const blocked = blockDocument(panel);
        const focus = vi.spyOn(opener, 'focus');
        blocked.release();
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    });

    it('focuses inside again on request', () => {
        const { panel } = layer('<button>Try now</button>');
        const blocked = blockDocument(panel);
        (document.activeElement as HTMLElement).blur();
        blocked.focusInside();
        expect(document.activeElement?.textContent).toBe('Try now');
        blocked.release();
        blocked.release();
    });

    describe('the opening focus', () => {
        const NOTE = '<div data-note><a href="/status">See the status page</a></div>';

        it('goes to the first control of the element it is given, not the panel’s first', () => {
            const { panel } = layer(`${NOTE}<div data-action><button>Try now</button></div>`);
            const blocked = blockDocument(
                panel,
                [],
                undefined,
                panel.querySelector<HTMLElement>('[data-action]'),
            );
            expect(document.activeElement?.textContent).toBe('Try now');
            // A focus that is brought back later keeps the panel's first control.
            (document.activeElement as HTMLElement).blur();
            blocked.focusInside();
            expect(document.activeElement?.textContent).toBe('See the status page');
            blocked.release();
            expect(document.activeElement).toBe(opener);
        });

        it('takes the element itself when it is a control', () => {
            const { panel } = layer(`${NOTE}<button data-action>Try now</button>`);
            const blocked = blockDocument(
                panel,
                [],
                undefined,
                panel.querySelector<HTMLElement>('[data-action]'),
            );
            expect(document.activeElement?.textContent).toBe('Try now');
            blocked.release();
        });

        it('goes to the panel when the element holds no control, or is null', () => {
            const spinning = layer(`${NOTE}<div data-action><span>Checking</span></div>`);
            let blocked = blockDocument(
                spinning.panel,
                [],
                undefined,
                spinning.panel.querySelector<HTMLElement>('[data-action]'),
            );
            expect(document.activeElement).toBe(spinning.panel);
            blocked.release();
            spinning.top.remove();

            const bare = layer(NOTE);
            blocked = blockDocument(bare.panel, [], undefined, null);
            expect(document.activeElement).toBe(bare.panel);
            blocked.release();
            expect(document.activeElement).toBe(opener);
        });

        it('goes to the panel for an element outside it, or whose control is inert', () => {
            const outside = document.createElement('button');
            document.body.append(outside);
            const away = layer(NOTE);
            let blocked = blockDocument(away.panel, [], undefined, outside);
            expect(document.activeElement).toBe(away.panel);
            blocked.release();
            away.top.remove();

            const held = layer(`${NOTE}<div data-action inert><button>Try now</button></div>`);
            blocked = blockDocument(
                held.panel,
                [],
                undefined,
                held.panel.querySelector<HTMLElement>('[data-action]'),
            );
            expect(document.activeElement).toBe(held.panel);
            blocked.release();
        });

        it('goes to the panel when the control it picks does not take the focus', () => {
            const { panel } = layer(`${NOTE}<div data-action><button>Try now</button></div>`);
            const action = panel.querySelector<HTMLElement>('[data-action]')!;
            // As a control that is not rendered refuses it: its focus() moves nothing.
            action.querySelector('button')!.focus = () => {};
            const blocked = blockDocument(panel, [], undefined, action);
            expect(document.activeElement).toBe(panel);
            blocked.release();
            expect(document.activeElement).toBe(opener);
        });

        it('keeps the panel’s first control when it is left out', () => {
            const { panel } = layer(`${NOTE}<div data-action><button>Try now</button></div>`);
            const blocked = blockDocument(panel);
            expect(document.activeElement?.textContent).toBe('See the status page');
            blocked.release();
        });
    });

    describe('two holds lifted in either order', () => {
        /** Counts every write of `inert` on `element`: on and off. */
        function inertWrites(element: Element) {
            const records: MutationRecord[] = [];
            const observer = new MutationObserver((found) => records.push(...found));
            observer.observe(element, { attributes: true, attributeFilter: ['inert'] });
            return () => {
                records.push(...observer.takeRecords());
                observer.disconnect();
                return records.length;
            };
        }

        it.each([
            ['first in, first out', 'fifo'],
            ['last in, first out', 'lifo'],
        ] as const)('ends where the focus was before the first hold: %s', async (_, order) => {
            const writes = inertWrites(app);
            const first = layer('<button>Try now</button>');
            const a = blockDocument(first.panel);
            const second = layer('<button>Sign in</button>');
            const b = blockDocument(second.panel);
            await Promise.resolve();
            expect(document.activeElement?.textContent).toBe('Sign in');

            if (order === 'fifo') {
                a.release();
                // The later hold is still up and keeps the focus in its own panel.
                expect(document.activeElement?.textContent).toBe('Sign in');
                first.top.remove();
                b.release();
            } else {
                b.release();
                expect(document.activeElement?.textContent).toBe('Try now');
                a.release();
            }
            await Promise.resolve();
            expect(document.activeElement).toBe(opener);
            expect(app.hasAttribute('inert')).toBe(false);
            // Put on once by the first hold, taken off once by the last.
            expect(writes()).toBe(2);
        });

        it('ends where the focus was even when the earlier layer stays in the document', () => {
            const first = layer('<button>Try now</button>');
            const a = blockDocument(first.panel);
            const second = layer('<button>Sign in</button>');
            const b = blockDocument(second.panel);
            a.release();
            b.release();
            expect(document.activeElement).toBe(opener);
        });

        it('leaves the focus alone when that element has gone or cannot take it', () => {
            const first = layer('<button>Try now</button>');
            const a = blockDocument(first.panel);
            const second = layer('<button>Sign in</button>');
            const b = blockDocument(second.panel);
            a.release();
            opener.disabled = true;
            const signIn = second.panel.querySelector('button')!;
            b.release();
            expect(document.activeElement).not.toBe(opener);
            expect(document.activeElement).not.toBe(first.panel.querySelector('button'));
            expect(signIn.isConnected).toBe(true);

            opener.disabled = false;
            opener.focus();
            const c = blockDocument(layer('<button>Retry</button>').panel);
            opener.remove();
            const d = blockDocument(layer('<button>Sign in</button>').panel);
            c.release();
            const focused = document.activeElement;
            d.release();
            expect(document.activeElement).toBe(focused);
        });
    });
});
