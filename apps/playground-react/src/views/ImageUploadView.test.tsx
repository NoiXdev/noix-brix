import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

import { ImageUploadView } from './ImageUploadView';

installDomShims();
beforeEach(() => {
    let next = 0;
    URL.createObjectURL = vi.fn(() => `blob:page-${next++}`);
    URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** One declared state, by name, or a failure naming it. */
function state(name: string): OpenState {
    const found = declared.current?.find((s) => s.name === name);
    if (!found) throw new Error(`no open state named "${name}"`);
    return found;
}

describe('the image upload page', () => {
    it('shows its demo blocks in the order of the Vue page, and the usage from the door', () => {
        const { container } = render(<ImageUploadView />);
        const text = container.textContent ?? '';
        const order = [
            'Pick, crop, keep',
            'Use as is, for a logo',
            'Round, for an avatar',
            'Images only',
            'Named shapes, in one pick',
            'A stored picture, and a conversion under way',
            'Disabled and busy',
            'An upload among its neighbours',
        ].map((title) => text.indexOf(title));
        expect(order.every((index) => index >= 0)).toBe(true);
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(text).toContain("import { ImageUpload } from '@noix-dev/brix-react/image-upload';");
        // Nothing is open on the resting page.
        expect(at('crop-stage')).toBeNull();
    });

    it('declares the three open states of the Vue page, under the same names', () => {
        render(<ImageUploadView />);
        expect(declared.current?.map((s) => s.name)).toEqual([
            'a photo dropped and the crop dialog open',
            'a PDF being converted',
            'the stored picture re-cropped',
        ]);
    });

    it('offers images only for the customer avatar, and refuses a dropped PDF under the dropzone', async () => {
        render(<ImageUploadView />);
        const upload = at('image-upload-images-only')!;
        expect(upload.querySelector('input[type="file"]')!.getAttribute('accept')).toBe(
            'image/jpeg,image/png',
        );
        fireEvent.drop(upload.querySelector<HTMLElement>('[role="button"]')!, {
            dataTransfer: { files: [new File(['x'], 'invoice.pdf', { type: 'application/pdf' })] },
        });
        await settle();
        expect(
            upload.querySelector('[data-testid="file-upload-too-large"]')?.textContent?.trim(),
        ).toBe('“invoice.pdf” is not a file type this field takes.');
        expect(document.body.textContent).not.toContain('Last event: error');
        expect(at('crop-stage')).toBeNull();
    });

    it('opens the crop dialog on a dropped photo through its state, and closes it on Cancel', async () => {
        render(<ImageUploadView />);
        const dropped = state('a photo dropped and the crop dialog open');

        await act(() => dropped.open());
        expect(at('crop-stage')?.querySelector('cropper-canvas')).not.toBeNull();

        await act(() => dropped.close());
        expect(at('crop-stage')).toBeNull();
        expect(document.body.textContent).toContain('Last event: nothing yet');
    });

    it('shows the converting line through its state, and ends the conversion with an error', async () => {
        render(<ImageUploadView />);
        const converting = state('a PDF being converted');

        await act(() => converting.open());
        expect(at('image-upload-pdf-converting')).not.toBeNull();

        // The rejection settles outside any event, so its update waits for an act to flush it,
        // which the browser does not need: the close is started, a settle flushes, and then the
        // state's own wait sees the line gone.
        let closing: Promise<void> | void = undefined;
        act(() => {
            closing = converting.close();
        });
        await settle();
        await act(() => closing);
        expect(at('image-upload-pdf-converting')).toBeNull();
        expect(document.body.textContent).toContain('Last event: error: Ended by the measurement');
    });

    it('reopens the dialog on the stored picture through its state', async () => {
        render(<ImageUploadView />);
        const stored = state('the stored picture re-cropped');

        await act(() => stored.open());
        expect(at('crop-stage')?.querySelector('cropper-canvas')).not.toBeNull();

        await act(() => stored.close());
        expect(at('crop-stage')).toBeNull();
    });

    it('throws naming the surface when a state is driven with the page gone', async () => {
        const { unmount } = render(<ImageUploadView />);
        const stored = state('the stored picture re-cropped');
        unmount();
        await expect(stored.open()).rejects.toThrow('image-upload-stored');
    });

    it('lands the form field id on the upload root', () => {
        render(<ImageUploadView />);
        const label = [...document.querySelectorAll('label')].find(
            (node) => node.textContent?.trim() === 'Bike photo',
        );
        const id = label?.getAttribute('for');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.className).toContain('space-y-2');
    });
});
