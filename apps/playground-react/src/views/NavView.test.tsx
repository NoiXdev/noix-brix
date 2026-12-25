import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { family: string | undefined; current: OpenState[] | undefined } = {
    family: undefined,
    current: undefined,
};
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.family = props.family;
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

import { NavView } from './NavView';

installDomShims();
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

/**
 * What this suite can and cannot be, restated from the Vue page's suite case for case. jsdom
 * computes no layout and resolves no cascade, so every figure this family draws — the column's
 * 216px in a flex row, the panel's position beside the rail, the hidden separator of the first
 * band, the focus ring's colour — has to be read in a browser and is not asserted here. What is
 * asserted is the page's STRUCTURE: that the demonstrations the readings are taken against are on
 * the page and in the shape they are read in, that both doors draw one menu, and that the two
 * surfaces the contrast walk cannot see at rest can be opened and closed in turn.
 */
function mountPage() {
    return render(<NavView />, {
        container: document.body.appendChild(document.createElement('div')),
    });
}

const ROWS = '[data-slot="nav-item"], [data-slot="nav-group-trigger"]';

const flyouts = (): number => document.querySelectorAll('[data-slot="nav-flyout"]').length;

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** Every row of one column, in document order, as the text and the state it draws. */
function rowsOf(door: string): string[] {
    return [...byTestId(door)!.querySelectorAll(ROWS)].map((row) => {
        const expanded = row.getAttribute('aria-expanded');
        const state = [
            row.getAttribute('aria-current') === 'page' ? 'current' : '',
            expanded === null ? '' : `expanded=${expanded}`,
        ]
            .filter(Boolean)
            .join(' ');

        return `${(row.textContent ?? '').replace(/\s+/g, ' ').trim()} [${state}]`;
    });
}

describe('the navigation page', () => {
    it('takes its facts from the nav family and names the two surfaces the walk has to open', () => {
        // Reddened by: dropping one of the two states, which is how a surface goes unmeasured
        // while the panel still reports a clean page.
        mountPage();
        expect(declared.family).toBe('nav');
        expect(declared.current?.map((state) => state.name)).toEqual([
            "the rail's cascade, two links deep",
            'the complete drawer, from the menu button',
            'the drawer over the page',
            "the tab bar's More sheet",
        ]);
    });

    it('draws one menu through both doors: the same rows, the same disclosure, the same current page', () => {
        // Reddened by: renaming one label in `items`, dropping the `current` from the markup
        // door's Manufacturers row, or starting `assembliesOpen` at true.
        mountPage();
        const markup = rowsOf('door-markup');

        expect(markup).toEqual(rowsOf('door-object'));
        expect(markup).toEqual([
            'Overview []',
            'Catalog [expanded=true]',
            'Manufacturers [current]',
            'Assemblies [expanded=false]',
            'Wheels [expanded=false]',
            'Rims []',
            'Spokes []',
            'Drivetrain []',
            'Price lists []',
            'Users []',
            'Settings []',
        ]);
    });

    it('keeps the expanded column in a flex row, beside a pane that does not shrink', () => {
        // Reddened by: making the demonstration's wrapper a `grid`, or putting the column in a
        // box of its own beside the pane rather than in the row with it.
        mountPage();
        const row = byTestId('depths')!;
        expect(row.classList).toContain('flex');

        const first = row.firstElementChild;
        expect(first?.getAttribute('data-slot')).toBe('nav-sidebar');
        expect(first?.nextElementSibling?.textContent).toContain('over-constrained');
    });

    it('draws the column four levels deep, the deepest row inside three groups', () => {
        // Reddened by: flattening `items` so Wheels holds no children of its own, which leaves
        // the indent's CLAMP undrawn.
        mountPage();
        const depths = byTestId('depths')!;
        const deepest = [...depths.querySelectorAll('[data-slot="nav-item"]')].find(
            (row) => row.textContent?.trim() === 'Rims',
        );
        expect(deepest, 'the row at the fourth level').toBeDefined();

        let kids = 0;
        for (let el: Element | null = deepest!; el !== null; el = el.parentElement) {
            if (el.getAttribute('data-slot') === 'nav-group-kids') kids += 1;
        }
        expect(kids).toBe(3);
        const pads = [...depths.querySelectorAll('[data-slot="nav-group-kids"]')].map((kid) =>
            [...kid.classList].find((name) => name.startsWith('ps-')),
        );
        expect(pads).toEqual(['ps-[22px]', 'ps-[15px]', 'ps-[13px]']);
    });

    it('opens the cascade two links deep, beside the panel above it rather than inside it', async () => {
        // Reddened by: pressing the row inside the first panel and expecting one panel, which is
        // what a flyout that opened its children in place would leave behind.
        mountPage();
        const states = declared.current!;
        expect(flyouts()).toBe(0);

        await act(async () => {
            await states[0]!.open();
        });
        expect(flyouts()).toBe(2);
        const [first, second] = [...document.querySelectorAll('[data-slot="nav-flyout"]')];
        expect(first!.contains(second!)).toBe(false);
        expect(second!.textContent).toContain('Wheels');

        await act(async () => {
            await states[0]!.close();
        });
        expect(flyouts()).toBe(0);
    });

    it('opens the drawer as a dialog over the page, with the column inside the panel', async () => {
        // Reddened by: dropping `drawer` from the demonstration's column, which draws it in the
        // page instead and leaves the walk reading a menu with no scrim over anything.
        mountPage();
        const states = declared.current!;
        expect(byTestId('nav-drawer')).toBeNull();

        await act(async () => {
            await states[2]!.open();
        });
        const panel = document.querySelector('[role="dialog"]');
        const column = byTestId('nav-drawer');
        expect(panel).not.toBeNull();
        expect(panel!.contains(column)).toBe(true);
        expect(document.querySelectorAll('[data-testid="dialog-overlay"]')).toHaveLength(1);

        await act(async () => {
            await states[2]!.close();
        });
        expect(byTestId('nav-drawer')).toBeNull();
    });

    // Reddened by: dropping a scene, losing the frame's tab bar prop (the bar would be fixed), or
    // marking the wrong entry current in a scene.
    it("draws the tab bar's scenes inside a frame, each with its own current entry", () => {
        mountPage();
        const scene = (id: string) => byTestId(id)!;
        const current = (id: string) =>
            [...scene(id).querySelectorAll('[data-slot="nav-tab"][aria-current="page"]')].map(
                (tab) => tab.textContent ?? '',
            );
        expect(current('nav-tab-bar-rest')[0]).toContain('Bench');
        expect(current('nav-tab-bar-sheet')).toEqual([]);
        expect(
            scene('nav-tab-bar-sheet')
                .querySelector('[data-slot="nav-tab-more"]')!
                .hasAttribute('data-current'),
        ).toBe(true);
        expect(current('nav-tab-bar-touch')[0]).toContain('Parts');
        expect(scene('nav-tab-bar-touch').textContent).toContain('Customers and suppliers');
        expect(
            scene('nav-tab-bar-touch').closest('[data-brix-control-size="touch"]'),
        ).not.toBeNull();
        for (const id of ['nav-tab-bar-rest', 'nav-tab-bar-sheet', 'nav-tab-bar-touch']) {
            expect(scene(id).classList.contains('fixed')).toBe(false);
            expect(scene(id).closest('[data-slot="frame-tab-bar"]')).not.toBeNull();
        }
    });

    it("opens the tab bar's More sheet on the column's ground and closes it on Escape", async () => {
        // Reddened by: dropping `more` from the resting scene, which leaves the walk no sheet.
        mountPage();
        const states = declared.current!;
        const sheet = () => document.querySelector('[data-slot="nav-tab-sheet"]');
        expect(sheet()).toBeNull();

        await act(async () => {
            await states[3]!.open();
        });
        expect(sheet()!.getAttribute('role')).toBe('dialog');
        expect(sheet()!.textContent).toContain('Invoices');
        expect(sheet()!.textContent).toContain('Mara Linden');

        await act(async () => {
            await states[3]!.close();
        });
        expect(sheet()).toBeNull();
    });

    it('draws the counts, says the total on the menu button and opens the complete drawer', async () => {
        // Reddened by: dropping `countCap`, the danger tone on Messages, `onWaitingChange` or the
        // drawer's `brand`.
        mountPage();
        const parts = [
            ...document.querySelectorAll('[data-testid="counted-column"] [data-slot="nav-item"]'),
        ].find((row) => row.textContent?.includes('Parts'))!;
        expect(parts.querySelector('[aria-hidden="true"]')!.textContent).toBe('99+');
        expect(parts.querySelector('.sr-only')!.textContent).toBe('120 to reorder');
        expect(
            document
                .querySelector('[data-testid="counted-rail"] [title="Messages"]')!
                .getAttribute('aria-label'),
        ).toBe('Messages, 3 unread');
        const button = byTestId('menu-button')!;
        expect(button.getAttribute('aria-label')).toBe('Menu, 139 waiting');
        expect(button.hasAttribute('aria-describedby')).toBe(false);

        const states = declared.current!;
        await act(async () => {
            await states[1]!.open();
        });
        const head = byTestId('nav-phone-drawer')!
            .closest('[role="dialog"]')!
            .querySelector('[data-slot="nav-sidebar-head"]');
        expect(head?.textContent).toContain('Spoke & Chain');
        // Reddened by: the drawer's user menu drawn as the avatar, or the sign-out row without the
        // destructive recipe.
        const footer = byTestId('nav-phone-drawer')!
            .closest('[role="dialog"]')!
            .querySelector('[data-slot="nav-sidebar-footer"]')!;
        expect(footer.querySelector('[data-slot="user-menu-trigger"]')!.className).toContain(
            'w-full',
        );
        const signOut = [...footer.querySelectorAll('[data-slot="nav-item"]')].find((row) =>
            row.textContent?.includes('Sign out'),
        )!;
        expect(signOut.className.split(' ')).toEqual(
            expect.arrayContaining(['text-destructive', 'hover:text-sidebar-accent-foreground']),
        );
        await act(async () => {
            await states[1]!.close();
        });
    });

    it('pins a footer below thirty scrolling rows, and closes the drawer on navigation', async () => {
        // Reddened by: dropping `footer`, or `closeOnNavigate` from the drawer.
        mountPage();
        const column = document.querySelector(
            '[data-testid="footer-column"] [data-slot="nav-sidebar-column"]',
        )!;
        const rows = column.querySelector('[data-slot="nav-sidebar"]')!;
        expect(rows.querySelectorAll('[data-slot="nav-item"]')).toHaveLength(30);
        const footer = column.querySelector('[data-slot="nav-sidebar-footer"]')!;
        expect(footer.querySelector('[data-slot="idle-timer"]')).not.toBeNull();
        expect(footer.textContent).toContain('Sign out');
        // Reddened by: a row or the footer row without an icon, which the rail draws empty.
        expect(rows.querySelectorAll('[data-slot="nav-item"] svg')).toHaveLength(30);
        expect(footer.querySelector('[data-slot="nav-item"] svg')).not.toBeNull();

        const states = declared.current!;
        await act(async () => {
            await states[2]!.open();
        });
        const row = byTestId('nav-drawer')!.querySelector<HTMLElement>('[data-slot="nav-item"]')!;
        await act(async () => {
            row.dispatchEvent(
                new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
            );
        });
        expect(byTestId('nav-drawer')).toBeNull();
    });

    it('closes the drawer when the window widens past md', async () => {
        // Reddened by: dropping `closeAbove` from the drawer.
        const listeners = new Set<() => void>();
        const state = { matches: false };
        vi.stubGlobal('matchMedia', (media: string) => ({
            get matches() {
                return state.matches;
            },
            media,
            addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
            removeEventListener: (_type: string, listener: () => void) =>
                listeners.delete(listener),
        }));
        try {
            mountPage();
            const states = declared.current!;
            await act(async () => {
                await states[2]!.open();
            });
            expect(byTestId('nav-drawer')).not.toBeNull();
            await act(async () => {
                state.matches = true;
                for (const listener of [...listeners]) listener();
            });
            expect(byTestId('nav-drawer')).toBeNull();
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('draws a shut group that names the page it holds', () => {
        // Reddened by: starting `shutGroupOpen` at true, which draws the current row one level in
        // and takes the label away.
        mountPage();
        const group = byTestId('shut-group')!;

        expect(
            group.querySelector('[data-slot="nav-group-trigger"]')!.getAttribute('aria-expanded'),
        ).toBe('false');
        expect(group.querySelector('[data-slot="nav-group-holds"]')!.textContent).toContain(
            'Price lists',
        );
    });

    it('draws one accent strip, in the document’s own theme and not in a nested one', () => {
        // Reddened by: putting `data-brix-theme` back on the strip or on anything inside it, and
        // by dropping a band's shut group, which is where the ink an accent set rebinds is drawn.
        mountPage();
        const strip = byTestId('themes')!;

        expect(strip.querySelectorAll('[data-brix-theme]')).toHaveLength(0);
        expect(strip.getAttribute('data-brix-theme')).toBeNull();
        const bands = [...strip.querySelectorAll('[data-slot="nav-section"]')];
        expect(bands.map((band) => band.getAttribute('data-brix-accent'))).toEqual([
            'teal',
            'amber',
            'indigo',
        ]);
        expect(
            bands.map((band) => band.querySelectorAll('[data-slot="nav-group-holds"]').length),
        ).toEqual([1, 1, 1]);
    });

    it('shows a rail with a top render function above its first band and a rail without one', () => {
        // Reddened by: leaving one band in either rail, which leaves nothing on the page drawing
        // a separator that is NOT hidden.
        mountPage();

        for (const rail of ['rail-with-top', 'rail-plain']) {
            const column = byTestId(rail)!;
            expect(column.querySelectorAll('[data-slot="nav-section"]'), rail).toHaveLength(2);
            expect(
                column.querySelectorAll('[data-slot="nav-section-rail-sep"]'),
                rail,
            ).toHaveLength(2);
        }
        expect(
            byTestId('rail-with-top')!.querySelectorAll('[data-testid="rail-toggle"]'),
        ).toHaveLength(1);
        expect(
            byTestId('rail-plain')!.querySelectorAll('[data-testid="rail-toggle"]'),
        ).toHaveLength(0);
    });

    it('says why the contrast panel reports rows it took no reading of', () => {
        // Reddened by: removing the sentence from the states note.
        mountPage();
        const text = (document.body.textContent ?? '').replace(/\s+/g, ' ');

        expect(text).toContain('mounted and hidden');
        expect(text).toContain('no reading of');
    });

    it('hands a row press to the application’s navigation instead of reloading the page', () => {
        // React-only: the package knows no router, so the page routes through `onNavigate`.
        // Reddened by: dropping `onNavigate` from a column, which leaves the press to the browser.
        mountPage();
        const before = window.location.pathname;
        const row = [
            ...byTestId('depths')!.querySelectorAll<HTMLAnchorElement>('a[data-slot="nav-item"]'),
        ].find((link) => link.textContent?.trim() === 'Overview')!;
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        act(() => {
            row.dispatchEvent(event);
        });

        expect(event.defaultPrevented).toBe(true);
        expect(window.location.pathname).toBe('/overview');
        window.history.replaceState({}, '', before);
    });

    it('writes the base path into every row and the current page under a non-root base, and routes without it', async () => {
        // A row's `href` is its `to` verbatim, so under `/react/` a middle press or "open in new
        // tab" follows exactly what the page wrote. Reddened by: writing a bare `to` or `current`
        // in any column, or a `followRow` that does not take the base off again.
        vi.stubEnv('BASE_URL', '/react/');
        window.history.replaceState({}, '', '/react/nav');
        vi.resetModules();
        try {
            const { NavView: Based } = await import('./NavView');
            render(<Based />);

            const hrefs = [
                ...document.querySelectorAll<HTMLAnchorElement>('a[data-slot="nav-item"]'),
            ].map((link) => link.getAttribute('href') ?? '');
            expect(hrefs.length).toBeGreaterThan(0);
            expect(hrefs.filter((href) => !href.startsWith('/react/'))).toEqual([]);
            // `current` is compared with the based `to`, so the marked row is still found.
            const marked = [...byTestId('depths')!.querySelectorAll('[aria-current="page"]')];
            expect(marked.map((row) => row.textContent?.trim())).toEqual(['Rims']);

            const row = [
                ...byTestId('depths')!.querySelectorAll<HTMLAnchorElement>(
                    'a[data-slot="nav-item"]',
                ),
            ].find((link) => link.textContent?.trim() === 'Overview')!;
            expect(row.getAttribute('href')).toBe('/react/overview');
            act(() => {
                row.dispatchEvent(
                    new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
                );
            });
            expect(window.location.pathname).toBe('/react/overview');
        } finally {
            vi.unstubAllEnvs();
            window.history.replaceState({}, '', '/');
        }
    });
});
