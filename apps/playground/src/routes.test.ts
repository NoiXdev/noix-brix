import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, test, vi } from 'vitest';
import type { Component } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import { catalogue } from './catalogue';
import FamilyPage from './components/FamilyPage.vue';
import { fallbackRoute, routes } from './routes';
import { fallbackTheme, themes } from './themes';

// jsdom cannot paint a canvas: the chart page's charting wrapper is a bare `<canvas>`, as in its
// own suite. Everything else mounts for real.
vi.mock('vue-chartjs', () => ({
    Bar: { name: 'BarStub', props: ['data', 'options'], template: '<canvas />' },
    Line: { name: 'LineStub', props: ['data', 'options', 'plugins'], template: '<canvas />' },
    Scatter: {
        name: 'ScatterStub',
        props: ['data', 'options', 'plugins'],
        template: '<canvas />',
    },
}));

/**
 * The playground's pages are demonstrations rather than components, so there is no suite
 * per view. What is worth pinning is the wiring between them, because it is exactly the
 * breakage a person clicking through would not notice: a route whose component no longer
 * resolves looks fine until that one page is opened, and a route left out of the
 * navigation is a page nobody opens at all.
 */
describe('the route table', () => {
    /**
     * Through the rendered sidebar, not through `catalogue`. Comparing `catalogue` to itself
     * only restates the source and cannot fail; what can fail is the sidebar, the moment
     * someone writes a link by hand, drops the `v-for`, or renders a not-yet-shipped family
     * as a link that goes nowhere. So the assertion is made against the DOM the person
     * actually clicks: one anchor per shipped entry, in catalogue order, each pointing at
     * the path of the route its entry names, and every other row not an anchor at all.
     */
    test('the sidebar renders one link per shipped entry, in order, and nothing else as a link', async () => {
        const router = createRouter({
            history: createWebHistory(),
            routes: [...routes, fallbackRoute],
        });
        await router.push('/');
        await router.isReady();
        const app = mount(App, { global: { plugins: [router] } });
        const nav = app.get('nav[aria-label]');
        const entries = catalogue.flatMap((group) => group.entries);
        const shipped = entries.filter((entry) => entry.status === 'shipped');
        const links = nav.findAll('a');

        expect(links.map((link) => link.attributes('href'))).toStrictEqual(
            shipped.map((entry) => routes.find((route) => route.name === entry.route)?.path),
        );
        expect(links.map((link) => link.text())).toStrictEqual(shipped.map((entry) => entry.name));

        const rows = nav.findAll('li');
        expect(rows).toHaveLength(entries.length);
        rows.forEach((row, index) => {
            const isLink = row.find('a').exists();
            expect(isLink, entries[index]?.name).toBe(entries[index]?.status === 'shipped');
            if (!isLink) {
                expect(row.find('[aria-disabled="true"]').exists(), entries[index]?.name).toBe(
                    true,
                );
            }
        });
        app.unmount();
    });

    /**
     * The bleed routes, through the rendered shell. `main` is the anchor: today it reads
     * `mx-auto w-full max-w-6xl min-w-0 px-4 py-6`, and a frame inside that is a bordered column,
     * which is the one thing a frame must not be shown in. The width, the side padding AND the
     * vertical padding come off as a set: a host of `100dvh` less the 48px header only fits when
     * `main` adds nothing around it, so a `py-6` left behind scrolls the document by 48px.
     */
    async function shellAt(path: string) {
        const router = createRouter({
            history: createWebHistory(),
            routes: [...routes, fallbackRoute],
        });
        await router.push(path);
        await router.isReady();
        const app = mount(App, { global: { plugins: [router] } });
        await flushPromises();
        return app;
    }

    test('drops the shell’s width constraint on a bleed route', async () => {
        const app = await shellAt('/frame-sidebar');
        const main = app.get('main').element;
        // Reddened by: leaving `max-w-6xl` on `main` for a route whose meta says `bleed`.
        expect(main.className).not.toMatch(/(^|\s)max-w-6xl(\s|$)/);
        // Reddened by: leaving `px-4` on `main`.
        expect(main.className).not.toMatch(/(^|\s)px-4(\s|$)/);
        // Reddened by: leaving `py-6` on `main`, which a width-and-side-padding-only fix would do.
        expect(main.className).not.toMatch(/(^|\s)py-6(\s|$)/);
        // Reddened by: `main` losing its column or its definite height. The sidebar host is
        // `flex-1` of it, so without both the catalogue disclosure below 900px is not subtracted
        // from the host and the document scrolls by the disclosure's height.
        expect(main.className).toMatch(/(^|\s)flex(\s|$)/);
        expect(main.className).toMatch(/(^|\s)flex-col(\s|$)/);
        expect(main.className).toMatch(/(^|\s)h-\[calc\(100dvh-3rem\)\](\s|$)/);
        // Reddened by: dropping `shrink-0` from the disclosure, which lets the column squash it.
        expect(app.get('details').classes()).toContain('shrink-0');
        // Reddened by: the shell dropping the view, or the route pointing at the wrong component.
        expect(app.find('[data-slot="frame-sidebar"]').exists()).toBe(true);
        app.unmount();
    });

    test('the sidebar host takes the remainder of `main` and carries no height of its own', async () => {
        const app = await shellAt('/frame-sidebar');
        const host = app.get('[data-testid="frame-host"]').element;
        // Reddened by: the host losing `min-h-0` (a flex item then cannot shrink below its
        // content, and the frame stops fitting).
        expect(host.className).toMatch(/(^|\s)min-h-0(\s|$)/);
        // Reddened by: the host losing `flex-1`, so it no longer takes what the disclosure leaves.
        expect(host.className).toMatch(/(^|\s)flex-1(\s|$)/);
        // Reddened by: giving the host a height of its own again, `h-dvh`, `h-[calc(...)]`, `size-full`,
        // or either behind a variant or an important marker (`md:h-dvh`, `!h-dvh`).
        // A host that kept `min-h-0 flex-1` AND a height would pass the two lines above and still
        // be 48px too tall under the header, which is the document scrollbar this host exists
        // to prevent; so the absence is asserted, not only the presence.
        expect(host.className).not.toMatch(/(^|\s)(\S+:)?!?(max-|min-)?(h|size)-(?!0(\s|$))\S+/);
        app.unmount();
    });

    test('the sidebar demonstration fills the footer region and offers a switch for it', async () => {
        // The centred view's footer has no case of its own in this file, so this one is written in
        // the style of its neighbours. A region demonstrated nowhere is half-shipped.
        const app = await shellAt('/frame-sidebar');
        const footer = app.find('[data-slot="frame-footer"]');
        // Reddened by: removing the `#footer` template from `FrameSidebarView.vue`, which leaves
        // the slot empty and so draws no footer at all.
        expect(footer.exists()).toBe(true);
        expect(footer.text()).toContain('Open Tuesday to Saturday');
        // Reddened by: dropping the `Footer` switch, which leaves a reader no way to see the
        // frame without the region.
        expect(app.find('#show-footer').exists()).toBe(true);
        app.unmount();
    });

    test.each(['/frame-sidebar', '/frame-centred'])(
        'the header scrolls with the document on %s, so a frame bar sticks alone',
        async (path) => {
            const shell = await shellAt(path);
            const header = shell.get('header').element.className;
            // Reddened by: restoring `sticky` on the header for a bleed route. The frame's own
            // `top-0` bar and the header are both on rung 30 (0018), and DOM order decides.
            expect(header).not.toMatch(/(^|\s)sticky(\s|$)/);
            // Reddened by: dropping `h-12` from the header; `main`'s `100dvh - 3rem` is that 48px.
            expect(header).toMatch(/(^|\s)h-12(\s|$)/);
            shell.unmount();
        },
    );

    test('the header stays sticky on an ordinary route', async () => {
        // The control: without it a header that is never sticky passes the case above.
        const shell = await shellAt('/button');
        const header = shell.get('header').element.className;
        // Reddened by: dropping the stickiness for every route rather than for `bleed` ones.
        expect(header).toMatch(/(^|\s)sticky(\s|$)/);
        expect(header).toMatch(/(^|\s)top-0(\s|$)/);
        shell.unmount();
    });

    test('the centred view leaves the frame bar where the frame puts it', async () => {
        const shell = await shellAt('/frame-centred');
        // Reddened by: putting an offset back on the frame's bar through `data-slot`, or any
        // `top-*` class on the frame's root; a consumer must not reach into the frame's internals.
        expect(shell.get('[data-slot="frame-centred"]').element.className).not.toMatch(
            /frame-bar|(^|[\s:])top-/,
        );
        shell.unmount();
    });

    test('the centred view hands its width choice to the frame', async () => {
        const shell = await shellAt('/frame-centred');
        const column = () => shell.get('[data-slot="frame-content"]').element.className;
        // The step the view starts on, which is also the frame's own default.
        expect(column()).toMatch(/(^|\s)max-w-\[560px\](\s|$)/);

        await shell.get('[data-testid="column-width-wide"]').trigger('click');
        // Reddened by: dropping `:width` from the view's `<FrameCentred>`, or wiring the choice
        // to a ref the frame never reads. The frame's own suite proves which figure each step
        // is; this case proves only that the control reaches the prop, which is the join the
        // unit suites cannot see.
        expect(column()).toMatch(/(^|\s)max-w-\[672px\](\s|$)/);
        expect(column()).not.toMatch(/(^|\s)max-w-\[560px\](\s|$)/);
        shell.unmount();
    });

    test('keeps the width constraint on an ordinary route', async () => {
        // The control: without it a shell that constrains nothing passes the cases around it.
        const app = await shellAt('/button');
        const main = app.get('main').element;
        // Reddened by: dropping the constraint for every route rather than for `bleed` ones.
        expect(main.className).toMatch(/(^|\s)max-w-6xl(\s|$)/);
        expect(main.className).toMatch(/(^|\s)px-4(\s|$)/);
        expect(main.className).toMatch(/(^|\s)py-6(\s|$)/);
        app.unmount();
    });

    test('drops it on the centred route too, where the document keeps scrolling', async () => {
        const app = await shellAt('/frame-centred');
        const main = app.get('main').element;
        // Reddened by: marking only the sidebar route `bleed`.
        expect(main.className).not.toMatch(/(^|\s)max-w-6xl(\s|$)/);
        // Reddened by: adding `overflow-hidden` (or any overflow) to `main` on a bleed route. The
        // centred frame owns no scroll, and the document keeps it only while the frame spills out
        // of `main`'s definite height visibly; clipping or scrolling `main` moves the scroll off
        // the document.
        expect(main.className).not.toMatch(/(^|[\s:])!?overflow(-[xy])?-/);
        expect(app.find('[data-slot="frame-centred"]').exists()).toBe(true);
        app.unmount();
    });

    test('a bleed route keeps the header and the catalogue, and only the bordered column goes', async () => {
        const app = await shellAt('/frame-centred');
        // Reddened by: a bleed route that drops the shell, stranding the reader without a way back.
        expect(app.find('header a[href="/"]').exists()).toBe(true);
        expect(app.find('nav[aria-label]').exists()).toBe(true);
        // Reddened by: wrapping a bleed view in `FamilyPage`'s bordered column.
        expect(app.findComponent(FamilyPage).exists()).toBe(false);
        app.unmount();
    });

    test('every route carries a navigation label', () => {
        for (const route of routes) {
            expect(route.meta.nav.trim(), `${route.path} has no label`).not.toBe('');
        }
    });

    test('no two routes share a path, a name or a navigation label', () => {
        expect(new Set(routes.map((route) => route.path)).size).toBe(routes.length);
        expect(new Set(routes.map((route) => route.name)).size).toBe(routes.length);
        expect(new Set(routes.map((route) => route.meta.nav)).size).toBe(routes.length);
    });

    test('there is a route for the root path', () => {
        expect(routes.map((route) => route.path)).toContain('/');
    });

    // The image serves index.html for every path that is not a file, so an unmatched URL
    // reaches the application rather than a 404. Without a catch-all the router renders
    // nothing and the visitor gets a blank page.
    test('anything unmatched goes to the overview, and the catch-all is not a page', () => {
        expect(fallbackRoute.path).toBe('/:pathMatch(.*)*');
        expect(fallbackRoute.redirect).toBe('/');
        expect(routes.map((route) => route.path)).not.toContain(fallbackRoute.path);
    });

    test('every route resolves to a component', { timeout: 30000 }, async () => {
        for (const route of routes) {
            const loaded = (await route.component()) as { default?: unknown };
            expect(loaded.default, `${route.path} has no default export`).toBeTruthy();
        }
    });

    /**
     * Resolving a view is not rendering it: a page whose `setup()` throws (FamilyPage refuses a
     * family page with no "In a form" section, and one with no generated facts) still resolves
     * to a good default export. So every route is mounted, under the router, and a failure
     * names the route it came from.
     *
     * **The timeout is explicit because this case mounts the whole catalogue**, as its sibling
     * above imports it. Measured on an idle machine: this case ran 2902 ms before the comment
     * family's page existed and 3202 ms after it — that page draws six rich editors, which makes
     * it the heaviest view here, but 300 ms against a 5000 ms budget is not what decides it. The
     * budget was already 58% consumed before this slice, so both cases pass alone and fail under
     * load: this one failed in 2 of 4 full runs here, in 3 of 3 for a reviewer whose machine was
     * running three agents, and in 0 of 3 on an idle one — and when this one was given more room
     * the SIBLING crossed instead, at 5009 ms, because whichever of the two runs first pays the
     * import cost and the other reads a warm module cache. So it is neither one case nor one
     * page: two cases that walk sixty views are not measuring speed, and a budget this tight
     * turns every future page into a coin flip for whoever adds it. Both are raised rather than
     * shaved.
     */
    test('every route mounts without throwing', { timeout: 30000 }, async () => {
        const router = createRouter({
            history: createWebHistory(),
            routes: [...routes, fallbackRoute],
        });
        // The chart page reads these roles to paint; no stylesheet is loaded here to declare them.
        const roles = ['--background', '--foreground', '--card', '--primary', '--border'];
        const series = [1, 2, 3, 4, 5].map((n) => `--series-${n}`);
        for (const role of [
            ...roles,
            '--muted-foreground',
            '--ring',
            '--warning',
            '--warning-on-wash',
            '--success',
            ...series,
        ]) {
            document.documentElement.style.setProperty(role, '#336699');
        }
        // jsdom has no `ResizeObserver`, which the slider engine measures each thumb with.
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe(): void {}
                unobserve(): void {}
                disconnect(): void {}
            },
        );
        const failures: string[] = [];
        for (const route of routes) {
            const loaded = (await route.component()) as { default: Component };
            await router.push(route.path);
            await router.isReady();
            try {
                const page = mount(loaded.default, { global: { plugins: [router] } });
                await flushPromises();
                page.unmount();
            } catch (error) {
                failures.push(
                    `${String(route.name)}: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
        }
        document.documentElement.removeAttribute('style');
        vi.unstubAllGlobals();
        expect(failures, 'routes whose view threw on mount').toEqual([]);
    });
});

describe('the entry point', () => {
    test('applies the stored appearance exactly once, before mounting', async () => {
        const initAppearance = vi.fn();
        vi.doMock('@noix-dev/brix-core', async () => {
            const actual =
                await vi.importActual<typeof import('@noix-dev/brix-core')>('@noix-dev/brix-core');

            return { ...actual, initAppearance };
        });
        // The stylesheet is the application's, not the test's: Tailwind is not loaded here.
        vi.doMock('./styles.css', () => ({}));

        document.body.innerHTML = '<div id="app"></div>';
        await import('./main');

        expect(initAppearance).toHaveBeenCalledTimes(1);
        // The storage prefix has to be the one the picker in the header is given, or a pick
        // would be written where nothing reads it back. The theme list has to be passed as
        // well, and be the list the picker offers: without it a remembered name that no
        // longer exists is written onto the document, matches no stylesheet, and unbinds
        // every role at once — a blank page with nothing on the console.
        expect(initAppearance).toHaveBeenCalledWith('brix', fallbackTheme, themes, {
            contentWidth: true,
        });
        expect(themes).toContain(fallbackTheme);
        expect(document.querySelector('#app')?.children.length).toBeGreaterThan(0);

        vi.doUnmock('@noix-dev/brix-core');
        vi.doUnmock('./styles.css');
    });
});
