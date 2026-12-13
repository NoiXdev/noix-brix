import { useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
// The package barrel, not `./Dialog`: this has to be the component a consumer mounts.
import { Dialog } from '../../index';
import type { DialogProps } from './Dialog';

installDomShims();

/**
 * The engine mounts the content on a layout effect, attaches its outside-press listener on a
 * zero-delay timer after that, and hands the focus back on another once the content is gone.
 */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

function pressEscape(): void {
    fireEvent.keyDown(document, { key: 'Escape' });
}

/** A press outside: the engine dismisses on the click that completes it. */
function outsidePress(target: Element): void {
    fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse' });
    fireEvent.click(target, { button: 0 });
}

const byTestId = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const question = (): HTMLElement | null => document.querySelector('[role="alertdialog"]');
const editor = (): HTMLElement | null => byTestId('editor');

/**
 * A host that owns `open` the way a caller does: an opener outside, the dialog with a field and the
 * caller's own Save button inside, and every call recorded in the order it arrived.
 */
function Host({ events, ...props }: Partial<DialogProps> & { events: string[] }) {
    const [open, setOpen] = useState(false);
    return (
        <div>
            <button type="button" data-testid="opener" onClick={() => setOpen(true)}>
                Edit job
            </button>
            <button type="button" data-testid="outside">
                Outside
            </button>
            <Dialog
                open={open}
                title="Edit repair job"
                confirmDiscard
                data-testid="editor"
                {...props}
                onOpenChange={(v) => {
                    events.push(`openChange ${v}`);
                    setOpen(v);
                }}
                onDiscard={() => events.push('discard')}
                footer={
                    <button type="button" data-testid="save" onClick={() => setOpen(false)}>
                        Save
                    </button>
                }
            >
                <input data-testid="field" aria-label="Notes" />
            </Dialog>
        </div>
    );
}

async function openEditor(props: Partial<DialogProps> = {}) {
    const events: string[] = [];
    render(<Host events={events} {...props} />);
    const opener = byTestId('opener')!;
    opener.focus();
    fireEvent.click(opener);
    await settle();
    expect(editor()).not.toBeNull();
    return { events, opener };
}

describe('Dialog with confirmDiscard', () => {
    afterEach(() => {
        cleanup();
        document.body.innerHTML = '';
    });

    it('asks on Escape instead of closing', async () => {
        const { events } = await openEditor();

        pressEscape();
        await settle();

        expect(events).toEqual([]);
        expect(editor()).not.toBeNull();
        expect(question()?.textContent).toContain('Discard changes?');
    });

    it('asks on a press outside instead of closing', async () => {
        const { events } = await openEditor();

        outsidePress(byTestId('outside')!);
        await settle();

        expect(events).toEqual([]);
        expect(editor()).not.toBeNull();
        expect(question()).not.toBeNull();
    });

    it('asks on the close button instead of closing', async () => {
        const { events } = await openEditor();

        fireEvent.click(byTestId('dialog-close')!);
        await settle();

        expect(events).toEqual([]);
        expect(editor()).not.toBeNull();
        expect(question()).not.toBeNull();
    });

    it('asks in the danger tone, with Keep editing focused and Discard beside it', async () => {
        await openEditor();

        pressEscape();
        await settle();

        const keep = question()!.querySelector('[data-testid="confirm-dialog-cancel"]');
        const discard = question()!.querySelector('[data-testid="confirm-dialog-confirm"]');
        expect(keep?.textContent?.trim()).toBe('Keep editing');
        expect(discard?.textContent?.trim()).toBe('Discard');
        expect(discard?.getAttribute('data-variant')).toBe('destructive');
        expect(document.activeElement).toBe(keep);
    });

    it('goes back to the dialog on Keep editing, with the focus inside it', async () => {
        const { events } = await openEditor();
        byTestId('field')!.focus();
        pressEscape();
        await settle();

        fireEvent.click(byTestId('confirm-dialog-cancel')!);
        await settle();

        expect(question()).toBeNull();
        expect(editor()).not.toBeNull();
        expect(editor()!.contains(document.activeElement)).toBe(true);
        expect(events).toEqual([]);
    });

    it('goes back to the dialog on Escape in the question, with the focus inside it', async () => {
        const { events } = await openEditor();
        fireEvent.click(byTestId('dialog-close')!);
        await settle();

        pressEscape();
        await settle();

        expect(question()).toBeNull();
        expect(editor()).not.toBeNull();
        expect(editor()!.contains(document.activeElement)).toBe(true);
        expect(events).toEqual([]);
    });

    it('calls onDiscard and then the close on Discard, and the focus returns to the opener', async () => {
        const { events, opener } = await openEditor();
        pressEscape();
        await settle();

        fireEvent.click(byTestId('confirm-dialog-confirm')!);
        await settle();

        expect(events).toEqual(['discard', 'openChange false']);
        expect(question()).toBeNull();
        expect(editor()).toBeNull();
        expect(document.activeElement).toBe(opener);
    });

    it('takes a double press on Discard as one answer', async () => {
        const { events } = await openEditor();
        pressEscape();
        await settle();

        const discard = byTestId('confirm-dialog-confirm')!;
        fireEvent.click(discard);
        fireEvent.click(discard);
        await settle();

        expect(events).toEqual(['discard', 'openChange false']);
    });

    it('never asks about a close the caller makes itself', async () => {
        const { events, opener } = await openEditor();

        fireEvent.click(byTestId('save')!);
        await settle();

        expect(question()).toBeNull();
        expect(editor()).toBeNull();
        expect(events).toEqual([]);
        expect(document.activeElement).toBe(opener);
    });

    describe('with persistent', () => {
        it('does nothing on Escape or a press outside', async () => {
            const { events } = await openEditor({ persistent: true });

            pressEscape();
            outsidePress(byTestId('outside')!);
            await settle();

            expect(events).toEqual([]);
            expect(question()).toBeNull();
            expect(editor()).not.toBeNull();
        });

        it('asks on the close button', async () => {
            const { events } = await openEditor({ persistent: true });

            fireEvent.click(byTestId('dialog-close')!);
            await settle();

            expect(events).toEqual([]);
            expect(question()).not.toBeNull();
        });
    });

    describe('uncontrolled, with defaultOpen', () => {
        it('asks on Escape, and Discard closes it', async () => {
            const calls: string[] = [];
            render(
                <Dialog
                    defaultOpen
                    confirmDiscard
                    title="Edit repair job"
                    data-testid="editor"
                    onOpenChange={(v) => calls.push(`openChange ${v}`)}
                    onDiscard={() => calls.push('discard')}
                >
                    <input aria-label="Notes" />
                </Dialog>,
            );
            await settle();

            pressEscape();
            await settle();
            expect(editor()).not.toBeNull();
            expect(question()).not.toBeNull();
            expect(calls).toEqual([]);

            fireEvent.click(byTestId('confirm-dialog-confirm')!);
            await settle();

            expect(calls).toEqual(['discard', 'openChange false']);
            expect(question()).toBeNull();
            expect(editor()).toBeNull();
        });
    });
});

describe('Dialog without confirmDiscard', () => {
    afterEach(() => {
        cleanup();
        document.body.innerHTML = '';
    });

    it('closes on Escape without asking, and draws no question', async () => {
        const { events } = await openEditor({ confirmDiscard: false });

        pressEscape();
        await settle();

        expect(events).toEqual(['openChange false']);
        expect(question()).toBeNull();
    });
});
