import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ContainersView from './ContainersView.vue';

enableAutoUnmount(afterEach);

const mountPage = async () => {
    const page = mount(ContainersView, { attachTo: document.body });
    await flushPromises();
    return page;
};

describe('the containers page', () => {
    it('takes its facts from the containers family and declares no open states', async () => {
        const page = await mountPage();
        const family = page.findComponent(FamilyPage);
        expect(family.props('family')).toBe('containers');
        // Every state these two can show renders inline, so nothing is left to be opened.
        expect(family.props('openStates')).toBeUndefined();
    });

    it('draws the action in the section that has one, and no action in the one without', async () => {
        const page = await mountPage();

        const full = page.get('[data-testid="section-full"]');
        expect(full.findAll('[data-slot="section-action"]')).toHaveLength(1);
        expect(full.findAll('[data-slot="section-description"]')).toHaveLength(1);
        expect(full.attributes('data-brix-accent')).toBeTruthy();

        const plain = page.get('[data-testid="section-plain"]');
        expect(plain.findAll('[data-slot="section-title"]')).toHaveLength(1);
        expect(plain.findAll('[data-slot="section-action"]')).toHaveLength(0);
        expect(plain.findAll('[data-slot="section-description"]')).toHaveLength(0);
        expect(plain.attributes('data-brix-accent')).toBeUndefined();
    });

    it('draws a section with no header at all, and a box beside a card', async () => {
        const page = await mountPage();

        const headless = page.get('[data-testid="section-headless"]');
        expect(headless.findAll('[data-slot="section-header"]')).toHaveLength(0);
        expect(headless.findAll('[data-slot="section-content"]')).toHaveLength(1);

        const trio = page.get('[data-testid="three-jobs"]');
        expect(trio.findAll('[data-slot="section"]')).toHaveLength(1);
        expect(trio.findAll('[data-slot="box"]')).toHaveLength(1);
        expect(trio.findAll('[data-slot="card"]')).toHaveLength(1);
    });

    it('says what an accent does and does not do, and where the header has to sit', async () => {
        const page = await mountPage();
        // The copy wraps at the source's line length, so compare on single spaces.
        const text = page.text().replace(/\s+/g, ' ');
        expect(text).toContain('Only kingfisher ships accent sets');
        expect(text).toContain('direct child');
    });

    it('shows a primary button inside each accented section, so the reach is seen', async () => {
        const page = await mountPage();
        const sections = page.get('[data-testid="accent-sets"]').findAll('[data-slot="section"]');
        expect(sections.map((section) => section.attributes('data-brix-accent'))).toEqual([
            'teal',
            'amber',
            'indigo',
        ]);
        for (const section of sections) {
            expect(section.findAll('[data-slot="button"]')).toHaveLength(1);
        }
        expect(page.text().replace(/\s+/g, ' ')).toContain('--primary');
    });

    it('names the section on the shelf as a region by its heading', async () => {
        const page = await mountPage();
        await flushPromises();
        const section = page.get('[data-testid="section-region"]').element;
        expect(section.getAttribute('role')).toBe('region');
        const title = document.getElementById(section.getAttribute('aria-labelledby')!);
        expect(title?.tagName).toBe('H2');
        expect(title?.textContent).toBe('Parts on the shelf');
    });
});
