import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TimeZoneSelectView } from './TimeZoneSelectView';

afterEach(cleanup);

describe('the time zone select page', () => {
    it('renders its sections', () => {
        const { container } = render(<TimeZoneSelectView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Every zone the browser knows',
            'A few zones, in winter and in summer',
            'A stored zone the list does not hold',
            'In a form',
        ])
            expect(text).toContain(title);
    });

    it('reads Lisbon for the date given, and marks the lost zone', () => {
        const { container } = render(<TimeZoneSelectView />);
        const triggers = [
            ...container.querySelectorAll<HTMLElement>('[data-testid="search-select-trigger"]'),
        ].map((t) => t.textContent ?? '');
        expect(triggers.some((t) => t.includes('Lisbon') && t.includes('UTC+00:00'))).toBe(true);
        expect(triggers.some((t) => t.includes('Lisbon') && t.includes('UTC+01:00'))).toBe(true);
        expect(
            triggers.some((t) => t.includes('Atlantis/Harbour') && t.includes('Unavailable')),
        ).toBe(true);
    });
});
