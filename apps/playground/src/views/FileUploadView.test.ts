import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import FileUploadView from './FileUploadView.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.useRealTimers());

describe('the file upload page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(FileUploadView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('file-upload');
        for (const title of [
            'Over the limit, and dragged over',
            'Disabled and loading',
            'Uploading',
        ])
            expect(page.text()).toContain(title);
    });

    it('holds the invoice scan busy for two seconds after a pick, then names the file', async () => {
        vi.useFakeTimers();
        const page = mount(FileUploadView, { attachTo: document.body });
        await flushPromises();
        const zone = page.get('[data-testid="file-upload-uploading"]');
        const input = zone.get('input[type="file"]');
        const scan = new File(['abc'], 'invoice-114.pdf', { type: 'application/pdf' });
        Object.defineProperty(input.element, 'files', { value: [scan], configurable: true });
        await input.trigger('change');

        expect(zone.attributes('aria-busy')).toBe('true');
        expect(zone.text()).toContain('Uploading…');
        vi.advanceTimersByTime(2000);
        await flushPromises();
        expect(zone.attributes('aria-busy')).toBeUndefined();
        expect(page.text()).toContain('Uploaded: invoice-114.pdf');
    });

    it('shows the stored photo, drops it on Remove and moves focus to the dropzone', async () => {
        const page = mount(FileUploadView, { attachTo: document.body });
        await flushPromises();
        const zone = page.get('[data-testid="file-upload-stored"]');
        expect(zone.text()).toContain('Replace the photo');
        await page.get('button[aria-label="Remove rear-hub-crack.jpg"]').trigger('click');
        await flushPromises();
        expect(page.find('button[aria-label="Remove rear-hub-crack.jpg"]').exists()).toBe(true);
        expect(document.activeElement).toBe(zone.element);
        expect(zone.text()).toContain('Choose a file or drag it here');
        const many = page.get('[data-testid="file-upload-stored-many"]');
        expect(many.text()).toContain('Add files to the job');
    });
});
