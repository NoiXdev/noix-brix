import { act, cleanup, fireEvent, render } from '@testing-library/react';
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

    it('says which submit was pressed', () => {
        const { container } = bar({ state: 'dirty', saveAndClose: true });
        const [discard, saveClose, save] = buttons(container);
        expect(discard!.getAttribute('type')).toBe('button');
        expect(save!.getAttribute('type')).toBe('submit');
        expect(save!.getAttribute('name')).toBe('intent');
        expect(save!.getAttribute('value')).toBe('save');
        expect(saveClose!.getAttribute('type')).toBe('submit');
        expect(saveClose!.getAttribute('name')).toBe('intent');
        expect(saveClose!.getAttribute('value')).toBe('save-close');
        expect(saveClose!.textContent).toBe('Save and close');
    });

    it('calls onDiscard', () => {
        const onDiscard = vi.fn();
        const { container } = bar({ state: 'dirty', onDiscard });
        fireEvent.click(buttons(container)[0]!);
        expect(onDiscard).toHaveBeenCalledTimes(1);
    });

    it('disables every button while saving', () => {
        const { container } = bar({ state: 'saving', saveAndClose: true });
        expect(buttons(container)).toHaveLength(3);
        for (const button of buttons(container)) expect(button.disabled).toBe(true);
        const status = q(container, '[role="status"]')!;
        expect(status.textContent).toBe('Saving…');
        expect(status.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
        expect(status.querySelector('[role="status"]')).toBeNull();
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
        act(() => vi.advanceTimersByTime(200));
        expect(q(container, '[role="region"]')).not.toBeNull();
        rerender(<SaveBar state="saved" savedFor={500} />);
        act(() => vi.advanceTimersByTime(499));
        expect(q(container, '[role="region"]')).not.toBeNull();
        act(() => vi.advanceTimersByTime(1));
        expect(q(container, '[role="region"]')).toBeNull();
    });

    it('keeps one status element across the states', () => {
        const { container, rerender } = bar({ state: 'dirty' });
        const status = q(container, '[role="status"]');
        rerender(<SaveBar state="saving" />);
        rerender(<SaveBar state="saved" />);
        expect(q(container, '[role="status"]')).toBe(status);
    });
});
