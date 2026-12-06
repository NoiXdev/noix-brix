import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { portedPages } from '../../../playground-react/src/portedPaths';
import { routes } from '../routes';
import FrameworkSwitch from './FrameworkSwitch.vue';

afterEach(() => {
    vi.unstubAllEnvs();
});

async function mountAt(url: string) {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }],
    });
    await router.push(url);
    await router.isReady();

    return mount(FrameworkSwitch, { global: { plugins: [router] } });
}

describe('the framework switch', () => {
    test('marks Vue as current and links the same page in React', async () => {
        vi.stubEnv('VITE_PEER_URL', '/react/');
        const switcher = await mountAt('/table');
        const vue = switcher.get('[data-testid="framework-vue"]');
        const react = switcher.get('[data-testid="framework-react"]');

        expect(switcher.get('[role="group"]').attributes('aria-label')).toBe('Framework');
        expect(vue.attributes('aria-current')).toBe('true');
        expect(vue.element.tagName).toBe('SPAN');
        expect(react.element.tagName).toBe('A');
        expect(react.attributes('href')).toBe('/react/table');
        expect(switcher.find('[data-testid="framework-hint"]').exists()).toBe(false);
    });

    test('carries the hash over', async () => {
        vi.stubEnv('VITE_PEER_URL', '/react/');
        const switcher = await mountAt('/table#notes');

        expect(switcher.get('[data-testid="framework-react"]').attributes('href')).toBe(
            '/react/table#notes',
        );
    });

    test('falls back to the same host on the React dev port', async () => {
        vi.stubEnv('VITE_PEER_URL', '');
        const switcher = await mountAt('/table');

        expect(switcher.get('[data-testid="framework-react"]').attributes('href')).toBe(
            `${location.protocol}//${location.hostname}:5180/table`,
        );
    });

    test('links the start page to the start page', async () => {
        vi.stubEnv('VITE_PEER_URL', '/react/');
        const switcher = await mountAt('/');

        expect(switcher.get('[data-testid="framework-react"]').attributes('href')).toBe('/react/');
    });

    test('says so, and links nothing, where React has no such page', async () => {
        vi.stubEnv('VITE_PEER_URL', '/react/');
        // The start page is always shared, so it cannot be the page React lacks.
        const missing = routes
            .map((route) => route.path)
            .find((path) => path !== '/' && !portedPages.some((page) => page.path === path));
        expect(missing).toBeDefined();
        const switcher = await mountAt(missing as string);
        const react = switcher.get('[data-testid="framework-react"]');

        expect(react.element.tagName).toBe('SPAN');
        expect(react.attributes('role')).toBe('link');
        expect(react.attributes('aria-disabled')).toBe('true');
        expect(react.attributes('href')).toBeUndefined();
        const hint = switcher.get(`#${react.attributes('aria-describedby')}`);
        expect(hint.text()).toBe('Not ported yet');
        expect(hint.attributes('data-testid')).toBe('framework-hint');
    });

    test('carries the hint on one line and shrinks nothing', async () => {
        vi.stubEnv('VITE_PEER_URL', '/react/');
        const missing = routes
            .map((route) => route.path)
            .find((path) => path !== '/' && !portedPages.some((page) => page.path === path));
        const switcher = await mountAt(missing as string);

        // Fails if the hint loses `whitespace-nowrap`: in the header it wraps onto three lines.
        const hint = switcher.get('[data-testid="framework-hint"]').classes();
        expect(hint).toContain('whitespace-nowrap');
        // Fails if the hint is `hidden` again: it would leave every reading order below `sm`.
        expect(hint).toContain('sr-only');
        expect(hint).not.toContain('hidden');
        expect(switcher.get('[data-testid="framework-switch"]').classes()).toContain('shrink-0');
    });

    test('drops a trailing slash from the path and keeps the hash', async () => {
        vi.stubEnv('VITE_PEER_URL', '/react/');
        const switcher = await mountAt('/table/#notes');

        expect(switcher.get('[data-testid="framework-react"]').attributes('href')).toBe(
            '/react/table#notes',
        );
    });

    test('reads the setting the same with or without its trailing slash', async () => {
        vi.stubEnv('VITE_PEER_URL', '/react');
        const switcher = await mountAt('/table');

        expect(switcher.get('[data-testid="framework-react"]').attributes('href')).toBe(
            '/react/table',
        );
    });

    // Fails if the link loses its keyboard indication: the recipe's ring needs all four.
    test('draws the link with the focus recipe', async () => {
        vi.stubEnv('VITE_PEER_URL', '/react/');
        const switcher = await mountAt('/table');
        const classes = switcher.get('[data-testid="framework-react"]').classes();

        for (const utility of [
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background',
        ]) {
            expect(classes).toContain(utility);
        }
    });
});
