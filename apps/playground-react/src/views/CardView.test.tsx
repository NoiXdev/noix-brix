import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CardView } from './CardView';

afterEach(cleanup);

describe('the card page', () => {
    it('renders its four sections and the family it takes its facts from', () => {
        const { container } = render(<CardView />);

        const text = container.textContent ?? '';
        expect(text).toContain('All seven parts, both sizes');
        expect(text).toContain('Without a footer, and with an image first');
        expect(text).toContain('A card holding a form');
        expect(text).toContain('A figure card, and a list card');
    });

    it('draws the real card parts, with the figure tiles taking their own title size', () => {
        const { container } = render(<CardView />);

        expect(container.querySelectorAll('[data-slot="card"]').length).toBeGreaterThan(6);
        const sizes = Array.from(container.querySelectorAll('[data-slot="card-title"]')).map(
            (title) => title.getAttribute('data-size'),
        );
        expect(sizes.filter((size) => size === '3xl')).toHaveLength(2);
    });
});
