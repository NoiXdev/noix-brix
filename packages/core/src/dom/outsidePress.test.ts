import { afterEach, describe, expect, it } from 'vitest';
import { openPopupOwners, watchOutsidePresses } from './outsidePress';

afterEach(() => {
    document.body.innerHTML = '';
});

function panelWith(html: string): HTMLElement {
    const panel = document.createElement('div');
    panel.innerHTML = html;
    document.body.appendChild(panel);
    return panel;
}

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 5));

describe('openPopupOwners', () => {
    it('names an expanded combobox and an expanded popup trigger', () => {
        expect(
            openPopupOwners(panelWith('<input role="combobox" aria-expanded="true">')),
        ).toHaveLength(1);
        expect(
            openPopupOwners(panelWith('<button aria-haspopup="dialog" aria-expanded="true">')),
        ).toHaveLength(1);
        expect(
            openPopupOwners(panelWith('<button aria-haspopup="menu" aria-expanded="true">')),
        ).toHaveLength(1);
    });

    it('does not name a shut popup, a disclosure or a popup that is said to be none', () => {
        expect(openPopupOwners(panelWith('<input role="combobox" aria-expanded="false">'))).toEqual(
            [],
        );
        expect(openPopupOwners(panelWith('<button aria-expanded="true">Notes</button>'))).toEqual(
            [],
        );
        expect(
            openPopupOwners(panelWith('<button aria-haspopup="false" aria-expanded="true">')),
        ).toEqual([]);
    });

    it('does not name a popup owner outside the panel', () => {
        const panel = panelWith('<button>Save</button>');
        document.body.insertAdjacentHTML(
            'beforeend',
            '<button aria-haspopup="dialog" aria-expanded="true">',
        );
        expect(openPopupOwners(panel)).toEqual([]);
    });
});

describe('watchOutsidePresses', () => {
    const down = (target: Element): Event => {
        const event = new MouseEvent('pointerdown', { bubbles: true, button: 0 });
        target.dispatchEvent(event);
        return event;
    };
    const up = (target: Element): void => {
        target.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    };

    function setUp() {
        const panel = panelWith('<button aria-haspopup="dialog" aria-expanded="true">');
        const trigger = panel.querySelector('button')!;
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        const presses = watchOutsidePresses(document, () => panel);
        return { panel, trigger, outside, presses };
    }

    it('holds a press made while the popup was open, and stays held when the press shut it', async () => {
        const { trigger, outside, presses } = setUp();
        // An engine that shuts the popup from the same press, on the document, does it later.
        const shut = () => trigger.setAttribute('aria-expanded', 'false');
        document.addEventListener('pointerdown', shut);
        let closed = 0;

        const press = down(outside);
        expect(presses.hold(press, () => (closed += 1))).toBe(true);
        up(outside);
        await wait();
        expect(closed).toBe(0);

        document.removeEventListener('pointerdown', shut);
        // The popup is shut now: the next press is not held.
        expect(presses.hold(down(outside), () => (closed += 1))).toBe(false);
        presses.stop();
    });

    it('closes after the press when nothing shut, as a field whose results are content', async () => {
        const { outside, presses } = setUp();
        let closed = 0;
        const press = down(outside);
        expect(presses.hold(press, () => (closed += 1))).toBe(true);
        expect(closed).toBe(0);
        up(outside);
        await wait();
        expect(closed).toBe(1);
        presses.stop();
    });

    it('counts a popup whose owner left the page as taken', async () => {
        const { trigger, outside, presses } = setUp();
        let closed = 0;
        const press = down(outside);
        presses.hold(press, () => (closed += 1));
        trigger.remove();
        up(outside);
        await wait();
        expect(closed).toBe(0);
        presses.stop();
    });

    it('settles a press handed over after its end, as a touch press is', async () => {
        const { outside, presses } = setUp();
        let closed = 0;
        const press = down(outside);
        up(outside);
        expect(presses.hold(press, () => (closed += 1))).toBe(true);
        await wait();
        expect(closed).toBe(1);
        presses.stop();
    });

    it('answers false for anything that is not a recorded press, and stop drops a held one', async () => {
        const { outside, presses } = setUp();
        expect(presses.hold(undefined, () => {})).toBe(false);
        expect(presses.hold('pointerdown', () => {})).toBe(false);
        let closed = 0;
        presses.hold(down(outside), () => (closed += 1));
        presses.stop();
        up(outside);
        await wait();
        expect(closed).toBe(0);
        expect(presses.hold(down(outside), () => {})).toBe(false);
    });

    it('records nothing while there is no panel', () => {
        const presses = watchOutsidePresses(document, () => null);
        expect(presses.hold(down(document.body), () => {})).toBe(false);
        presses.stop();
    });

    describe('one press per pointer', () => {
        const pointer = (type: string, target: Element, pointerId: number): Event => {
            const event = new PointerEvent(type, {
                bubbles: true,
                button: 0,
                pointerId,
                pointerType: 'touch',
            });
            target.dispatchEvent(event);
            return event;
        };

        it("does not let a second finger end or settle the first one's press", async () => {
            const { outside, presses } = setUp();
            let closed = 0;
            const first = pointer('pointerdown', outside, 1);
            expect(presses.hold(first, () => (closed += 1))).toBe(true);
            pointer('pointerdown', outside, 2);
            pointer('pointerup', outside, 2);
            await wait();
            expect(closed).toBe(0);
            pointer('pointerup', outside, 1);
            await wait();
            expect(closed).toBe(1);
            presses.stop();
        });

        it('gives up a press whose end never came when that pointer goes down again', async () => {
            const { outside, presses } = setUp();
            let stale = 0;
            const first = pointer('pointerdown', outside, 1);
            presses.hold(first, () => (stale += 1));
            pointer('pointerdown', outside, 1);
            pointer('pointerup', outside, 1);
            await wait();
            expect(stale).toBe(0);
            presses.stop();
        });
    });
});
