import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { applyAccent, clearAccent } from '@noix-dev/brix-tokens/accent';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import Tabs from './Tabs.vue';
import type { TabItem } from './tabItem';

/*
 * A bar whose current marker takes a colour known only at run time (a branch's own colour, say)
 * needs no prop or variable of its own: `applyAccent` from `@noix-dev/brix-tokens/accent`
 * (ADR 0033) rebinds the primary family on the element it is given, and the marker is drawn in
 * `--primary`. This suite holds two things: the marker's utilities compile, through the tokens
 * package's own wiring, to a rule that reads the role itself (`@theme inline`), and the element
 * round the bar carries the accent's roles while it is applied and none after `clearAccent`.
 * jsdom takes `applyAccent`'s `<style>` path and resolves the custom properties on that element.
 *
 * That the current link inside it reads those roles is by construction, through CSS inheritance,
 * and is NOT asserted here: jsdom does not inherit custom properties, so the suite reads the role
 * on the accented element and only checks that the current link is inside it.
 */

const require = createRequire(import.meta.url);
const wiringPath = require.resolve('@noix-dev/brix-tokens/wiring.css');
const wiring = readFileSync(wiringPath, 'utf8');
const kingfisher = readFileSync(
    require.resolve('@noix-dev/brix-tokens/themes/kingfisher.css'),
    'utf8',
);
const THEME_INLINE = /@theme inline \{[^}]*\}/.exec(wiring)?.[0];

const items: TabItem[] = [
    { value: 'bench', label: 'On the bench', to: '/workshop/bench' },
    { value: 'shelf', label: 'Parts shelf', to: '/workshop/shelf' },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.head.replaceChildren();
    document.body.replaceChildren();
    document.documentElement.removeAttribute('data-brix-theme');
});

function mountBar(host: HTMLElement, variant: 'underline' | 'pill' = 'underline') {
    const wrapper = mount(Tabs, {
        props: { items, modelValue: 'shelf', listLabel: 'Workshop', kind: 'links', variant },
        attachTo: host,
    });
    mounted.push(wrapper);
    return host.querySelector<HTMLElement>('[aria-current="page"]')!;
}

async function compiled(tokens: string[]): Promise<string> {
    const compiler = await compile(`${THEME_INLINE}\n@tailwind utilities;`, { base: '/' });
    return compiler.build(tokens);
}

describe('Tabs kind="links" under a run-time accent', () => {
    it('draws the current marker in a rule that reads --primary itself, in both variants', async () => {
        expect(THEME_INLINE).toBeDefined();
        const host = document.createElement('div');
        document.body.append(host);
        const underline = mountBar(host);
        expect(underline.classList.contains('data-[state=active]:border-b-primary')).toBe(true);
        // The current tab's text stays on its gated role, which the accent moves and measures.
        expect(underline.classList.contains('data-[state=active]:text-primary-on-wash')).toBe(true);
        const css = await compiled([...underline.classList]);
        expect(css).toMatch(/\[data-state="active"\] \{\s*border-bottom-color: var\(--primary\);/);
        expect(css).toMatch(/\[data-state="active"\] \{\s*color: var\(--primary-on-wash\);/);

        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        const pill = mountBar(host, 'pill');
        expect(pill.classList.contains('data-[state=active]:border-primary')).toBe(true);
        const pillCss = await compiled([...pill.classList]);
        expect(pillCss).toMatch(/\[data-state="active"\] \{\s*border-color: var\(--primary\);/);
    });

    it('rebinds the role on the element round the bar, and clearing it takes it off', () => {
        document.documentElement.setAttribute('data-brix-theme', 'kingfisher');
        const style = document.createElement('style');
        style.textContent = kingfisher;
        document.head.append(style);
        const plainHost = document.createElement('div');
        const accented = document.createElement('div');
        document.body.append(plainHost, accented);
        mountBar(plainHost);
        const current = mountBar(accented);
        // Read on the element the accent is written on, not on the link: see the note above.
        const role = (element: Element, token: string) =>
            getComputedStyle(element).getPropertyValue(token).trim();
        const themePrimary = role(document.documentElement, '--primary');
        expect(themePrimary).not.toBe('');
        expect(role(accented, '--primary')).toBe('');

        const colour = '#7c3aed';
        const report = applyAccent(accented, colour);
        expect(report).toBeDefined();
        // What the accent wrote for each role in light, which is the mode on the page here.
        const derived = Object.fromEntries(
            report!.light.roles.map((entry) => [entry.token, entry.value]),
        );
        expect(accented.contains(current)).toBe(true);
        expect(role(accented, '--primary')).toBe(derived['--primary']);
        expect(role(accented, '--primary-on-wash')).toBe(derived['--primary-on-wash']);
        expect(derived['--primary']).not.toBe(themePrimary);
        expect(role(plainHost, '--primary')).toBe('');
        expect(role(document.documentElement, '--primary')).toBe(themePrimary);

        clearAccent(accented);
        expect(role(accented, '--primary')).toBe('');
    });
});
