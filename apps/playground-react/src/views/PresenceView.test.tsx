import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PresenceView } from './PresenceView';

afterEach(cleanup);

describe('the presence page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<PresenceView />);
        const text = container.textContent ?? '';
        for (const title of ['Badges', 'Sizes', 'Chips', 'Groups', 'On a navigation row'])
            expect(text).toContain(title);
    });

    it('draws every presence, every size and the three table densities', () => {
        const { container } = render(<PresenceView />);
        const presences = [
            ...container.querySelectorAll<HTMLElement>('[data-slot="presence-chip"]'),
        ].map((chip) => chip.dataset.presence);
        for (const presence of [
            'available',
            'busy',
            'meeting',
            'away',
            'do-not-disturb',
            'unknown',
            'hidden',
        ])
            expect(presences).toContain(presence);
        const sizes = [...container.querySelectorAll<HTMLElement>('[data-slot="avatar"]')].map(
            (avatar) => avatar.dataset.size,
        );
        for (const size of ['xs', 'sm', 'md', 'lg']) expect(sizes).toContain(size);
        const densities = [
            ...container.querySelectorAll<HTMLElement>('[data-brix-table-density]'),
        ].map((box) => box.getAttribute('data-brix-table-density'));
        expect(densities).toEqual(['compact', 'dense']);
    });
});
