import { cleanup, render } from '@testing-library/react';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { jobCategories } from '../../../playground/src/fixtures/jobCategories';
import { BadgeView } from './BadgeView';

afterEach(cleanup);

// The package says a mapped colour once per process, so the whole file's warnings are kept.
const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
afterAll(() => warn.mockRestore());

describe('the badge page', () => {
    it('draws its field with the ported form field and input, the badge as its note', () => {
        const { container } = render(<BadgeView />);

        const field = container.querySelector('[data-slot="form-field"]')!;
        expect(field.querySelector('[data-slot="label"]')!.textContent).toBe('Job');
        const input = field.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input.value).toBe('W-1054');
        expect(field.querySelector('label')!.htmlFor).toBe(input.id);
        const note = document.getElementById(input.getAttribute('aria-describedby')!)!;
        expect(note.querySelector('[data-slot="badge"]')!.textContent).toBe('In the workshop');
    });

    it('draws the six job categories in a colour tone on each of the five grounds', () => {
        const { container } = render(<BadgeView />);
        const section = container.querySelector('[data-testid="badge-colour-tones"]')!;
        const grounds = [...section.querySelectorAll('[data-ground]')];
        expect(grounds.map((g) => g.getAttribute('data-ground'))).toEqual([
            'page',
            'card',
            'popover',
            'muted',
            'sidebar',
        ]);
        for (const ground of grounds) {
            const badges = [...ground.querySelectorAll('[data-slot="badge"]')];
            expect(badges.map((b) => b.textContent)).toEqual(jobCategories.map((c) => c.name));
            for (const badge of badges) {
                expect(badge.getAttribute('data-tone')).toBe('colour');
                expect(badge.getAttribute('style')).toContain('--brix-tone-ink-dark');
            }
        }
        // Only the green outside sRGB is said, once: every other colour is accepted in silence.
        const said = warn.mock.calls
            .map((call: unknown[]) => String(call[0]))
            .filter((message) => message.startsWith('[brix]'));
        expect(said).toHaveLength(1);
        expect(said[0]).toContain('"oklch(0.72 0.3 145)" is outside sRGB');
    });
});
