import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TimerChipView } from './TimerChipView';

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const slot = (name: string) => `[data-slot="timer-chip-${name}"]`;

describe('the timer chip page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<TimerChipView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('In a top bar, beside the idle chip');
        expect(text).toContain('Running, paused, idle');
        expect(text).toContain('In a list row, and with a long label');
        expect(text).toContain('A start time in the future');
        expect(text).toContain('Log work');
        expect(text).toContain('Usage');
        expect(container.querySelector('[data-slot="idle-timer"]')).not.toBeNull();
    });

    it('pauses, resumes and stops the chip the page drives', () => {
        const { container } = render(<TimerChipView />);

        const chip = () =>
            container.querySelector<HTMLElement>('[data-testid="timer-chip-driven"]')!;
        const press = (name: string) => fireEvent.click(chip().querySelector(slot(name))!);
        expect(chip().getAttribute('data-state')).toBe('running');
        press('pause');
        expect(chip().getAttribute('data-state')).toBe('paused');
        expect(chip().querySelector(slot('time'))!.textContent).toMatch(/^1:24:0[78]$/);
        press('resume');
        expect(chip().getAttribute('data-state')).toBe('running');
        press('stop');
        expect(chip().getAttribute('data-state')).toBe('idle');
        press('start');
        expect(chip().getAttribute('data-state')).toBe('running');
    });

    it('stops the chip and fills the duration when the work is logged', () => {
        const { container } = render(<TimerChipView />);

        const chip = () => container.querySelector<HTMLElement>('[data-testid="timer-chip-form"]')!;
        expect(chip().getAttribute('data-state')).toBe('running');
        act(() => {
            fireEvent.submit(container.querySelector('form')!);
        });
        expect(chip().getAttribute('data-state')).toBe('idle');
        expect(chip().querySelector(slot('start'))).not.toBeNull();
        const duration = (
            container.querySelector('[data-testid="timer-chip-duration"]') as HTMLInputElement
        ).value;
        expect(duration).toMatch(/^0:4\d$/);
        expect(container.querySelector('[data-testid="timer-chip-logged"]')!.textContent).toContain(
            `Logged ${duration}`,
        );
    });
});
