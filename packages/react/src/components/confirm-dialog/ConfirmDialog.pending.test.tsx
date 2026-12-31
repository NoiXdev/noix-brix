import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { ConfirmDialog, type ConfirmDialogProps } from '../../index';

installDomShims();

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const onConfirm = vi.fn();
const onOpenChange = vi.fn();
let given: Partial<ConfirmDialogProps> = {};
let view: ReturnType<typeof render>;
const element = () => (
    <ConfirmDialog
        open
        tone="danger"
        title="Delete the repair job?"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        {...given}
    />
);
async function open(props: Partial<ConfirmDialogProps> = {}) {
    given = props;
    view = render(element());
    await settle();
}
async function set(props: Partial<ConfirmDialogProps>) {
    given = { ...given, ...props };
    view.rerender(element());
    await settle();
}
async function press(el: HTMLElement) {
    fireEvent.click(el);
    await settle();
}
async function escape() {
    fireEvent.keyDown(document, { key: 'Escape' });
    await settle();
}
const confirms = () => onConfirm.mock.calls.length;
const closes = () => onOpenChange.mock.calls.length;

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

const REASON = 'Checking what this affects…';
const WARNING = 'Two parts orders are cancelled with it.';

const at = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const confirmButton = () => at('confirm-dialog-confirm') as HTMLButtonElement;
const cancelButton = () => at('confirm-dialog-cancel') as HTMLButtonElement;
const warning = () => at('confirm-dialog-warning');
const placeholder = () => document.querySelector('[data-slot="confirm-dialog-pending"]');
const live = () => document.querySelector('[role="status"][aria-live="polite"]');
const textOf = (el: Element) =>
    (el.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent)
        .join(' ');
const described = () => textOf(document.querySelector('[role="alertdialog"]')!);

describe('ConfirmDialog pending', () => {
    // Only the guard's clock is faked, so the engine's own timers still run.
    beforeEach(() => void vi.useFakeTimers({ toFake: ['performance'] }));

    it('draws nothing of it without pending', async () => {
        await open({ warning: WARNING });
        expect(placeholder()).toBeNull();
        expect(live()).toBeNull();
        expect(confirmButton().hasAttribute('aria-disabled')).toBe(false);
    });

    it('holds the confirm button with a reason, and stays focusable', async () => {
        await open({ pending: true });
        expect(confirmButton().getAttribute('aria-disabled')).toBe('true');
        expect(confirmButton().disabled).toBe(false);
        expect(textOf(confirmButton())).toBe(REASON);
        confirmButton().focus();
        expect(document.activeElement).toBe(confirmButton());
    });

    it('words the reason per dialog, and falls back from a blank one', async () => {
        await open({ pending: true, pendingLabel: 'Counting the parts…' });
        expect(textOf(confirmButton())).toBe('Counting the parts…');
        await set({ pendingLabel: ' ' });
        expect(textOf(confirmButton())).toBe(REASON);
        await press(confirmButton());
        expect(confirms()).toBe(0);
    });

    it('never confirms while pending, by a press or a key', async () => {
        await open({ pending: true });
        await press(confirmButton());
        for (const key of ['Enter', ' ']) {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            confirmButton().dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        }
        expect(confirms()).toBe(0);
    });

    it('stands a placeholder, still under reduced motion, in the place of the warning', async () => {
        await open({ pending: true, warning: 'What the last answer said.' });
        expect(warning()).toBeNull();
        expect(placeholder()!.querySelectorAll('[data-slot="skeleton-line"]')).toHaveLength(2);
        expect(placeholder()!.innerHTML).toContain('motion-safe:animate-pulse');
        expect(placeholder()!.innerHTML).not.toMatch(/[" ]animate-pulse/);
        await set({ pending: false, warning: WARNING });
        expect(placeholder()).toBeNull();
        expect(warning()!.textContent!.trim()).toBe(WARNING);
        await set({ pending: true });
        await set({ pending: false, warning: undefined });
        expect(placeholder()).toBeNull();
        expect(warning()).toBeNull();
        expect(live()!.textContent).toBe('');
    });

    it('reads the reason on opening, never a stale warning', async () => {
        await open({
            pending: true,
            description: 'This cannot be undone.',
            warning: 'What the last answer said.',
            note: 'Tell the customer.',
        });
        expect(described()).toBe(`This cannot be undone. ${REASON} Tell the customer.`);
        await set({ pending: false, warning: WARNING });
        expect(described()).toBe(`This cannot be undone. ${WARNING} Tell the customer.`);
    });

    it('says the warning in a region that was there before it, and moves no focus', async () => {
        await open({ pending: true });
        const region = live();
        expect(region!.textContent).toBe('');
        expect(document.activeElement).toBe(cancelButton());
        await set({ pending: false, warning: WARNING });
        expect(live()).toBe(region);
        expect(region!.textContent).toBe(WARNING);
        expect(document.activeElement).toBe(cancelButton());
        // Nothing that follows says it again: the text is the same text.
        const said = region!.firstChild;
        await set({ busy: true });
        await set({ busy: false, error: 'Refused.' });
        expect(live()!.firstChild).toBe(said);
        await set({ open: false });
        await set({ open: true, error: undefined });
        expect(live()).toBeNull();
    });

    it('keeps the focus on the held button when the answer lands', async () => {
        await open({ pending: true });
        confirmButton().focus();
        const held = confirmButton();
        await set({ pending: false, warning: WARNING });
        expect(confirmButton()).toBe(held);
        expect(document.activeElement).toBe(held);
        expect(held.hasAttribute('aria-disabled')).toBe(false);
    });

    it('drops a press aimed at the held button for a moment after the answer', async () => {
        await open({ pending: true });
        await press(confirmButton());
        await set({ pending: false, warning: WARNING });
        await press(confirmButton());
        expect(confirms()).toBe(0);
        vi.advanceTimersByTime(500);
        await press(confirmButton());
        expect(confirms()).toBe(1);
    });

    it('leaves Cancel and Escape live, also in that moment', async () => {
        await open({ pending: true });
        expect(cancelButton().disabled).toBe(false);
        await press(confirmButton());
        await set({ pending: false });
        await press(cancelButton());
        expect(closes()).toBe(1);
        await set({ pending: true });
        await escape();
        expect(closes()).toBe(2);
    });

    it('lets busy win', async () => {
        await open({ pending: true, busy: true, warning: WARNING });
        expect(confirmButton().getAttribute('aria-busy')).toBe('true');
        expect(confirmButton().hasAttribute('data-disabled-reason')).toBe(false);
        expect(placeholder()).toBeNull();
        expect(warning()).not.toBeNull();
        expect(cancelButton().disabled).toBe(true);
    });
});
