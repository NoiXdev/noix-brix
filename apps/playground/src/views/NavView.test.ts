import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import NavView from './NavView.vue';

enableAutoUnmount(afterEach);

/**
 * What this suite can and cannot be. jsdom computes no layout and resolves no cascade, so every
 * figure this family draws — the column's 216px in a flex row, the panel's position beside the
 * rail, the chevron's 15px, the hidden separator of the first band, the focus ring's colour —
 * was read in a browser and is written in the task's report, not asserted here. What is asserted
 * is the page's STRUCTURE: that the demonstrations the readings were taken against are on the
 * page and in the shape they were read in, that both doors draw one menu, and that the two
 * surfaces the contrast walk cannot see at rest can be opened and closed in turn.
 */
async function mountPage() {
    const page = mount(NavView, { attachTo: document.body });
    await flushPromises();

    return page;
}

async function declared(): Promise<OpenState[]> {
    const page = await mountPage();

    return page.findComponent(FamilyPage).props('openStates') ?? [];
}

const ROWS = '[data-slot="nav-item"], [data-slot="nav-group-trigger"]';

const flyouts = (): number => document.querySelectorAll('[data-slot="nav-flyout"]').length;

/** Every row of one column, in document order, as the text and the state it draws. */
function rowsOf(page: Awaited<ReturnType<typeof mountPage>>, door: string): string[] {
    const column = page.get(`[data-testid="${door}"]`);

    return column.findAll(ROWS).map((row) => {
        const state = [
            row.attributes('aria-current') === 'page' ? 'current' : '',
            row.attributes('aria-expanded') === undefined
                ? ''
                : `expanded=${row.attributes('aria-expanded')}`,
        ]
            .filter(Boolean)
            .join(' ');

        return `${row.text().replace(/\s+/g, ' ').trim()} [${state}]`;
    });
}

describe('the navigation page', () => {
    it('takes its facts from the nav family and names the two surfaces the walk has to open', async () => {
        // Reddened by: dropping one of the two states, which is how a surface goes unmeasured
        // while the panel still reports a clean page.
        const page = await mountPage();
        expect(page.findComponent(FamilyPage).props('family')).toBe('nav');
        expect(
            (page.findComponent(FamilyPage).props('openStates') ?? []).map((s) => s.name),
        ).toEqual([
            "the rail's cascade, two links deep",
            'the complete drawer, from the menu button',
            'the drawer over the page',
            "the tab bar's More sheet",
        ]);
    });

    // Reddened by: dropping a scene, losing the frame's tab bar slot (the bar would be fixed), or
    // marking the wrong entry current in a scene.
    it("draws the tab bar's scenes inside a frame, each with its own current entry", async () => {
        const page = await mountPage();
        const scene = (id: string) => page.get(`[data-testid="${id}"]`);
        const current = (id: string) =>
            scene(id)
                .findAll('[data-slot="nav-tab"][aria-current="page"]')
                .map((tab) => tab.text());
        expect(current('nav-tab-bar-rest')[0]).toContain('Bench');
        expect(current('nav-tab-bar-sheet')).toEqual([]);
        expect(
            scene('nav-tab-bar-sheet').get('[data-slot="nav-tab-more"]').attributes(),
        ).toHaveProperty('data-current');
        expect(current('nav-tab-bar-touch')[0]).toContain('Parts');
        expect(scene('nav-tab-bar-touch').text()).toContain('Customers and suppliers');
        expect(
            scene('nav-tab-bar-touch').element.closest('[data-brix-control-size="touch"]'),
        ).not.toBeNull();
        for (const id of ['nav-tab-bar-rest', 'nav-tab-bar-sheet', 'nav-tab-bar-touch']) {
            expect(scene(id).classes()).not.toContain('fixed');
            expect(scene(id).element.closest('[data-slot="frame-tab-bar"]')).not.toBeNull();
        }
    });

    it('draws one menu through both doors: the same rows, the same disclosure, the same current page', async () => {
        // The record's own claim about the two doors — "neither can have an edge over the other"
        // — and the only test on this page that would catch the doors drifting apart.
        // Reddened by: renaming one label in `items`, dropping the `current` from the markup
        // door's Manufacturers row, or starting `assembliesOpen` at true.
        const page = await mountPage();
        const markup = rowsOf(page, 'door-markup');

        expect(markup).toEqual(rowsOf(page, 'door-object'));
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

    it('keeps the expanded column in a flex row, beside a pane that does not shrink', async () => {
        // Reading 7 of the task: the 216px was measured on a class string, and nothing kept the
        // column in the layout that can take it away. This is the demonstration that does, so
        // the shape is pinned rather than left to the next edit.
        // Reddened by: making the demonstration's wrapper a `grid`, or putting the column in a
        // box of its own beside the pane rather than in the row with it.
        const page = await mountPage();
        const row = page.get('[data-testid="depths"]');
        expect(row.classes()).toContain('flex');

        const first = row.element.firstElementChild;
        expect(first?.getAttribute('data-slot')).toBe('nav-sidebar');
        expect(first?.nextElementSibling?.textContent).toContain('over-constrained');
    });

    it('draws the column four levels deep, the deepest row inside three groups', async () => {
        // Reddened by: flattening `items` so Wheels holds no children of its own, which leaves
        // the indent's CLAMP undrawn — the step from 15px to 13px only exists at the third
        // level, so with three levels on the page `ps-[13px]` was unit-test-only and the spec's
        // anti-goal for it ("a fourth level as an unreadable sliver") had never been read.
        const page = await mountPage();
        const deepest = page
            .get('[data-testid="depths"]')
            .findAll('[data-slot="nav-item"]')
            .find((row) => row.text() === 'Rims');
        expect(deepest, 'the row at the fourth level').toBeDefined();

        let kids = 0;
        for (
            let el: Element | null = deepest!.element;
            el !== null;
            el = el.parentElement as Element | null
        ) {
            if (el.getAttribute('data-slot') === 'nav-group-kids') kids += 1;
        }
        expect(kids).toBe(3);
        // The three containers the browser reading is taken on, outermost first, and the clamp
        // is the third. A class is not a drawn width — the figures are in the deviation list —
        // but which container carries which step is this page's shape and is pinned here.
        const pads = page
            .get('[data-testid="depths"]')
            .findAll('[data-slot="nav-group-kids"]')
            .map((kid) => kid.classes().find((name) => name.startsWith('ps-')));
        expect(pads).toEqual(['ps-[22px]', 'ps-[15px]', 'ps-[13px]']);
    });

    it('opens the cascade two links deep, beside the panel above it rather than inside it', async () => {
        // Reddened by: pressing the row inside the first panel and expecting one panel, which is
        // what a flyout that opened its children in place would leave behind.
        const states = await declared();
        expect(flyouts()).toBe(0);

        await states[0]!.open();
        expect(flyouts()).toBe(2);
        const [first, second] = [...document.querySelectorAll('[data-slot="nav-flyout"]')];
        expect(first!.contains(second!)).toBe(false);
        expect(second!.textContent).toContain('Wheels');

        await states[0]!.close();
        expect(flyouts()).toBe(0);
    });

    it('opens the drawer as a dialog over the page, with the column inside the panel', async () => {
        // Reddened by: dropping `drawer` from the demonstration's column, which draws it in the
        // page instead and leaves the walk reading a menu with no scrim over anything.
        const states = await declared();
        expect(document.querySelector('[data-testid="nav-drawer"]')).toBeNull();

        await states[2]!.open();
        const panel = document.querySelector('[role="dialog"]');
        const column = document.querySelector('[data-testid="nav-drawer"]');
        expect(panel).not.toBeNull();
        expect(panel!.contains(column)).toBe(true);
        expect(document.querySelectorAll('[data-testid="dialog-overlay"]')).toHaveLength(1);

        await states[2]!.close();
        expect(document.querySelector('[data-testid="nav-drawer"]')).toBeNull();
    });

    it("opens the tab bar's More sheet on the column's ground and closes it on Escape", async () => {
        // Reddened by: dropping `more` from the resting scene, which leaves the walk no sheet.
        const states = await declared();
        const sheet = () => document.querySelector('[data-slot="nav-tab-sheet"]');
        expect(sheet()).toBeNull();

        await states[3]!.open();
        expect(sheet()!.getAttribute('role')).toBe('dialog');
        expect(sheet()!.textContent).toContain('Invoices');
        expect(sheet()!.textContent).toContain('Mara Linden');

        await states[3]!.close();
        expect(sheet()).toBeNull();
    });

    it('pins a footer below thirty scrolling rows, and closes the drawer on navigation', async () => {
        // Reddened by: dropping the `#footer` slot, or `close-on-navigate` from the drawer.
        const page = await mountPage();
        const column = page.get('[data-testid="footer-column"] [data-slot="nav-sidebar-column"]');
        const rows = column.get('[data-slot="nav-sidebar"]');
        expect(rows.findAll('[data-slot="nav-item"]')).toHaveLength(30);
        const footer = column.get('[data-slot="nav-sidebar-footer"]');
        expect(footer.find('[data-slot="idle-timer"]').exists()).toBe(true);
        expect(footer.text()).toContain('Sign out');
        // Reddened by: a row or the footer row without an icon, which the rail draws empty.
        expect(rows.findAll('[data-slot="nav-item"] svg')).toHaveLength(30);
        expect(footer.find('[data-slot="nav-item"] svg').exists()).toBe(true);

        const states = await declared();
        await states[2]!.open();
        const drawer = document.querySelector('[data-testid="nav-drawer"]')!;
        const row = drawer.querySelector<HTMLElement>('[data-slot="nav-item"][href]')!;
        const stop = (event: Event) => event.preventDefault();
        document.addEventListener('click', stop);
        row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        document.removeEventListener('click', stop);
        await flushPromises();
        expect(document.querySelector('[data-testid="nav-drawer"]')).toBeNull();
    });

    it('draws the counts, says the total on the menu button and opens the complete drawer', async () => {
        // Reddened by: dropping `count-cap`, the danger tone on Messages, the `update:waiting`
        // binding or the drawer's `#brand`.
        const page = await mountPage();
        const parts = page
            .findAll('[data-testid="counted-column"] [data-slot="nav-item"]')
            .find((row) => row.text().includes('Parts'))!;
        expect(parts.get('[aria-hidden="true"]').text()).toBe('99+');
        expect(parts.get('.sr-only').text()).toBe('120 to reorder');
        expect(
            page.get('[data-testid="counted-rail"] [title="Messages"]').attributes('aria-label'),
        ).toBe('Messages, 3 unread');
        const button = page.get('[data-testid="menu-button"]');
        expect(button.attributes('aria-label')).toBe('Menu, 139 waiting');
        expect(button.attributes('aria-describedby')).toBeUndefined();

        const states = await declared();
        await states[1]!.open();
        const drawer = document.querySelector('[data-testid="nav-phone-drawer"]')!;
        const head = drawer
            .closest('[role="dialog"]')!
            .querySelector('[data-slot="nav-sidebar-head"]');
        expect(head?.textContent).toContain('Spoke & Chain');
        // Reddened by: the drawer's user menu drawn as the avatar, or the sign-out row without the
        // destructive recipe.
        const footer = drawer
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
        await states[1]!.close();
    });

    it('closes the drawer when the window widens past md', async () => {
        // Reddened by: dropping `close-above` from the drawer.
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
            const states = await declared();
            await states[2]!.open();
            expect(document.querySelector('[data-testid="nav-drawer"]')).not.toBeNull();
            state.matches = true;
            for (const listener of [...listeners]) listener();
            await flushPromises();
            expect(document.querySelector('[data-testid="nav-drawer"]')).toBeNull();
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('draws a shut group that names the page it holds', async () => {
        // The detail the record says a rebuild drops first as decoration. Reddened by: starting
        // `shutGroupOpen` at true, which draws the current row one level in and takes the label
        // away — correct behaviour, and a demonstration of something else.
        const page = await mountPage();
        const group = page.get('[data-testid="shut-group"]');

        expect(group.get('[data-slot="nav-group-trigger"]').attributes('aria-expanded')).toBe(
            'false',
        );
        expect(group.get('[data-slot="nav-group-holds"]').text()).toContain('Price lists');
    });

    it('draws one accent strip, in the document’s own theme and not in a nested one', async () => {
        // This was three columns, each with its own `data-brix-theme`, and two of the three were
        // wrong: kingfisher writes its accent sets as DESCENDANT selectors, so a nested
        // `data-brix-theme` cannot shield a column from the document's accent set — the column
        // drew one theme's surfaces under another theme's accent values, and the note told the
        // reader to disregard two thirds of what they saw.
        // Reddened by: putting `data-brix-theme` back on the strip or on anything inside it,
        // which is the shape that cannot be read; and by dropping a band's shut group, which is
        // where the ink an accent set rebinds is drawn.
        const page = await mountPage();
        const strip = page.get('[data-testid="themes"]');

        expect(strip.element.querySelectorAll('[data-brix-theme]')).toHaveLength(0);
        expect(strip.attributes('data-brix-theme')).toBeUndefined();
        const bands = [...strip.element.querySelectorAll('[data-slot="nav-section"]')];
        expect(bands.map((band) => band.getAttribute('data-brix-accent'))).toEqual([
            'teal',
            'amber',
            'indigo',
        ]);
        // The ink the accent set rebinds is on this label, and it is the figure the strip
        // exists to have measured: a band with no shut group would draw none of it.
        expect(
            bands.map((band) => band.querySelectorAll('[data-slot="nav-group-holds"]').length),
        ).toEqual([1, 1, 1]);
    });

    it('shows a rail with a #top slot above its first band and a rail without one', async () => {
        // Reading 4 of the task: the first band's separator is hidden, and the rule is "the first
        // BAND" and not "the column's first child". Both halves of the comparison have to be on
        // the page for that to be readable, and neither carries an assertion about the selector
        // that hides it — pinning its text would go red on a correct rewrite.
        // Reddened by: leaving one band in either rail, which leaves nothing on the page drawing
        // a separator that is NOT hidden, so the reading could not tell the rule from "all of
        // them are hidden".
        const page = await mountPage();

        for (const rail of ['rail-with-top', 'rail-plain']) {
            const column = page.get(`[data-testid="${rail}"]`);
            expect(column.findAll('[data-slot="nav-section"]'), rail).toHaveLength(2);
            expect(column.findAll('[data-slot="nav-section-rail-sep"]'), rail).toHaveLength(2);
        }
        expect(
            page.get('[data-testid="rail-with-top"]').findAll('[data-testid="rail-toggle"]'),
        ).toHaveLength(1);
        expect(
            page.get('[data-testid="rail-plain"]').findAll('[data-testid="rail-toggle"]'),
        ).toHaveLength(0);
    });

    it('says why the contrast panel reports rows it took no reading of', async () => {
        // The panel prints "No reading … That is not a pass" for every row inside a shut group,
        // and on this page that is the family's own mechanism rather than a gap. A reader who
        // meets the line without the explanation reads it as a defect.
        // Reddened by: removing the sentence from the states note.
        const page = await mountPage();
        const text = page.text().replace(/\s+/g, ' ');

        expect(text).toContain('mounted and hidden');
        expect(text).toContain('no reading of');
    });
});
