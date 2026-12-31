import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';

// The cropper draws on a real canvas, which jsdom has not got; nothing here opens the dialog,
// so the stand-in only has to construct.
vi.mock('cropperjs', () => ({
    default: vi.fn().mockImplementation(function () {
        return { destroy: () => {} };
    }),
}));

const { default: ImageUploadView } = await import('./ImageUploadView.vue');

enableAutoUnmount(afterEach);

const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe('the image upload page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ImageUploadView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('image-upload');
        expect(page.text()).toContain('Images only');
    });

    it('offers Use as is on the logo and says that the original came back', async () => {
        URL.createObjectURL = vi.fn(() => 'blob:page');
        URL.revokeObjectURL = vi.fn();
        const page = mount(ImageUploadView, { attachTo: document.body });
        await flushPromises();
        const upload = page
            .findAllComponents({ name: 'ImageUpload' })
            .find((found) => found.attributes('data-testid') === 'image-upload-logo')!;
        expect(upload.props('allowOriginal')).toBe(true);
        const logo = new File(['x'], 'logo.png', { type: 'image/png' });
        upload.vm.$emit('select', { cropped: logo, original: logo });
        await flushPromises();
        expect(page.text()).toContain('Came back: the original, logo.png');
    });

    it('offers images only for the customer avatar, and refuses a dropped PDF under the dropzone', async () => {
        const page = mount(ImageUploadView, { attachTo: document.body });
        await flushPromises();
        const upload = at('image-upload-images-only')!;
        expect(upload.querySelector('input[type="file"]')!.getAttribute('accept')).toBe(
            'image/jpeg,image/png',
        );
        const zone = page.find('[data-testid="image-upload-images-only"] [role="button"]');
        await zone.trigger('drop', {
            dataTransfer: {
                files: [new File(['x'], 'invoice.pdf', { type: 'application/pdf' })],
            },
        });
        await flushPromises();
        expect(
            upload.querySelector('[data-testid="file-upload-too-large"]')?.textContent?.trim(),
        ).toBe('“invoice.pdf” is not a file type this field takes.');
        expect(page.text()).not.toContain('Last event: error');
        expect(at('crop-stage')).toBeNull();
    });
});
