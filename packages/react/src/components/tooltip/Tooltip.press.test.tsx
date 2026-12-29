import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Tooltip } from './Tooltip';
import type { TooltipProps } from './Tooltip';
import { resetSkipWindow } from './skipWindow';

installDomShims();

// `openOnPress`: a press on the trigger opens the tooltip, the next closes it, and the document's
// polite live region says what a press opened. Without the prop nothing of it is drawn or wired.

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    resetSkipWindow();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

function Tip({
    triggerProps = {},
    ...props
}: Omit<TooltipProps, 'trigger' | 'content'> & { triggerProps?: Record<string, unknown> }) {
    return (
        <div>
            <Tooltip
                {...props}
                trigger={
                    <button type="button" id="trigger" aria-label="About Amount" {...triggerProps}>
                        i
                    </button>
                }
                content="Net charges, before VAT"
            />
            <button type="button" id="other">
                Other
            </button>
        </div>
    );
}

const trigger = (): HTMLElement => document.getElementById('trigger')!;
const other = (): HTMLElement => document.getElementById('other')!;
const tip = (): HTMLElement | null => document.querySelector('[data-slot="tooltip"]');
const status = (): HTMLElement | null => document.querySelector('[data-brix-live="polite"]');

/** A pointer press: down, then up, then the click the browser fires. */
async function press(el: HTMLElement): Promise<void> {
    fireEvent.pointerDown(el, { button: 0 });
    fireEvent.pointerUp(document, { button: 0 });
    fireEvent.click(el, { button: 0 });
    await settle();
}

describe('Tooltip, openOnPress', () => {
    it('opens on a press and closes on the next', async () => {
        render(<Tip openOnPress />);
        await settle();
        expect(tip()).toBeNull();
        await press(trigger());
        expect(tip()?.textContent).toContain('Net charges, before VAT');
        await press(trigger());
        expect(tip()).toBeNull();
        await press(trigger());
        expect(tip()).not.toBeNull();
    });

    it('says what a press opened through a polite live region, and empties it on close', async () => {
        render(<Tip openOnPress />);
        await settle();
        expect(status()?.getAttribute('aria-live')).toBe('polite');
        expect(status()?.textContent).toBe('');
        // Outside the trigger and whatever holds it: at the end of body.
        expect(document.body.lastElementChild).toBe(status());
        await press(trigger());
        expect(status()?.textContent).toBe('Net charges, before VAT');
        expect(trigger().parentElement?.textContent).not.toContain('Net charges, before VAT');
        expect(trigger().getAttribute('aria-describedby')).toBeTruthy();
        await press(trigger());
        expect(status()?.textContent).toBe('');
    });

    it('says a content that is not a string from its text', async () => {
        render(
            <Tooltip
                openOnPress
                trigger={
                    <button type="button" id="trigger">
                        i
                    </button>
                }
                content={<b>Parts at cost</b>}
            />,
        );
        await press(trigger());
        expect(status()?.textContent).toBe('Parts at cost');
    });

    it('leaves the live region empty for a tooltip opened by keyboard focus', async () => {
        render(<Tip openOnPress />);
        act(() => trigger().focus());
        await settle();
        expect(tip()).not.toBeNull();
        expect(status()?.textContent).toBe('');
        // Enter or Space on a button is a click with no pointer: it closes the open tooltip.
        fireEvent.click(trigger());
        await settle();
        expect(tip()).toBeNull();
        fireEvent.click(trigger());
        await settle();
        expect(tip()).not.toBeNull();
        expect(status()?.textContent).toBe('Net charges, before VAT');
    });

    it('closes a tooltip opened by hover on a press', async () => {
        render(<Tip openOnPress />);
        fireEvent.pointerMove(trigger());
        await settle(500);
        expect(tip()).not.toBeNull();
        await press(trigger());
        expect(tip()).toBeNull();
    });

    it('closes on a press elsewhere and on Escape', async () => {
        render(<Tip openOnPress />);
        await press(trigger());
        expect(tip()).not.toBeNull();
        await press(other());
        expect(tip()).toBeNull();
        await press(trigger());
        expect(tip()).not.toBeNull();
        fireEvent.keyDown(document, { key: 'Escape' });
        await settle();
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
    });

    it('stays shut on a press while disabled', async () => {
        const { rerender } = render(<Tip openOnPress />);
        // The press opens it while enabled, so the shut state below is the disabling's.
        await press(trigger());
        expect(tip()).not.toBeNull();
        await press(trigger());
        expect(tip()).toBeNull();
        rerender(<Tip openOnPress disabled />);
        await press(trigger());
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
    });

    it('ignores a press with another button', async () => {
        render(<Tip openOnPress />);
        // A secondary press, beside a primary press that is shown to open it.
        fireEvent.pointerDown(trigger(), { button: 2 });
        await settle();
        expect(tip()).toBeNull();
        await press(trigger());
        expect(tip()).not.toBeNull();
        fireEvent.pointerDown(trigger(), { button: 2 });
        await settle();
        expect(tip()).not.toBeNull();
    });

    // Fails if: a pointer leaving closes a tooltip a press opened (5-1 A lists its closes).
    it('stays open when a pointer leaves a tooltip a press opened', async () => {
        render(<Tip openOnPress />);
        await press(trigger());
        expect(tip()).not.toBeNull();
        fireEvent.pointerLeave(trigger(), { clientX: 400, clientY: 400 });
        // The engine starts tracking the pointer after its next update.
        await settle();
        fireEvent.pointerMove(other(), { clientX: 900, clientY: 900 });
        await settle(1000);
        expect(tip()).not.toBeNull();
        expect(status()?.textContent).toBe('Net charges, before VAT');
        // A press elsewhere still closes it.
        await press(other());
        expect(tip()).toBeNull();
    });

    // Fails if: a scroll after a pointer move leaves a tooltip a press opened open.
    it('closes on a scroll after the pointer moved', async () => {
        render(<Tip openOnPress />);
        await press(trigger());
        expect(tip()).not.toBeNull();
        fireEvent.pointerMove(other(), { clientX: 9 });
        fireEvent.scroll(trigger().parentElement!);
        await settle();
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
    });

    // Fails if: a press the browser takes over (a touch that starts a scroll) never ends, which
    // ignores every close that follows.
    it('ends a press the browser cancels, so a press elsewhere and a scroll close it', async () => {
        render(<Tip openOnPress />);
        for (const close of [
            () => press(other()),
            () => void fireEvent.scroll(trigger().parentElement!),
        ]) {
            await press(trigger());
            fireEvent.pointerDown(trigger(), { button: 0 });
            fireEvent.pointerCancel(trigger());
            await settle();
            expect(tip()).not.toBeNull();
            await close();
            await settle();
            expect(tip()).toBeNull();
        }
    });

    // Fails if: hovering another tooltip leaves a tooltip a press opened open beside it.
    it('closes when another tooltip opens on hover', async () => {
        render(
            <div>
                {[
                    ['first', 'Parts at cost'],
                    ['second', 'Hours booked on a job'],
                ].map(([id, words]) => (
                    <Tooltip
                        key={id}
                        openOnPress
                        trigger={
                            <button type="button" id={id}>
                                i
                            </button>
                        }
                        content={words}
                    />
                ))}
            </div>,
        );
        await press(document.getElementById('first')!);
        expect(tip()?.textContent).toContain('Parts at cost');
        fireEvent.pointerMove(document.getElementById('second')!);
        await settle(600);
        const open = Array.from(document.querySelectorAll('[data-slot="tooltip"]'));
        expect(open.map((el) => el.textContent)).toEqual([
            expect.stringContaining('Hours booked on a job'),
        ]);
    });

    // Fails if: a hover's open timer that ends after a press empties what the press said.
    it('keeps saying what a press opened when a hover timer ends after it', async () => {
        render(<Tip openOnPress />);
        fireEvent.pointerMove(trigger());
        await settle(100);
        expect(tip()).toBeNull();
        await press(trigger());
        expect(status()?.textContent).toBe('Net charges, before VAT');
        await settle(1000);
        expect(tip()).not.toBeNull();
        expect(status()?.textContent).toBe('Net charges, before VAT');
    });

    it("runs the trigger's own onClick first, and reports the press as onOpenChange", async () => {
        const order: string[] = [];
        const seen: boolean[] = [];
        render(
            <Tip
                openOnPress
                onOpenChange={(value) => seen.push(value)}
                triggerProps={{ onClick: () => order.push(tip() ? 'open' : 'consumer') }}
            />,
        );
        await press(trigger());
        expect(order).toEqual(['consumer']);
        await press(trigger());
        expect(seen).toEqual([true, false]);
    });
});

/** The markup with its generated ids blanked, which depend on how many ids a run made before. */
const withoutIds = (html: string): string =>
    html.replace(/((?:id|aria-describedby|aria-labelledby|aria-controls)=")[^"]*"/g, '$1"');

describe('Tooltip, without openOnPress', () => {
    it('draws no live region and does not open on a press, as before', async () => {
        render(<Tip />);
        await settle();
        expect(status()).toBeNull();
        expect(document.querySelector('[data-slot="tooltip-status"]')).toBeNull();
        await press(trigger());
        expect(tip()).toBeNull();
        fireEvent.pointerMove(trigger());
        await settle(500);
        expect(tip()).not.toBeNull();
        fireEvent.pointerDown(trigger());
        await settle();
        expect(tip()).toBeNull();
    });

    // Fails if: a tooltip without the prop draws anything other than it drew before the press mode
    // arrived. The figures are the hashes of that output.
    it('draws the markup it drew before the press mode arrived', async () => {
        const drawn: Record<string, string> = {};
        const cases: Record<string, Omit<TooltipProps, 'trigger' | 'content'>> = {
            shut: {},
            open: { open: true },
            label: { as: 'label', open: true },
        };
        for (const [name, props] of Object.entries(cases)) {
            const { unmount } = render(<Tip {...props} />);
            await settle();
            drawn[name] = createHash('sha256')
                .update(withoutIds(document.body.innerHTML))
                .digest('hex')
                .slice(0, 16);
            unmount();
            document.body.replaceChildren();
        }
        expect(drawn).toMatchInlineSnapshot(`
          {
            "label": "eb6898236f06b0a2",
            "open": "f9d8f2361e069c20",
            "shut": "a2275aa369ae1c5d",
          }
        `);
    });

    it('renders the same markup as without the prop when it is false', async () => {
        const { container, rerender } = render(<Tip />);
        await settle();
        const plain = container.innerHTML;
        rerender(<Tip openOnPress={false} />);
        await settle();
        expect(container.innerHTML).toBe(plain);
    });
});
