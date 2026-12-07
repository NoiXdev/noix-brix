import { StrictMode, useState } from 'react';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { UiLabelsProvider } from '../../labels';
// The package barrel, not `./Dialog`: the node-prop tests below have to mount what a consumer
// mounts. A region that is tested through an inner file and never reaches the public export is
// the one Critical a previous slice shipped.
import {
    Button,
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    PopoverPanel,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    DEFAULT_DIALOG_EDGE,
    DEFAULT_DIALOG_SIZE,
    Dialog,
    DIALOG_EDGES,
    DIALOG_SIZES,
    edgeTakesWidth,
    DialogSurface as PublishedSurface,
    TOAST_HOST_ATTRIBUTE,
    type DialogEdge,
    type DialogSize,
} from '../../index';
import { DIALOG_EDGE_TRANSITION } from './dialogEdges';
import { DialogSurface } from './DialogSurface';
import type { DialogProps } from './Dialog';

installDomShims();

/**
 * The tokens `DialogSurface` draws whatever the edge: the base every panel shares. One list, read
 * by the whole-class-set guard, the no-edge case and the edge-forwarding case, so none can drift.
 */
const BASE_SURFACE = [
    'fixed',
    'z-50',
    'max-h-[90vh]',
    'w-[95vw]',
    'bg-popover',
    'text-popover-foreground',
    'ring-foreground/10',
    'rounded-2xl',
    'shadow-xl',
    'ring-1',
    'focus:outline-none',
];
/** The centring a surface with no edge draws. */
const CENTRING = ['left-1/2', 'top-1/2', '-translate-x-1/2', '-translate-y-1/2'];
/** The default size step's width, the one a centred dialog carries. */
const DEFAULT_STEP = ['max-w-2xl'];
/** What a centred dialog carries: no edge, so no transition either. */
const CENTRED_SURFACE = [...BASE_SURFACE, ...CENTRING, ...DEFAULT_STEP];

/**
 * The engine mounts the content on a layout effect, attaches its outside-press listener on a
 * zero-delay timer after that, and hands the focus back on another once the content is gone.
 * Twenty milliseconds covers all three.
 */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

function pressEscape(): void {
    fireEvent.keyDown(document, { key: 'Escape' });
}

/**
 * A primary-button press outside the panel. The engine (Radix) dismisses on the click that
 * completes the press, not on the pointer going down (reka's rule), so a press is driven as the
 * two events a real one carries; a pointer down alone dismisses nothing (pinned below).
 */
function outsidePress(target: Element): void {
    fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse' });
    fireEvent.click(target, { button: 0 });
}

const content = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
const tokens = (): string[] => content().className.split(/\s+/).filter(Boolean);
const byTestId = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** Every console.warn and console.error a case logs, as text. */
function consoleSpies() {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    return {
        warn,
        error,
        all: (): string[] => [...warn.mock.calls, ...error.mock.calls].map((a) => a.join(' ')),
    };
}

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    document.body.innerHTML = '';
});

describe('Dialog', () => {
    it('puts fallthrough attributes on the content element', async () => {
        render(
            <Dialog open title="Job summary" data-testid="my-dialog">
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        expect(byTestId('my-dialog')?.getAttribute('role')).toBe('dialog');
    });

    it('renders title, body and footer when open and hides them when closed', async () => {
        const { rerender } = render(
            <Dialog open title="Job summary" footer={<button type="button">Save</button>}>
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        // The content is portalled to the body: assert against the document.
        expect(document.body.textContent).toContain('Job summary');
        expect(document.body.textContent).toContain('Body');
        expect(document.body.textContent).toContain('Save');

        rerender(
            <Dialog open={false} title="Job summary" footer={<button type="button">Save</button>}>
                <p>Body</p>
            </Dialog>,
        );
        // jsdom runs no animation, so the engine's Presence unmounts at once: no exit to wait out.
        await settle();
        expect(document.body.textContent).not.toContain('Body');
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        expect(byTestId('dialog-overlay')).toBeNull();
    });

    it('draws no footer row when no footer is given', async () => {
        render(
            <Dialog open title="No footer">
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        expect(byTestId('dialog-footer')).toBeNull();
    });

    it('draws the footer row with its rule when a footer is given', async () => {
        render(
            <Dialog open title="Footer" footer={<button type="button">Save</button>}>
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        const footer = byTestId('dialog-footer')!;
        expect([...footer.classList].sort()).toEqual(
            [
                'border-border',
                'flex',
                'flex-wrap',
                'items-center',
                'justify-end',
                'gap-2',
                'border-t',
                'pt-4',
            ].sort(),
        );
        expect(footer.textContent).toBe('Save');
    });

    it('keeps its own open state when none is given, and starts open from defaultOpen', async () => {
        const seen: boolean[] = [];
        render(
            <Dialog defaultOpen title="Own state" onOpenChange={(open) => seen.push(open)}>
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        expect(content()).not.toBeNull();
        pressEscape();
        await settle();
        expect(seen).toEqual([false]);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('forwards onCloseAutoFocus, so a caller can choose where the focus lands', async () => {
        const opener = document.createElement('button');
        document.body.appendChild(opener);
        opener.focus();
        const onCloseAutoFocus = vi.fn();
        const { rerender } = render(
            <Dialog open title="Job summary" onCloseAutoFocus={onCloseAutoFocus}>
                <p>Body</p>
            </Dialog>,
        );
        await settle();

        rerender(
            <Dialog open={false} title="Job summary" onCloseAutoFocus={onCloseAutoFocus}>
                <p>Body</p>
            </Dialog>,
        );
        await settle();

        expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
    });

    it('forwards onOpenAutoFocus, so a caller can put the focus on the way out', async () => {
        const onOpenAutoFocus = vi.fn();
        render(
            <Dialog open title="Delete the job?" onOpenAutoFocus={onOpenAutoFocus}>
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        expect(onOpenAutoFocus).toHaveBeenCalledTimes(1);
    });

    it('logs nothing and draws no aria-describedby when no description is given', async () => {
        const spies = consoleSpies();
        render(
            <Dialog open title="No description">
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        // Nothing dangles: there is no description, so there is no reference to one.
        expect(content().hasAttribute('aria-describedby')).toBe(false);
        expect(spies.all()).toEqual([]);
    });

    it('wires an accessible description from the `description` prop and stays warning-free', async () => {
        const spies = consoleSpies();
        render(
            <Dialog open title="Described" description="A short description.">
                <p>Body</p>
            </Dialog>,
        );
        await settle();

        const describedBy = content().getAttribute('aria-describedby');
        expect(describedBy).toBeTruthy();
        const description = describedBy ? document.getElementById(describedBy) : null;
        expect(description?.textContent).toContain('A short description.');
        expect(description?.classList.contains('sr-only')).toBe(true);
        expect(spies.all()).toEqual([]);
    });

    it('renders a description node through `description`', async () => {
        render(
            <Dialog open title="Slotted" description={<span>Description from the slot</span>}>
                <p>Body</p>
            </Dialog>,
        );
        await settle();

        const describedBy = content().getAttribute('aria-describedby');
        const description = describedBy ? document.getElementById(describedBy) : null;
        expect(description?.textContent).toContain('Description from the slot');
    });

    describe('the close button', () => {
        it('is named from the label contract when no closeLabel is given', async () => {
            render(
                <Dialog open title="Default">
                    <p>Body</p>
                </Dialog>,
            );
            await settle();
            expect(byTestId('dialog-close')?.getAttribute('aria-label')).toBe('Close');
        });

        it('takes its name from a host that provides the contract', async () => {
            render(
                <UiLabelsProvider labels={{ close: 'Shut this window' }}>
                    <Dialog open title="Provided">
                        Body
                    </Dialog>
                </UiLabelsProvider>,
            );
            await settle();
            expect(byTestId('dialog-close')?.getAttribute('aria-label')).toBe('Shut this window');
        });

        it('renders a caller-supplied closeLabel as the aria-label', async () => {
            render(
                <Dialog open title="Custom" closeLabel="Dismiss">
                    <p>Body</p>
                </Dialog>,
            );
            await settle();
            expect(byTestId('dialog-close')?.getAttribute('aria-label')).toBe('Dismiss');
        });

        it('draws its own cross, and lets a consumer replace it through `closeIcon`', async () => {
            const plain = render(
                <Dialog open title="Plain">
                    <p>Body</p>
                </Dialog>,
            );
            await settle();
            expect(byTestId('dialog-close')?.querySelector('svg')).not.toBeNull();
            plain.unmount();
            await settle();

            render(
                <Dialog open title="Custom" closeIcon={<b data-testid="mine">x</b>}>
                    <p>Body</p>
                </Dialog>,
            );
            await settle();
            const replaced = byTestId('dialog-close');
            expect(replaced?.querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(replaced?.querySelector('svg')).toBeNull();
        });

        // Vue's `close-icon` slot falls back to the cross when it renders nothing, so `null` and
        // `false` are "not given", as for every other node prop of the family.
        it.each([null, false])('draws its own cross when `closeIcon` is %s', async (icon) => {
            render(<Dialog open title="Nothing given" closeIcon={icon} />);
            await settle();
            expect(byTestId('dialog-close')?.querySelector('svg')).not.toBeNull();
        });

        it('carries the control-state recipe: a full-strength ring on a background gap', async () => {
            render(
                <Dialog open title="Recipe">
                    <p>Body</p>
                </Dialog>,
            );
            await settle();
            const classes = [...(byTestId('dialog-close')?.classList ?? [])];
            expect(classes).toContain('focus-visible:ring-2');
            expect(classes).toContain('focus-visible:ring-ring');
            expect(classes).toContain('focus-visible:ring-offset-2');
            expect(classes).toContain('focus-visible:ring-offset-background');
            expect(classes.some((token) => /ring-ring\/\d/.test(token))).toBe(false);
        });

        // CLAUDE.md, "Focus": the gap costs 4px of room and a clipping ancestor takes it away,
        // so a family that puts a focusable control inside anything scrollable owes the same 4px
        // the scrolling tab list pays. The body is `overflow-y-auto`, and a scrolling axis makes
        // the other clip too (measured on the Vue playground; `docs/design/README.md`).
        it('pays the focus ring the 4px its scrolling body clips, and moves nothing', async () => {
            render(
                <Dialog open title="Scrolling">
                    <input data-testid="field" />
                </Dialog>,
            );
            await settle();
            const body = byTestId('field')!.parentElement!;
            const classes = [...body.classList];
            expect(classes).toContain('overflow-y-auto');
            expect(classes).toContain('p-1');
            expect(classes).toContain('-m-1');
        });
    });

    describe('colour', () => {
        it('names roles for the panel, and keeps the scrim a recorded fixed swatch', async () => {
            render(
                <Dialog open title="Colour" footer={<button type="button">Save</button>}>
                    <p>Body</p>
                </Dialog>,
            );
            await settle();

            const panel = content();
            expect([...panel.classList]).toEqual(
                expect.arrayContaining(['bg-popover', 'text-popover-foreground']),
            );
            const scrim = byTestId('dialog-overlay')!;
            expect([...scrim.classList]).toContain('bg-black/40');

            // Everything else the dialog draws is a role: no ramp rung and no fixed hue
            // outside the scrim. The close button is inside this check, `Button` recipe and
            // glyph included.
            const full = document.body.innerHTML;
            const rest = full.replace(scrim.outerHTML, '');
            // A `replace` that matches nothing is a silent no-op, so say it removed something.
            expect(rest.length).toBeLessThan(full.length);
            expect(rest).not.toContain('bg-black');
            expect(rest).not.toMatch(
                /\b(?:bg|text|ring|border)-(?:white|black|gray|slate|zinc|teal|emerald)/,
            );

            // No `dark:` restatement. The close button is `Button`, which owns its own `dark:`
            // variants, so it is held to a bare `Button` of the same variant and size rather
            // than excluded: whatever the dialog adds on top must carry none.
            const darkOf = (el: Element): string[] =>
                [...el.classList].filter((t) => t.includes('dark:'));
            const close = byTestId('dialog-close')!;
            const bare = render(<Button variant="ghost" size="icon-sm" data-testid="bare" />);
            const baseline = darkOf(bare.getByTestId('bare'));
            bare.unmount();
            expect(baseline.length).toBeGreaterThan(0);
            for (const token of darkOf(close)) {
                expect(baseline, `close button: ${token}`).toContain(token);
            }
            const panelEls = [panel, ...panel.querySelectorAll('*')].filter(
                (el) => el !== close && !close.contains(el),
            );
            for (const el of panelEls) {
                expect(darkOf(el), el.tagName).toEqual([]);
            }
            // The default glyph is not a Button recipe: nothing in it may carry a `dark:`.
            for (const el of close.querySelectorAll('*')) {
                expect(darkOf(el), el.tagName).toEqual([]);
            }
        });
    });

    describe('the accessible name', () => {
        const titleWarnings = (spy: ReturnType<typeof consoleSpies>) =>
            spy.warn.mock.calls.filter((args) => String(args[0]).includes('requires a title'));

        it('takes it from the title prop', async () => {
            render(<Dialog open title="Job summary" />);
            await settle();
            const labelledBy = content().getAttribute('aria-labelledby')!;
            expect(document.getElementById(labelledBy)?.textContent).toContain('Job summary');
            expect(document.getElementById(labelledBy)?.tagName).toBe('H2');
        });

        it('takes it from a title node, which can hold a glyph', async () => {
            render(
                <Dialog
                    open
                    title={
                        <>
                            <b data-testid="glyph">!</b> Delete the job
                        </>
                    }
                />,
            );
            await settle();
            const named = document.getElementById(content().getAttribute('aria-labelledby')!);
            expect(named?.querySelector('[data-testid="glyph"]')).not.toBeNull();
            expect(named?.textContent).toContain('Delete the job');
        });

        it('takes it from an aria-label attribute, without any warning', async () => {
            const spy = consoleSpies();
            render(<Dialog open aria-label="Quick view" />);
            await settle();
            const named = document.getElementById(content().getAttribute('aria-labelledby')!);
            expect(named?.textContent).toBe('Quick view');
            expect(named?.classList.contains('sr-only')).toBe(true);
            expect(titleWarnings(spy)).toHaveLength(0);
            expect(spy.all()).toEqual([]);
        });

        // The warning waits a grace period and looks again, so a title that arrives after the
        // dialog opens (loaded from an API) does not provoke a false alarm.
        const GRACE = 1500;
        const fake = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

        it('warns once when none of the three resolves', async () => {
            fake();
            const spy = consoleSpies();
            render(
                <Dialog open>
                    <p>Body</p>
                </Dialog>,
            );
            await advance(GRACE);
            expect(titleWarnings(spy)).toHaveLength(1);
            expect(String(titleWarnings(spy)[0]?.[0])).toContain('aria-label');
            await advance(GRACE * 3);
            expect(titleWarnings(spy)).toHaveLength(1);
        });

        it('does not warn about a title that arrives after the dialog opened', async () => {
            fake();
            const spy = consoleSpies();
            const { rerender } = render(<Dialog open />);
            await advance(100);
            rerender(<Dialog open title="Loaded later" />);
            await advance(GRACE * 2);
            expect(titleWarnings(spy)).toHaveLength(0);
        });

        it('does not warn when it closes before the grace is up', async () => {
            fake();
            const spy = consoleSpies();
            const { rerender } = render(<Dialog open={false} />);
            rerender(<Dialog open />);
            rerender(<Dialog open={false} />);
            await advance(GRACE * 2);
            expect(titleWarnings(spy)).toHaveLength(0);
        });

        it('warns when it opens without a name, not while closed', async () => {
            fake();
            const spy = consoleSpies();
            const { rerender } = render(<Dialog open={false} />);
            await advance(GRACE * 2);
            expect(titleWarnings(spy)).toHaveLength(0);
            rerender(<Dialog open />);
            await advance(GRACE);
            expect(titleWarnings(spy)).toHaveLength(1);
        });

        it('does not warn when it is unmounted before the grace is up', async () => {
            fake();
            const spy = consoleSpies();
            const { unmount } = render(<Dialog open />);
            unmount();
            await advance(GRACE * 2);
            expect(titleWarnings(spy)).toHaveLength(0);
        });

        it('stays silent about the name in production', async () => {
            fake();
            vi.stubEnv('NODE_ENV', 'production');
            const spy = consoleSpies();
            render(<Dialog open />);
            await advance(GRACE * 2);
            expect(titleWarnings(spy)).toHaveLength(0);
        });

        it('lets the title prop win over an aria-label passed with it', async () => {
            render(<Dialog open title="The title" aria-label="The label" />);
            await settle();
            const named = document.getElementById(content().getAttribute('aria-labelledby')!);
            expect(named?.textContent).toContain('The title');
            expect(document.body.textContent).not.toContain('The label');
        });

        // `label` and `described` are the surface's props, which the dialog sets itself. In Vue a
        // `label` attribute on a `Dialog` is absorbed and overridden; here the two are not in the
        // dialog's props at all, and a value that arrives anyway names nothing.
        it('ignores a `label` passed to it: aria-label names a dialog with no heading', async () => {
            const props = { label: 'Not a name' } as unknown as DialogProps;
            render(<Dialog open {...props} />);
            await settle();
            expect(content().hasAttribute('aria-labelledby')).toBe(false);
            expect(document.body.textContent).not.toContain('Not a name');
            expect(content().hasAttribute('label')).toBe(false);
            expectTypeOf<DialogProps>().not.toHaveProperty('label');
            expectTypeOf<DialogProps>().not.toHaveProperty('described');
        });
    });

    describe('the confirm-dialog needs', () => {
        it('keeps a consumer role="alertdialog" over the engine’s own role', async () => {
            render(<Dialog open title="Delete the job?" role="alertdialog" />);
            await settle();
            expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
            expect(document.querySelector('[role="dialog"]')).toBeNull();
        });

        it('still closes on a press outside with hideClose, so a confirm pairs it with persistent', async () => {
            const outside = document.createElement('div');
            document.body.appendChild(outside);
            const onOpenChange = vi.fn();
            const first = render(
                <Dialog open title="Delete the job?" hideClose onOpenChange={onOpenChange} />,
            );
            await settle();
            outsidePress(outside);
            await settle();
            expect(onOpenChange.mock.calls).toEqual([[false]]);
            first.unmount();

            const held = vi.fn();
            render(
                <Dialog open title="Delete the job?" hideClose persistent onOpenChange={held} />,
            );
            await settle();
            outsidePress(outside);
            pressEscape();
            await settle();
            expect(held).not.toHaveBeenCalled();
        });

        it('draws no close button with hideClose, and Escape still closes', async () => {
            const onOpenChange = vi.fn();
            render(<Dialog open title="Delete the job?" hideClose onOpenChange={onOpenChange} />);
            await settle();
            expect(byTestId('dialog-close')).toBeNull();
            pressEscape();
            await settle();
            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });
    });

    describe('aria-describedby', () => {
        // In Vue this costs reka's "Missing `Description`" warning. Radix generates no id of its
        // own and warns about nothing, so the React dialog keeps the value and stays silent.
        it('keeps a consumer’s own aria-describedby when there is no description, and logs nothing', async () => {
            const spies = consoleSpies();
            const note = document.createElement('p');
            note.id = 'my-note';
            document.body.appendChild(note);
            render(<Dialog open title="Own" aria-describedby="my-note" />);
            await settle();
            expect(content().getAttribute('aria-describedby')).toBe('my-note');
            expect(spies.all()).toEqual([]);
        });

        // The Vue dialog merges a consumer's attribute after the engine's, so a consumer's value
        // replaces the link to the description rather than joining it. The engine here would join
        // the two, so the dialog draws its description unlinked when the consumer names its own.
        it('lets a consumer’s own aria-describedby replace the link to the description', async () => {
            render(
                <Dialog open title="Own" description="Drawn, not linked" aria-describedby="mine" />,
            );
            await settle();
            expect(content().getAttribute('aria-describedby')).toBe('mine');
            const drawn = [...content().querySelectorAll('.sr-only')].find(
                (el) => el.textContent === 'Drawn, not linked',
            );
            expect(drawn).toBeDefined();
        });

        it('wires a description that appears after the first render', async () => {
            const { rerender } = render(<Dialog open title="Late" />);
            await settle();
            expect(content().hasAttribute('aria-describedby')).toBe(false);
            rerender(<Dialog open title="Late" description="Added later" />);
            await settle();
            const id = content().getAttribute('aria-describedby');
            expect(id ? document.getElementById(id)?.textContent : null).toContain('Added later');
        });
    });

    it('exports the toast host attribute for the toast to import', () => {
        expect(TOAST_HOST_ATTRIBUTE).toBe('data-toast-host');
    });

    describe('outside interaction', () => {
        it('closes on a press outside', async () => {
            const outside = document.createElement('div');
            document.body.appendChild(outside);
            const onOpenChange = vi.fn();
            render(
                <Dialog open title="Outside" onOpenChange={onOpenChange}>
                    <p>Body</p>
                </Dialog>,
            );
            await settle();

            outsidePress(outside);
            await settle();

            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('closes on a press on its own scrim', async () => {
            const onOpenChange = vi.fn();
            render(
                <Dialog open title="Scrim" onOpenChange={onOpenChange}>
                    <p>Body</p>
                </Dialog>,
            );
            await settle();

            outsidePress(byTestId('dialog-overlay')!);
            await settle();

            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });

        // The difference from the Vue dialog, pinned so Task 9 can record it: reka dismisses on
        // the pointer going down; the engine here waits for the click that completes the press.
        it('does not close on the pointer going down alone: the click completes the press', async () => {
            const outside = document.createElement('div');
            document.body.appendChild(outside);
            const onOpenChange = vi.fn();
            render(<Dialog open title="Outside" onOpenChange={onOpenChange} />);
            await settle();

            fireEvent.pointerDown(outside, { button: 0, pointerType: 'mouse' });
            await settle();
            expect(onOpenChange).not.toHaveBeenCalled();

            fireEvent.click(outside, { button: 0 });
            await settle();
            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });

        // Review Focus 3.
        it('stays open when the press lands inside a toast host', async () => {
            const host = document.createElement('div');
            host.setAttribute(TOAST_HOST_ATTRIBUTE, '');
            const close = document.createElement('button');
            host.appendChild(close);
            document.body.appendChild(host);
            const onOpenChange = vi.fn();
            render(
                <Dialog open title="With a toast" onOpenChange={onOpenChange}>
                    <p>Body</p>
                </Dialog>,
            );
            await settle();

            outsidePress(close);
            await settle();

            expect(onOpenChange).not.toHaveBeenCalled();
            expect(document.body.textContent).toContain('Body');
        });

        describe('persistent', () => {
            it('closes on Escape without it', async () => {
                const onOpenChange = vi.fn();
                render(<Dialog open title="Normal" onOpenChange={onOpenChange} />);
                await settle();

                pressEscape();
                await settle();

                expect(onOpenChange.mock.calls).toEqual([[false]]);
            });

            it('stays open on a press outside and on Escape', async () => {
                const outside = document.createElement('div');
                document.body.appendChild(outside);
                const onOpenChange = vi.fn();
                render(<Dialog open title="Stays" persistent onOpenChange={onOpenChange} />);
                await settle();

                outsidePress(outside);
                pressEscape();
                await settle();

                expect(onOpenChange).not.toHaveBeenCalled();
            });

            it('still closes with the X', async () => {
                const onOpenChange = vi.fn();
                render(<Dialog open title="Stays" persistent onOpenChange={onOpenChange} />);
                await settle();

                fireEvent.click(byTestId('dialog-close')!);
                await settle();

                expect(onOpenChange.mock.calls).toEqual([[false]]);
            });
        });
    });

    describe('handlers', () => {
        it('runs a consumer onEscapeKeyDown first, and its own dismissal rule after it', async () => {
            const order: string[] = [];
            const onOpenChange = vi.fn();
            render(
                <Dialog
                    open
                    title="Order"
                    persistent
                    onOpenChange={onOpenChange}
                    onEscapeKeyDown={(event) => {
                        // The dialog's own `persistent` rule has not run yet.
                        order.push(`consumer:${event.defaultPrevented}`);
                    }}
                />,
            );
            await settle();
            pressEscape();
            await settle();
            expect(order).toEqual(['consumer:false']);
            // And it did run after: the persistent dialog is still open.
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('runs a consumer onInteractOutside first, and its own toast-host rule after it', async () => {
            const host = document.createElement('div');
            host.setAttribute(TOAST_HOST_ATTRIBUTE, '');
            document.body.appendChild(host);
            const seen: boolean[] = [];
            const onOpenChange = vi.fn();
            render(
                <Dialog
                    open
                    title="Order"
                    onOpenChange={onOpenChange}
                    onInteractOutside={(event) => seen.push(event.defaultPrevented)}
                />,
            );
            await settle();
            outsidePress(host);
            await settle();
            expect(seen).toEqual([false]);
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('lets a consumer handler that prevents the default veto the engine’s dismissal', async () => {
            const outside = document.createElement('div');
            document.body.appendChild(outside);
            const onOpenChange = vi.fn();
            render(
                <Dialog
                    open
                    title="Veto"
                    onOpenChange={onOpenChange}
                    onEscapeKeyDown={(event) => event.preventDefault()}
                    onInteractOutside={(event) => event.preventDefault()}
                />,
            );
            await settle();
            pressEscape();
            outsidePress(outside);
            await settle();
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('lets a consumer onCloseAutoFocus that prevents the default keep the focus where it puts it', async () => {
            const opener = document.createElement('button');
            const elsewhere = document.createElement('button');
            document.body.append(opener, elsewhere);
            opener.focus();
            function Host() {
                const [open, setOpen] = useState(true);
                return (
                    <Dialog
                        open={open}
                        onOpenChange={setOpen}
                        title="Focus"
                        onCloseAutoFocus={(event) => {
                            event.preventDefault();
                            elsewhere.focus();
                        }}
                    />
                );
            }
            render(<Host />);
            await settle();
            pressEscape();
            await settle();
            expect(document.activeElement).toBe(elsewhere);
        });
    });

    describe('state the engine writes', () => {
        // An optional prop is written `prop={cond ? value : undefined}` in React, and a key whose
        // value is `undefined` still overrides in a spread. Each of these names is one the engine
        // writes itself, so an `undefined` must leave the engine's value standing.
        describe('a consumer prop passed as undefined', () => {
            it.each([
                ['Dialog', () => <Dialog open title="Named" role={undefined} />],
                ['DialogSurface', () => <DialogSurface open label="Named" role={undefined} />],
            ] as const)('keeps role="dialog" on %s', async (_, view) => {
                render(view());
                await settle();
                expect(document.querySelector('[role="dialog"]')).not.toBeNull();
            });

            it.each([
                ['Dialog', () => <Dialog open title="Named" id={undefined} />],
                ['DialogSurface', () => <DialogSurface open label="Named" id={undefined} />],
            ] as const)('keeps the engine’s id on %s', async (_, view) => {
                render(view());
                await settle();
                expect(content().id).not.toBe('');
                expect(document.getElementById(content().id)).toBe(content());
            });

            it.each([
                ['Dialog', () => <Dialog open title="Named" aria-labelledby={undefined} />],
                [
                    'DialogSurface',
                    () => <DialogSurface open label="Named" aria-labelledby={undefined} />,
                ],
            ] as const)('keeps the title link on %s', async (_, view) => {
                render(view());
                await settle();
                const id = content().getAttribute('aria-labelledby');
                expect(id ? document.getElementById(id)?.textContent : null).toBe('Named');
            });

            it('keeps the description linked on Dialog', async () => {
                render(
                    <Dialog open title="Named" description="About" aria-describedby={undefined} />,
                );
                await settle();
                const id = content().getAttribute('aria-describedby');
                expect(id ? document.getElementById(id)?.textContent : null).toBe('About');
            });

            it('keeps the description linked on DialogSurface', async () => {
                render(
                    <DialogSurface open label="Named" aria-describedby={undefined}>
                        <DialogPrimitive.Description>About</DialogPrimitive.Description>
                    </DialogSurface>,
                );
                await settle();
                const id = content().getAttribute('aria-describedby');
                expect(id ? document.getElementById(id)?.textContent : null).toBe('About');
            });

            it('still lets a real role="alertdialog" replace the role', async () => {
                render(<Dialog open title="Named" role="alertdialog" />);
                await settle();
                expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
                expect(document.querySelector('[role="dialog"]')).toBeNull();
            });
        });

        it('does not let a consumer overwrite the content’s data-state', async () => {
            render(<Dialog open title="State" data-state="closed" />);
            await settle();
            expect(content().getAttribute('data-state')).toBe('open');
        });

        it('takes a consumer className over its own width and padding, not beside them', async () => {
            render(<Dialog open title="Class" className="max-w-sm p-2" />);
            await settle();
            expect(tokens()).toContain('max-w-sm');
            expect(tokens()).toContain('p-2');
            expect(tokens()).not.toContain('max-w-2xl');
            expect(tokens()).not.toContain('p-6');
            // `className` reaches the panel only; the overlay takes none.
            expect(byTestId('dialog-overlay')?.className).not.toContain('max-w-sm');
        });

        it('puts a data-* attribute on the content element and not on the scrim', async () => {
            render(<Dialog open title="Data" data-job="W-1042" />);
            await settle();
            expect(content().getAttribute('data-job')).toBe('W-1042');
            expect(byTestId('dialog-overlay')?.hasAttribute('data-job')).toBe(false);
        });
    });

    // Review Focus 3: the dialog has no trigger of its own, so the opener is whatever the caller
    // has. The engine hands the focus back to its own trigger part and to nothing else; the
    // dialog returns it to whatever held it when the dialog opened.
    describe('focus return', () => {
        function Opened({ close }: { close: 'escape' | 'x' | 'outside' }) {
            const [open, setOpen] = useState(false);
            return (
                <div>
                    <button type="button" data-testid="opener" onClick={() => setOpen(true)}>
                        Open
                    </button>
                    <button type="button" data-testid="outside">
                        Outside
                    </button>
                    <Dialog open={open} onOpenChange={setOpen} title={`Closed by ${close}`}>
                        <input data-testid="field" />
                    </Dialog>
                </div>
            );
        }

        it.each(['escape', 'x', 'outside'] as const)(
            'returns the focus to the element that opened it, closed by %s',
            async (close) => {
                render(<Opened close={close} />);
                const opener = byTestId('opener')!;
                opener.focus();
                fireEvent.click(opener);
                await settle();
                // Focus went in: the engine puts it on the first focusable element, the X.
                expect(document.activeElement).toBe(byTestId('dialog-close'));

                if (close === 'escape') pressEscape();
                if (close === 'x') fireEvent.click(byTestId('dialog-close')!);
                if (close === 'outside') outsidePress(byTestId('outside')!);
                await settle();

                expect(document.querySelector('[role="dialog"]')).toBeNull();
                expect(document.activeElement).toBe(opener);
            },
        );
    });

    // Two dialogs open at once, the second opened from a button inside the first: a confirm on
    // top of an edit form. Two things can go wrong, and they are different: Escape reaching both
    // layers, and the focus being handed to the wrong opener on the way out.
    it('closes only the innermost dialog on Escape, and returns focus to its own trigger', async () => {
        function Host() {
            const [outer, setOuter] = useState(false);
            const [inner, setInner] = useState(false);
            return (
                <div>
                    <button
                        type="button"
                        data-testid="outer-trigger"
                        onClick={() => setOuter(true)}
                    >
                        Open outer
                    </button>
                    <Dialog open={outer} onOpenChange={setOuter} title="Outer" data-testid="outer">
                        <button
                            type="button"
                            data-testid="inner-trigger"
                            onClick={() => setInner(true)}
                        >
                            Open inner
                        </button>
                        <Dialog
                            open={inner}
                            onOpenChange={setInner}
                            title="Inner"
                            data-testid="inner"
                        >
                            Inner body
                        </Dialog>
                    </Dialog>
                </div>
            );
        }
        render(<Host />);

        const outerTrigger = byTestId('outer-trigger')!;
        outerTrigger.focus();
        fireEvent.click(outerTrigger);
        await settle();
        expect(byTestId('outer')).not.toBeNull();

        const innerTrigger = byTestId('inner-trigger')!;
        innerTrigger.focus();
        fireEvent.click(innerTrigger);
        await settle();
        expect(byTestId('inner')).not.toBeNull();
        expect(byTestId('outer')).not.toBeNull();

        // Escape once: the inner one goes, the outer one stays, and the focus goes back to the
        // button that opened the inner one — not to the outer dialog's own opener.
        pressEscape();
        await settle();
        expect(byTestId('inner')).toBeNull();
        expect(byTestId('outer')).not.toBeNull();
        expect(document.activeElement).toBe(innerTrigger);
        expect(document.activeElement).not.toBe(outerTrigger);

        // Escape again: now the outer one goes, and the focus returns to its own opener.
        pressEscape();
        await settle();
        expect(byTestId('outer')).toBeNull();
        expect(document.activeElement).toBe(outerTrigger);
    });
});

describe('DialogSurface', () => {
    function Titled(props: Partial<Parameters<typeof DialogSurface>[0]>) {
        return (
            <DialogSurface open {...props}>
                <DialogPrimitive.Title>Named</DialogPrimitive.Title>
                <p data-testid="slot-child">Hi</p>
            </DialogSurface>
        );
    }

    it('is published from the package barrel, and is the component the dialog composes', () => {
        expect(PublishedSurface).toBe(DialogSurface);
    });

    it('draws the panel and the scrim, and nothing else', async () => {
        render(<Titled />);
        await settle();
        expect(byTestId('dialog-overlay')).not.toBeNull();
        const classes = tokens();
        expect(classes.filter((c) => /^(p|px|py|pt|pb|pl|pr)-/.test(c))).toEqual([]);
        expect(classes).not.toContain('grid');
        expect(classes.filter((c) => /^(gap|grid-rows)/.test(c))).toEqual([]);
        expect(byTestId('slot-child')?.parentElement).toBe(content());
    });

    it('draws the scrim as exactly its own classes, on the layer of the panel', async () => {
        render(<Titled />);
        await settle();
        const scrim = byTestId('dialog-overlay')!;
        expect([...scrim.classList].sort()).toEqual(
            ['fixed', 'inset-0', 'z-50', 'bg-black/40', 'backdrop-blur-sm'].sort(),
        );
        expect(tokens()).toContain('z-50');
    });

    it('is portalled to the body', async () => {
        const { container } = render(<Titled />);
        await settle();
        expect(container.contains(content())).toBe(false);
        expect(content().closest('body')).toBe(document.body);
    });

    it('names itself from `label` as a visually hidden title', async () => {
        render(
            <DialogSurface open label="Search">
                <p>Body</p>
            </DialogSurface>,
        );
        await settle();
        const labelledby = content().getAttribute('aria-labelledby');
        const title = labelledby ? document.getElementById(labelledby) : null;
        expect(title?.textContent).toBe('Search');
        expect(title?.classList.contains('sr-only')).toBe(true);
    });

    it('keeps a persistent surface open against Escape and a press outside', async () => {
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        const onOpenChange = vi.fn();
        render(<DialogSurface open label="Stays" persistent onOpenChange={onOpenChange} />);
        await settle();
        outsidePress(outside);
        pressEscape();
        await settle();
        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('closes on Escape when not persistent', async () => {
        const onOpenChange = vi.fn();
        render(<DialogSurface open label="Goes" onOpenChange={onOpenChange} />);
        await settle();
        pressEscape();
        await settle();
        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });

    // The positive control for the two cases around it: a press outside, driven the way the
    // `Dialog` cases drive it, does close a plain surface. Without it a surface that never
    // listened would pass both the persistent case and the toast-host case.
    it('closes on a press outside when not persistent', async () => {
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        const onOpenChange = vi.fn();
        render(<DialogSurface open label="Goes" onOpenChange={onOpenChange} />);
        await settle();
        outsidePress(outside);
        await settle();
        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });

    it('does not close when the press lands inside the toast host', async () => {
        const host = document.createElement('div');
        host.setAttribute(TOAST_HOST_ATTRIBUTE, '');
        const close = document.createElement('button');
        host.appendChild(close);
        document.body.appendChild(host);
        const onOpenChange = vi.fn();
        render(<DialogSurface open label="With a toast" onOpenChange={onOpenChange} />);
        await settle();
        outsidePress(close);
        await settle();
        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('lets a caller class win over the surface width', async () => {
        render(<DialogSurface open label="Narrow" className="max-w-sm" />);
        await settle();
        expect(tokens()).toContain('max-w-sm');
        expect(tokens()).not.toContain('max-w-2xl');
    });

    it('links a description drawn in it by default, and logs nothing', async () => {
        const spies = consoleSpies();
        render(
            <DialogSurface open label="Described">
                <DialogPrimitive.Description>About</DialogPrimitive.Description>
            </DialogSurface>,
        );
        await settle();
        const id = content().getAttribute('aria-describedby');
        expect(id ? document.getElementById(id)?.textContent : null).toBe('About');
        expect(spies.all()).toEqual([]);
    });

    // The Vue surface keeps reka's generated id by default and reka warns when nothing carries
    // it; `described={false}` clears both. The engine here generates no id and warns about
    // nothing, so a surface with no description has no aria-describedby whichever it passes.
    it.each([true, false])(
        'draws no aria-describedby and logs nothing with no description (described=%s)',
        async (described) => {
            const spies = consoleSpies();
            render(<DialogSurface open label="Bare" described={described} />);
            await settle();
            expect(content().hasAttribute('aria-describedby')).toBe(false);
            expect(spies.all()).toEqual([]);
        },
    );

    // The one path where the two conditions meet: `described` is false and the caller has an
    // `aria-describedby` of its own, which is kept.
    it('keeps a caller’s own aria-describedby even when `described` is false', async () => {
        render(
            <DialogSurface open label="Mine" described={false} aria-describedby="caller-note" />,
        );
        await settle();
        expect(content().getAttribute('aria-describedby')).toBe('caller-note');
    });

    it('keeps a consumer role="alertdialog" over the engine’s own role', async () => {
        render(<DialogSurface open label="Alert" described={false} role="alertdialog" />);
        await settle();
        expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('does not let a consumer overwrite the content’s data-state', async () => {
        render(<DialogSurface open label="State" data-state="closed" />);
        await settle();
        expect(content().getAttribute('data-state')).toBe('open');
    });

    // The engine's focus scope writes `tabindex="-1"` on the panel so that it can take the focus
    // without becoming a stop in the tab sequence; a consumer's must not make it one.
    it('does not let a consumer overwrite the tabindex the engine gives the panel', async () => {
        render(<DialogSurface open label="Tab" tabIndex={0} />);
        await settle();
        expect(content().getAttribute('tabindex')).toBe('-1');
    });

    it('returns the focus to the element that held it when it opened', async () => {
        function Host() {
            const [open, setOpen] = useState(false);
            return (
                <>
                    <button type="button" data-testid="opener" onClick={() => setOpen(true)}>
                        Open
                    </button>
                    <DialogSurface open={open} onOpenChange={setOpen} label="Surface">
                        <button type="button" onClick={() => setOpen(false)}>
                            Close
                        </button>
                    </DialogSurface>
                </>
            );
        }
        render(<Host />);
        const opener = byTestId('opener')!;
        opener.focus();
        fireEvent.click(opener);
        await settle();
        expect(content().contains(document.activeElement)).toBe(true);
        pressEscape();
        await settle();
        expect(document.activeElement).toBe(opener);
    });
});

describe('the dialog size scale', () => {
    const steps = Object.keys(DIALOG_SIZES) as DialogSize[];

    it('draws the dialog at its documented width when no size is given', async () => {
        render(<Dialog open title="Default width" />);
        await settle();
        expect(tokens()).toContain(DIALOG_SIZES[DEFAULT_DIALOG_SIZE]);
        // The literal is the point: the default is the width the dialog shipped with, and a
        // consumer who never heard of `size` must not see their dialogs change.
        expect(DEFAULT_DIALOG_SIZE).toBe('lg');
        expect(tokens()).toContain('max-w-2xl');
    });

    it.each(steps)('draws the %s step on the dialog and on the surface', async (size) => {
        const others = steps.filter((s) => s !== size).map((s) => DIALOG_SIZES[s]);
        const dialog = render(<Dialog open title="Sized" size={size} />);
        await settle();
        expect(tokens()).toContain(DIALOG_SIZES[size]);
        for (const other of others) {
            expect(tokens()).not.toContain(other);
        }
        dialog.unmount();
        document.body.innerHTML = '';

        render(<DialogSurface open label="Sized" size={size} />);
        await settle();
        expect(tokens()).toContain(DIALOG_SIZES[size]);
        for (const other of others) {
            expect(tokens()).not.toContain(other);
        }
    });

    // The split's compatibility promise, in one place. `Dialog` contributes its structure through
    // the surface's `className`, so an edit on either side of that seam moves this set.
    it('draws the default dialog’s content element as exactly this set of classes', async () => {
        render(<Dialog open title="Whole set" />);
        await settle();
        const expected = [
            ...CENTRED_SURFACE,
            'grid',
            'gap-4',
            'p-6',
            'grid-rows-[auto_minmax(0,1fr)_auto]',
        ];
        expect([...tokens()].sort()).toEqual([...expected].sort());
    });

    it('lets a caller class win over a named step', async () => {
        render(<Dialog open title="Wider" size="sm" className="max-w-3xl" />);
        await settle();
        expect(tokens()).toContain('max-w-3xl');
        expect(tokens()).not.toContain('max-w-sm');
    });

    it('sets a width and nothing else: no step moves the height', () => {
        for (const size of steps) {
            // One token, and it is a maximum width: a height or a second utility would fail this.
            expect(DIALOG_SIZES[size]).toMatch(/^max-w-\S+$/);
        }
    });

    it('keeps the full step off the viewport edge: constrained, never bare max-w-full', () => {
        const full = DIALOG_SIZES.full;
        expect(full).not.toBe('max-w-full');
        // A margin is taken off the viewport width; `max-w-[100vw]` and `max-w-full` would not.
        expect(full).toMatch(/^max-w-\[calc\(100vw-[\d.]+rem\)\]$/);
        // And it is the only step that is not one of Tailwind's named widths.
        const unnamed = steps.filter(
            (s) => !/^max-w-(xs|sm|md|lg|xl|[2-7]xl)$/.test(DIALOG_SIZES[s]),
        );
        expect(unnamed).toEqual(['full']);
    });
});

describe('Dialog without a header row', () => {
    const inFlow = (): Element[] =>
        Array.from(content().children).filter((c) => !c.classList.contains('sr-only'));

    it('draws no header row when it has neither a heading nor a close control', async () => {
        render(
            <Dialog open hideClose aria-label="Quiet">
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        expect(inFlow()).toHaveLength(1);
        expect(content().className).toContain('grid-rows-[minmax(0,1fr)_auto]');
        expect(content().className).not.toContain('grid-rows-[auto_');
    });

    it('caps the body when the header is gone', async () => {
        render(
            <Dialog open hideClose aria-label="Quiet">
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        const body = inFlow()[0]!;
        expect(body.classList.contains('min-h-0')).toBe(true);
        expect(body.classList.contains('overflow-y-auto')).toBe(true);
        expect(content().className).toContain('grid-rows-[minmax(0,1fr)_auto]');
    });

    it('keeps the description and the label title out of flow', async () => {
        render(
            <Dialog open hideClose description="About it" aria-label="Quiet">
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        const hidden = Array.from(content().children).filter((c) =>
            c.classList.contains('sr-only'),
        );
        expect(hidden.map((c) => c.textContent).sort()).toEqual(['About it', 'Quiet']);
        // Nothing else is in flow but the body: the header row is not drawn.
        expect(inFlow()).toHaveLength(1);
    });

    it('keeps the three-row template, and the header, when there is a heading', async () => {
        render(
            <Dialog open title="Titled" hideClose>
                <p>Body</p>
            </Dialog>,
        );
        await settle();
        expect(content().className).toContain('grid-rows-[auto_minmax(0,1fr)_auto]');
        expect(inFlow()).toHaveLength(2);
    });
});

describe('DialogSurface: from an edge', () => {
    const mountSurface = async (props: Partial<Parameters<typeof DialogSurface>[0]> = {}) => {
        const view = render(<DialogSurface open label="Edge" described={false} {...props} />);
        await settle();
        return { view, tokens: tokens() };
    };
    const clear = (view: { unmount: () => void }) => {
        view.unmount();
        document.body.innerHTML = '';
    };

    it('stays centred when no edge is given', async () => {
        const { tokens } = await mountSurface();
        expect([...tokens].sort()).toEqual([...CENTRED_SURFACE].sort());
    });

    it.each(['start', 'end'] as const)('pins a %s panel to its edge, full height', async (edge) => {
        const { tokens } = await mountSurface({ edge, size: 'sm' });
        const inset = edge === 'start' ? 'start-0' : 'end-0';
        expect(tokens).toContain('inset-y-0');
        expect(tokens).toContain(inset);
        // No `h-full`: see the resting-height case below.
        expect(tokens).not.toContain('h-full');
        expect(tokens).toContain('max-h-none');
        expect(tokens).not.toContain('max-h-[90vh]');
        expect(tokens).not.toContain('left-1/2');
        expect(tokens).not.toContain('top-1/2');
        expect(tokens).not.toContain('-translate-x-1/2');
        expect(tokens).not.toContain('-translate-y-1/2');
        expect(tokens).toContain(DIALOG_SIZES.sm);
    });

    it.each(['top', 'bottom'] as const)('pins a %s panel full width', async (edge) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { tokens } = await mountSurface({ edge, size: 'sm' });
        expect(tokens).toContain('inset-x-0');
        expect(tokens).toContain(`${edge}-0`);
        expect(tokens).toContain('w-full');
        expect(tokens).not.toContain('w-[95vw]');
        expect(tokens.filter((t) => t.startsWith('max-w-'))).toEqual([]);
        expect(tokens).not.toContain('left-1/2');
        expect(tokens).not.toContain('-translate-x-1/2');
        expect(tokens).toContain('max-h-[90vh]');
        expect(tokens).toContain(edge === 'top' ? 'rounded-t-none' : 'rounded-b-none');
        expect(tokens).toContain('mx-auto');
    });

    it('lets a caller class win over the edge geometry', async () => {
        const { tokens } = await mountSurface({ edge: 'end', className: 'inset-y-4 w-[40vw]' });
        expect(tokens).toContain('inset-y-4');
        expect(tokens).not.toContain('inset-y-0');
        expect(tokens).toContain('w-[40vw]');
        expect(tokens).not.toContain('w-[95vw]');
    });

    it('animates with a transform and never with opacity', async () => {
        for (const edge of Object.keys(DIALOG_EDGES) as DialogEdge[]) {
            const { view, tokens } = await mountSurface({ edge });
            expect(tokens.filter((t) => /opacity/.test(t))).toEqual([]);
            expect(tokens).toContain('transition-transform');
            expect(tokens.some((t) => /translate/.test(t))).toBe(true);
            clear(view);
        }
    });

    it.each([
        ['start', 'start-0', ['starting:-translate-x-full', 'rtl:starting:translate-x-full']],
        ['end', 'end-0', ['starting:translate-x-full', 'rtl:starting:-translate-x-full']],
        ['top', 'top-0', ['starting:-translate-y-full']],
        ['bottom', 'bottom-0', ['starting:translate-y-full']],
    ] as const)('pins the %s edge’s inset and entry offsets exactly', (edge, inset, offsets) => {
        const set = DIALOG_EDGES[edge].split(/\s+/);
        expect(set.filter((t) => /(^|:)-?translate-/.test(t)).sort()).toEqual([...offsets].sort());
        expect(set).toContain(inset);
        expect(set.filter((t) => /(^|:)(left|right)-/.test(t))).toEqual([]);
    });

    it.each(['start', 'end'] as const)(
        'fills a %s panel’s axis with insets, not a height',
        async (edge) => {
            const { tokens } = await mountSurface({ edge });
            expect(tokens).toContain('inset-y-0');
            expect(tokens).toContain('max-h-none');
            expect(tokens.filter((t) => /^(h|min-h)-/.test(t))).toEqual([]);
        },
    );

    it('lets a capped top or bottom sheet centre', async () => {
        for (const edge of ['top', 'bottom'] as const) {
            const { view, tokens } = await mountSurface({ edge, className: 'max-w-md' });
            expect(tokens).toContain('max-w-md');
            expect(tokens).toContain('mx-auto');
            expect(tokens).toContain('inset-x-0');
            clear(view);
        }
    });

    it('transitions only an edge panel', async () => {
        const centred = await mountSurface();
        expect(centred.tokens.filter((t) => /transition|duration|ease-/.test(t))).toEqual([]);
        clear(centred.view);
        const edged = await mountSurface({ edge: 'end' });
        for (const t of DIALOG_EDGE_TRANSITION.split(/\s+/)) {
            expect(edged.tokens).toContain(t);
        }
    });

    it('draws an unknown edge as the centred dialog', async () => {
        const { tokens } = await mountSurface({ edge: 'right' as DialogEdge });
        expect([...tokens].sort()).toEqual([...CENTRED_SURFACE].sort());
    });

    it('warns in development when a size is passed with a top or bottom edge', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const sizeWarnings = () =>
            warn.mock.calls.filter((a) => String(a[0]).includes('`size` has no effect'));
        const quiet: Partial<Parameters<typeof DialogSurface>[0]>[] = [
            { edge: 'end', size: 'sm' },
            { edge: 'top' },
            { size: 'sm' },
        ];
        for (const props of quiet) {
            const { view } = await mountSurface(props);
            clear(view);
        }
        expect(sizeWarnings()).toHaveLength(0);
        await mountSurface({ edge: 'bottom', size: 'sm' });
        expect(sizeWarnings()).toHaveLength(1);
    });

    it('stays silent about a size in production', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.stubEnv('NODE_ENV', 'production');
        await mountSurface({ edge: 'top', size: 'sm' });
        expect(warn.mock.calls.filter((a) => String(a[0]).includes('`size`'))).toHaveLength(0);
    });

    it('defaults an asked-for edge to the trailing one, and only sides take a width', () => {
        expect(DEFAULT_DIALOG_EDGE).toBe('end');
        expect(edgeTakesWidth('start')).toBe(true);
        expect(edgeTakesWidth('end')).toBe(true);
        expect(edgeTakesWidth('top')).toBe(false);
        expect(edgeTakesWidth('bottom')).toBe(false);
    });
});

describe('Dialog: from an edge', () => {
    const outsidePressOnNew = (): void => {
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        outsidePress(outside);
    };

    // The Vue suite reads `Dialog.props` at run time; a React component has no such list, so the
    // published prop is held by its type, which `pnpm typecheck` reads.
    it('declares `edge` as a prop of its own', () => {
        expectTypeOf<DialogProps>().toHaveProperty('edge');
        expectTypeOf<DialogProps['edge']>().toEqualTypeOf<DialogEdge | undefined>();
    });

    it('forwards its edge to the surface and keeps its own chrome', async () => {
        render(
            <Dialog
                open
                title="Slide-over"
                edge="end"
                size="sm"
                footer={
                    <button type="button" data-testid="own-button">
                        Save
                    </button>
                }
            >
                <p data-testid="body">Body</p>
            </Dialog>,
        );
        await settle();

        const expected = [
            ...BASE_SURFACE,
            ...DIALOG_EDGES.end.split(/\s+/),
            ...DIALOG_EDGE_TRANSITION.split(/\s+/),
            ...DIALOG_SIZES.sm.split(/\s+/),
            'grid',
            'gap-4',
            'p-6',
            'grid-rows-[auto_minmax(0,1fr)_auto]',
        ];
        expect(tokens()).toContain('end-0');
        expect(tokens()).toContain('max-h-none');
        expect(tokens()).not.toContain('left-1/2');
        expect(tokens()).not.toContain('max-h-[90vh]');
        expect(tokens().filter((t) => !expected.includes(t))).toEqual([]);
        expect(content().querySelector('h2')?.textContent).toBe('Slide-over');
        expect(content().querySelector('[data-testid="dialog-close"]')).not.toBeNull();
        expect(content().querySelector('[data-testid="body"]')).not.toBeNull();
        expect(content().querySelector('[data-testid="dialog-footer"]')).not.toBeNull();
    });

    it('keeps a persistent edge panel open against Escape and a press outside', async () => {
        const onOpenChange = vi.fn();
        render(<Dialog open title="Held" edge="end" persistent onOpenChange={onOpenChange} />);
        await settle();
        // The panel must be an edge panel, or this proves nothing about an edge.
        expect(tokens()).toContain('end-0');
        expect(tokens()).not.toContain('left-1/2');
        outsidePressOnNew();
        pressEscape();
        await settle();
        expect(onOpenChange).not.toHaveBeenCalled();

        fireEvent.click(byTestId('dialog-close')!);
        await settle();
        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });

    it('draws no close control for `hideClose`, and Escape still closes an edge panel', async () => {
        const onOpenChange = vi.fn();
        render(
            <Dialog
                open
                edge="bottom"
                hideClose
                aria-label="Quiet sheet"
                onOpenChange={onOpenChange}
            />,
        );
        await settle();
        expect(tokens()).toContain('bottom-0');
        expect(tokens()).not.toContain('left-1/2');
        expect(content().querySelector('[data-testid="dialog-close"]')).toBeNull();
        pressEscape();
        await settle();
        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });

    it('is a centred dialog when no edge is given', async () => {
        render(<Dialog open title="Centred" />);
        await settle();
        expect([...tokens()].sort()).toEqual(
            [
                ...CENTRED_SURFACE,
                'grid',
                'gap-4',
                'p-6',
                'grid-rows-[auto_minmax(0,1fr)_auto]',
            ].sort(),
        );
    });
});

// The engine logs a warning for a dialog it cannot name or describe in some versions, and React
// logs an error for a render it disapproves of. Every case the Vue parts support renders here
// without a line on the console; the one warning of the family's own (a dialog with no name at
// all, after its grace) is pinned in "the accessible name" above.
describe('console', () => {
    const cases: [string, () => ReactNode][] = [
        ['a titled dialog', () => <Dialog open title="Titled" />],
        ['a described dialog', () => <Dialog open title="Titled" description="About" />],
        ['a dialog named by aria-label', () => <Dialog open aria-label="Named" />],
        ['a title node', () => <Dialog open title={<span>Node</span>} />],
        [
            'a dialog with no header row',
            () => <Dialog open hideClose aria-label="Quiet" description="About" />,
        ],
        [
            'a footer and a replaced cross',
            () => (
                <Dialog
                    open
                    title="Footer"
                    footer={<button type="button">Save</button>}
                    closeIcon={<span>x</span>}
                />
            ),
        ],
        ['an edge panel', () => <Dialog open title="Edge" edge="start" size="sm" />],
        ['an alert dialog', () => <Dialog open title="Alert" role="alertdialog" />],
        ['a consumer aria-describedby', () => <Dialog open title="T" aria-describedby="x" />],
        ['a labelled surface', () => <DialogSurface open label="Surface" />],
        [
            'a surface with described false',
            () => <DialogSurface open label="Surface" described={false} />,
        ],
        [
            'a surface titled from inside',
            () => (
                <DialogSurface open>
                    <DialogPrimitive.Title>Inside</DialogPrimitive.Title>
                </DialogSurface>
            ),
        ],
    ];

    it.each(cases)('logs nothing for %s, open and closed', async (_, view) => {
        const spies = consoleSpies();
        const { unmount } = render(<>{view()}</>);
        await settle();
        expect(document.querySelector('[role="dialog"], [role="alertdialog"]')).not.toBeNull();
        unmount();
        await settle();
        expect(spies.all()).toEqual([]);
    });
});

// ADR 0024: the scrim and the panel are portalled to the end of `body`, and React would hand
// their events to every component above the surface all the same. The surface stops them at
// both, as the Vue surface's teleported content is outside those elements for its listeners too.
describe('DialogSurface, events from inside the portal', () => {
    it('reach no React ancestor outside it, from the panel or from the scrim', async () => {
        const outer = {
            onClick: vi.fn(),
            onKeyDown: vi.fn(),
            onPointerDown: vi.fn(),
            onFocus: vi.fn(),
        };
        render(
            <div {...outer}>
                <DialogSurface open label="Quiet">
                    <button type="button" data-testid="in">
                        in
                    </button>
                </DialogSurface>
            </div>,
        );
        await settle();
        fireEvent.pointerDown(byTestId('in')!, { button: 0, pointerType: 'mouse' });
        fireEvent.click(byTestId('in')!);
        fireEvent.keyDown(byTestId('in')!, { key: 'a' });
        byTestId('in')!.focus();
        fireEvent.pointerDown(byTestId('dialog-overlay')!, { button: 2, pointerType: 'mouse' });
        expect(outer.onClick).not.toHaveBeenCalled();
        expect(outer.onKeyDown).not.toHaveBeenCalled();
        expect(outer.onPointerDown).not.toHaveBeenCalled();
        expect(outer.onFocus).not.toHaveBeenCalled();
    });

    it('still reach a handler given to the surface, and one given to Dialog', async () => {
        for (const Mounted of ['surface', 'dialog'] as const) {
            const onClick = vi.fn();
            const onKeyDown = vi.fn();
            const outer = vi.fn();
            const body = (
                <button type="button" data-testid="in">
                    in
                </button>
            );
            render(
                <div onClick={outer}>
                    {Mounted === 'surface' ? (
                        <DialogSurface open label="Heard" onClick={onClick} onKeyDown={onKeyDown}>
                            {body}
                        </DialogSurface>
                    ) : (
                        <Dialog open title="Heard" onClick={onClick} onKeyDown={onKeyDown}>
                            {body}
                        </Dialog>
                    )}
                </div>,
            );
            await settle();
            fireEvent.click(byTestId('in')!);
            fireEvent.keyDown(byTestId('in')!, { key: 'a' });
            expect(onClick, Mounted).toHaveBeenCalledTimes(1);
            expect(onKeyDown, Mounted).toHaveBeenCalledTimes(1);
            expect(outer, Mounted).not.toHaveBeenCalled();
            cleanup();
            document.body.innerHTML = '';
            document.body.removeAttribute('style');
        }
    });

    it('lets a press outside still close it after a press inside', async () => {
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        const onOpenChange = vi.fn();
        render(
            <DialogSurface open label="Twice" onOpenChange={onOpenChange}>
                <button type="button" data-testid="in">
                    in
                </button>
            </DialogSurface>,
        );
        await settle();
        outsidePress(byTestId('in')!);
        await settle();
        expect(onOpenChange).not.toHaveBeenCalled();
        outsidePress(outside);
        await settle();
        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });
});

// Review Focus 1 of the plan that put the boundary in: a layer inside a layer. Each shell stops
// its events at its own portal, and the engine reads part of its nesting from React bubbling
// through portals, so each of these is driven in a real nested render rather than argued.
describe('a layer inside a Dialog, with every shell stopping its events at its portal', () => {
    interface Nested {
        onDialog: (open: boolean) => void;
        children: ReactNode;
    }

    function InDialog({ onDialog, children }: Nested) {
        const [open, setOpen] = useState(true);
        return (
            <div data-testid="app" onClick={appHeard} onKeyDown={appHeard}>
                <Dialog
                    open={open}
                    title="Edit the job"
                    onOpenChange={(next) => {
                        onDialog(next);
                        setOpen(next);
                    }}
                >
                    <button type="button" data-testid="in-dialog">
                        in the dialog
                    </button>
                    {children}
                </Dialog>
            </div>
        );
    }
    const appHeard = vi.fn();

    afterEach(() => {
        appHeard.mockClear();
        document.body.removeAttribute('style');
    });

    async function key(target: Element | null, name: string): Promise<void> {
        if (target) fireEvent.keyDown(target, { key: name });
        await settle();
    }
    const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
    const focused = () => (document.activeElement as HTMLElement | null)?.dataset.testid;

    const select = (onValueChange = vi.fn()) => (
        <Select onValueChange={onValueChange}>
            <SelectTrigger data-testid="select-trigger" aria-label="Bench">
                <SelectValue placeholder="Bench" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="front" data-testid="front">
                    Front
                </SelectItem>
                <SelectItem value="middle" data-testid="middle">
                    Middle
                </SelectItem>
                <SelectItem value="back" data-testid="back">
                    Back
                </SelectItem>
            </SelectContent>
        </Select>
    );

    const menu = (onPick = vi.fn()) => (
        <MenuRoot>
            <MenuTrigger asChild>
                <button type="button" data-testid="menu-trigger">
                    Actions
                </button>
            </MenuTrigger>
            <MenuContent data-testid="menu">
                <MenuItem data-testid="rename" onSelect={() => onPick('rename')}>
                    Rename
                </MenuItem>
                <MenuItem data-testid="archive" onSelect={() => onPick('archive')}>
                    Archive
                </MenuItem>
                <MenuSub>
                    <MenuSubTrigger data-testid="move">Move to</MenuSubTrigger>
                    <MenuSubContent data-testid="sub">
                        <MenuItem data-testid="bench" onSelect={() => onPick('bench')}>
                            Bench
                        </MenuItem>
                        <MenuItem data-testid="shelf" onSelect={() => onPick('shelf')}>
                            Shelf
                        </MenuItem>
                        <MenuItem data-testid="store" onSelect={() => onPick('store')}>
                            Store
                        </MenuItem>
                    </MenuSubContent>
                </MenuSub>
            </MenuContent>
        </MenuRoot>
    );

    const popover = (
        <PopoverPanel
            trigger={
                <button type="button" data-testid="popover-trigger">
                    Colour
                </button>
            }
            panel={
                <button type="button" data-testid="swatch">
                    Teal
                </button>
            }
        />
    );

    describe('a Select', () => {
        it('closes alone on Escape and hands the focus back to its trigger', async () => {
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{select()}</InDialog>);
            await settle();
            byTestId('select-trigger')!.focus();
            await key(byTestId('select-trigger'), 'Enter');
            expect(byTestId('front')).not.toBeNull();
            await key(document.activeElement, 'Escape');
            expect(byTestId('front')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
            expect(focused()).toBe('select-trigger');
        });

        it('closes alone on a press elsewhere in the dialog, after a press inside it', async () => {
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{select()}</InDialog>);
            await settle();
            byTestId('select-trigger')!.focus();
            await key(byTestId('select-trigger'), 'Enter');
            fireEvent.pointerDown(byTestId('middle')!, { button: 0, pointerType: 'mouse' });
            await settle();
            outsidePress(byTestId('in-dialog')!);
            await settle();
            expect(byTestId('front')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
        });

        it('keeps its typeahead and its arrow keys, and chooses on Enter', async () => {
            const onValueChange = vi.fn();
            render(<InDialog onDialog={vi.fn()}>{select(onValueChange)}</InDialog>);
            await settle();
            byTestId('select-trigger')!.focus();
            await key(byTestId('select-trigger'), 'Enter');
            await key(document.activeElement, 'b');
            expect(focused()).toBe('back');
            await key(document.activeElement, 'ArrowUp');
            expect(focused()).toBe('middle');
            await key(document.activeElement, 'Enter');
            expect(onValueChange.mock.calls).toEqual([['middle']]);
            expect(content()).not.toBeNull();
            expect(appHeard).not.toHaveBeenCalled();
        });
    });

    describe('a Menu', () => {
        async function openMenu(): Promise<void> {
            byTestId('menu-trigger')!.focus();
            await key(byTestId('menu-trigger'), 'Enter');
        }

        it('closes alone on Escape and hands the focus back to its trigger', async () => {
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{menu()}</InDialog>);
            await settle();
            await openMenu();
            expect(byTestId('menu')).not.toBeNull();
            await key(document.activeElement, 'Escape');
            expect(byTestId('menu')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
            expect(focused()).toBe('menu-trigger');
        });

        it('closes alone on a press elsewhere in the dialog, after a press inside it', async () => {
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{menu()}</InDialog>);
            await settle();
            await openMenu();
            fireEvent.pointerDown(byTestId('menu')!, { button: 0, pointerType: 'mouse' });
            await settle();
            expect(byTestId('menu')).not.toBeNull();
            outsidePress(byTestId('in-dialog')!);
            await settle();
            expect(byTestId('menu')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
        });

        it('walks its sub-menu by arrow keys and leaves it on ArrowLeft', async () => {
            render(<InDialog onDialog={vi.fn()}>{menu()}</InDialog>);
            await settle();
            await openMenu();
            expect(focused()).toBe('rename');
            await key(document.activeElement, 'ArrowDown');
            await key(document.activeElement, 'ArrowDown');
            expect(focused()).toBe('move');
            await key(document.activeElement, 'ArrowRight');
            expect(focused()).toBe('bench');
            await key(document.activeElement, 'ArrowDown');
            expect(focused()).toBe('shelf');
            await key(document.activeElement, 'End');
            expect(focused()).toBe('store');
            await key(document.activeElement, 'ArrowLeft');
            expect(byTestId('sub')).toBeNull();
            expect(byTestId('menu')).not.toBeNull();
            expect(focused()).toBe('move');
            expect(appHeard).not.toHaveBeenCalled();
        });

        it('keeps its typeahead in the menu and in the sub-menu', async () => {
            render(<InDialog onDialog={vi.fn()}>{menu()}</InDialog>);
            await settle();
            await openMenu();
            await key(document.activeElement, 'a');
            expect(focused()).toBe('archive');
            await wait(1100);
            await key(document.activeElement, 'm');
            expect(focused()).toBe('move');
            await key(document.activeElement, 'ArrowRight');
            await key(document.activeElement, 's');
            expect(focused()).toBe('shelf');
            await wait(1100);
            await key(document.activeElement, 's');
            expect(focused()).toBe('store');
            await key(document.activeElement, 'ArrowLeft');
            await wait(1100);
            await key(document.activeElement, 'r');
            expect(focused()).toBe('rename');
        });

        it('closes the whole menu, and only the menu, on Escape in its sub-menu', async () => {
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{menu()}</InDialog>);
            await settle();
            await openMenu();
            byTestId('move')!.focus();
            await key(byTestId('move'), 'ArrowRight');
            expect(focused()).toBe('bench');
            await key(document.activeElement, 'Escape');
            // The engine's own rule: Escape in a sub-menu closes the menu it belongs to.
            expect(byTestId('sub')).toBeNull();
            expect(byTestId('menu')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
            expect(focused()).toBe('menu-trigger');
        });

        it('closes alone on a press elsewhere in the dialog, after a press in its sub-menu', async () => {
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{menu()}</InDialog>);
            await settle();
            await openMenu();
            byTestId('move')!.focus();
            await key(byTestId('move'), 'ArrowRight');
            fireEvent.pointerDown(byTestId('sub')!, { button: 0, pointerType: 'mouse' });
            await settle();
            expect(byTestId('sub')).not.toBeNull();
            outsidePress(byTestId('in-dialog')!);
            await settle();
            expect(byTestId('menu')).toBeNull();
            expect(byTestId('sub')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
            expect(appHeard).not.toHaveBeenCalled();
        });

        it('starts a fresh typeahead after a trip into the sub-menu and straight back', async () => {
            render(<InDialog onDialog={vi.fn()}>{menu()}</InDialog>);
            await settle();
            await openMenu();
            // "m" lasts a second in the menu's search; the arrow keys do not end it, the focus
            // leaving the sub-menu does.
            await key(document.activeElement, 'm');
            expect(focused()).toBe('move');
            await key(document.activeElement, 'ArrowRight');
            expect(focused()).toBe('bench');
            await key(document.activeElement, 'ArrowLeft');
            expect(focused()).toBe('move');
            await key(document.activeElement, 'r');
            expect(focused()).toBe('rename');
        });

        it('chooses a sub-menu row by keyboard, closes, and hands the focus back', async () => {
            const onPick = vi.fn();
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{menu(onPick)}</InDialog>);
            await settle();
            await openMenu();
            byTestId('move')!.focus();
            await key(byTestId('move'), 'ArrowRight');
            await key(document.activeElement, 'ArrowDown');
            await key(document.activeElement, 'Enter');
            expect(onPick.mock.calls).toEqual([['shelf']]);
            expect(byTestId('menu')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
            expect(focused()).toBe('menu-trigger');
        });
    });

    describe('a PopoverPanel', () => {
        it('closes alone on Escape and hands the focus back to its trigger', async () => {
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{popover}</InDialog>);
            await settle();
            byTestId('popover-trigger')!.focus();
            fireEvent.click(byTestId('popover-trigger')!);
            await settle();
            byTestId('swatch')!.focus();
            await key(byTestId('swatch'), 'Escape');
            expect(byTestId('swatch')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
            expect(focused()).toBe('popover-trigger');
        });

        it('closes alone on a press elsewhere in the dialog, after a press inside it', async () => {
            const onDialog = vi.fn();
            render(<InDialog onDialog={onDialog}>{popover}</InDialog>);
            await settle();
            fireEvent.click(byTestId('popover-trigger')!);
            await settle();
            outsidePress(byTestId('swatch')!);
            await settle();
            expect(byTestId('swatch')).not.toBeNull();
            outsidePress(byTestId('in-dialog')!);
            await settle();
            expect(byTestId('swatch')).toBeNull();
            expect(content()).not.toBeNull();
            expect(onDialog).not.toHaveBeenCalled();
            // The app around the dialog heard none of it, only the press that opened the panel
            // and the one in the dialog, which are inside the dialog's portal too.
            expect(appHeard).not.toHaveBeenCalled();
        });
    });
});

// A row of a menu that opens a dialog is the ordinary edit-or-delete flow. The surface records the
// element that held the focus as it opens; the menu then closes and takes its row out of the
// document, so the recorded element is gone when the dialog closes and the focus fell to `body`.
// The menu now holds its trigger as a row is chosen, and the surface falls back to it.
describe('a dialog opened from a menu row', () => {
    interface FlowOptions {
        /** The caller's own onCloseAutoFocus. */
        onCloseAutoFocus?: (event: Event) => void;
        /** The row's action also removes the menu, trigger and all. */
        removesMenu?: boolean;
        /** The row's action opens no dialog. */
        opensNothing?: boolean;
        /** The plain button takes itself away as it opens the dialog. */
        plainRemovesItself?: boolean;
    }

    function Flow(options: FlowOptions) {
        const [open, setOpen] = useState(false);
        const [menuShown, setMenuShown] = useState(true);
        const [plainShown, setPlainShown] = useState(true);
        return (
            <div>
                {menuShown && (
                    <MenuRoot>
                        <MenuTrigger data-testid="menu-trigger">Actions</MenuTrigger>
                        <MenuContent>
                            <MenuItem
                                data-testid="row"
                                onSelect={() => {
                                    if (options.removesMenu) setMenuShown(false);
                                    if (!options.opensNothing) setOpen(true);
                                }}
                            >
                                Edit
                            </MenuItem>
                        </MenuContent>
                    </MenuRoot>
                )}
                {plainShown && (
                    <button
                        type="button"
                        data-testid="plain"
                        onClick={() => {
                            if (options.plainRemovesItself) setPlainShown(false);
                            setOpen(true);
                        }}
                    >
                        Plain
                    </button>
                )}
                <button type="button" data-testid="elsewhere">
                    Elsewhere
                </button>
                <Dialog
                    open={open}
                    onOpenChange={setOpen}
                    title="Edit job"
                    onCloseAutoFocus={options.onCloseAutoFocus}
                    data-testid="dialog"
                >
                    Body
                </Dialog>
            </div>
        );
    }

    /** Opens the menu from the keyboard and chooses its row with Enter. */
    async function chooseRow(): Promise<void> {
        const trigger = byTestId('menu-trigger')!;
        trigger.focus();
        fireEvent.keyDown(trigger, { key: 'ArrowDown' });
        await settle();
        expect(document.activeElement).toBe(byTestId('row'));
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
        await settle();
    }

    it('returns the focus to the menu trigger when the row has gone', async () => {
        render(<Flow />);
        await chooseRow();
        expect(byTestId('dialog')).not.toBeNull();
        expect(byTestId('row')).toBeNull();

        pressEscape();
        await settle();
        expect(byTestId('dialog')).toBeNull();
        expect(document.activeElement).toBe(byTestId('menu-trigger'));
    });

    // The menu reads its trigger from the document, so a row in a submenu, whose own trigger goes
    // with the submenu, has to reach the root's.
    it('returns the focus to the root trigger from a row in a submenu', async () => {
        function Nested() {
            const [open, setOpen] = useState(false);
            return (
                <div>
                    <MenuRoot>
                        <MenuTrigger data-testid="menu-trigger">Actions</MenuTrigger>
                        <MenuContent>
                            <MenuSub>
                                <MenuSubTrigger data-testid="more">More</MenuSubTrigger>
                                <MenuSubContent>
                                    <MenuItem data-testid="row" onSelect={() => setOpen(true)}>
                                        Edit
                                    </MenuItem>
                                </MenuSubContent>
                            </MenuSub>
                        </MenuContent>
                    </MenuRoot>
                    <Dialog
                        open={open}
                        onOpenChange={setOpen}
                        title="Edit job"
                        data-testid="dialog"
                    >
                        Body
                    </Dialog>
                </div>
            );
        }
        render(<Nested />);
        const trigger = byTestId('menu-trigger')!;
        trigger.focus();
        fireEvent.keyDown(trigger, { key: 'ArrowDown' });
        await settle();
        expect(document.activeElement).toBe(byTestId('more'));
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        await settle();
        expect(document.activeElement).toBe(byTestId('row'));
        fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
        await settle();
        expect(byTestId('dialog')).not.toBeNull();

        pressEscape();
        await settle();
        expect(document.activeElement).toBe(trigger);
    });

    // StrictMode runs a mount's layout effects twice. A dialog that mounts already open (`{editing
    // && <Dialog open />}`) took the hold on the first run and nothing on the second, and the
    // second overwrote the first: the focus ended on `body` in development.
    it('keeps the fallback under StrictMode when the dialog mounts open', async () => {
        function MountsOpen() {
            const [open, setOpen] = useState(false);
            return (
                <div>
                    <MenuRoot>
                        <MenuTrigger data-testid="menu-trigger">Actions</MenuTrigger>
                        <MenuContent>
                            <MenuItem data-testid="row" onSelect={() => setOpen(true)}>
                                Edit
                            </MenuItem>
                        </MenuContent>
                    </MenuRoot>
                    {open && (
                        <Dialog open onOpenChange={setOpen} title="Edit job" data-testid="dialog">
                            Body
                        </Dialog>
                    )}
                </div>
            );
        }
        render(
            <StrictMode>
                <MountsOpen />
            </StrictMode>,
        );
        await chooseRow();
        expect(byTestId('dialog')).not.toBeNull();

        pressEscape();
        await settle();
        expect(byTestId('dialog')).toBeNull();
        expect(document.activeElement).toBe(byTestId('menu-trigger'));
    });

    it('leaves the focus to a caller’s onCloseAutoFocus that prevents the default', async () => {
        render(
            <Flow
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    byTestId('elsewhere')!.focus();
                }}
            />,
        );
        await chooseRow();
        pressEscape();
        await settle();
        expect(document.activeElement).toBe(byTestId('elsewhere'));
    });

    it('tries no fallback when the caller prevents the default and focuses nothing', async () => {
        render(<Flow onCloseAutoFocus={(event) => event.preventDefault()} />);
        await chooseRow();
        pressEscape();
        await settle();
        expect(document.activeElement).not.toBe(byTestId('menu-trigger'));
    });

    // The action took the menu away with the row (a delete that removes the line holding the
    // menu). Nothing is left to return to: the close must not throw, must not focus a node that
    // has left the document, and leaves the focus on `body`.
    it('ends on body, and throws nothing, when the trigger has gone too', async () => {
        render(<Flow removesMenu />);
        await chooseRow();
        expect(byTestId('menu-trigger')).toBeNull();

        pressEscape();
        await settle();
        expect(byTestId('dialog')).toBeNull();
        expect(document.activeElement).toBe(document.body);
    });

    it('still returns to an ordinary button that opened it', async () => {
        render(<Flow />);
        const plain = byTestId('plain')!;
        plain.focus();
        fireEvent.click(plain);
        await settle();
        expect(byTestId('dialog')).not.toBeNull();

        pressEscape();
        await settle();
        expect(document.activeElement).toBe(plain);
    });

    // A menu row chosen earlier, with no dialog, held its trigger; that hold is over by the time
    // a button opens a dialog. Reddened by never dropping a hold nobody took: the trigger then
    // takes the focus from the dialog whose opener has gone.
    it('gives an earlier menu’s trigger nothing from a later dialog', async () => {
        render(<Flow opensNothing plainRemovesItself />);
        await chooseRow();
        expect(document.activeElement).toBe(byTestId('menu-trigger'));

        const plain = byTestId('plain')!;
        plain.focus();
        fireEvent.click(plain);
        await settle();
        expect(byTestId('plain')).toBeNull();

        pressEscape();
        await settle();
        expect(document.activeElement).toBe(document.body);
    });
});
