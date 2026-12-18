import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import { jobCategories } from '../fixtures/jobCategories';
import BadgeView from './BadgeView.vue';

enableAutoUnmount(afterEach);

// The package says a mapped colour once per process, so the whole file's warnings are kept.
const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
afterAll(() => warn.mockRestore());

const MAPPED =
    '[brix] The tone colour "oklch(0.72 0.3 145)" is outside sRGB; it is drawn as #00c737 ' +
    '(chroma 0.300 reduced to 0.227, lightness and hue kept).';

describe('the badge page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(BadgeView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('badge');
        for (const title of ['Semantic tones', 'Colour tones', 'Every tone'])
            expect(page.text()).toContain(title);
    });

    it('draws the six job categories in a colour tone on each of the five grounds', async () => {
        const page = mount(BadgeView, { attachTo: document.body });
        await flushPromises();
        const section = page.get('[data-testid="badge-colour-tones"]');
        const grounds = section.findAll('[data-ground]');
        expect(grounds.map((g) => g.attributes('data-ground'))).toEqual([
            'page',
            'card',
            'popover',
            'muted',
            'sidebar',
        ]);
        for (const ground of grounds) {
            const badges = ground.findAll('[data-slot="badge"]');
            expect(badges.map((b) => b.text())).toEqual(jobCategories.map((c) => c.name));
            for (const badge of badges) {
                expect(badge.attributes('data-tone')).toBe('colour');
                expect(badge.attributes('style')).toContain('--brix-tone-ink-dark');
            }
        }
        // Only the green outside sRGB is said, once: every other colour is accepted in silence.
        const said = warn.mock.calls
            .map((call) => String(call[0]))
            .filter((m) => m.startsWith('[brix]'));
        expect(said).toEqual([MAPPED]);
    });
});
