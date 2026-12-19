import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import { endFilesDrag, holdFilesOver } from '../lib/dropAreaDrive';
import DropAreaView from './DropAreaView.vue';

enableAutoUnmount(afterEach);
afterEach(async () => {
    await endFilesDrag();
});

describe('the drop area page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(DropAreaView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('drop-area');
        for (const title of [
            "Over the job's documents",
            'A page-high region beside a navigation column',
            'Disabled with a reason',
        ])
            expect(page.text()).toContain(title);
    });

    it("names the caller's buttons with the contract's words", async () => {
        const page = mount(DropAreaView, { attachTo: document.body });
        await flushPromises();
        const names = page.findAll('button').map((button) => button.text());
        expect(names).toContain('Upload files');
        expect(names).toContain('Upload a folder');
    });

    it('says why with the switch on, while files are over the area', async () => {
        const page = mount(DropAreaView, { attachTo: document.body });
        await flushPromises();
        await page.get('#drop-area-closed-switch').trigger('click');
        await flushPromises();
        await holdFilesOver('drop-area-job');
        await flushPromises();
        const panel = page.get('[data-testid="drop-area-job"] [data-slot="drop-area-message"]');
        expect(panel.text()).toContain("You can't upload to Job #1042");
        expect(panel.text()).toContain('Job #1042 is closed.');
    });
});
