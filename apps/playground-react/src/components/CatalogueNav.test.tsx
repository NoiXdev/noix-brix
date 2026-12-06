import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { CatalogueNav } from './CatalogueNav';

const fixture = vi.hoisted(() => ({
    catalogue: [] as { title: string; pages?: true; entries: { name: string; path: string }[] }[],
}));
vi.mock('../catalogue', () => fixture);

afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
});

const twoGroups = [
    {
        title: 'Controls',
        entries: [
            { name: 'Input', path: '/input' },
            { name: 'Search select', path: '/search-select' },
        ],
    },
    { title: 'Display', entries: [{ name: 'Badge', path: '/badge' }] },
];

describe('the catalogue navigation', () => {
    test('is a named, empty navigation that says no family is ported yet', () => {
        fixture.catalogue = [];
        render(<CatalogueNav />);
        const nav = screen.getByRole('navigation', { name: 'Catalogue' });
        expect(nav.querySelectorAll('a')).toHaveLength(0);
        expect(nav.textContent).toContain('No family is ported yet.');
        // Nothing to search in.
        expect(screen.queryByRole('searchbox')).toBeNull();
    });

    test('links every ported family under its group, with the group’s count', () => {
        fixture.catalogue = twoGroups;
        render(<CatalogueNav label="Catalogue (menu)" />);
        const nav = screen.getByRole('navigation', { name: 'Catalogue (menu)' });
        expect([...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
            '/input',
            '/search-select',
            '/badge',
        ]);
        expect(screen.getByRole('heading', { name: /Controls/ }).textContent).toBe('Controls2');
    });

    test('draws no rule and no count for a group of pages, as the Vue navigation does', () => {
        fixture.catalogue = [
            ...twoGroups,
            {
                title: 'Patterns',
                pages: true,
                entries: [{ name: 'Frame sidebar', path: '/frame-sidebar' }],
            },
        ];
        render(<CatalogueNav />);
        const pages = screen.getByRole('heading', { name: /Patterns/ });
        expect(pages.textContent).toBe('Patterns');
        expect(pages.querySelector('i')).toBeNull();
        // A group of families keeps both.
        const families = screen.getByRole('heading', { name: /Controls/ });
        expect(families.querySelector('i')).not.toBeNull();
        expect(families.textContent).toBe('Controls2');
    });

    test('narrows the list as a reader types, and says when nothing matches', () => {
        fixture.catalogue = twoGroups;
        render(<CatalogueNav />);
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'SEL' } });
        expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Search select']);

        fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' gauge ' } });
        expect(screen.queryAllByRole('link')).toHaveLength(0);
        expect(screen.getByText('Nothing matches “gauge”.')).toBeTruthy();
    });

    test('navigates in place, and marks the page it is on', () => {
        fixture.catalogue = twoGroups;
        render(<CatalogueNav />);
        const badge = screen.getByRole('link', { name: 'Badge' });
        expect(badge.getAttribute('aria-current')).toBeNull();

        act(() => {
            fireEvent.click(badge);
        });
        expect(window.location.pathname).toBe('/badge');
        expect(badge.getAttribute('aria-current')).toBe('page');
    });

    test('draws every link and the search with the focus recipe', () => {
        fixture.catalogue = twoGroups;
        render(<CatalogueNav />);
        for (const control of [...screen.getAllByRole('link'), screen.getByRole('searchbox')]) {
            expect(control.className).toMatch(/(^|\s)focus-visible:ring-2(\s|$)/);
            expect(control.className).toMatch(/(^|\s)focus-visible:ring-ring(\s|$)/);
            expect(control.className).toMatch(/(^|\s)focus-visible:ring-offset-2(\s|$)/);
            expect(control.className).toMatch(/(^|\s)focus-visible:ring-offset-background(\s|$)/);
        }
    });
});
