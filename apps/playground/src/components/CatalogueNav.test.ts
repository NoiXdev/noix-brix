import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, test, vi } from 'vitest';
import { createRouter, createWebHistory, RouterLink } from 'vue-router';
import App from '../App.vue';
import { catalogue } from '../catalogue';
import { devView } from '../lib/devView';
import { fallbackRoute, routes } from '../routes';
import CatalogueNav from './CatalogueNav.vue';

async function makeRouter() {
    const router = createRouter({
        history: createWebHistory(),
        routes: [...routes, fallbackRoute],
    });
    await router.push('/');
    await router.isReady();

    return router;
}

describe('the catalogue sidebar', () => {
    test('links what is shipped and disables what is not', async () => {
        const router = await makeRouter();
        const nav = mount(CatalogueNav, { global: { plugins: [router] } });

        expect(nav.findAllComponents(RouterLink)).toHaveLength(120); // 114 families + 6 pages
        // Nothing is left to port or build. The disabled rendering is tested against a fixture
        // catalogue in CatalogueNav.status.test.ts, since this one has no such entry.
        expect(nav.findAll('[aria-disabled="true"]')).toHaveLength(0);
        nav.unmount();
    });

    test('every row is a link, since nothing is left to port or build', async () => {
        const router = await makeRouter();
        const nav = mount(CatalogueNav, { global: { plugins: [router] } });

        // A row that is not shipped is drawn as a span; the fixture-driven file
        // CatalogueNav.status.test.ts holds that rendering. Here the whole list is anchors.
        expect(nav.findAll('li')).toHaveLength(120);
        expect(nav.findAll('a')).toHaveLength(120);
        nav.unmount();
    });

    test('carries no status suffix once every family is shipped', async () => {
        const router = await makeRouter();
        const nav = mount(CatalogueNav, { global: { plugins: [router] } });
        const row = (name: string) => nav.findAll('li').find((li) => li.text().startsWith(name));

        expect(row('Autofill')?.text()).toBe('Autofill');
        expect(row('Session')?.text()).toBe('Session');
        expect(row('Rich editor')?.text()).toBe('Rich editor');
        expect(row('Input')?.text()).toBe('Input');
        nav.unmount();
    });

    test('shows a group heading with the number of families in it, and none for pages', async () => {
        const router = await makeRouter();
        const nav = mount(CatalogueNav, { global: { plugins: [router] } });
        const controls = nav.findAll('h2').find((heading) => heading.text().includes('Controls'));

        expect(controls?.text()).toContain('27');
        const foundations = nav
            .findAll('h2')
            .find((heading) => heading.text().includes('Foundations'));
        expect(foundations?.text()).toBe('Foundations');
        nav.unmount();
    });

    test('narrows the sidebar to what the search matches, groups included', async () => {
        const router = await makeRouter();
        const nav = mount(CatalogueNav, { global: { plugins: [router] } });
        expect(nav.text()).toContain('Checkbox');

        await nav.find('input[type="search"]').setValue('chev');
        expect(nav.text()).not.toContain('Checkbox');
        expect(nav.text()).not.toContain('Controls');

        await nav.find('input[type="search"]').setValue('CHECK');
        expect(nav.text()).toContain('Checkbox');
        expect(nav.text()).toContain('Controls');
        expect(nav.text()).not.toContain('Dialog');
        nav.unmount();
    });

    test('says so when nothing matches', async () => {
        const router = await makeRouter();
        const nav = mount(CatalogueNav, { global: { plugins: [router] } });
        await nav.find('input[type="search"]').setValue('zzzz');

        expect(nav.findAll('h2')).toHaveLength(0);
        expect(nav.text()).toContain('Nothing matches');
        nav.unmount();
    });

    test('lists every entry of the catalogue, in catalogue order', async () => {
        const router = await makeRouter();
        const nav = mount(CatalogueNav, { global: { plugins: [router] } });
        const names = catalogue.flatMap((group) => group.entries.map((entry) => entry.name));

        // No row carries a status suffix any more: the text of each is its name and nothing else.
        expect(nav.findAll('li').map((row) => row.text())).toStrictEqual(names);
        nav.unmount();
    });
});

describe('the narrow-screen menu', () => {
    test('opens to the same links as the sidebar, under its own accessible name', async () => {
        const router = await makeRouter();
        const app = mount(App, { global: { plugins: [router] }, attachTo: document.body });
        const details = app.get('details');
        const summary = details.get('summary');
        expect(summary.text()).toBe('All components and pages');

        (details.element as HTMLDetailsElement).open = true;
        await details.trigger('toggle');
        expect(details.attributes('open')).toBeDefined();

        const menu = details.get('nav');
        expect(menu.attributes('aria-label')).toBe('Catalogue (menu)');
        const shipped = catalogue.flatMap((group) => group.entries).filter((e) => e.route);
        expect(menu.findAll('a').map((a) => a.attributes('href'))).toStrictEqual(
            shipped.map((entry) => routes.find((route) => route.name === entry.route)?.path),
        );

        const link = menu.findAll('a')[1];
        await link?.trigger('click');
        // The page is loaded lazily, so the route settles a moment after the click.
        await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/input'));
        await flushPromises();
        expect(details.attributes('open')).toBeUndefined();
        app.unmount();
    });
});

describe('the header', () => {
    /**
     * The wave counter is behind the dev view (`lib/devView.ts`): it measures how far through a
     * build wave we are, which is the one thing on this masthead that says nothing about the
     * design system — and at 99 of 99 it no longer says even that.
     *
     * Both halves are asserted, in this order. The first on its own would pass on a masthead
     * that rendered nothing at all, and the second is where the counter's own text is pinned,
     * which is the assertion this case inherited.
     */
    test('counts the wave for whoever asked for it, and for nobody else', async () => {
        const router = await makeRouter();

        devView.value = false;
        const plain = mount(App, { global: { plugins: [router] } });
        expect(plain.find('[data-testid="progress"]').exists()).toBe(false);
        expect(plain.text()).not.toContain('99 of 99');
        plain.unmount();

        devView.value = true;
        const armed = mount(App, { global: { plugins: [router] } });
        expect(armed.find('[data-testid="progress"]').text()).toContain('114 of 114 families');
        armed.unmount();

        devView.value = false;
    });

    /**
     * The demo is a wave's acceptance gate and doubles as the mockup a UI approval is checked
     * against, so its own chrome follows CLAUDE.md's control-state recipe too. It did not: the
     * sidebar search, the sidebar rows and the mobile menu summary each focused with a halved
     * ring and no gap, which measured 1.80-3.92 against the page — under the 3:1 a non-text
     * indicator needs — and the masthead link had no ring at all, only an underline, while
     * every control on the pages below them had been moved onto the full-strength form.
     *
     * Asserted **per site**. Collecting the four utilities over the whole mounted app would
     * pass while any one of the four sites lost any one of them, as long as another site still
     * carried it — which is the same shape of hole as `toContain` over `html()`.
     */
    test('focuses its own chrome with the control-state recipe, site by site', async () => {
        const router = await makeRouter();
        const app = mount(App, { global: { plugins: [router] } });

        const sites: [string, string][] = [
            ['the masthead link', 'header a'],
            ['the mobile menu summary', 'summary'],
            ['the sidebar search', 'input[type="search"]'],
            ['a sidebar row', 'aside nav a'],
        ];

        for (const [what, selector] of sites) {
            const classes = app.get(selector).classes();
            for (const utility of [
                'focus-visible:ring-ring',
                'focus-visible:ring-2',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ]) {
                expect(classes, `${what} (${selector}) is missing ${utility}`).toContain(utility);
            }
            // An alpha on the ring is the defect this replaced; the token match above cannot
            // see it, because `focus-visible:ring-ring/50` is a different token.
            expect(
                classes.filter((name) => name.includes('ring-ring/')),
                `${what} (${selector}) has a halved ring`,
            ).toEqual([]);
        }

        app.unmount();
    });
});
