import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RatingView } from './RatingView';

afterEach(cleanup);

describe('the rating page', () => {
    it('renders its sections and steps a rating with the keyboard', () => {
        const { container } = render(<RatingView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Ten stars, five, and none given yet');
        expect(text).toContain('Focus, read-only, and a glyph of your own');
        expect(text).toContain('Ratings among fields');
        expect(container.querySelectorAll('[role="slider"]').length).toBe(7);
        expect(container.querySelectorAll('[role="img"]').length).toBe(2);

        const first = container.querySelector<HTMLElement>('[role="slider"]')!;
        expect(first.getAttribute('aria-valuenow')).toBe('7');
        fireEvent.keyDown(first, { key: 'ArrowRight' });
        expect(first.getAttribute('aria-valuenow')).toBe('8');
        expect(text).toContain('7 of 10');
    });
});
