import { StrictMode, useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
// The package barrel, not `./ConfirmDialog`: this has to be the component a consumer mounts.
import { Button, ConfirmDialog, UiLabelsProvider } from '../../index';
import type { ConfirmDialogProps } from './ConfirmDialog';

installDomShims();

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const byTestId = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const confirmButton = () => byTestId('confirm-dialog-confirm') as HTMLButtonElement;
const cancelButton = () => byTestId('confirm-dialog-cancel') as HTMLButtonElement;
const panel = () => document.querySelector<HTMLElement>('[role="alertdialog"], [role="dialog"]')!;

function pressEscape(): void {
    fireEvent.keyDown(document, { key: 'Escape' });
}

/** Opens one with the Vue suite's defaults and waits for the panel. */
async function open(props: Partial<ConfirmDialogProps> = {}) {
    const result = render(<ConfirmDialog open title="Delete the repair job?" {...props} />);
    await settle();
    return result;
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('ConfirmDialog', () => {
    // The width moved from a `class` override onto the `md` step; this pins that it is the same
    // width the dialog has always had.
    it('draws at the md step, narrower than a plain dialog', async () => {
        await open();
        const tokens = panel().className.split(/\s+/);
        expect(tokens).toContain('max-w-md');
        expect(tokens).not.toContain('max-w-2xl');
    });

    it('names what is about to happen, and to what', async () => {
        await open({
            subject: 'Job W-1042 · rear brake service · logged on 02.03.2026',
            description: 'This cannot be undone.',
        });
        expect(document.body.textContent).toContain('Delete the repair job?');
        expect(document.body.textContent).toContain('Job W-1042');
        expect(document.body.textContent).toContain('This cannot be undone.');
        expect(byTestId('confirm-dialog-subject')?.className).toContain('font-semibold');
    });

    it('shows the warning band only when there is a warning', async () => {
        const { rerender } = await open();
        expect(byTestId('confirm-dialog-warning')).toBeNull();

        rerender(
            <ConfirmDialog
                open
                title="Delete the repair job?"
                warning="The job notes are deleted with it."
            />,
        );
        await settle();
        expect(byTestId('confirm-dialog-warning')?.textContent).toContain(
            'The job notes are deleted with it.',
        );
        const tokens = byTestId('confirm-dialog-warning')!.className.split(/\s+/);
        expect(tokens).toContain('border-destructive');
        expect(tokens).toContain('bg-destructive/10');
        expect(tokens).toContain('text-destructive-on-wash');
    });

    // The caller closes it, not the dialog: a server refusal has to be able to keep it open and
    // say why, with the reader's decision still on screen.
    it('asks the caller to act and leaves the closing to them', async () => {
        const onConfirm = vi.fn();
        const onOpenChange = vi.fn();
        await open({ onConfirm, onOpenChange });

        fireEvent.click(confirmButton());
        await settle();

        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(panel()).not.toBeNull();
    });

    it('closes on cancel without acting', async () => {
        const onConfirm = vi.fn();
        const onOpenChange = vi.fn();
        await open({ onConfirm, onOpenChange });

        fireEvent.click(cancelButton());
        await settle();

        expect(onOpenChange.mock.calls).toEqual([[false]]);
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it('says why the server refused, and stays open', async () => {
        const onOpenChange = vi.fn();
        await open({ error: 'A job with parts on order cannot be deleted.', onOpenChange });

        const error = byTestId('confirm-dialog-error');
        expect(error?.textContent).toContain('cannot be deleted');
        // A refusal that appears while the dialog is open has to be announced, not just drawn.
        expect(error?.getAttribute('role')).toBe('alert');
        expect(error?.className.split(/\s+/)).toContain('text-destructive');
        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('draws no error line for a null or empty error', async () => {
        const { rerender } = await open({ error: null });
        expect(byTestId('confirm-dialog-error')).toBeNull();
        rerender(<ConfirmDialog open title="Delete the repair job?" error="" />);
        await settle();
        expect(byTestId('confirm-dialog-error')).toBeNull();
    });

    // Both, so a second click cannot send a second delete. The confirm button is busy, not
    // natively disabled, so the focus of the reader who pressed it stays on it.
    it('locks both buttons while the action runs, the confirm one busy and focusable', async () => {
        const onConfirm = vi.fn();
        await open({ busy: true, onConfirm });
        expect(confirmButton().disabled).toBe(false);
        expect(confirmButton().getAttribute('aria-disabled')).toBe('true');
        expect(confirmButton().getAttribute('aria-busy')).toBe('true');
        expect(confirmButton().hasAttribute('data-loading')).toBe(true);
        expect(confirmButton().querySelector('[data-slot="spinner"]')).not.toBeNull();
        expect(cancelButton().disabled).toBe(true);

        fireEvent.click(confirmButton());
        fireEvent.keyDown(confirmButton(), { key: 'Enter' });
        await settle();
        expect(onConfirm).not.toHaveBeenCalled();
    });

    describe('the focus after a refusal', () => {
        const draw = (extra: Partial<ConfirmDialogProps>) => (
            <ConfirmDialog open title="Delete the repair job?" {...extra} />
        );

        it('keeps it on the confirm button the reader pressed', async () => {
            const { rerender } = await open();
            act(() => confirmButton().focus());
            rerender(draw({ busy: true }));
            await settle();
            expect(document.activeElement).toBe(confirmButton());

            rerender(draw({ error: 'The server refused.' }));
            await settle();

            expect(document.activeElement).toBe(confirmButton());
        });

        it('moves it back to the confirm button when it fell to the body', async () => {
            const { rerender } = await open({ busy: true });
            act(() => (document.activeElement as HTMLElement | null)?.blur());
            expect(document.activeElement).toBe(document.body);

            rerender(draw({ error: 'The server refused.' }));
            await settle();

            expect(document.activeElement).toBe(confirmButton());
        });

        it('leaves it where it moved inside the dialog', async () => {
            const { rerender } = await open({ busy: true, cancelWhileBusy: true });
            act(() => cancelButton().focus());

            rerender(draw({ cancelWhileBusy: true, error: 'The server refused.' }));
            await settle();

            expect(document.activeElement).toBe(cancelButton());
        });

        it('moves nothing when the work ends without a refusal', async () => {
            const { rerender } = await open({ busy: true });
            act(() => (document.activeElement as HTMLElement | null)?.blur());

            rerender(draw({}));
            await settle();

            // The engine's focus trap may put a lost focus on the panel; it is not the button.
            expect(document.activeElement).not.toBe(confirmButton());
        });

        it('moves it to the confirm button from the panel itself', async () => {
            const { rerender } = await open({ busy: true });
            act(() => panel().focus());
            expect(document.activeElement).toBe(panel());

            rerender(draw({ error: 'The server refused.' }));
            await settle();

            expect(document.activeElement).toBe(confirmButton());
        });

        it('moves it back when the refusal arrives a render after busy ends', async () => {
            const { rerender } = await open({ busy: true });
            act(() => (document.activeElement as HTMLElement | null)?.blur());

            rerender(draw({}));
            await settle();
            expect(document.activeElement).not.toBe(confirmButton());
            rerender(draw({ error: 'The server refused.' }));
            await settle();

            expect(document.activeElement).toBe(confirmButton());
        });

        it('moves nothing for a busy that ends and starts again in one update', async () => {
            function Caller() {
                const [busy, setBusy] = useState(true);
                const [error, setError] = useState<string | null>(null);
                return (
                    <>
                        <button
                            type="button"
                            data-testid="flip"
                            onClick={() => {
                                setBusy(false);
                                setError('The server refused.');
                                setBusy(true);
                            }}
                        />
                        <ConfirmDialog
                            open
                            title="Delete the repair job?"
                            busy={busy}
                            error={error}
                        />
                    </>
                );
            }
            render(<Caller />);
            await settle();
            act(() => (document.activeElement as HTMLElement | null)?.blur());

            fireEvent.click(byTestId('flip')!);
            await settle();

            expect(document.activeElement).not.toBe(confirmButton());
        });

        it('forgets a refusal that arrives after the dialog closed', async () => {
            const { rerender } = await open({ busy: true, cancelWhileBusy: true });

            rerender(draw({ open: false, busy: true, cancelWhileBusy: true }));
            await settle();
            rerender(draw({ open: false, cancelWhileBusy: true, error: 'The server refused.' }));
            await settle();
            rerender(draw({ cancelWhileBusy: true, error: 'The server refused.' }));
            await settle();

            expect(document.activeElement).toBe(cancelButton());
        });

        it('moves it back under StrictMode', async () => {
            const strict = (extra: Partial<ConfirmDialogProps>) => (
                <StrictMode>{draw(extra)}</StrictMode>
            );
            const { rerender } = render(strict({ busy: true }));
            await settle();
            act(() => (document.activeElement as HTMLElement | null)?.blur());
            expect(document.activeElement).toBe(document.body);

            rerender(strict({ error: 'The server refused.' }));
            await settle();

            expect(document.activeElement).toBe(confirmButton());
        });
    });

    describe('cancelWhileBusy', () => {
        it('keeps Cancel live while busy, and it asks to close', async () => {
            const onOpenChange = vi.fn();
            const onConfirm = vi.fn();
            await open({ busy: true, cancelWhileBusy: true, onOpenChange, onConfirm });

            expect(cancelButton().disabled).toBe(false);
            fireEvent.click(cancelButton());
            await settle();

            expect(onOpenChange.mock.calls).toEqual([[false]]);
            expect(onConfirm).not.toHaveBeenCalled();
        });

        it('lets Escape close it while busy', async () => {
            const onOpenChange = vi.fn();
            await open({ busy: true, cancelWhileBusy: true, onOpenChange });

            pressEscape();
            await settle();

            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('lets a press outside close it while busy', async () => {
            const onOpenChange = vi.fn();
            await open({ busy: true, cancelWhileBusy: true, onOpenChange });

            fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
            fireEvent.click(document.body, { button: 0 });
            await settle();

            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('keeps the confirm button busy', async () => {
            const onConfirm = vi.fn();
            await open({ busy: true, cancelWhileBusy: true, onConfirm });

            expect(confirmButton().getAttribute('aria-busy')).toBe('true');
            fireEvent.click(confirmButton());
            await settle();

            expect(onConfirm).not.toHaveBeenCalled();
        });

        it('changes nothing while nothing runs', async () => {
            const onOpenChange = vi.fn();
            await open({ cancelWhileBusy: true, onOpenChange });

            expect(cancelButton().disabled).toBe(false);
            expect(confirmButton().hasAttribute('aria-busy')).toBe(false);
            pressEscape();
            await settle();

            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });
    });

    it('does not let Escape or a press outside dismiss it while the action runs', async () => {
        const onOpenChange = vi.fn();
        await open({ busy: true, onOpenChange });

        pressEscape();
        fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
        fireEvent.click(document.body, { button: 0 });
        await settle();

        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('lets Escape dismiss it when nothing is running', async () => {
        const onOpenChange = vi.fn();
        await open({ onOpenChange });

        pressEscape();
        await settle();

        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });

    // The one that matters: Enter must not delete.
    it('starts with the focus on Cancel, never on the destructive button', async () => {
        await open({ tone: 'danger', confirmLabel: 'Delete' });
        expect(document.activeElement).toBe(cancelButton());
        expect(document.activeElement).not.toBe(confirmButton());
    });

    it('does not make the destructive action the default focus', async () => {
        // Both tones, with and without a description, and with the labels swapped for each
        // other's wording: nothing about the content may move the focus onto the confirm button.
        for (const props of [
            { tone: 'danger' },
            { tone: 'default' },
            { tone: 'danger', description: 'Parts on order are released.', subject: 'Job W-1042' },
            { tone: 'danger', confirmLabel: 'Cancel', cancelLabel: 'Delete' },
        ] as Partial<ConfirmDialogProps>[]) {
            const { unmount } = await open(props);
            expect(document.activeElement, JSON.stringify(props)).not.toBe(confirmButton());
            expect(document.activeElement, JSON.stringify(props)).toBe(cancelButton());
            unmount();
            await settle();
            document.body.innerHTML = '';
        }
    });

    // With no close cross, Cancel happens to be the first focusable element, so the engine's own
    // default would land there too, and the focus assertions above cannot tell the difference.
    // This one can: the dialog has to take the opening focus itself.
    it('takes the opening focus itself instead of leaving it to the first focusable element', async () => {
        let opening: Event | undefined;
        await open({
            tone: 'danger',
            onOpenAutoFocus: (event: Event) => {
                opening = event;
            },
        });

        expect(opening).toBeDefined();
        expect(opening?.defaultPrevented).toBe(true);
    });

    it('does not draw the close cross: the dialog is answered with its own buttons', async () => {
        await open();
        expect(byTestId('dialog-close')).toBeNull();
        expect(document.querySelectorAll('[data-testid="dialog-footer"] button')).toHaveLength(2);
    });

    it('marks the destructive button as destructive, and the neutral one not', async () => {
        const { rerender } = await open({ tone: 'danger' });
        expect(confirmButton().getAttribute('data-variant')).toBe('destructive-solid');
        rerender(<ConfirmDialog open title="Delete the repair job?" />);
        await settle();
        expect(confirmButton().getAttribute('data-variant')).toBe('default');
        expect(cancelButton().getAttribute('data-variant')).toBe('outline');
    });

    // A destructive button that looks one way in a dialog and another on a page is what the
    // control-state recipe exists to prevent, so the confirm button is the house variant with
    // nothing added to it: its classes are exactly a bare solid destructive `Button`'s (stage 18,
    // F3-4).
    it('draws the destructive button exactly as the variant does, with no colour of its own', async () => {
        const bare = render(<Button variant="destructive-solid">x</Button>);
        const bareClasses = [...bare.container.querySelector('button')!.classList].sort();
        bare.unmount();
        await open({ tone: 'danger' });
        expect([...confirmButton().classList].sort()).toEqual(bareClasses);
    });

    it('is an alert dialog when it is destructive, and a plain dialog when it is not', async () => {
        const { rerender } = await open({ tone: 'danger' });
        expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();

        rerender(<ConfirmDialog open title="Delete the repair job?" />);
        await settle();
        expect(document.querySelector('[role="alertdialog"]')).toBeNull();
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    });

    it('is named by its title', async () => {
        await open({ tone: 'danger' });
        const titleId = panel().getAttribute('aria-labelledby') as string;
        expect(document.getElementById(titleId)?.textContent).toContain('Delete the repair job?');
    });

    it('describes itself by the description, or by the title when it has none', async () => {
        await open({ description: 'This cannot be undone.' });
        const describedBy = panel().getAttribute('aria-describedby') as string;
        expect(document.getElementById(describedBy)?.textContent).toBe('This cannot be undone.');
        cleanup();
        document.body.innerHTML = '';

        await open();
        const fallback = panel().getAttribute('aria-describedby') as string;
        expect(document.getElementById(fallback)?.textContent).toBe('Delete the repair job?');
    });

    describe('a description with markup', () => {
        const describedText = () =>
            document.getElementById(panel().getAttribute('aria-describedby') as string)
                ?.textContent;
        const sentence = (
            <>
                <strong>Front desk tablet</strong> is signed out right away.
            </>
        );

        it("draws children in the description's box, in place of the description", async () => {
            await open({ children: sentence, description: 'The tablet is signed out.' });
            const box = document.querySelector('p.text-muted-foreground > strong')!.closest('p')!;

            expect(box.className).toBe('text-muted-foreground text-sm');
            expect(box.textContent).toBe('Front desk tablet is signed out right away.');
            expect(document.body.textContent).not.toContain('The tablet is signed out.');
        });

        it('reads the children, the warning and the note as the description', async () => {
            await open({
                children: sentence,
                warning: 'Unsaved notes on it are lost.',
                note: 'Change your password if you do not know it.',
            });

            expect(describedText()).toBe(
                'Front desk tablet is signed out right away. Unsaved notes on it are lost. ' +
                    'Change your password if you do not know it.',
            );
        });

        it('keeps the note in its own place below the children', async () => {
            await open({ children: sentence, note: 'Change your password.' });
            const box = document.querySelector('p.text-muted-foreground > strong')!.closest('p')!;
            const note = document.querySelector('[data-slot="confirm-dialog-note"]')!;

            expect(box.compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        });

        it('draws no description box with neither children nor a description', async () => {
            await open();

            expect(document.querySelector('p.text-sm.text-muted-foreground')).toBeNull();
        });

        it('counts children that draw nothing as absent', async () => {
            await open({ children: '' });

            expect(document.querySelector('p.text-sm.text-muted-foreground')).toBeNull();
            expect(describedText()).toBe('Delete the repair job?');
        });

        it('falls back to the description when the children draw nothing', async () => {
            await open({ children: [], description: 'The tablet is signed out.' });

            expect(document.querySelector('p.text-sm.text-muted-foreground')?.textContent).toBe(
                'The tablet is signed out.',
            );
            expect(describedText()).toBe('The tablet is signed out.');
        });
    });

    it('lets the caller word both buttons', async () => {
        await open({ confirmLabel: 'Switch', cancelLabel: 'Go back' });
        expect(confirmButton().textContent).toContain('Switch');
        expect(cancelButton().textContent).toContain('Go back');
    });

    it('words both buttons from the label contract when the caller does not', async () => {
        const { unmount } = await open();
        expect(confirmButton().textContent?.trim()).toBe('Confirm');
        expect(cancelButton().textContent?.trim()).toBe('Cancel');
        unmount();
        document.body.innerHTML = '';

        // An application that supplies its own wording gets it without passing a prop.
        render(
            <UiLabelsProvider labels={{ confirm: 'Yes, delete it', cancel: 'Keep it' }}>
                <ConfirmDialog open title="Delete?" />
            </UiLabelsProvider>,
        );
        await settle();
        expect(confirmButton().textContent?.trim()).toBe('Yes, delete it');
        expect(cancelButton().textContent?.trim()).toBe('Keep it');
    });

    // The React translation of the model: `open` in, `onOpenChange` out, or `defaultOpen`.
    describe('its open state', () => {
        it('keeps its own state with defaultOpen, and Cancel closes it', async () => {
            const onOpenChange = vi.fn();
            render(<ConfirmDialog defaultOpen title="Delete?" onOpenChange={onOpenChange} />);
            await settle();
            expect(panel()).not.toBeNull();

            fireEvent.click(cancelButton());
            await settle();
            expect(onOpenChange.mock.calls).toEqual([[false]]);
            expect(document.querySelector('[role="dialog"]')).toBeNull();
        });

        it('is shut when open is false and opens when it turns true', async () => {
            const { rerender } = render(<ConfirmDialog open={false} title="Delete?" />);
            await settle();
            expect(document.querySelector('[role="dialog"]')).toBeNull();
            rerender(<ConfirmDialog open title="Delete?" />);
            await settle();
            expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        });

        it('stays open under a caller that holds open true, however it is answered', async () => {
            await open();
            fireEvent.click(cancelButton());
            await settle();
            expect(panel()).not.toBeNull();
        });
    });

    // The fallthrough, as the Vue component's single root gives it: onto the panel.
    describe('what a consumer can pass', () => {
        it('lands a data attribute and a test id on the panel', async () => {
            await open({ ['data-testid' as string]: 'mine', ['data-extra' as string]: 'yes' });
            expect(byTestId('mine')).toBe(panel());
            expect(panel().getAttribute('data-extra')).toBe('yes');
        });

        it('lets a className of the consumer win over the md step', async () => {
            await open({ className: 'max-w-sm' });
            const tokens = panel().className.split(/\s+/);
            expect(tokens).toContain('max-w-sm');
            expect(tokens).not.toContain('max-w-md');
        });

        it('writes no data-slot of its own on the panel, and a consumer one stays the consumer', async () => {
            const { unmount } = await open();
            expect(panel().hasAttribute('data-slot')).toBe(false);
            unmount();
            await open({ ['data-slot' as string]: 'mine' });
            expect(panel().getAttribute('data-slot')).toBe('mine');
        });

        it('erases nothing when a consumer prop arrives as undefined', async () => {
            await open({
                tone: 'danger',
                ['role' as string]: undefined,
                ['aria-labelledby' as string]: undefined,
                ['aria-describedby' as string]: undefined,
                ['data-state' as string]: undefined,
                className: undefined,
                subject: undefined,
                busy: undefined,
                error: undefined,
                confirmLabel: undefined,
                cancelLabel: undefined,
            });
            expect(panel().getAttribute('role')).toBe('alertdialog');
            expect(panel().getAttribute('aria-labelledby')).toBeTruthy();
            expect(panel().getAttribute('aria-describedby')).toBeTruthy();
            expect(panel().getAttribute('data-state')).toBe('open');
            expect(panel().className).toContain('max-w-md');
            expect(confirmButton().textContent?.trim()).toBe('Confirm');
            expect(confirmButton().disabled).toBe(false);
        });

        it('keeps the role of a danger dialog over a consumer role', async () => {
            await open({ tone: 'danger', ['role' as string]: 'dialog' });
            expect(panel().getAttribute('role')).toBe('alertdialog');
        });

        it("lets a consumer's own role stand on a neutral confirmation", async () => {
            await open({ ['role' as string]: 'alertdialog' });
            expect(panel().getAttribute('role')).toBe('alertdialog');
        });

        it('runs a consumer onOpenAutoFocus before its own, and its own always runs', async () => {
            const order: string[] = [];
            await open({
                onOpenAutoFocus: (event: Event) => {
                    order.push(`consumer:${event.defaultPrevented}`);
                },
            });
            expect(order).toEqual(['consumer:false']);
            expect(document.activeElement).toBe(cancelButton());
        });
    });

    // REVIEW FOCUS 1: a confirm that is answered twice. The first press that reports is the only
    // one heard until the dialog is drawn again, as in the Vue dialog; `busy` stays the caller's
    // and locks both buttons, and a press it locks out sets nothing.
    describe('a confirm pressed again while the caller works', () => {
        /** A caller that locks the dialog from its own handler, as the playground page does. */
        function Caller({ onConfirm }: { onConfirm: () => void }) {
            const [busy, setBusy] = useState(false);
            return (
                <ConfirmDialog
                    open
                    title="Delete the repair job?"
                    busy={busy}
                    onConfirm={() => {
                        setBusy(true);
                        onConfirm();
                    }}
                />
            );
        }

        it('emits once when the caller locks it on the first press: the second press meets a busy button', async () => {
            const onConfirm = vi.fn();
            render(<Caller onConfirm={onConfirm} />);
            await settle();

            fireEvent.click(confirmButton());
            await settle();
            expect(confirmButton().getAttribute('aria-busy')).toBe('true');
            fireEvent.click(confirmButton());
            fireEvent.click(confirmButton());
            await settle();

            expect(onConfirm).toHaveBeenCalledTimes(1);
        });

        it('emits nothing at all while busy, by click or by Enter held down', async () => {
            const onConfirm = vi.fn();
            await open({ busy: true, onConfirm });

            for (let i = 0; i < 5; i += 1) {
                fireEvent.keyDown(confirmButton(), { key: 'Enter', repeat: i > 0 });
                fireEvent.keyUp(confirmButton(), { key: 'Enter' });
                fireEvent.click(confirmButton());
            }
            await settle();

            expect(onConfirm).not.toHaveBeenCalled();
        });

        // Two bare `.click()` calls in one tick, outside `act`: `fireEvent` would apply a state change
        // before the next press and hide the double report. A press that reports shuts out the
        // next one for 500 ms, or until the dialog closes or is opened again. Only the clock is
        // faked, so `settle` still runs.
        describe('the window after a report', () => {
            beforeEach(() => {
                vi.useFakeTimers({ toFake: ['performance'] });
            });
            afterEach(() => {
                vi.useRealTimers();
            });

            const draw = (onConfirm: () => void, extra: Partial<ConfirmDialogProps> = {}) => (
                <ConfirmDialog
                    open
                    title="Delete the repair job?"
                    onConfirm={onConfirm}
                    {...extra}
                />
            );

            // Under `cancelWhileBusy`, Cancel abandons the request the Confirm started, so the
            // window that Confirm opened does not swallow it; a second Cancel is still one report.
            it('hears a Cancel inside the window under cancelWhileBusy while busy', async () => {
                const onConfirm = vi.fn();
                const onOpenChange = vi.fn();
                const { rerender } = await open({ onConfirm, onOpenChange, cancelWhileBusy: true });
                confirmButton().click();
                rerender(draw(onConfirm, { onOpenChange, cancelWhileBusy: true, busy: true }));
                await settle();

                cancelButton().click();
                cancelButton().click();
                await settle();

                expect(onConfirm).toHaveBeenCalledTimes(1);
                expect(onOpenChange.mock.calls).toEqual([[false]]);
            });

            it('emits once for two presses in one tick, with a caller that has not locked it yet', async () => {
                const onConfirm = vi.fn(() => new Promise<void>(() => {}));
                await open({ onConfirm });

                const button = confirmButton();
                button.click();
                button.click();
                button.click();
                await settle();

                expect(onConfirm).toHaveBeenCalledTimes(1);
            });

            it('holds through an unrelated redraw of the parent inside the window', async () => {
                const onConfirm = vi.fn();
                const { rerender } = await open({ onConfirm });
                confirmButton().click();
                await settle();

                // The parent sets some state of its own, and the dialog is drawn again.
                vi.advanceTimersByTime(150);
                rerender(draw(onConfirm));
                await settle();
                confirmButton().click();
                await settle();

                expect(onConfirm).toHaveBeenCalledTimes(1);
            });

            it('holds through a refusal drawn inside the window', async () => {
                const onConfirm = vi.fn();
                const { rerender } = await open({ onConfirm });
                confirmButton().click();
                await settle();

                rerender(
                    draw(onConfirm, { error: 'A job with parts on order cannot be deleted.' }),
                );
                await settle();
                vi.advanceTimersByTime(150);
                confirmButton().click();
                await settle();

                expect(onConfirm).toHaveBeenCalledTimes(1);
            });

            it('reports again after the window, with the dialog open and nothing changed', async () => {
                const onConfirm = vi.fn();
                await open({ onConfirm });
                confirmButton().click();
                await settle();

                vi.advanceTimersByTime(499);
                confirmButton().click();
                expect(onConfirm).toHaveBeenCalledTimes(1);
                vi.advanceTimersByTime(600);
                confirmButton().click();
                await settle();

                expect(onConfirm).toHaveBeenCalledTimes(2);
            });

            it('reports on the first press after the dialog is closed and opened again inside the window', async () => {
                const onConfirm = vi.fn();
                const { rerender } = await open({ onConfirm });
                confirmButton().click();
                confirmButton().click();
                await settle();

                rerender(draw(onConfirm, { open: false }));
                await settle();
                rerender(draw(onConfirm));
                await settle();
                confirmButton().click();
                await settle();

                expect(onConfirm).toHaveBeenCalledTimes(2);
            });

            it('asks to close once for a double press on Cancel, and a confirm after it is not heard', async () => {
                const onOpenChange = vi.fn();
                const onConfirm = vi.fn();
                await open({ onOpenChange, onConfirm });

                cancelButton().click();
                cancelButton().click();
                confirmButton().click();
                await settle();

                expect(onOpenChange.mock.calls).toEqual([[false]]);
                expect(onConfirm).not.toHaveBeenCalled();
            });
        });

        it('emits nothing of its own for a held Enter: the keydown repeats alone confirm nothing', async () => {
            const onConfirm = vi.fn();
            await open({ onConfirm });

            // A browser turns a held Enter on a focused button into a click per repeat; jsdom
            // does not, so the dialog adds no key handler that could count one of its own.
            for (let i = 0; i < 5; i += 1) {
                fireEvent.keyDown(confirmButton(), { key: 'Enter', repeat: i > 0 });
            }
            await settle();

            expect(onConfirm).not.toHaveBeenCalled();
        });

        it('hands the answer to onConfirm with no argument and closes nothing', async () => {
            const onConfirm = vi.fn();
            const onOpenChange = vi.fn();
            await open({ onConfirm, onOpenChange });
            fireEvent.click(confirmButton());
            await settle();
            expect(onConfirm.mock.calls).toEqual([[]]);
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('lets the buttons answer again once the caller unlocks it', async () => {
            const onConfirm = vi.fn();
            const { rerender } = await open({ busy: true, onConfirm });
            rerender(<ConfirmDialog open title="Delete the repair job?" onConfirm={onConfirm} />);
            await settle();
            fireEvent.click(confirmButton());
            expect(onConfirm).toHaveBeenCalledTimes(1);
        });
    });

    describe('progress while busy', () => {
        const bar = () => document.querySelector<HTMLElement>('[data-slot="confirm-progress"]');
        const label = () => byTestId('confirm-progress-label');

        it('draws no line when the dialog is not busy', async () => {
            await open({ progress: 0.5, progressLabel: '19 of 38' });
            expect(bar()).toBeNull();
        });

        it('draws no line when busy without a progress', async () => {
            await open({ busy: true, progressLabel: '19 of 38' });
            expect(bar()).toBeNull();
        });

        it('draws an indeterminate bar for null and for NaN, with no value', async () => {
            for (const progress of [null, Number.NaN]) {
                cleanup();
                await open({ busy: true, progress });
                expect(bar()?.getAttribute('role')).toBe('progressbar');
                expect(bar()?.hasAttribute('aria-valuenow')).toBe(false);
                expect(bar()?.innerHTML).toContain('animate-table-progress');
                expect(bar()?.innerHTML).toContain('motion-reduce:animate-none');
                expect(label()).toBeNull();
            }
        });

        it('draws a measured bar with its label, named by the title', async () => {
            await open({ busy: true, progress: 0.316, progressLabel: '12 of 38' });
            expect(bar()?.getAttribute('aria-valuenow')).toBe('32');
            expect(bar()?.getAttribute('aria-valuemin')).toBe('0');
            expect(bar()?.getAttribute('aria-valuemax')).toBe('100');
            expect(bar()?.getAttribute('aria-valuetext')).toBe('12 of 38');
            expect(bar()?.getAttribute('aria-label')).toBe('Delete the repair job?');
            expect(label()?.textContent?.trim()).toBe('12 of 38');
            // Tabular figures, so the count does not shift as it runs.
            expect(label()?.classList.contains('tabular-nums')).toBe(true);
            expect((bar()?.firstElementChild as HTMLElement).style.width).toBe('32%');
        });

        it('clamps a fraction outside 0 to 1', async () => {
            await open({ busy: true, progress: -2 });
            expect(bar()?.getAttribute('aria-valuenow')).toBe('0');
            cleanup();
            await open({ busy: true, progress: 7 });
            expect(bar()?.getAttribute('aria-valuenow')).toBe('100');
        });

        it('sits after the refusal and before the footer', async () => {
            await open({ busy: true, progress: 0.5, error: 'No' });
            const err = byTestId('confirm-dialog-error') as Node;
            expect(err.compareDocumentPosition(bar() as Node)).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
            expect((bar() as Node).compareDocumentPosition(cancelButton())).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
        });
    });
    describe('note', () => {
        // Fails if: the note is read twice on opening, or its change while open is not said.
        it('says a note that changes while the dialog is open, only when asked to', async () => {
            const dialog = (open: boolean, note: string, announceNote = true) => (
                <ConfirmDialog
                    open={open}
                    title="Delete the jobs?"
                    note={note}
                    announceNote={announceNote}
                />
            );
            const live = () => panel().querySelector('[role="status"]');
            const { rerender } = render(dialog(true, 'Twelve jobs.'));
            await settle();
            const region = live();
            expect(region!.textContent).toBe('');
            rerender(dialog(true, 'Nine jobs.'));
            expect(live()).toBe(region);
            expect(region!.textContent).toBe('Nine jobs.');
            rerender(dialog(false, 'Nine jobs.'));
            await settle();
            rerender(dialog(true, 'Nine jobs.'));
            await settle();
            expect(live()!.textContent).toBe('');
            rerender(dialog(true, 'Eight jobs.', false));
            expect(live()).toBeNull();
        });

        const noteEl = () =>
            document.querySelector('[data-slot="confirm-dialog-note"]') as HTMLElement | null;
        const described = () =>
            document.getElementById(
                document
                    .querySelector('[role="alertdialog"], [role="dialog"]')!
                    .getAttribute('aria-describedby') as string,
            )?.textContent;

        it('draws a string as one paragraph behind a hidden info glyph', async () => {
            await open({ note: 'Change your password.' });
            const note = noteEl()!;
            expect(note.querySelectorAll('p')).toHaveLength(1);
            expect(note.querySelector('p')!.textContent?.trim()).toBe('Change your password.');
            const glyph = note.querySelector('svg')!;
            expect(glyph.getAttribute('aria-hidden')).toBe('true');
            expect(glyph.getAttribute('class')).toContain('size-3.5');
            expect(note.className).toContain('text-muted-foreground');
            expect(note.className).toContain('text-xs');
            cleanup();
        });

        it('draws a list as one paragraph per string', async () => {
            await open({ note: ['First.', 'Second.'] });
            const lines = [...noteEl()!.querySelectorAll('p')].map((p) => p.textContent?.trim());
            expect(lines).toEqual(['First.', 'Second.']);
            cleanup();
        });

        it('draws nothing for an empty string or an empty list', async () => {
            await open({ note: '' });
            expect(noteEl()).toBeNull();
            cleanup();
            document.body.innerHTML = '';
            await open({ note: [] });
            expect(noteEl()).toBeNull();
            cleanup();
        });

        it('sits after the warning and before the refusal, and is neutral in every tone', async () => {
            await open({
                tone: 'danger',
                warning: 'Parts are cancelled.',
                note: 'Tell the customer.',
                error: 'Refused.',
            });
            const order = [
                'confirm-dialog-warning',
                'confirm-dialog-note',
                'confirm-dialog-error',
            ].map((id) => document.querySelector(`[data-testid="${id}"], [data-slot="${id}"]`)!);
            expect(order[0]!.compareDocumentPosition(order[1]!)).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
            expect(order[1]!.compareDocumentPosition(order[2]!)).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
            expect(noteEl()!.className).not.toContain('destructive');
            cleanup();
        });

        it('is part of the dialog description, with the warning, in the order drawn', async () => {
            await open({
                description: 'Signs the tablet out.',
                warning: 'Parts are cancelled.',
                note: ['Tell the customer.', 'Check the bench.'],
            });
            expect(described()).toBe(
                'Signs the tablet out. Parts are cancelled. Tell the customer. Check the bench.',
            );
            cleanup();
            document.body.innerHTML = '';
            await open({ note: 'Only a note.' });
            expect(described()).toBe('Only a note.');
            cleanup();
            document.body.innerHTML = '';
            await open({ note: '' });
            expect(described()).toBe('Delete the repair job?');
            cleanup();
        });
    });
});
