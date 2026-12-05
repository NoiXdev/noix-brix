import { mount } from '@vue/test-utils';
import { describe, expect, test, vi } from 'vitest';
import { createMemoryHistory, createRouter, RouterLink } from 'vue-router';
import CatalogueNav from './CatalogueNav.vue';

/**
 * The live catalogue has no row that is not shipped, so the status machinery (the suffix, the
 * dot and the disabled rendering) cannot be tested against it. The data module is replaced
 * instead, with one entry of each status. The component takes no prop for this on purpose:
 * test-only machinery in production code would be its own defect.
 */
vi.mock('../catalogue', () => ({
    catalogue: [
        {
            title: 'Fixture',
            entries: [
                { name: 'Alpha', status: 'shipped', route: 'alpha' },
                { name: 'Bravo', status: 'to-port' },
                { name: 'Charlie', status: 'to-build' },
            ],
        },
    ],
}));

async function mountNav() {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/', name: 'alpha', component: { template: '<i />' } }],
    });
    await router.push('/');
    await router.isReady();

    return mount(CatalogueNav, { global: { plugins: [router] } });
}

const row = (nav: Awaited<ReturnType<typeof mountNav>>, name: string) => {
    const found = nav.findAll('li').find((li) => li.text().startsWith(name));
    if (!found) {
        throw new Error(`no row starting with ${name}`);
    }

    return found;
};

describe('a catalogue that still has rows to port and build', () => {
    test('reads the status out after the name of a row that is not shipped, and only then', async () => {
        const nav = await mountNav();

        expect(row(nav, 'Alpha').text()).toBe('Alpha');
        expect(row(nav, 'Bravo').text()).toBe('Bravo, to port');
        expect(row(nav, 'Charlie').text()).toBe('Charlie, to build');
        nav.unmount();
    });

    test('colours each status dot by its own class', async () => {
        const nav = await mountNav();
        const dot = (name: string) => row(nav, name).get('[aria-hidden="true"]');

        expect(dot('Alpha').classes()).toContain('bg-primary');
        expect(dot('Bravo').classes()).toContain('bg-brand-alt');
        expect(dot('Charlie').classes()).toContain('bg-border');
        nav.unmount();
    });

    test('draws a row that is not shipped as neither a link nor focusable', async () => {
        const nav = await mountNav();
        const disabled = nav.findAll('[aria-disabled="true"]');

        // Counted first: a `for` over an empty list would pass while proving nothing.
        expect(disabled.map((el) => el.text())).toEqual(['Bravo, to port', 'Charlie, to build']);
        for (const el of disabled) {
            expect(el.element.tagName, el.text()).not.toBe('A');
            expect(el.attributes('href'), el.text()).toBeUndefined();
            expect(el.attributes('tabindex'), el.text()).toBeUndefined();
            expect(el.attributes('role'), el.text()).toBeUndefined();
        }
        expect(nav.findAllComponents(RouterLink)).toHaveLength(1);
        expect(nav.findAll('a')).toHaveLength(1);
        nav.unmount();
    });
});
