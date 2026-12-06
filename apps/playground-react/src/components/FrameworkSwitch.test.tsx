import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.history.replaceState({}, '', '/');
});

async function switcher(url: string, { peer = '/vue/', base = '/' } = {}) {
    vi.stubEnv('VITE_PEER_URL', peer);
    vi.stubEnv('BASE_URL', base);
    window.history.replaceState({}, '', url);
    vi.resetModules();
    const { FrameworkSwitch } = await import('./FrameworkSwitch');
    render(<FrameworkSwitch />);
}

describe('the framework switch', () => {
    test('marks React as current and links the same page in Vue', async () => {
        await switcher('/table');
        const react = screen.getByTestId('framework-react');
        const vue = screen.getByTestId('framework-vue');

        expect(screen.getByRole('group').getAttribute('aria-label')).toBe('Framework');
        expect(react.getAttribute('aria-current')).toBe('true');
        expect(react.tagName).toBe('SPAN');
        expect(vue.tagName).toBe('A');
        expect(vue.getAttribute('href')).toBe('/vue/table');
        expect(screen.queryByTestId('framework-hint')).toBeNull();
    });

    test('carries the hash over', async () => {
        await switcher('/table#notes');
        expect(screen.getByTestId('framework-vue').getAttribute('href')).toBe('/vue/table#notes');
    });

    test('falls back to the same host on the Vue dev port', async () => {
        await switcher('/table', { peer: '' });
        expect(screen.getByTestId('framework-vue').getAttribute('href')).toBe(
            `${window.location.protocol}//${window.location.hostname}:5179/table`,
        );
    });

    test('links the page inside the application, not the prefixed one', async () => {
        await switcher('/react/table', { base: '/react/' });
        expect(screen.getByTestId('framework-vue').getAttribute('href')).toBe('/vue/table');
    });

    test('links an unknown path all the same', async () => {
        await switcher('/no-such-page');
        const vue = screen.getByTestId('framework-vue');
        expect(vue.tagName).toBe('A');
        expect(vue.getAttribute('href')).toBe('/vue/no-such-page');
    });

    // Fails if the link loses its keyboard indication: the recipe's ring needs all four.
    test('draws the link with the focus recipe', async () => {
        await switcher('/table');
        const classes = screen.getByTestId('framework-vue').className.split(/\s+/);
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
