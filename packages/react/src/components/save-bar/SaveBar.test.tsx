import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveBar, type SaveBarProps } from './SaveBar';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const bar = (props: SaveBarProps) => render(<SaveBar {...props} />);
const q = (container: HTMLElement, selector: string) => container.querySelector(selector);
const buttons = (container: HTMLElement) => [...container.querySelectorAll('button')];

describe('SaveBar', () => {
    it('mounts the status before it has text', () => {
        const { container } = bar({ state: 'clean' });
        expect(q(container, '[role="status"]')).not.toBeNull();
        expect(q(container, '[role="region"]')).toBeNull();
        expect(container.firstElementChild!.getAttribute('data-slot')).toBe('save-bar');
    });

    it("keeps today's nothing while clean", () => {
        const { container } = bar({ state: 'clean' });
        expect(q(container, '[role="region"]')).toBeNull();
        expect(q(container, '[role="status"]')!.textContent).toBe('');
        expect(buttons(container)).toHaveLength(0);
        expect(container.firstElementChild!.hasAttribute('class')).toBe(false);
    });

    it('draws a named region with the unsaved status while dirty', () => {
        const { container } = bar({ state: 'dirty' });
        const region = q(container, '[role="region"]')!;
        expect(region.getAttribute('aria-label')).toBe('Unsaved changes');
        expect([...region.classList]).toEqual(
            expect.arrayContaining(['sticky', 'bottom-0', 'z-10', 'bg-card', 'rounded-b-xl']),
        );
        expect(q(container, '[role="status"]')!.textContent).toBe('Unsaved changes');
        expect(buttons(container).map((button) => button.textContent)).toEqual(['Discard', 'Save']);
    });

    it('makes Save the default button and says which button submitted', () => {
        const submitters: (string | undefined)[] = [];
        const { container } = render(
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    const native = event.nativeEvent as SubmitEvent;
                    submitters.push((native.submitter as HTMLButtonElement | null)?.value);
                }}
            >
                <input name="workshop" />
                <SaveBar state="dirty" saveAndClose />
            </form>,
        );
        const form = container.querySelector('form')!;
        // The default button, which Enter in a field presses, is the first submit in tree order.
        expect(form.querySelector<HTMLButtonElement>('[type="submit"]')!.value).toBe('save');
        const visible = buttons(container).filter((button) => !button.hidden);
        expect(visible.map((button) => button.textContent)).toEqual([
            'Discard',
            'Save and close',
            'Save',
        ]);
        const [discard, saveClose, save] = visible;
        expect(discard!.getAttribute('type')).toBe('button');
        expect(saveClose!.getAttribute('type')).toBe('button');
        expect(save!.getAttribute('type')).toBe('submit');
        expect(save!.getAttribute('name')).toBe('intent');
        expect(save!.getAttribute('value')).toBe('save');
        const request = vi.spyOn(form, 'requestSubmit');
        fireEvent.click(saveClose!);
        expect(request).toHaveBeenCalledTimes(1);
        fireEvent.click(save!);
        expect(submitters).toEqual(['save-close', 'save']);
    });

    it('calls onDiscard', () => {
        const onDiscard = vi.fn();
        const { container } = bar({ state: 'dirty', onDiscard });
        fireEvent.click(buttons(container)[0]!);
        expect(onDiscard).toHaveBeenCalledTimes(1);
    });

    it('keeps the submits focusable and busy while saving, and disables Discard', () => {
        const { container } = bar({ state: 'saving', saveAndClose: true });
        const visible = buttons(container).filter((button) => !button.hidden);
        expect(visible).toHaveLength(3);
        expect(visible[0]!.disabled).toBe(true);
        for (const button of visible.slice(1)) {
            expect(button.disabled).toBe(false);
            expect(button.getAttribute('aria-disabled')).toBe('true');
            expect(button.getAttribute('aria-busy')).toBe('true');
        }
        const status = q(container, '[role="status"]')!;
        expect(status.textContent).toBe('Saving…');
        expect(status.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
        expect(status.querySelector('[role="status"]')).toBeNull();
    });

    it('never drops the focus to the page when the pressed button leaves', () => {
        const { container, rerender } = bar({ state: 'dirty' });
        const save = buttons(container).at(-1)!;
        act(() => save.focus());
        rerender(<SaveBar state="saving" />);
        expect(document.activeElement).toBe(save);
        rerender(<SaveBar state="saved" />);
        const root = q(container, '[data-slot="save-bar"]')!;
        expect(document.activeElement).toBe(root);
        expect(root.getAttribute('tabindex')).toBe('-1');
    });

    it('names the focused region by its state once it is saved', () => {
        const { container, rerender } = bar({ state: 'dirty' });
        const save = buttons(container).at(-1)!;
        act(() => save.focus());
        rerender(<SaveBar state="saving" />);
        expect(q(container, '[role="region"]')!.getAttribute('aria-label')).toBe('Unsaved changes');
        rerender(<SaveBar state="saved" />);
        const region = q(container, '[role="region"]')!;
        expect(document.activeElement).toBe(region);
        expect(region.getAttribute('aria-label')).toBe('Saved');
    });

    it('puts the focus on Try again when Save and close fails', () => {
        const { container, rerender } = bar({ state: 'dirty', saveAndClose: true });
        const close = buttons(container).find((b) => b.textContent === 'Save and close')!;
        act(() => close.focus());
        rerender(<SaveBar state="saving" saveAndClose />);
        expect(document.activeElement).toBe(close);
        rerender(<SaveBar state="error" saveAndClose error="the shop is offline" />);
        const retry = buttons(container).find((b) => b.textContent === 'Try again')!;
        expect(document.activeElement).toBe(retry);
    });

    it('keeps the focus on Try again when Save fails', () => {
        const { container, rerender } = bar({ state: 'dirty' });
        const save = buttons(container).at(-1)!;
        act(() => save.focus());
        rerender(<SaveBar state="saving" />);
        rerender(<SaveBar state="error" error="the shop is offline" />);
        expect(document.activeElement!.textContent).toBe('Try again');
    });

    it("keeps the consumer's ref: an object, a function and one that returns a cleanup", () => {
        const object = { current: null as HTMLDivElement | null };
        const fn = vi.fn();
        const cleanupFn = vi.fn();
        const withCleanup = vi.fn(() => cleanupFn);
        const first = render(<SaveBar state="dirty" ref={object} />);
        expect(object.current?.getAttribute('data-slot')).toBe('save-bar');
        first.unmount();
        expect(object.current).toBeNull();

        const second = render(<SaveBar state="dirty" ref={fn} />);
        expect(fn).toHaveBeenLastCalledWith(expect.objectContaining({ tagName: 'DIV' }));
        second.unmount();
        expect(fn).toHaveBeenLastCalledWith(null);

        const third = render(<SaveBar state="dirty" ref={withCleanup} />);
        expect(withCleanup).toHaveBeenCalledWith(expect.objectContaining({ tagName: 'DIV' }));
        third.unmount();
        expect(cleanupFn).toHaveBeenCalledTimes(1);
        expect(withCleanup).not.toHaveBeenCalledWith(null);
    });

    it('lets the buttons wrap and pads by the safe area', () => {
        const { container } = bar({ state: 'dirty' });
        const root = q(container, '[data-slot="save-bar"]')!;
        expect(root.classList).toContain('pb-[calc(0.625rem+env(safe-area-inset-bottom))]');
        const row = buttons(container)[0]!.parentElement!;
        expect([...row.classList]).toEqual(expect.arrayContaining(['flex-wrap', 'justify-end']));
    });

    it('takes a name of your own for the region', () => {
        const { container } = bar({
            state: 'dirty',
            'aria-label': 'Opening hours: unsaved changes',
        });
        expect(q(container, '[role="region"]')!.getAttribute('aria-label')).toBe(
            'Opening hours: unsaved changes',
        );
    });

    it('marks the status line with a slot of its own', () => {
        const { container } = bar({ state: 'dirty' });
        expect(q(container, '[role="status"]')!.getAttribute('data-slot')).toBe('save-bar-status');
    });

    it('keeps the changes on error and offers a retry', () => {
        const { container } = bar({ state: 'error', error: 'the workshop is offline' });
        expect(q(container, '[role="region"]')).not.toBeNull();
        const status = q(container, '[role="status"]')!;
        expect(status.textContent).toBe('Could not save: the workshop is offline');
        expect(status.classList.contains('text-destructive')).toBe(true);
        const [, retry] = buttons(container);
        expect(buttons(container).map((button) => button.textContent)).toEqual([
            'Discard',
            'Try again',
        ]);
        expect(retry!.getAttribute('type')).toBe('submit');
        expect(retry!.getAttribute('value')).toBe('save');
    });

    it('says it could not save without a reason', () => {
        const { container } = bar({ state: 'error' });
        expect(q(container, '[role="status"]')!.textContent).toBe('Could not save');
    });

    it('leaves after savedFor', () => {
        const { container } = bar({ state: 'saved' });
        expect(q(container, '[role="status"]')!.textContent).toBe('Saved');
        expect(buttons(container)).toHaveLength(0);
        act(() => vi.advanceTimersByTime(1999));
        expect(q(container, '[role="region"]')).not.toBeNull();
        act(() => vi.advanceTimersByTime(1));
        expect(q(container, '[role="region"]')).toBeNull();
        expect(q(container, '[role="status"]')!.textContent).toBe('');
    });

    it('clears the timer on any state change', () => {
        const { container, rerender } = bar({ state: 'saved', savedFor: 500 });
        act(() => vi.advanceTimersByTime(400));
        rerender(<SaveBar state="dirty" savedFor={500} />);
        act(() => vi.advanceTimersByTime(50));
        rerender(<SaveBar state="saved" savedFor={500} />);
        // The first timer would have fired at 500; only a cleared one leaves the bar up at 520.
        act(() => vi.advanceTimersByTime(70));
        expect(q(container, '[role="region"]')).not.toBeNull();
        act(() => vi.advanceTimersByTime(430));
        expect(q(container, '[role="region"]')).toBeNull();
    });

    it('clears a running timer when it unmounts, and keeps one under StrictMode', () => {
        const { unmount } = render(
            <StrictMode>
                <SaveBar state="saved" />
            </StrictMode>,
        );
        expect(vi.getTimerCount()).toBe(1);
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('keeps the status element from clean to dirty', () => {
        const { container, rerender } = bar({ state: 'clean' });
        const status = q(container, '[role="status"]');
        rerender(<SaveBar state="dirty" />);
        expect(q(container, '[role="status"]')).toBe(status);
        expect(status!.textContent).toBe('Unsaved changes');
    });

    it('keeps one status element across the states', () => {
        const { container, rerender } = bar({ state: 'dirty' });
        const status = q(container, '[role="status"]');
        rerender(<SaveBar state="saving" />);
        rerender(<SaveBar state="saved" />);
        expect(q(container, '[role="status"]')).toBe(status);
    });
});
