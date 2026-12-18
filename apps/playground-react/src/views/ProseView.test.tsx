import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProseView } from './ProseView';

afterEach(cleanup);

describe('the prose page', () => {
    it('renders the README with an offset, the note on the page and the narrow box', () => {
        const { container } = render(<ProseView />);
        const text = container.textContent ?? '';
        for (const title of [
            'On a card',
            'On the page',
            'Merge fields',
            'At 375px',
            "Above a form's fields",
        ])
            expect(text).toContain(title);
        const blocks = container.querySelectorAll('[data-slot="prose"]');
        expect(blocks).toHaveLength(7);
        const h1 = blocks[0]!.querySelector('h1')!;
        expect(h1.textContent).toBe('Wheel truing stand');
        expect(h1.getAttribute('aria-level')).toBe('2');
        expect(blocks[0]!.querySelectorAll('[data-slot="prose-table"] table')).toHaveLength(1);
        expect(blocks[1]!.querySelector('a')!.getAttribute('href')).toBe('tel:+442079460181');
        // A child table in its ProseTable, which Prose left where React put it.
        const box = blocks[1]!.querySelector('[data-slot="prose-table"]')!;
        expect(box.parentElement).toBe(blocks[1]);
        expect(box.querySelector('table th')!.textContent).toBe('Part');
        expect(blocks[5]!.textContent).toContain('stand set --gauge 1.0 --rim 700c');
    });

    it('draws the notice with chips, raw, and as written', () => {
        const { container } = render(<ProseView />);
        const blocks = container.querySelectorAll('[data-slot="prose"]');
        const chips = (index: number) => [
            ...blocks[index]!.querySelectorAll('[data-type="merge-field"]'),
        ];
        expect(chips(2)).toHaveLength(6);
        expect(blocks[2]!.querySelector('[data-unknown]')).not.toBeNull();
        expect(chips(3)).toHaveLength(6);
        expect(chips(3).every((chip) => chip.hasAttribute('data-raw'))).toBe(true);
        expect(chips(4)).toHaveLength(0);
        expect(blocks[4]!.textContent).toContain('{{first_name}}');
    });
});
