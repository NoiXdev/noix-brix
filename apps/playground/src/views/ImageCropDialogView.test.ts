import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';

// The cropper draws on a real canvas, which jsdom has not got. The stand-in puts a
// `cropper-canvas` beside the picture, as the library does, and takes it out when destroyed.
vi.mock('cropperjs', () => ({
    default: vi.fn().mockImplementation(function (target: HTMLImageElement) {
        const canvas = Object.assign(document.createElement('cropper-canvas'), {
            background: false,
        });
        target.parentElement?.appendChild(canvas);
        const image = Object.assign(new EventTarget(), {
            $ready: () => new Promise<void>(() => {}),
            $getTransform: () => [1, 0, 0, 1, 0, 0],
            $rotate: vi.fn(),
            $scale: vi.fn(),
            $setTransform: vi.fn(),
            getBoundingClientRect: () => ({ left: 0, top: 0 }) as DOMRect,
        });
        return {
            getCropperCanvas: () => canvas,
            getCropperImage: () => image,
            getCropperSelection: () => null,
            destroy: () => canvas.remove(),
        };
    }),
}));

const { default: ImageCropDialogView } = await import('./ImageCropDialogView.vue');

enableAutoUnmount(afterEach);

const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe('the image crop dialog page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ImageCropDialogView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('image-crop-dialog');
        expect(page.text()).toContain('A rectangle for the server');
    });

    it('frames the part photo for the server with the rotate and flip buttons left out', async () => {
        mount(ImageCropDialogView, { attachTo: document.body });
        await flushPromises();
        expect(at('crop-rect-result')!.textContent).toBe('nothing applied yet');
        at('crop-rect-open')!.click();
        await flushPromises();
        const toolbar = at('crop-toolbar')!;
        expect(
            [...toolbar.querySelectorAll<HTMLElement>('[data-testid]')].map(
                (b) => b.dataset.testid,
            ),
        ).toEqual(['crop-zoom-in', 'crop-zoom-out', 'crop-reset']);
        expect(toolbar.querySelectorAll('[role="separator"]')).toHaveLength(1);
        at('crop-cancel')!.click();
        await flushPromises();
        expect(at('crop-stage')).toBeNull();
    });

    // Stage 3d: the whole picture, uncropped.
    it('keeps the bench photo whole with Use as is', async () => {
        mount(ImageCropDialogView, { attachTo: document.body });
        await flushPromises();
        [...document.querySelectorAll<HTMLButtonElement>('button')]
            .find((b) => b.textContent?.trim() === 'Crop the bench photo')!
            .click();
        await flushPromises();
        at('crop-original')!.click();
        await flushPromises();
        expect(at('crop-stage')).toBeNull();
        expect(at('crop-whole-result')!.textContent).toContain('the original, uncropped');
    });
});
