import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { jobCategories } from '../../../playground/src/fixtures/jobCategories';
import { StatusDotView } from './StatusDotView';

afterEach(cleanup);

describe('the status dot page', () => {
    it('renders its sections, the five tones and the footer beside a build stamp', () => {
        const { container } = render(<StatusDotView />);
        const text = container.textContent ?? '';
        for (const title of ['Tones', 'With a title', 'In a page footer', "Beside a form's action"])
            expect(text).toContain(title);
        const tones = [...container.querySelectorAll<HTMLElement>('[data-slot="status-dot"]')].map(
            (dot) => dot.dataset.tone,
        );
        for (const tone of ['success', 'warning', 'danger', 'neutral', 'info'])
            expect(tones).toContain(tone);
        expect(container.querySelector('[data-slot="build-stamp"]')).not.toBeNull();
        expect(container.querySelectorAll('[data-slot="status-dot"][tabindex="0"]')).toHaveLength(
            2,
        );
    });

    it('draws the job categories as a legend of colour dots, each named by its label', () => {
        const { container } = render(<StatusDotView />);
        const legend = container.querySelector('ul[aria-label="Job categories"]')!;
        const items = [...legend.querySelectorAll<HTMLElement>('[data-slot="status-dot"]')];
        expect(items).toHaveLength(jobCategories.length);
        for (const [index, item] of items.entries()) {
            expect(item.dataset.tone).toBe('colour');
            expect(item.textContent).toBe(jobCategories[index]!.name);
            expect(item.querySelector('[data-slot="status-dot-state"]')).toBeNull();
        }
    });
});
