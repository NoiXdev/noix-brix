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

    it('focuses inside again on request', () => {
        const { panel } = layer('<button>Try now</button>');
        const blocked = blockDocument(panel);
        (document.activeElement as HTMLElement).blur();
        blocked.focusInside();
        expect(document.activeElement?.textContent).toBe('Try now');
        blocked.release();
        blocked.release();
    });
});
