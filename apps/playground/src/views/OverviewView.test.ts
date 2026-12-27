import contract from '@noix-dev/brix-tokens/contract.json';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { devView } from '../lib/devView';
import OverviewView from './OverviewView.vue';

/**
 * The token page is a reference: tiles painted from the live custom properties, which is what
 * makes it the quickest way to see that a theme binds every role. Two things on it were about
 * the tooling instead — the gate that measures the pairs, and a card that is only there to
 * prove Tailwind's scanner reached the component package — and both are behind the dev view
 * now (`lib/devView.ts`).
 *
 * What this pins is that they are **behind** it and not gone: `numbers:check` derives two
 * figures from that gate sentence and requires it to agree, so the sentence has to still be
 * findable in the rendered page, by whoever arms the switch.
 */
enableAutoUnmount(afterEach);

describe('the token overview', () => {
    beforeEach(() => {
        devView.value = false;
    });
    afterEach(() => {
        devView.value = false;
    });

    it('paints its tiles for everyone', () => {
        const page = mount(OverviewView);

        // Three of the ten surface/ink tiles, the brand ramp's first rung and a chart role:
        // the page's own subject, which neither half of the switch touches.
        const text = page.text();
        expect(text).toContain('--sidebar-primary-foreground');
        expect(text).toContain('--muted-foreground');
        expect(text).toContain('--brand-deep');
        expect(text).toContain('--chart-5');
        expect(page.text()).toContain('Ink on its own wash');
    });

    it('paints every optional role over its fallback', () => {
        const page = mount(OverviewView);
        const text = page.text();
        const backgrounds = page
            .findAll('div[style]')
            .map((tile) => (tile.element as HTMLElement).style.background);

        expect(contract.optionalRoles.length).toBeGreaterThan(0);
        for (const { token, fallback } of contract.optionalRoles) {
            expect(text).toContain(`${token}, else ${fallback}`);
            expect(backgrounds).toContain(`var(${token}, var(${fallback}))`);
        }
        expect(text).toContain('--destructive-foreground, else --background');
        expect(text).toContain('--sequential, else --primary');
    });

    it('keeps the gate out of the note, and the wash in it', () => {
        const plain = mount(OverviewView).text();

        expect(plain).toContain('readable on a tint of itself');
        expect(plain).not.toContain('theme:check');
        expect(plain).not.toContain('text-on-ground pairs');

        devView.value = true;
        const armed = mount(OverviewView).text();

        expect(armed).toContain('readable on a tint of itself');
        // The counts come from the contract, so the note is held to the file rather than to a
        // figure copied here; `pnpm numbers:check` holds the note's own sentence too.
        expect(armed).toContain(
            `${contract.pairs.length} text-on-ground pairs and ${contract.indicators.length} indicators`,
        );
        expect(armed).toContain('theme:check');
    });

    it('offers the accent tryout for everyone, on a preview box of its own', () => {
        const page = mount(OverviewView);

        expect(page.text()).toContain('An accent from one colour');
        expect(page.find('[data-testid="accent-preview"]').exists()).toBe(true);
        expect(page.find('input[type="color"]').exists()).toBe(true);
    });

    it('keeps the scanner card for whoever asked for it', () => {
        expect(mount(OverviewView).text()).not.toContain('sanity check');

        devView.value = true;

        expect(mount(OverviewView).text()).toContain('sanity check');
    });
});
