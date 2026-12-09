import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StepperView } from './StepperView';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('the stepper page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<StepperView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('Vertical, on a card');
        expect(text).toContain('No callback: nothing takes focus');
        expect(text).toContain('Beside a form panel');
        expect(text).toContain('Usage');
    });

    it('changes the form panel title and the record when a step is chosen', async () => {
        const { container } = render(<StepperView />);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const buttons = container.querySelectorAll('button[data-slot="stepper-label"]');
        expect(buttons.length).toBeGreaterThan(0);
        expect(container.querySelector('[data-testid="stepper-title"]')!.textContent).toBe('Quote');
        fireEvent.click(buttons[0]!);
        expect(container.querySelector('[data-testid="stepper-chosen"]')!.textContent).toContain(
            'Customer',
        );
        expect(container.querySelector('[data-testid="stepper-title"]')!.textContent).toBe(
            'Customer',
        );
    });
});
