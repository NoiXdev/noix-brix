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

    it('draws its field with the ported form field and input', () => {
        const { container } = render(<CardView />);

        const field = Array.from(container.querySelectorAll('[data-slot="form-field"]')).find(
            (el) => el.querySelector('[data-slot="label"]')?.textContent === 'Bike',
        );
        expect(field).toBeDefined();
        const input = field!.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input).not.toBeNull();
        expect(field!.querySelector('label')!.htmlFor).toBe(input.id);
    });

    it('draws the four flush scenes, each a flush card whose table or list reaches its edges', () => {
        const { container } = render(<CardView />);

        const cards = Array.from(
            container.querySelectorAll('[data-demo="flush-cards"] > [data-slot="card"]'),
        );
        expect(cards.map((card) => card.getAttribute('data-scene'))).toEqual([
            'table-footer',
            'list',
            'table-only',
            'content-first',
        ]);
        for (const card of cards) expect(card.hasAttribute('data-flush')).toBe(true);
        expect(cards[0]!.querySelectorAll('[data-slot="table-row"]').length).toBeGreaterThan(4);
    });

    it('names the two bench cards as regions by their headings', () => {
        const { container } = render(<CardView />);
        const cards = [
            ...container.querySelectorAll('[data-demo="region-cards"] [data-slot="card"]'),
        ];
        expect(cards).toHaveLength(2);
        const names = cards.map((card) => {
            expect(card.getAttribute('role')).toBe('region');
            return document.getElementById(card.getAttribute('aria-labelledby')!)?.textContent;
        });
        expect(names).toEqual(['Bench 1', 'Bench 2']);
    });

    it('draws three link cards, each named by its heading', () => {
        const { container } = render(<CardView />);
        const links = [
            ...container.querySelectorAll('[data-demo="link-cards"] [data-slot="card-link"]'),
        ];
        expect(links).toHaveLength(3);
        expect(links.map((link) => link.closest('h3') !== null)).toEqual([true, true, true]);
        // Each title ends in the family's arrow, after a word joiner, in a hidden wrapper.
        expect(
            links.map(
                (link) =>
                    link.lastElementChild?.lastElementChild?.getAttribute('data-slot') ?? null,
            ),
        ).toEqual(['card-link-arrow', 'card-link-arrow', 'card-link-arrow']);
        expect(links.map((link) => link.textContent?.replace('\u2060', '').trim())).toEqual([
            'Stat tile',
            'Containers',
            'Badge',
        ]);
        const hover = 'hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';
        for (const card of container.querySelectorAll(
            '[data-demo="link-cards"] [data-slot="card"]',
        )) {
            expect(card.classList.contains(hover)).toBe(true);
        }
        // The one footer keeps its rest ground under the pointer.
        const footers = [
            ...container.querySelectorAll('[data-demo="link-cards"] [data-slot="card-footer"]'),
        ];
        expect(footers.map((footer) => footer.textContent)).toEqual(['Five semantic tones']);
        expect(
            footers[0]!.classList.contains('bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))]'),
        ).toBe(true);
    });

    it('keeps the action outside the link', () => {
        const { container } = render(<CardView />);
        const button = container.querySelector(
            '[data-demo="link-cards"] [data-slot="card-action"] button',
        );
        expect(button).not.toBeNull();
        expect(button!.closest('[data-slot="card-link"]')).toBeNull();
    });
});
