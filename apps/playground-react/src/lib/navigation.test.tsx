import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.history.replaceState({}, '', '/');
});

// The base is read once at module level, so each case stubs it and imports afresh.
async function navigation(base: string, location: string) {
    vi.stubEnv('BASE_URL', base);
    window.history.replaceState({}, '', location);
    vi.resetModules();
    return import('./navigation');
}

function Path({ usePathname }: { usePathname: () => string }) {
    return <p data-testid="path">{usePathname()}</p>;
}

describe('navigation under a base path', () => {
    test('reads the path inside the application', async () => {
        const { usePathname } = await navigation('/react/', '/react/table');
        render(<Path usePathname={usePathname} />);
        expect(screen.getByTestId('path').textContent).toBe('/table');
    });

    test('reads the base itself as the start page', async () => {
        const { usePathname } = await navigation('/react/', '/react');
        render(<Path usePathname={usePathname} />);
        expect(screen.getByTestId('path').textContent).toBe('/');
    });

    test('writes the prefixed path when it navigates', async () => {
        const { navigate } = await navigation('/react/', '/react/');
        navigate('/badge');
        expect(window.location.pathname).toBe('/react/badge');
    });

    test('draws a link with the prefix, current when it names the page', async () => {
        const { Link } = await navigation('/react/', '/react/badge');
        render(<Link to="/badge">Badge</Link>);
        const link = screen.getByRole('link', { name: 'Badge' });
        expect(link.getAttribute('href')).toBe('/react/badge');
        expect(link.getAttribute('aria-current')).toBe('page');
    });

    test('adds nothing under the default base', async () => {
        const { Link } = await navigation('/', '/table');
        render(<Link to="/badge">Badge</Link>);
        const link = screen.getByRole('link', { name: 'Badge' });
        expect(link.getAttribute('href')).toBe('/badge');
        expect(link.getAttribute('aria-current')).toBeNull();
    });
});
