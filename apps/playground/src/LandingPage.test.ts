import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { portedFamilyCount } from '../../playground-react/src/portedPaths';
import { familyCount } from './catalogue';
import LandingPage from './LandingPage.vue';

afterEach(() => {
    vi.unstubAllEnvs();
});

const percent = (n: number) => `${Math.round((n / familyCount) * 100)}%`;

describe('the page at the root address', () => {
    test('names the playground', () => {
        const page = mount(LandingPage);

        expect(page.get('h1').text()).toBe('Brix playground');
    });

    test('links into each playground at the configured address', () => {
        vi.stubEnv('VITE_VUE_URL', '/vue/');
        vi.stubEnv('VITE_REACT_URL', '/react/');
        const page = mount(LandingPage);

        const links = page.findAll('a');
        const vue = links.find((link) => link.text() === 'Open Vue playground');
        const react = links.find((link) => link.text() === 'Open React playground');
        expect(vue?.attributes('href')).toBe('/vue/');
        expect(react?.attributes('href')).toBe('/react/');
    });

    test('falls back to this origin for Vue and the dev port for React', () => {
        vi.stubEnv('VITE_VUE_URL', '');
        vi.stubEnv('VITE_REACT_URL', '');
        const page = mount(LandingPage);
        const links = page.findAll('a');
        const vue = links.find((link) => link.text() === 'Open Vue playground');
        const react = links.find((link) => link.text() === 'Open React playground');

        expect(vue?.attributes('href')).toBe('/');
        expect(react?.attributes('href')).toMatch(/:5180\/$/);
    });

    test('counts the families from the catalogue, never typed', () => {
        const page = mount(LandingPage);
        const text = page.text();

        expect(text).toContain(`${familyCount} of ${familyCount} families`);
        expect(text).toContain(`${portedFamilyCount} of ${familyCount} families ported`);

        const meters = page.findAll('[aria-hidden="true"] > div');
        expect(meters.map((m) => (m.element as HTMLElement).style.width)).toEqual([
            percent(familyCount),
            percent(portedFamilyCount),
        ]);
    });

    test('draws each link as an inline button, not stretched to the card', () => {
        const page = mount(LandingPage);
        const links = page.findAll('a').filter((link) => link.text().startsWith('Open '));

        expect(links).toHaveLength(2);
        for (const link of links) expect(link.classes()).toContain('self-start');
    });

    test('carries no framework switch: the page is the choice', () => {
        const page = mount(LandingPage);

        expect(page.find('[data-testid="framework-switch"]').exists()).toBe(false);
    });
});
