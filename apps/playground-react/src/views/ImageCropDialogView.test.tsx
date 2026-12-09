import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

// The cropper draws on a real canvas, which jsdom has not got. The stand-in does the one thing
// the page's open states look for: it puts a `cropper-canvas` beside the picture, as the library
// does, and takes it out again when it is destroyed.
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

import { ImageCropDialogView } from './ImageCropDialogView';

installDomShims();
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const buttonReading = (text: string): HTMLElement =>
    [...document.querySelectorAll<HTMLElement>('button')].find(
        (b) => b.textContent?.trim() === text,
    )!;

/** One declared state, by name, or a failure naming it. */
function state(name: string): OpenState {
    const found = declared.current?.find((s) => s.name === name);
    if (!found) throw new Error(`no open state named "${name}"`);
    return found;
}

describe('the image crop dialog page', () => {
    it('shows its demo blocks in the order of the Vue page, and the usage from the door', () => {
        const { container } = render(<ImageCropDialogView />);
        const text = container.textContent ?? '';
        const order = [
            'Free, square, and a picture with no background',
            'Four named shapes from one picture',
            'A rectangle for the server',
            'A source that cannot be loaded',
            'A crop inside a form field',
        ].map((title) => text.indexOf(title));
        expect(order.every((index) => index >= 0)).toBe(true);
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(text).toContain(
            "import { ImageCropDialog } from '@noix-dev/brix-react/image-crop-dialog';",
        );
        // Nothing is open on the resting page.
        expect(at('crop-stage')).toBeNull();
    });

    it('declares the three open states of the Vue page, under the same names', () => {
        render(<ImageCropDialogView />);
        expect(declared.current?.map((s) => s.name)).toEqual([
            'the crop dialog open on a picture',
            'the crop dialog open on a source that fails to load',
            'the crop dialog open on a variant set',
        ]);
    });

    it('opens on a picture through its state, waits for the cropper, and closes again', async () => {
        render(<ImageCropDialogView />);
        const picture = state('the crop dialog open on a picture');

        await act(() => picture.open());
        expect(at('crop-stage')?.querySelector('cropper-canvas')).not.toBeNull();

        await act(() => picture.close());
        expect(at('crop-stage')).toBeNull();
    });

    it('opens on the broken source through its state and waits for the error overlay', async () => {
        render(<ImageCropDialogView />);
        const broken = state('the crop dialog open on a source that fails to load');

        let opening: Promise<void> | void = undefined;
        act(() => {
            opening = broken.open();
        });
        await settle();
        // jsdom loads no picture, so the failure the browser would report is reported by hand.
        const img = at('crop-stage')?.querySelector('img');
        expect(img).not.toBeNull();
        fireEvent.error(img!);
        await act(() => opening);
        expect(at('crop-load-error')).not.toBeNull();

        await act(() => broken.close());
        expect(at('crop-stage')).toBeNull();
    });

    it('throws naming the page when a state is driven with the page gone', async () => {
        const { unmount } = render(<ImageCropDialogView />);
        const picture = state('the crop dialog open on a picture');
        unmount();
        await expect(picture.open()).rejects.toThrow('the image crop page is not mounted');
    });

    it('frames the part photo for the server with the rotate and flip buttons left out', async () => {
        render(<ImageCropDialogView />);
        expect(at('crop-rect-result')!.textContent).toBe('nothing applied yet');
        fireEvent.click(at('crop-rect-open')!);
        await settle();
        const toolbar = at('crop-toolbar')!;
        expect(
            [...toolbar.querySelectorAll<HTMLElement>('[data-testid]')].map(
                (b) => b.dataset.testid,
            ),
        ).toEqual(['crop-zoom-in', 'crop-zoom-out', 'crop-reset']);
        expect(toolbar.querySelectorAll('[role="separator"]')).toHaveLength(1);
        fireEvent.click(at('crop-cancel')!);
        await settle();
        expect(at('crop-stage')).toBeNull();
    });

    it('opens a dialog from its button and closes it on Cancel', async () => {
        render(<ImageCropDialogView />);
        fireEvent.click(buttonReading('Crop freely'));
        await settle();
        expect(at('crop-stage')).not.toBeNull();

        // The dialog's own Cancel, not the form's of the same name further down the page.
        fireEvent.click(at('crop-cancel')!);
        await settle();
        expect(at('crop-stage')).toBeNull();
        expect(document.body.textContent).toContain('Last crop: nothing applied yet');
    });

    // Stage 3d: the whole picture, uncropped.
    it('keeps the bench photo whole with Use as is', async () => {
        render(<ImageCropDialogView />);
        fireEvent.click(buttonReading('Crop the bench photo'));
        await settle();
        fireEvent.click(at('crop-original')!);
        await settle();
        expect(at('crop-stage')).toBeNull();
        expect(at('crop-whole-result')!.textContent).toContain('the original, uncropped');
    });
});
