import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProseView } from './ProseView';

afterEach(cleanup);

describe('the prose page', () => {
    it('renders the README with an offset, the note on the page and the narrow box', () => {
        const { container } = render(<ProseView />);
        const text = container.textContent ?? '';
        for (const title of ['On a card', 'On the page', 'At 375px', "Above a form's fields"])
            expect(text).toContain(title);
        const blocks = container.querySelectorAll('[data-slot="prose"]');
        expect(blocks).toHaveLength(4);
        const h1 = blocks[0]!.querySelector('h1')!;
        expect(h1.textContent).toBe('Wheel truing stand');
        expect(h1.getAttribute('aria-level')).toBe('2');
        expect(blocks[0]!.querySelectorAll('[data-slot="prose-table"] table')).toHaveLength(1);
        expect(blocks[1]!.querySelector('a')!.getAttribute('href')).toBe('tel:+442079460181');
        // A child table in its ProseTable, which Prose left where React put it.
        const box = blocks[1]!.querySelector('[data-slot="prose-table"]')!;
        expect(box.parentElement).toBe(blocks[1]);
        expect(box.querySelector('table th')!.textContent).toBe('Part');
        expect(blocks[2]!.textContent).toContain('stand set --gauge 1.0 --rim 700c');
    });
});
