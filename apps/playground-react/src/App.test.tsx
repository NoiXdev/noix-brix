import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fallbackTheme, themes } from '../../playground/src/themes';
import { devViewOn } from './lib/devView';

vi.mock('./lib/devView', () => ({ devViewOn: vi.fn(() => false) }));

const fixture = vi.hoisted(() => ({
    routes: [] as {
        path: string;
        family?: string;
        view: () => React.ReactNode;
        bleed?: true;
    }[],
}));
vi.mock('./routes', () => fixture);

async function app(path: string) {
    window.history.replaceState({}, '', path);
    vi.resetModules();
    const { App } = await import('./App');
    render(<App />);
}

afterEach(() => {
    cleanup();
    fixture.routes = [];
    vi.mocked(devViewOn).mockReturnValue(false);
    window.history.replaceState({}, '', '/');
});

describe('the shell', () => {
    test('with no family ported, says so on the start page and draws an empty navigation', async () => {
        await app('/');
        const title = screen.getByRole('heading', { level: 1 });
        expect(title.textContent).toBe('Brix for React');
        expect(title.nextElementSibling?.textContent).toMatch(/^No family is ported yet\./);
        for (const nav of screen.getAllByRole('navigation')) {
            expect(nav.querySelectorAll('a')).toHaveLength(0);
        }
        // The masthead's way home, and the two switch strips: the header's and the menu's.
        expect(screen.getByRole('link', { name: 'Brix' }).getAttribute('href')).toBe('/');
        expect(screen.getAllByLabelText('Theme')).toHaveLength(2);
    });

    test('renders the view of the route it is on', async () => {
        fixture.routes = [{ path: '/badge', family: 'badge', view: () => <p>the badge page</p> }];
        await app('/badge');
        expect(screen.getByText('the badge page')).toBeTruthy();
        expect(screen.queryByText('Brix for React')).toBeNull();
    });

    test('draws a bleed route without the width, the padding and the sticky header', async () => {
        // The Vue shell's `bleed`: a frame wants the whole width under an unstuck header, and
        // `main` becomes a flex column so the frame's host can take the remainder.
        fixture.routes = [
            { path: '/badge', family: 'badge', view: () => <p>the badge page</p> },
            { path: '/frame-sidebar', view: () => <p>the frame page</p>, bleed: true },
        ];
        await app('/frame-sidebar');
        const main = screen.getByText('the frame page').closest('main')!;
        expect(main.className).toContain('flex-col');
        expect(main.className).toContain('h-[calc(100dvh-3rem)]');
        expect(main.className).not.toContain('max-w-6xl');
        expect(main.className).not.toContain('px-4');
        expect(main.querySelector('details')!.className).toContain('shrink-0');
        expect(main.querySelector('details')!.className).toContain('border-x-0');
        expect(document.querySelector('header')!.className).not.toContain('sticky');
        cleanup();

        await app('/badge');
        const plain = screen.getByText('the badge page').closest('main')!;
        expect(plain.className).toContain('max-w-6xl');
        expect(plain.className).not.toContain('flex-col');
        expect(plain.querySelector('details')!.className).toContain('rounded-lg');
        expect(document.querySelector('header')!.className).toContain('sticky');
    });

    test('sends anything unmatched to the start page', async () => {
        await app('/no-such-page');
        expect(window.location.pathname).toBe('/');
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Brix for React');
    });

    test('follows the back button', async () => {
        fixture.routes = [{ path: '/badge', family: 'badge', view: () => <p>the badge page</p> }];
        await app('/badge');
        act(() => {
            window.history.pushState({}, '', '/');
            window.dispatchEvent(new PopStateEvent('popstate'));
        });
        expect(screen.queryByText('the badge page')).toBeNull();
    });

    test('shows how far the port has come only in the dev view', async () => {
        await app('/');
        expect(screen.queryByTestId('progress')).toBeNull();
        cleanup();

        vi.mocked(devViewOn).mockReturnValue(true);
        await app('/');
        expect(screen.getByTestId('progress').textContent).toBe('0 of 57 families ported');
    });
});

describe('the entry point', () => {
    test('applies the stored appearance exactly once, then renders', async () => {
        const initAppearance = vi.fn();
        const initAccent = vi.fn();
        vi.doMock('@noix-dev/brix-core/appearance', async () => ({
            ...(await vi.importActual<typeof import('@noix-dev/brix-core/appearance')>(
                '@noix-dev/brix-core/appearance',
            )),
            initAppearance,
        }));
        vi.doMock('./lib/appearance', async () => ({
            ...(await vi.importActual<typeof import('./lib/appearance')>('./lib/appearance')),
            initAccent,
        }));
        // The stylesheet is the application's, not the test's: Tailwind is not loaded here.
        vi.doMock('./styles.css', () => ({}));
        document.body.innerHTML = '<div id="app"></div>';
        vi.resetModules();

        await act(async () => {
            await import('./main');
        });

        // The prefix the switch strip writes under, and the list it offers: without the list
        // a remembered name that no stylesheet binds would unbind every role at once.
        expect(initAppearance).toHaveBeenCalledTimes(1);
        expect(initAppearance).toHaveBeenCalledWith('brix', fallbackTheme, themes);
        expect(initAccent).toHaveBeenCalledTimes(1);
        expect(document.querySelector('#app')?.children.length).toBeGreaterThan(0);

        vi.doUnmock('@noix-dev/brix-core/appearance');
        vi.doUnmock('./lib/appearance');
        vi.doUnmock('./styles.css');
    });
});
