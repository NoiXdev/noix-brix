import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import CopyView from './CopyView.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

describe('the copy page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(CopyView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('copy');
        const text = page.text();
        for (const title of ['The button', 'Field', 'Snippet', 'When the clipboard refuses'])
            expect(text).toContain(title);
        expect(text).toContain('Under a label');
        expect(page.findAll('[data-slot="copy-field"]').length).toBeGreaterThan(3);
        expect(page.findAll('[data-slot="code-snippet"]').length).toBeGreaterThan(2);
    });

    it('draws a key in groups of four', async () => {
        const page = mount(CopyView, { attachTo: document.body });
        await flushPromises();
        const values = page.findAll('[data-slot="copy-field-value"]').map((el) => el.text());
        expect(values).toContain('4F7A 9C2E 81B0 5D36');
    });

    it('puts the clipboard back when the switch goes off and when the page goes away', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        const page = mount(CopyView, { attachTo: document.body });
        await flushPromises();
        const toggle = page.findAll('button').find((b) => b.text().startsWith('Refuse copying'))!;

        await toggle.trigger('click');
        expect(toggle.attributes('aria-pressed')).toBe('true');
        await expect(navigator.clipboard.writeText('x')).rejects.toThrow('refused');
        await toggle.trigger('click');
        expect(navigator.clipboard.writeText).toBe(writeText);

        await toggle.trigger('click');
        expect(navigator.clipboard.writeText).not.toBe(writeText);
        page.unmount();
        expect(navigator.clipboard.writeText).toBe(writeText);
    });
});
