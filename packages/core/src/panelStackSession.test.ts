import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdFocusReturn } from './focusReturn';
import { panelStackLayout, type PanelStackInput, type PanelStackLayout } from './panelStack';
import { createPanelStackSession, type PanelStackSession } from './panelStackSession';

/** A stack without a framework: draws a layout as the components do, in the same order. */
let session: PanelStackSession;
let root: HTMLElement;
let park: HTMLElement;
let drawn: PanelStackLayout;
let stop: () => void;
const contents = new Map<string, HTMLElement>();

const lay = (input: Partial<PanelStackInput> & { order: string[] }) =>
    panelStackLayout({ minimised: [], room: 5000, ...input });
const find = (slot: string, id: string) =>
    root.querySelector<HTMLElement>(`[data-slot="panel-stack-${slot}"][data-panel="${id}"]`);
const field = (id: string) => contents.get(id)!.querySelector('input')!;

function make(slot: string, id?: string): HTMLElement {
    const element = document.createElement('div');
    element.dataset.slot = `panel-stack-${slot}`;
    if (id !== undefined) element.dataset.panel = id;
    return element;
}
function draw(next: PanelStackLayout, first = false): void {
    if (!first) session.beforeDraw(drawn, next);
    drawn = next;
    root.querySelectorAll('[data-slot="panel-stack-bar"]').forEach((bar) => bar.remove());
    for (const id of next.bars) {
        const bar = make('bar', id);
        bar.innerHTML = `<button>${id}</button><button>close</button>`;
        root.insertBefore(bar, root.querySelector('[data-slot="panel-stack-panel"]'));
    }
    root.querySelector('[data-slot="panel-stack-more"]')?.remove();
    if (next.more.length > 0) {
        const more = document.createElement('button');
        more.dataset.slot = 'panel-stack-more';
        root.prepend(more);
    }
    for (const panel of root.querySelectorAll<HTMLElement>('[data-slot="panel-stack-panel"]')) {
        if (!next.order.includes(panel.dataset.panel!)) panel.remove();
    }
    for (const id of next.order) {
        let panel = find('panel', id);
        if (panel === null) {
            panel = make('panel', id);
            panel.setAttribute('role', 'dialog');
            panel.tabIndex = -1;
            panel.append(make('slot'));
            root.append(panel);
            const content = document.createElement('div');
            content.innerHTML =
                '<button>minimise</button><div data-slot="panel-stack-body"><input /><textarea></textarea></div>';
            contents.set(id, content);
            session.enter(id, content);
        } else if (id === next.order.at(-1) && root.lastElementChild !== panel) root.append(panel);
        panel.hidden = !next.open.includes(id);
    }
    session.afterDraw(next);
}

beforeEach(() => {
    document.body.innerHTML = '<button id="opener">write</button><div id="root"><i></i></div>';
    root = document.querySelector('#root')!;
    park = root.querySelector('i')!;
    contents.clear();
    session = createPanelStackSession();
    session.attach(root, park);
    stop = session.listen();
    draw(lay({ order: [] }), true);
});
afterEach(() => {
    stop();
    vi.useRealTimers();
});

describe('createPanelStackSession', () => {
    it('focuses the first field of a panel that opens', () => {
        document.querySelector<HTMLElement>('#opener')!.focus();
        draw(lay({ order: ['a'] }));
        expect(document.activeElement).toBe(field('a'));
    });

    it('takes no focus from the page for what is there at first', () => {
        const other = createPanelStackSession();
        other.attach(root, park);
        other.afterDraw(lay({ order: ['a'] }));
        expect(document.activeElement).toBe(document.body);
    });

    it('goes to the new bar when a panel is minimised, and back to the same field', () => {
        draw(lay({ order: ['a'] }));
        const area = contents.get('a')!.querySelector('textarea')!;
        area.focus();
        contents.get('a')!.querySelector('button')!.focus();
        draw(lay({ order: ['a'], minimised: ['a'] }));
        expect(document.activeElement).toBe(find('bar', 'a')!.querySelector('button'));
        draw(lay({ order: ['a'] }));
        expect(document.activeElement).toBe(area);
    });

    it('leaves the focus alone when a panel folds for want of room', () => {
        draw(lay({ order: ['a'] }));
        draw(lay({ order: ['a', 'b'] }));
        expect(document.activeElement).toBe(field('b'));
        draw(lay({ order: ['a', 'b'], room: 400 }));
        expect(document.activeElement).toBe(field('b'));
    });

    it('takes the focus to a folded panel that is opened again, though nobody minimised it', () => {
        draw(lay({ order: ['a'] }));
        draw(lay({ order: ['a', 'b'], room: 400 }));
        draw(lay({ order: ['b', 'a'], room: 400 }));
        expect(document.activeElement).toBe(field('a'));
    });

    it('goes to the next panel, then the one before, then the opener, as panels close', () => {
        const opener = document.querySelector<HTMLElement>('#opener')!;
        opener.focus();
        draw(lay({ order: ['a'] }));
        opener.focus();
        draw(lay({ order: ['a', 'b'] }));
        field('a').focus();
        draw(lay({ order: ['b'] }));
        expect(document.activeElement).toBe(field('b'));
        draw(lay({ order: [] }));
        expect(document.activeElement).toBe(opener);
    });

    it('names the successor of a closed panel for a dialog that closes later', () => {
        draw(lay({ order: ['a', 'b'] }));
        document.querySelector<HTMLElement>('#opener')!.focus();
        draw(lay({ order: ['b'] }));
        expect(document.activeElement?.id).toBe('opener');
        expect(session.successor('a')).toBe(field('b'));
        expect(session.successor('nobody')).toBeNull();
    });

    it('takes no focus while a modal layer hides the stack', () => {
        document.querySelector<HTMLElement>('#opener')!.focus();
        root.setAttribute('aria-hidden', 'true');
        draw(lay({ order: ['a'] }));
        expect(document.activeElement?.id).toBe('opener');
    });

    it('goes on to the panel once a menu has closed and focused its trigger', () => {
        vi.useFakeTimers();
        const trigger = document.querySelector<HTMLElement>('#opener')!;
        const menu = document.createElement('div');
        menu.setAttribute('role', 'menu');
        menu.innerHTML = '<button></button>';
        document.body.append(menu);
        menu.querySelector('button')!.focus();
        holdFocusReturn(trigger);
        draw(lay({ order: ['a'] }));
        expect(menu.contains(document.activeElement)).toBe(true);
        trigger.focus();
        expect(document.activeElement).toBe(trigger);
        vi.advanceTimersByTime(0);
        expect(document.activeElement).toBe(field('a'));
    });

    it('leaves the focus where it is on a later draw', () => {
        draw(lay({ order: ['a', 'b'] }));
        document.querySelector<HTMLElement>('#opener')!.focus();
        draw(lay({ order: ['a', 'b'], room: 400 }));
        expect(document.activeElement?.id).toBe('opener');
    });

    it('waits for a composition before it moves the panel composed in', () => {
        vi.useFakeTimers();
        draw(lay({ order: ['a', 'b'] }));
        field('a').dispatchEvent(new Event('compositionstart', { bubbles: true }));
        const redraw = vi.fn();
        const without = lay({ order: ['a', 'b'], minimised: ['a'] });
        expect(session.next(drawn, without, redraw)).toBe(drawn);
        // Another panel may go, and the one composed in may be closed.
        for (const order of [['a'], ['b']]) {
            const less = lay({ order });
            expect(session.next(drawn, less, redraw)).toBe(less);
        }
        expect(session.next(drawn, lay({ order: ['a'], minimised: ['a'] }), redraw)).toMatchObject({
            order: ['a'],
            open: ['a'],
        });
        field('a').dispatchEvent(new Event('compositionend', { bubbles: true }));
        expect(redraw).not.toHaveBeenCalled();
        vi.advanceTimersByTime(0);
        expect(redraw).toHaveBeenCalledTimes(1);
        expect(session.next(drawn, without, redraw)).toBe(without);
        expect(session.next(drawn, lay({ order: ['a', 'b'] }), redraw)).toBe(drawn);
    });

    it('starts a panel that is in the dialog from the start on its first field', () => {
        draw(lay({ order: ['a'], enlarged: 'a' }), true);
        const slot = document.createElement('div');
        slot.setAttribute('role', 'dialog');
        document.body.append(slot);
        session.toDialog('a', slot);
        expect(document.activeElement).toBe(document.body);
        const event = new Event('open', { cancelable: true });
        session.settle(event);
        expect(document.activeElement).toBe(field('a'));
        expect(event.defaultPrevented).toBe(true);
    });

    it('moves a content into the dialog and back with its focus', () => {
        draw(lay({ order: ['a'] }));
        const slot = document.createElement('div');
        document.body.append(slot);
        const big = lay({ order: ['a'], enlarged: 'a' });
        session.beforeDraw(drawn, big);
        session.toDialog('a', slot);
        session.afterDraw(big);
        expect(slot.contains(document.activeElement)).toBe(true);
        session.beforeDraw(big, drawn);
        session.afterDraw(drawn);
        expect(slot.contains(contents.get('a')!)).toBe(true);
        session.fromDialog('a');
        expect(find('panel', 'a')!.contains(contents.get('a')!)).toBe(true);
        expect(document.activeElement).toBe(field('a'));
    });
});

describe('the Escape of a panel in the row', () => {
    const press = (init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
            ...init,
        });
        Object.defineProperty(event, 'target', { value: field('a') });
        return event;
    };
    beforeEach(() => draw(lay({ order: ['a'] })));

    it('is taken once for a held key', () => {
        const first = press();
        expect(session.escape(first)).toBe('a');
        expect(first.defaultPrevented).toBe(true);
        const held = press({ repeat: true });
        expect(session.escape(held)).toBeNull();
        expect(held.defaultPrevented).toBe(true);
    });

    it('is left to a composition, to a layer over the panel and to whatever took it', () => {
        expect(session.escape(press({ isComposing: true }))).toBeNull();
        const tip = document.createElement('div');
        tip.dataset.slot = 'tooltip';
        document.body.append(tip);
        const over = press();
        expect(session.escape(over)).toBeNull();
        expect(over.defaultPrevented).toBe(false);
        tip.remove();
        const taken = press();
        taken.preventDefault();
        expect(session.escape(taken)).toBeNull();
        expect(session.escape(press({ key: 'a' }))).toBeNull();
    });
});
