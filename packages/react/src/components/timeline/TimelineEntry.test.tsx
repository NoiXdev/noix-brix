import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { TimelineEntry } from './TimelineEntry';

installDomShims();
afterEach(cleanup);

const NOW = Date.parse('2026-12-09T15:00:00Z');

describe('TimelineEntry', () => {
    it('renders one entry as a div', () => {
        const { container } = render(
            <TimelineEntry
                item={{ id: 1, at: '2026-12-09T10:40:00Z', actor: 'Jonas', text: 'started work' }}
                now={NOW}
                timeZone="Europe/Berlin"
                density="compact"
            />,
        );
        const root = container.querySelector<HTMLElement>('[data-slot="timeline-entry"]')!;
        expect(root.tagName).toBe('DIV');
        expect(root.dataset.density).toBe('compact');
        expect(container.querySelector('li')).toBeNull();
        expect(container.querySelector('[data-slot="timeline-actor"]')!.textContent).toBe('Jonas');
        // Ungrouped, the time keeps the relative wording.
        expect(container.querySelector('time')!.textContent).toBe('4 hr. ago');
    });

    it('draws no body at compact density', () => {
        const { container } = render(
            <TimelineEntry
                item={{ id: 1, at: NOW, text: 'noted', body: 'kept out' }}
                now={NOW}
                density="compact"
            />,
        );
        expect(container.querySelector('[data-slot="timeline-body"]')).toBeNull();
    });

    it('merges a consumer class', () => {
        const { container } = render(
            <TimelineEntry item={{ id: 1, at: NOW, text: 'noted' }} now={NOW} className="py-2" />,
        );
        expect(container.querySelector('[data-slot="timeline-entry"]')!.classList).toContain(
            'py-2',
        );
    });
});
