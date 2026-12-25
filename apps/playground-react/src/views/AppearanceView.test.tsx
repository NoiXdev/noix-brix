import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { applyTableDensity, applyThemeName } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

import { AppearanceView } from './AppearanceView';

const root = () => document.documentElement;

afterEach(() => {
    cleanup();
    delete root().dataset.brixTheme;
    delete root().dataset.brixTableDensity;
    delete root().dataset.brixPageDensity;
    root().classList.remove('dark');
    window.localStorage.clear();
});

const byTestId = (container: HTMLElement, id: string): HTMLElement | null =>
    container.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/**
 * Runs a state the way the instrument does, outside any `act`: the state presses a button and
 * then looks the surface up, so React has to be free to render between the two.
 */
async function drive(run: () => void | Promise<void>): Promise<void> {
    const flags = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const before = flags.IS_REACT_ACT_ENVIRONMENT;
    flags.IS_REACT_ACT_ENVIRONMENT = false;
    try {
        await run();
    } finally {
        flags.IS_REACT_ACT_ENVIRONMENT = before;
    }
}

describe('the appearance picker page', () => {
    it('takes its facts from its family', () => {
        const { container } = render(<AppearanceView />);

        // Fails if: the page names a family with no generated facts, which makes `FamilyPage` throw.
        expect(container.querySelector('h1')!.textContent).toBe('Appearance picker');
    });

    it('renders its sections, in the Vue page order', () => {
        const { container } = render(<AppearanceView />);

        const titles = [...container.querySelectorAll('h2, h3')].map(
            (heading) => heading.textContent,
        );
        expect(titles).toEqual(
            expect.arrayContaining([
                'layout="popover"',
                'layout="rows"',
                'What is applied right now',
                'Two pickers, one truth',
                'On a settings page, beside its neighbours',
                'Inside a card, the way round that works',
                'Owned by the application',
                'In a scrolling rail',
            ]),
        );
        const text = container.textContent ?? '';
        expect(text.indexOf('layout="popover"')).toBeLessThan(text.indexOf('layout="rows"'));
        expect(text.indexOf('layout="rows"')).toBeLessThan(
            text.indexOf('What is applied right now'),
        );
        expect(text.indexOf('Two pickers, one truth')).toBeLessThan(
            text.indexOf('On a settings page, beside its neighbours'),
        );
    });

    it('mounts the sixteen pickers the Vue page mounts, with the same layouts', () => {
        const { container } = render(<AppearanceView />);
        const pickers = [...container.querySelectorAll('[data-slot="appearance-picker"]')];

        expect(pickers.map((picker) => picker.getAttribute('data-layout'))).toEqual([
            'popover',
            'rows',
            // The segment block: a mode and a theme picker at each of its two widths.
            'segment',
            'segment',
            'segment',
            'segment',
            'popover',
            'rows',
            'popover',
            'rows',
            'rows',
            'rows',
            'popover',
            'popover',
            'popover',
            'popover',
        ]);
    });

    it('shows what is applied on the document root, live', () => {
        const { container } = render(<AppearanceView />);
        const badges = () =>
            [...container.querySelectorAll('dl dd')].map((cell) => cell.textContent);
        expect(badges()).toEqual(['(none)', 'light', 'normal', 'normal']);

        act(() => {
            applyThemeName('kingfisher', 'brix.theme');
            applyTableDensity('dense', 'brix.tableDensity');
        });

        expect(badges()).toEqual(['kingfisher', 'light', 'dense', 'normal']);
    });

    it('offers the four table steps and shows a picked comfortable on the root, live', () => {
        const { container } = render(<AppearanceView />);
        const badges = () =>
            [...container.querySelectorAll('dl dd')].map((cell) => cell.textContent);
        const first = byTestId(container, 'appearance-density')!;
        expect(
            [...first.querySelectorAll('[role="radio"]')].map((option) =>
                option.getAttribute('data-testid'),
            ),
        ).toEqual([
            'appearance-density-comfortable',
            'appearance-density-normal',
            'appearance-density-compact',
            'appearance-density-dense',
        ]);

        act(() => {
            fireEvent.click(byTestId(first, 'appearance-density-comfortable')!);
        });

        expect(badges()).toEqual(['(none)', 'light', 'comfortable', 'normal']);
    });

    it('declares the one open state the Vue page declares, and it opens the measured popover', async () => {
        const { container } = render(<AppearanceView />);
        const states = declared.current!;
        expect(states.map((state) => state.name)).toEqual(['the popover open']);
        const measured = container.querySelector('#appearance-measured')!;
        expect(byTestId(measured as HTMLElement, 'appearance-panel')).toBeNull();

        await drive(() => states[0]!.open());
        expect(byTestId(measured as HTMLElement, 'appearance-panel')).not.toBeNull();
        // Opening again is idempotent: the panel is already there, so the trigger is not pressed.
        await drive(() => states[0]!.open());
        expect(byTestId(measured as HTMLElement, 'appearance-panel')).not.toBeNull();

        await drive(() => states[0]!.close());
        expect(byTestId(measured as HTMLElement, 'appearance-panel')).toBeNull();
    });

    it('presses the trigger inside the measured block, not another picker on the page', async () => {
        const { container } = render(<AppearanceView />);

        await drive(() => declared.current![0]!.open());

        const open = [...container.querySelectorAll('[data-testid="appearance-panel"]')];
        expect(open).toHaveLength(1);
        expect(container.querySelector('#appearance-measured')!.contains(open[0]!)).toBe(true);
    });

    it('throws, naming what it looked for, when the trigger is not on the page', async () => {
        render(<AppearanceView />);
        document.getElementById('appearance-measured')!.remove();

        await expect(declared.current![0]!.open()).rejects.toThrow(
            'no appearance trigger inside #appearance-measured on the page',
        );
    });

    it('keeps the single offered theme demo to one theme, with the blank and the repeat dropped', () => {
        const { container } = render(<AppearanceView />);
        const single = [...container.querySelectorAll('[data-slot="appearance-picker"]')][6]!;
        fireEvent.click(single.querySelector('[data-testid="appearance-trigger"]')!);

        const options = single.querySelectorAll('[data-testid^="appearance-theme-"]');
        expect([...options].map((option) => option.getAttribute('data-testid'))).toEqual([
            'appearance-theme-kingfisher',
        ]);
    });

    it('keeps a controlled picker to the page and applies nothing', () => {
        const { container } = render(<AppearanceView />);
        const owned = [...container.querySelectorAll('[data-slot="appearance-picker"]')][9]!;
        fireEvent.click(owned.querySelector('[data-testid="appearance-mode-dark"]')!);

        expect(container.textContent).toContain('The page holds mode dark');
        expect(root().classList.contains('dark')).toBe(false);
    });

    it("names the disabled picker's reason", () => {
        const { container } = render(<AppearanceView />);
        const reason = container.querySelector('[data-slot="appearance-disabled-reason"]');

        expect(reason?.textContent).toBe('Set by the workshop manager');
    });

    it('opens the disabled popover on its reason', () => {
        const { container } = render(<AppearanceView />);
        const picker = container.querySelector('[data-demo="disabled-popover"]')!;
        fireEvent.click(picker.querySelector('[data-testid="appearance-trigger"]')!);
        const box = picker.querySelector('[data-slot="appearance-disabled-note"]');

        expect(box?.textContent).toBe('The workshop sets the appearance on this shared screen.');
        expect(document.activeElement).toBe(box);
    });
});
