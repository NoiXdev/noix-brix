import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import QrCodeView from './QrCodeView.vue';

enableAutoUnmount(afterEach);

/** Lets the generator's import settle, which takes more than a microtask under the runner. */
async function settle(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
}

describe('the QR code page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(QrCodeView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('qr-code');
        const text = page.text();
        for (const title of ['Sizes', 'On the plate', 'On a themed ground', 'In a setup dialog'])
            expect(text).toContain(title);
    });

    it('draws the three sizes and the four states under both placeholders', async () => {
        const page = mount(QrCodeView, { attachTo: document.body });
        await settle();
        const codes = page.findAll('[data-slot="qr-code"]');
        const widths = codes.map((code) => (code.element as HTMLElement).style.width);
        for (const size of ['128px', '160px', '200px']) expect(widths).toContain(size);
        for (const placeholder of ['plate', 'themed']) {
            const states = codes
                .filter((code) => code.attributes('data-placeholder') === placeholder)
                .map((code) => code.attributes('data-state'));
            for (const state of ['drawn', 'loading', 'too-long', 'failed'])
                expect(states, placeholder).toContain(state);
        }
    });
});
