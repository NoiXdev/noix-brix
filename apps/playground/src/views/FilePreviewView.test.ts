import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import { portrait } from '../lib/sampleImages';
import FilePreviewView from './FilePreviewView.vue';

enableAutoUnmount(afterEach);

describe('the file preview page', () => {
    const realCreate = URL.createObjectURL;
    const realRevoke = URL.revokeObjectURL;

    beforeEach(() => {
        URL.createObjectURL = vi.fn(() => 'blob:part');
        URL.revokeObjectURL = vi.fn();
    });

    afterEach(() => {
        URL.createObjectURL = realCreate;
        URL.revokeObjectURL = realRevoke;
    });

    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(FilePreviewView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('file-preview');
        for (const title of [
            'A picture, rectangular and round',
            'Pending, failed to load, and no file',
            'A picture just picked',
        ])
            expect(page.text()).toContain(title);
    });

    it('shows a picked part photo at once and the stored one when the upload finishes', async () => {
        const page = mount(FilePreviewView, { attachTo: document.body });
        await flushPromises();
        const input = page.find<HTMLInputElement>('input[type="file"]');
        const photo = new File(['x'], 'chain.png', { type: 'image/png' });
        Object.defineProperty(input.element, 'files', { value: [photo], configurable: true });
        await input.trigger('change');

        expect(page.find('img[alt="Part photo"]').attributes('src')).toBe('blob:part');
        const finish = page
            .findAll('button')
            .find((b) => b.text() === 'Pretend the upload finished')!;
        await finish.trigger('click');
        expect(page.find('img[alt="Part photo"]').attributes('src')).toBe(portrait);
    });
});
