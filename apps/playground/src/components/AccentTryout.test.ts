import { applyTheme, applyThemeName } from '@noix-dev/brix-core';
import { accentGrounds, accentRoles } from '@noix-dev/brix-tokens/accent';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import AccentTryout from './AccentTryout.vue';

/**
 * The accent on the token page: applied to the preview box and never to the document root, the
 * report shown for the current mode, recomputed when the theme or the mode changes, and taken
 * off again by Clear. jsdom has no `adoptedStyleSheets`, so the module writes a `<style>` here.
 */
enableAutoUnmount(afterEach);

const ATTRIBUTE = 'data-brix-accent-runtime';
const KEY = 'accent-tryout-test';

function rowsOf(page: ReturnType<typeof mount>, testid: string): string[][] {
    return page
        .find(`[data-testid="${testid}"]`)
        .findAll('tbody tr')
        .map((row) => row.findAll('td').map((cell) => cell.text()));
}

/** The accent sheets in the document: jsdom takes the `<style>` path. */
function sheets(): number {
    return document.head.querySelectorAll('style').length;
}

async function choose(page: ReturnType<typeof mount>, colour: string): Promise<void> {
    await page.find('[data-testid="accent-colour"]').setValue(colour);
}

describe('the accent tryout', () => {
    beforeEach(() => {
        // Nothing removes a sheet between cases: one a case left behind fails the next one here.
        expect(sheets()).toBe(0);
        document.documentElement.setAttribute('data-brix-theme', 'graphite');
        document.documentElement.classList.remove('dark');
    });
    afterEach(() => {
        document.documentElement.removeAttribute('data-brix-theme');
        document.documentElement.classList.remove('dark');
    });

    it('applies nothing until a colour is chosen, and labels its input', () => {
        const page = mount(AccentTryout, { attachTo: document.body });

        expect(page.find('label[for="accent-colour"]').text()).toBe('Accent colour');
        expect(page.find('[data-testid="accent-preview"]').attributes(ATTRIBUTE)).toBeUndefined();
        expect(page.text()).toContain('No accent applied');
        expect(page.find('[data-testid="accent-roles"]').exists()).toBe(false);
    });

    it('applies the colour to the preview box, not the root, and reports the light mode', async () => {
        const page = mount(AccentTryout, { attachTo: document.body });
        await choose(page, '#3d6b8e');

        expect(page.find('[data-testid="accent-preview"]').attributes(ATTRIBUTE)).toBeTruthy();
        expect(document.documentElement.hasAttribute(ATTRIBUTE)).toBe(false);

        const expected = accentRoles('#3d6b8e', {
            mode: 'light',
            ...accentGrounds('graphite')!.light,
        }).report;
        const roles = rowsOf(page, 'accent-roles');
        expect(roles.map((row) => row[0])).toEqual(expected.roles.map((role) => role.token));
        expect(roles[0]).toEqual(['--primary', '#3d6b8e', 'no', 'none']);
        expect(rowsOf(page, 'accent-entries')).toHaveLength(expected.entries.length);
        expect(page.find('[data-testid="accent-verdict"]').text()).toContain('Light mode');
    });

    it('shows the dark half when the mode changes, and new grounds when the theme does', async () => {
        const page = mount(AccentTryout, { attachTo: document.body });
        await choose(page, '#3d6b8e');

        applyTheme('dark', KEY);
        await page.vm.$nextTick();
        const dark = accentRoles('#3d6b8e', { mode: 'dark', ...accentGrounds('graphite')!.dark });
        const onWash = dark.report.roles.find((role) => role.token === '--primary-on-wash')!;
        expect(page.find('[data-testid="accent-verdict"]').text()).toContain('Dark mode');
        expect(rowsOf(page, 'accent-roles')[2]?.[1]).toBe(onWash.value);

        applyThemeName('kingfisher', KEY);
        await page.vm.$nextTick();
        const kingfisher = accentRoles('#3d6b8e', {
            mode: 'dark',
            ...accentGrounds('kingfisher')!.dark,
        });
        expect(rowsOf(page, 'accent-entries')).toHaveLength(kingfisher.report.entries.length);
        expect(rowsOf(page, 'accent-roles')[2]?.[1]).toBe(kingfisher.roles['--primary-on-wash']);
    });

    it('takes the accent off again on Clear', async () => {
        const page = mount(AccentTryout, { attachTo: document.body });
        await choose(page, '#3d6b8e');
        const clear = page.findAll('button').find((button) => button.text() === 'Clear')!;
        expect(sheets()).toBe(1);
        await clear.trigger('click');

        expect(sheets()).toBe(0);

        expect(page.find('[data-testid="accent-preview"]').attributes(ATTRIBUTE)).toBeUndefined();
        expect(page.find('[data-testid="accent-roles"]').exists()).toBe(false);
        expect(page.text()).toContain('No accent applied');
    });

    it('takes its sheet with it when it unmounts', async () => {
        const page = mount(AccentTryout, { attachTo: document.body });
        await choose(page, '#3d6b8e');
        expect(sheets()).toBe(1);

        page.unmount();

        expect(sheets()).toBe(0);
    });

    it('clears the old sheet when the theme switches to one with no grounds', async () => {
        const page = mount(AccentTryout, { attachTo: document.body });
        await choose(page, '#3d6b8e');
        expect(sheets()).toBe(1);

        applyThemeName('harbor', KEY);
        await page.vm.$nextTick();

        expect(page.find('[role="alert"]').text()).toContain('"harbor"');
        expect(sheets()).toBe(0);
        expect(page.find('[data-testid="accent-preview"]').attributes(ATTRIBUTE)).toBeUndefined();
        const clear = page.findAll('button').find((button) => button.text() === 'Clear')!;
        expect(clear.attributes('disabled')).toBeDefined();
    });

    it('points its link at something in the box', () => {
        const page = mount(AccentTryout, { attachTo: document.body });
        const href = page.find('[data-testid="accent-preview"] a').attributes('href')!;

        expect(href.startsWith('#')).toBe(true);
        expect(document.getElementById(href.slice(1))).not.toBeNull();
    });

    it('says why when the theme is not one the package ships', async () => {
        document.documentElement.setAttribute('data-brix-theme', 'harbor');
        const page = mount(AccentTryout, { attachTo: document.body });
        await choose(page, '#3d6b8e');

        expect(page.find('[role="alert"]').text()).toContain('"harbor"');
        expect(page.find('[data-testid="accent-preview"]').attributes(ATTRIBUTE)).toBeUndefined();
    });
});
