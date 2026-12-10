import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CalloutView } from './CalloutView';

afterEach(cleanup);

const callouts = (root: HTMLElement) => [...root.querySelectorAll('[data-slot="callout"]')];

describe('the callout page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<CalloutView />);
        // `FamilyPage` throws for a family with no generated facts.
        const text = container.textContent ?? '';
        for (const title of ['The five tones', 'On a card', 'The banner', 'Announced', 'Usage']) {
            expect(text).toContain(title);
        }
    });

    it('draws all five tones and the banner', () => {
        const { container } = render(<CalloutView />);
        const tones = callouts(container).map((el) => el.getAttribute('data-tone'));
        for (const tone of ['neutral', 'info', 'success', 'warning', 'danger']) {
            expect(tones).toContain(tone);
        }
        expect(
            container.querySelector('[data-slot="callout"][data-variant="banner"]'),
        ).not.toBeNull();
    });

    it('hides a callout the page dismisses, because the page holds the state', () => {
        const { container } = render(<CalloutView />);
        const before = callouts(container).length;
        fireEvent.click(container.querySelector('[data-slot="callout-dismiss"]')!);
        expect(callouts(container)).toHaveLength(before - 1);
    });

    it('inserts a callout with role status when the button is pressed', () => {
        const { container } = render(<CalloutView />);
        const region = container.querySelector('[role="status"]');
        expect(region).not.toBeNull();
        expect(region!.querySelector('[data-slot="callout"]')).toBeNull();
        const button = [...container.querySelectorAll('button')].find(
            (b) => b.textContent === 'Book the job in',
        )!;
        fireEvent.click(button);
        expect(container.querySelector('[role="status"] [data-slot="callout"]')).not.toBeNull();
    });

    it('draws the three sizes, the display one without actions', () => {
        const { container } = render(<CalloutView />);
        const callouts = [
            ...container.querySelectorAll('[data-demo="callout-sizes"] [data-slot="callout"]'),
        ];
        expect(callouts.map((callout) => callout.classList.contains('text-[15px]'))).toEqual([
            false,
            true,
            false,
        ]);
        expect(callouts[2]!.classList.contains('text-[22px]')).toBe(true);
        expect(callouts[2]!.querySelector('[data-slot="callout-actions"]')).toBeNull();
    });
});
