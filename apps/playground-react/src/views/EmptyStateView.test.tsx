import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { EmptyStateView } from './EmptyStateView';

afterEach(cleanup);

describe('the empty state page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<EmptyStateView />);
        // `FamilyPage` throws for a family with no generated facts.
        const text = container.textContent ?? '';
        for (const title of ['Inside a card', 'Loading', 'As a whole page area', 'Usage']) {
            expect(text).toContain(title);
        }
    });

    it('draws every variant and both sizes', () => {
        const { container } = render(<EmptyStateView />);
        const states = [...container.querySelectorAll('[data-slot="empty-state"]')];
        const variants = states.map((el) => el.getAttribute('data-variant'));
        for (const variant of ['empty', 'no-results', 'error', 'no-access', 'not-found']) {
            expect(variants).toContain(variant);
        }
        const sizes = states.map((el) => el.getAttribute('data-size'));
        expect(sizes).toContain('block');
        expect(sizes).toContain('page');
    });

    it('draws one state without a title inside a card', () => {
        const { container } = render(<EmptyStateView />);
        const state = [...container.querySelectorAll('[data-slot="empty-state"]')].find((el) =>
            el.textContent?.includes('No parts are on order'),
        )!;
        expect(state.querySelector('[data-slot="empty-state-title"]')).toBeNull();
        expect(state.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull();
    });

    it('counts a reset and a retry the page listens for', () => {
        const { container } = render(<EmptyStateView />);
        const press = (label: string) =>
            fireEvent.click(
                [...container.querySelectorAll('button')].find((b) => b.textContent === label)!,
            );
        press('Reset filters');
        expect(container.textContent).toContain('Reset pressed 1 times');
        press('Try again');
        expect(container.textContent).toContain('Try again pressed 1 times');
    });

    it('announces the loading group once, through a status line that is already mounted', async () => {
        const { container } = render(<EmptyStateView />);
        const group = container.querySelector('[data-slot="skeleton-group"]')!;
        const busy = group.querySelector('[data-slot="skeleton-group-busy"]')!;
        expect(busy.getAttribute('aria-busy')).toBe('true');
        expect(busy.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(3);
        expect(busy.querySelector('[role="status"]')).toBeNull();
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        expect(container.querySelectorAll('[data-slot="skeleton-group-status"]')).toHaveLength(1);
        expect(group.querySelector('[role="status"]')!.textContent).toBe('Loading jobs');
    });

    it('keeps a skeleton beside text in a real table row', () => {
        const { container } = render(<EmptyStateView />);
        const row = container.querySelectorAll('tbody tr')[0]!;
        expect(row.querySelector('[data-slot="skeleton"]')).not.toBeNull();
        expect(row.textContent).toContain('#1042');
    });

    it('draws no more than one h1, so a page of demos is not three pages', () => {
        const { container } = render(<EmptyStateView />);
        expect(container.querySelectorAll('h1').length).toBeLessThanOrEqual(1);
    });
});
