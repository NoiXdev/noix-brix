import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
    applyPageDensity,
    applyTableDensity,
    applyTheme,
    applyThemeName,
} from '@noix-dev/brix-core/appearance';
import { SwitchStrip } from './SwitchStrip';

/**
 * The real functions, watched: the strip must reach the document through the package's own
 * `apply*` calls (which notify every subscriber, the contrast instrument among them), and the
 * keys it passes are the point of half these cases.
 */
vi.mock('@noix-dev/brix-core/appearance', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@noix-dev/brix-core/appearance')>();
    return {
        ...actual,
        applyThemeName: vi.fn(actual.applyThemeName),
        applyTheme: vi.fn(actual.applyTheme),
        applyTableDensity: vi.fn(actual.applyTableDensity),
        applyPageDensity: vi.fn(actual.applyPageDensity),
    };
});

const root = () => document.documentElement;
const choose = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
    vi.clearAllMocks();
    root().dataset.brixTheme = 'graphite';
});

afterEach(() => {
    cleanup();
    root().removeAttribute('data-brix-theme');
    root().removeAttribute('data-brix-table-density');
    root().removeAttribute('data-brix-page-density');
    root().removeAttribute('data-brix-accent');
    root().classList.remove('dark');
    window.localStorage.clear();
});

describe('the switch strip', () => {
    test('applies a chosen theme through applyThemeName, under the theme key', () => {
        render(<SwitchStrip />);
        choose('Theme', 'kingfisher');

        expect(applyThemeName).toHaveBeenCalledWith('kingfisher', 'brix.theme');
        expect(root().dataset.brixTheme).toBe('kingfisher');
    });

    test('offers exactly the themes the stylesheet imports', () => {
        render(<SwitchStrip />);
        const options = [...(screen.getByLabelText('Theme') as HTMLSelectElement).options];
        expect(options.map((option) => option.value)).toEqual(['kingfisher', 'graphite', 'noix']);
    });

    // Invariant 6: `applyTheme` is the MODE, whatever its name says, and it goes under `.mode`.
    test('applies the colour mode through applyTheme, under the mode key', () => {
        render(<SwitchStrip />);
        choose('Mode', 'dark');

        expect(applyTheme).toHaveBeenCalledWith('dark', 'brix.mode');
        expect(root().classList.contains('dark')).toBe(true);
    });

    // Invariant 5: `normal` is the attribute's absence. A strip that wrote
    // `data-brix-table-density="normal"` would fire the presence rule in density.css on a page
    // whose owner chose the default.
    test('leaves no table-density attribute on the root after `normal`', () => {
        render(<SwitchStrip />);
        choose('Table density', 'dense');
        expect(root().getAttribute('data-brix-table-density')).toBe('dense');

        choose('Table density', 'normal');
        expect(applyTableDensity).toHaveBeenLastCalledWith('normal', 'brix.tableDensity');
        expect(root().hasAttribute('data-brix-table-density')).toBe(false);
    });

    test('leaves no page-density attribute on the root after `normal`', () => {
        render(<SwitchStrip />);
        choose('Page density', 'compact');
        expect(root().getAttribute('data-brix-page-density')).toBe('compact');

        choose('Page density', 'normal');
        expect(applyPageDensity).toHaveBeenLastCalledWith('normal', 'brix.pageDensity');
        expect(root().hasAttribute('data-brix-page-density')).toBe(false);
    });

    test('puts an accent set on the root, and takes it off again for `none`', () => {
        render(<SwitchStrip />);
        choose('Accent', 'indigo');
        expect(root().getAttribute('data-brix-accent')).toBe('indigo');

        choose('Accent', 'none');
        expect(root().hasAttribute('data-brix-accent')).toBe(false);
    });

    test('shows what is applied, read back from the document and the keys', () => {
        window.localStorage.setItem('brix.mode', 'system');
        root().dataset.brixTheme = 'noix';
        root().dataset.brixPageDensity = 'dense';
        render(<SwitchStrip />);

        expect(screen.getByLabelText('Theme')).toHaveProperty('value', 'noix');
        // The stored preference, not the resolved colour: `system` is a choice of its own.
        expect(screen.getByLabelText('Mode')).toHaveProperty('value', 'system');
        expect(screen.getByLabelText('Table density')).toHaveProperty('value', 'normal');
        expect(screen.getByLabelText('Page density')).toHaveProperty('value', 'dense');
        expect(screen.getByLabelText('Accent')).toHaveProperty('value', 'none');
    });

    // The shell draws two strips (the header's, and the one in the narrow-screen disclosure),
    // so a change made through either, or through anything else that calls `apply*`, has to
    // reach both.
    test('follows a change it did not make', () => {
        render(<SwitchStrip />);
        act(() => {
            applyThemeName('kingfisher', 'brix.theme');
        });
        expect(screen.getByLabelText('Theme')).toHaveProperty('value', 'kingfisher');
    });

    test('draws every control with the focus recipe', () => {
        render(<SwitchStrip />);
        for (const select of screen.getAllByRole('combobox')) {
            expect(select.className).toMatch(/(^|\s)focus-visible:ring-2(\s|$)/);
            expect(select.className).toMatch(/(^|\s)focus-visible:ring-ring(\s|$)/);
            expect(select.className).toMatch(/(^|\s)focus-visible:ring-offset-2(\s|$)/);
            expect(select.className).toMatch(/(^|\s)focus-visible:ring-offset-background(\s|$)/);
        }
    });
});
