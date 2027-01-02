import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    DEFAULT_UI_LABELS,
    formatLabel,
    type CropResult,
    type CropVariant,
} from '@noix-dev/brix-core';
import { StrictMode, type ComponentProps, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { UiLabelsProvider } from '../../labels';
import { FileUpload } from '../file-upload';
import type { ImageCropDialog as RealImageCropDialog } from '../image-crop-dialog';
// The door, not `./ImageUpload`: a consumer mounts what the subpath exports.
import { ImageUpload } from './index';

installDomShims();

// The chain tests mount the real FileUpload, FilePreview and ImageCropDialog, so Cropper.js
// (real DOM and canvas interaction that jsdom cannot do) is replaced module-wide. Each
// construction gets a canvas of its own, so the inline sizing can be read per construction.
const { mockSelection, mockImage, canvases, CropperMock } = vi.hoisted(() => {
    const mockSelection = {
        aspectRatio: 0,
        movable: false,
        resizable: false,
        initialCoverage: 0,
        x: 0,
        y: 0,
        // The selection's size on screen, in stage pixels.
        width: 200,
        height: 100,
        $change: vi.fn(),
        $toCanvas: vi.fn(),
    };
    // A real `EventTarget` under it: `cropper-image` is an element, and the dialog listens on it
    // for the transforms the library performs on its own.
    const mockImage = Object.assign(new EventTarget(), {
        $rotate: vi.fn(),
        $scale: vi.fn(),
        $setTransform: vi.fn(),
        $ready: vi.fn(() => Promise.resolve()),
        // Natural image pixels to stage pixels: the image is shown at a quarter of its size.
        $getTransform: vi.fn(() => [0.25, 0, 0, 0.25, 0, 0]),
        getBoundingClientRect: () => ({ left: 0, top: 0 }) as DOMRect,
    });
    const canvases: { style: Record<string, string> }[] = [];
    // A `function`, not an arrow: vitest 4 only constructs (`new Cropper`) function or class mocks.
    const CropperMock = vi.fn().mockImplementation(function () {
        // An `EventTarget` as well: the dialog listens on the canvas for the end of a gesture.
        const canvas = Object.assign(new EventTarget(), {
            background: false,
            style: {} as Record<string, string>,
            getBoundingClientRect: () => ({ left: 0, top: 0 }) as DOMRect,
        });
        canvases.push(canvas);
        return {
            getCropperSelection: () => mockSelection,
            getCropperImage: () => mockImage,
            getCropperCanvas: () => canvas,
            destroy: vi.fn(),
        };
    });
    return { mockSelection, mockImage, canvases, CropperMock };
});

vi.mock('cropperjs', () => ({ default: CropperMock }));

// The stand-in for the wiring tests, in place of the Vue suite's `global.stubs`: its own
// construction and export flow is the dialog's suite's business, and here only what this
// component hands it and does with its answers is asserted. It is switched on per test; with it
// off, the real dialog renders.
type DialogProps = ComponentProps<typeof RealImageCropDialog>;
const standIn = vi.hoisted(() => ({ on: false, last: null as null | Record<string, unknown> }));

vi.mock('../image-crop-dialog', async (importOriginal) => {
    const real = await importOriginal<typeof import('../image-crop-dialog')>();
    const { createElement } = await import('react');
    return {
        ...real,
        ImageCropDialog: (props: DialogProps) => {
            if (!standIn.on) return createElement(real.ImageCropDialog, props);
            standIn.last = props as unknown as Record<string, unknown>;
            return createElement('div', {
                'data-testid': 'crop-dialog-stub',
                'data-open': String(props.open),
                'data-src': props.src ?? '',
            });
        },
    };
});

// The dropzone renders for real; the spy only lets one case reach its `onSelect` directly.
vi.mock('../file-upload', async (importOriginal) => {
    const real = await importOriginal<typeof import('../file-upload')>();
    return { ...real, FileUpload: vi.fn(real.FileUpload) };
});

const fakeCanvas = {
    toBlob: (cb: (blob: Blob | null) => void, type?: string) =>
        cb(new Blob(['x'], { type: type ?? 'image/png' })),
};

function makeFile(name = 'a.png', type = 'image/png'): File {
    return new File(['x'], name, { type });
}

type Props = Partial<ComponentProps<typeof ImageUpload>>;

const base = (): ComponentProps<typeof ImageUpload> => ({
    previewUrl: null,
    recropUrl: null,
    hasFile: false,
    convertPdf: vi.fn(),
});

function mountUpload(props: Props = {}, wrap: (node: ReactNode) => ReactNode = (node) => node) {
    const all = { ...base(), ...props } as ComponentProps<typeof ImageUpload>;
    const view = render(wrap(<ImageUpload {...all} />));
    return {
        ...view,
        root: view.container.firstElementChild as HTMLElement,
        setProps: (next: Props) => {
            Object.assign(all, next);
            view.rerender(wrap(<ImageUpload {...all} />));
        },
    };
}

function mountStubbed(props: Props = {}, wrap?: (node: ReactNode) => ReactNode) {
    standIn.on = true;
    return mountUpload(props, wrap);
}

/** What the stand-in was last drawn with. */
function dialog(): DialogProps {
    if (!standIn.last) throw new Error('the crop dialog stand-in was never drawn');
    return standIn.last as unknown as DialogProps;
}

const flush = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

async function pick(file: File): Promise<void> {
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('no file input');
    fireEvent.change(input, { target: { files: [file] } });
    await flush();
}

async function answer(...args: Parameters<NonNullable<DialogProps['onApply']>>): Promise<void> {
    await act(async () => dialog().onApply?.(...args));
}

// The real dialog is portalled to `body`, so everything it draws is read from the document.
const byId = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);

/** The dropzone's refusal lines, in order. */
const refusals = (): string[] =>
    Array.from(document.querySelectorAll('[data-testid="file-upload-too-large"]')).map(
        (line) => line.textContent ?? '',
    );

function need(id: string): HTMLElement {
    const found = byId(id);
    if (!found) throw new Error(`no element with data-testid="${id}"`);
    return found;
}

const heading = (): HTMLElement => document.querySelector('[role="dialog"] h2') as HTMLElement;

describe('ImageUpload', () => {
    let objectUrlCounter = 0;

    beforeEach(() => {
        objectUrlCounter = 0;
        standIn.on = false;
        standIn.last = null;
        canvases.length = 0;
        URL.createObjectURL = vi.fn(() => `blob:mock-${objectUrlCounter++}`);
        URL.revokeObjectURL = vi.fn();
        CropperMock.mockClear();
        mockSelection.aspectRatio = 0;
        mockSelection.width = 200;
        mockSelection.height = 100;
        mockSelection.$toCanvas = vi.fn().mockResolvedValue(fakeCanvas);
        mockImage.$getTransform = vi.fn(() => [0.25, 0, 0, 0.25, 0, 0]);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('crops to JPEG by default and hands a PNG request (logos) through to the dialog', () => {
        mountStubbed();
        expect(dialog().outputType).toBe('image/jpeg');
        cleanup();
        mountStubbed({ outputType: 'image/png' });
        expect(dialog().outputType).toBe('image/png');
    });

    it('renders the dropzone, and nothing of the actions, when there is no file', () => {
        const { container } = mountStubbed({ hasFile: false });

        expect(container.querySelector('input[type="file"]')).not.toBeNull();
        expect(byId('image-upload-recrop')).toBeNull();
        expect(byId('image-upload-remove')).toBeNull();
    });

    it('renders the preview and the actions, and no dropzone, when a file exists', () => {
        const { container } = mountStubbed({
            hasFile: true,
            previewUrl: 'https://example.test/img.jpg',
        });

        expect(container.querySelector('input[type="file"]')).toBeNull();
        expect(container.querySelector('img')?.getAttribute('src')).toBe(
            'https://example.test/img.jpg',
        );
        expect(byId('image-upload-recrop')).not.toBeNull();
        expect(byId('image-upload-remove')).not.toBeNull();
    });

    it('opens the dialog on the picked image as an object URL, and calls onSelect on apply', async () => {
        const onSelect = vi.fn();
        mountStubbed({ hasFile: false, onSelect });
        const file = makeFile('photo.png', 'image/png');
        await pick(file);

        expect(URL.createObjectURL).toHaveBeenCalledWith(file);
        expect(dialog().open).toBe(true);
        expect(dialog().src).toBe('blob:mock-0');

        const cropped = makeFile('cropped.png', 'image/png');
        await answer(cropped);

        expect(onSelect.mock.calls).toEqual([[{ cropped, original: file }]]);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-0');
        expect(dialog().open).toBe(false);
    });

    it('revokes the object URL and reports nothing when the dialog is cancelled', async () => {
        const onSelect = vi.fn();
        mountStubbed({ onSelect });
        await pick(makeFile());

        await act(async () => dialog().onCancel?.());

        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-0');
        expect(dialog().open).toBe(false);
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('revokes a pending object URL when it unmounts mid-crop', async () => {
        const { unmount } = mountStubbed();
        await pick(makeFile());
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();

        unmount();

        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-0');
    });

    it('converts a PDF before opening the dialog, and calls onSelect with the converted image as original', async () => {
        const converted = makeFile('converted.png', 'image/png');
        const convertPdf = vi.fn().mockResolvedValue(converted);
        const onSelect = vi.fn();
        mountStubbed({ hasFile: false, convertPdf, onSelect });
        const file = makeFile('doc.pdf', 'application/pdf');
        await pick(file);

        expect(convertPdf).toHaveBeenCalledWith(file);
        expect(URL.createObjectURL).toHaveBeenCalledWith(converted);
        expect(dialog().open).toBe(true);

        const cropped = makeFile('cropped.png', 'image/png');
        await answer(cropped);

        expect(onSelect.mock.calls[0]).toEqual([{ cropped, original: converted }]);
    });

    it('does not call convertPdf for an image', async () => {
        const convertPdf = vi.fn();
        mountStubbed({ convertPdf });

        await pick(makeFile('photo.png', 'image/png'));

        expect(convertPdf).not.toHaveBeenCalled();
    });

    it('shows a converting state while a PDF is being converted', async () => {
        let resolveConvert!: (file: File) => void;
        const convertPdf = vi.fn(
            () =>
                new Promise<File>((resolve) => {
                    resolveConvert = resolve;
                }),
        );
        mountStubbed({ hasFile: false, convertPdf });
        await pick(makeFile('doc.pdf', 'application/pdf'));

        expect(need('image-upload-pdf-converting').textContent).toBe(
            DEFAULT_UI_LABELS.uploadConverting,
        );
        expect(dialog().open).toBe(false);

        resolveConvert(makeFile('converted.png', 'image/png'));
        await flush();

        expect(byId('image-upload-pdf-converting')).toBeNull();
        expect(dialog().open).toBe(true);
    });

    it('opens the dialog on recropUrl and calls onRecrop (no original) on apply', async () => {
        const onRecrop = vi.fn();
        const onSelect = vi.fn();
        mountStubbed({
            hasFile: true,
            previewUrl: 'https://example.test/img.jpg',
            recropUrl: 'https://example.test/full.jpg',
            onRecrop,
            onSelect,
        });

        fireEvent.click(need('image-upload-recrop'));

        expect(dialog().open).toBe(true);
        expect(dialog().src).toBe('https://example.test/full.jpg');
        expect(URL.createObjectURL).not.toHaveBeenCalled();

        const cropped = makeFile('cropped.png', 'image/png');
        await answer(cropped);

        expect(onRecrop.mock.calls[0]).toEqual([{ cropped }]);
        expect(onSelect).not.toHaveBeenCalled();
        // The caller owns that URL: closing must not revoke it.
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    });

    it('disables the recrop button when there is no recropUrl, and still offers remove', () => {
        mountStubbed({ hasFile: true, previewUrl: 'https://example.test/i.jpg' });
        const recrop = need('image-upload-recrop');

        expect(recrop.hasAttribute('disabled')).toBe(true);
        fireEvent.click(recrop);
        expect(dialog().open).toBe(false);
        expect(need('image-upload-remove').hasAttribute('disabled')).toBe(false);
    });

    it('calls onRemove when the remove button is clicked', () => {
        const onRemove = vi.fn();
        mountStubbed({
            hasFile: true,
            previewUrl: 'https://example.test/img.jpg',
            recropUrl: 'https://example.test/full.jpg',
            onRemove,
        });

        fireEvent.click(need('image-upload-remove'));

        expect(onRemove).toHaveBeenCalledTimes(1);
    });

    it('calls onError and does not open the dialog when convertPdf rejects', async () => {
        const convertPdf = vi.fn().mockRejectedValue(new Error('the renderer said no'));
        const onError = vi.fn();
        mountStubbed({ hasFile: false, convertPdf, onError });
        await pick(makeFile('doc.pdf', 'application/pdf'));

        expect(onError.mock.calls[0]).toEqual(['the renderer said no']);
        expect(dialog().open).toBe(false);
        expect(byId('image-upload-pdf-converting')).toBeNull();
    });

    it('does not open the dialog on a file select when disabled', async () => {
        mountStubbed({ hasFile: false, disabled: true });
        await pick(makeFile('photo.png', 'image/png'));

        expect(dialog().open).toBe(false);
        expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    it.each([
        ['disabled', { disabled: true }],
        ['busy', { busy: true }],
    ] as const)('does not act on recrop or remove clicks when %s', (_name, state) => {
        const onRemove = vi.fn();
        mountStubbed({
            hasFile: true,
            previewUrl: 'https://example.test/img.jpg',
            recropUrl: 'https://example.test/full.jpg',
            onRemove,
            ...state,
        });

        fireEvent.click(need('image-upload-recrop'));
        fireEvent.click(need('image-upload-remove'));

        expect(need('image-upload-recrop').getAttribute('disabled')).toBe('');
        expect(need('image-upload-remove').getAttribute('disabled')).toBe('');
        expect(dialog().open).toBe(false);
        expect(onRemove).not.toHaveBeenCalled();
    });

    it('hands the cropped file on as a JPEG of the right name through the real dialog', async () => {
        const onSelect = vi.fn();
        mountUpload({ onSelect });
        const original = makeFile('photo.png', 'image/png');
        await pick(original);

        fireEvent.click(need('crop-apply'));
        await flush();

        const [payload] = onSelect.mock.calls[0] as [{ cropped: File; original: File }];
        expect(payload.original).toBe(original);
        expect(payload.cropped.name).toBe('cropped.jpg');
        expect(payload.cropped.type).toBe('image/jpeg');
    });

    describe('use as is', () => {
        it('does not offer it by default', async () => {
            mountUpload();
            await pick(makeFile());
            expect(byId('crop-apply')).not.toBeNull();
            expect(byId('crop-original')).toBeNull();
        });

        it('answers with the picked file itself, through the real dialog', async () => {
            const onSelect = vi.fn();
            mountUpload({ allowOriginal: true, outputType: 'image/png', onSelect });
            const original = makeFile('logo.jpg', 'image/jpeg');
            await pick(original);
            fireEvent.load(document.querySelector('[data-testid="crop-stage"] img')!);
            await flush();
            fireEvent.click(need('crop-original'));
            await flush();

            expect(onSelect).toHaveBeenCalledTimes(1);
            const payload = onSelect.mock.calls[0]![0] as { cropped: File; original: File };
            expect(payload.cropped).toBe(original);
            expect(payload.original).toBe(original);
            expect('crops' in payload).toBe(false);
            expect(mockSelection.$toCanvas).not.toHaveBeenCalled();
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-0');
            expect(byId('crop-original')).toBeNull();
        });

        it('answers with the converted image for a PDF, never the PDF', async () => {
            const onSelect = vi.fn();
            const converted = makeFile('page.png', 'image/png');
            mountStubbed({
                allowOriginal: true,
                convertPdf: vi.fn().mockResolvedValue(converted),
                onSelect,
            });
            await pick(makeFile('doc.pdf', 'application/pdf'));
            await act(async () => dialog().onApplyOriginal?.());

            const payload = onSelect.mock.calls[0]![0] as { cropped: File; original: File };
            expect(payload.cropped).toBe(converted);
            expect(payload.original).toBe(converted);
        });

        it('offers it on a fresh pick and not on a re-crop, which holds no file', async () => {
            mountStubbed({ allowOriginal: true });
            await pick(makeFile());
            expect(dialog().allowOriginal).toBe(true);
            cleanup();

            mountStubbed({
                allowOriginal: true,
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                recropUrl: 'https://example.test/full.jpg',
            });
            fireEvent.click(need('image-upload-recrop'));
            expect(dialog().open).toBe(true);
            expect(dialog().allowOriginal).toBe(false);
        });

        it.each([
            ['a fixed ratio', { aspectRatio: 1 }],
            ['variants', { variants: [{ name: 'tile', label: 'Tile', ratios: [] }] }],
        ] as [string, Props][])('draws no button with %s', async (_name, props) => {
            mountUpload({ allowOriginal: true, ...props });
            await pick(makeFile());
            expect(byId('crop-apply')).not.toBeNull();
            expect(byId('crop-original')).toBeNull();
        });
    });

    it('hands the share the crop box opens on to the dialog', async () => {
        mountStubbed({ initialCoverage: 1 });
        await pick(makeFile());
        expect(dialog().initialCoverage).toBe(1);
    });

    describe('round', () => {
        it('renders the empty dropzone circular', () => {
            const { container } = mountStubbed({ hasFile: false, round: true });
            const zone = container.querySelector('[role="button"]')!;

            expect(zone.classList.contains('rounded-full')).toBe(true);
            expect(zone.classList.contains('rounded-xl')).toBe(false);
        });

        it('renders the preview circular when a file exists', () => {
            const { container } = mountStubbed({
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                round: true,
            });

            const preview = container.querySelector('img')!.parentElement!;
            expect(preview.className).toContain('rounded-full');
            expect(preview.className).not.toContain('rounded-lg');
        });

        it('keeps the rectangular dropzone and preview when round is absent', () => {
            const empty = mountStubbed({ hasFile: false });
            const zone = empty.container.querySelector('[role="button"]')!;
            expect(zone.classList.contains('rounded-full')).toBe(false);
            expect(zone.classList.contains('rounded-xl')).toBe(true);
            cleanup();

            const filled = mountStubbed({
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
            });
            const preview = filled.container.querySelector('img')!.parentElement!;
            expect(preview.className).not.toContain('rounded-full');
            expect(preview.className).toContain('rounded-lg');
        });
    });

    // Review focus: `round` is about the picture and must not reach the crop, and a crop that is
    // not square asks the library for one edge and lets the selection's aspect give the other.
    describe('what the crop produces', () => {
        const portrait = { aspectRatio: 3 / 4 };

        /** Picks a file, applies, and returns what the dialog asked the library to draw. */
        async function applyWith(props: Props): Promise<{
            options: Record<string, unknown>;
            file: File;
            selectionAspect: number;
        }> {
            mockSelection.$toCanvas = vi.fn().mockResolvedValue(fakeCanvas);
            const onSelect = vi.fn();
            const { unmount } = mountUpload({ ...props, onSelect });
            await pick(makeFile('photo.png', 'image/png'));
            const selectionAspect = mockSelection.aspectRatio;
            fireEvent.click(need('crop-apply'));
            await flush();
            const [options] = mockSelection.$toCanvas.mock.calls[0] as [Record<string, unknown>];
            const [payload] = onSelect.mock.calls[0] as [{ cropped: File }];
            // One mount at a time: the dialog is portalled, so a second would share `body`.
            unmount();
            return { options, file: payload.cropped, selectionAspect };
        }

        it('gives the library the selection ratio the caller asked for, whatever the shape', async () => {
            const { selectionAspect } = await applyWith(portrait);

            expect(selectionAspect).toBe(3 / 4);
        });

        it('passes only the short edge for a portrait selection and lets the aspect give the long one', async () => {
            mockSelection.width = 300;
            mockSelection.height = 400;
            const { options } = await applyWith(portrait);

            // 300 stage pixels at a quarter scale are 1,200 pixels of the original.
            expect(options.width).toBe(1200);
            expect('height' in options && options.height !== undefined).toBe(false);
        });

        it('passes only the short edge for a landscape selection, as the height', async () => {
            mockSelection.width = 400;
            mockSelection.height = 300;
            const { options } = await applyWith({ aspectRatio: 4 / 3 });

            expect(options.height).toBe(1200);
            expect('width' in options && options.width !== undefined).toBe(false);
        });

        it('asks for exactly the same crop with or without round', async () => {
            mockSelection.width = 300;
            mockSelection.height = 400;
            const flat = await applyWith(portrait);
            const circular = await applyWith({ ...portrait, round: true });

            expect(circular.selectionAspect).toBe(flat.selectionAspect);
            expect(circular.selectionAspect).toBe(3 / 4);
            // `beforeDraw` is a fresh closure each time, so compare what it does, not identity.
            expect(Object.keys(circular.options).sort()).toEqual(Object.keys(flat.options).sort());
            expect(circular.options.width).toBe(flat.options.width);
            expect(circular.options.height).toBe(flat.options.height);
            expect(circular.file.name).toBe(flat.file.name);
            expect(circular.file.type).toBe(flat.file.type);
        });

        it('changes the preview and not the crop: round is not forwarded to the dialog', () => {
            mountStubbed({ ...portrait, round: true, hasFile: false });

            expect(dialog().aspectRatio).toBe(3 / 4);
            expect('round' in dialog()).toBe(false);
        });
    });

    // Wording comes from the labels contract, so the suite reads the contract's own strings.
    describe('wording', () => {
        const MEMBERS = {
            fileLabel: 'L-fileLabel',
            hint: 'L-hint',
            recrop: 'L-recrop',
            remove: 'L-remove',
            converting: 'L-converting',
            convertError: 'L-convertError',
            previewLabel: 'L-previewLabel',
            cropTitle: 'L-cropTitle',
            cropClose: 'L-cropClose',
            zoomIn: 'L-zoomIn',
            zoomOut: 'L-zoomOut',
            rotateLeft: 'L-rotateLeft',
            rotateRight: 'L-rotateRight',
            flip: 'L-flip',
            cropReset: 'L-cropReset',
            cropCancel: 'L-cropCancel',
            cropProcessing: 'L-cropProcessing',
            cropApply: 'L-cropApply',
            cropLoadError: 'L-cropLoadError',
            cropLoadErrorHint: 'L-cropLoadErrorHint',
            cropVariants: 'L-cropVariants',
            cropVariantAuto: 'L-cropVariantAuto',
            cropAspectRatio: 'L-cropAspectRatio',
            cropRatioOnly: 'L-cropRatioOnly',
            cropRatioFree: 'L-cropRatioFree',
            cropVariantsStatus: 'L-cropVariantsStatus',
            cropVariantsPending: 'L-cropVariantsPending',
            cropApplyAll: 'L-cropApplyAll',
            cropUseOriginal: 'L-cropUseOriginal',
            cropUseOriginalHint: 'L-cropUseOriginalHint',
        } as const;

        const nameOf = (id: string): string | null => need(id).getAttribute('aria-label');

        it('reads the dropzone, with its limit filled in, from the contract', () => {
            const { container } = mountUpload();

            expect(container.textContent).toContain(DEFAULT_UI_LABELS.uploadDropzone);
            expect(container.textContent).toContain(
                formatLabel(DEFAULT_UI_LABELS.uploadHint, { max: '104.9 MB' }),
            );
        });

        it('reads the actions and the pending preview from the contract once a file exists', () => {
            const { container } = mountUpload({ hasFile: true });

            expect(need('image-upload-recrop').textContent).toBe(DEFAULT_UI_LABELS.uploadRecrop);
            expect(need('image-upload-remove').textContent).toBe(DEFAULT_UI_LABELS.uploadRemove);
            expect(container.textContent).toContain(DEFAULT_UI_LABELS.uploadPreviewPending);
        });

        it('reads the conversion error from the contract for a rejection that is not an Error', async () => {
            const onError = vi.fn();
            mountUpload({ convertPdf: vi.fn().mockRejectedValue('boom'), onError });
            await pick(makeFile('doc.pdf', 'application/pdf'));

            expect(onError.mock.calls[0]).toEqual([DEFAULT_UI_LABELS.uploadConvertError]);
        });

        it('lets the crop dialog keep the contract for every string it is not given', async () => {
            const onError = vi.fn();
            mountUpload({ onError });
            await pick(makeFile());

            expect(onError).not.toHaveBeenCalled();
            expect(heading().textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropTitle);
            expect(nameOf('dialog-close')).toBe(DEFAULT_UI_LABELS.close);
            expect(nameOf('crop-zoom-in')).toBe(DEFAULT_UI_LABELS.cropZoomIn);
            expect(nameOf('crop-flip')).toBe(DEFAULT_UI_LABELS.cropFlip);
            expect(need('crop-cancel').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cancel);
            expect(need('crop-apply').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropApply);
        });

        it('follows the wording an ancestor provides, for the dropzone and the dialog alike', async () => {
            const { container } = mountUpload({}, (node) => (
                <UiLabelsProvider
                    labels={{
                        uploadDropzone: 'Datei wählen',
                        uploadRemove: 'Entfernen',
                        cropApply: 'Übernehmen',
                    }}
                >
                    {node}
                </UiLabelsProvider>
            ));
            expect(container.textContent).toContain('Datei wählen');
            await pick(makeFile());

            expect(need('crop-apply').textContent?.trim()).toBe('Übernehmen');
        });

        it('overrides member by member and keeps the contract for the rest', async () => {
            const wrapper = mountUpload({
                hasFile: true,
                labels: { remove: 'Discard', cropApply: 'Use it', hint: 'custom' },
            });

            expect(need('image-upload-remove').textContent).toBe('Discard');
            expect(need('image-upload-recrop').textContent).toBe(DEFAULT_UI_LABELS.uploadRecrop);
            fireEvent.click(need('image-upload-recrop'));
            wrapper.setProps({ recropUrl: 'https://example.test/full.jpg' });
            fireEvent.click(need('image-upload-recrop'));
            await flush();

            expect(need('crop-apply').textContent?.trim()).toBe('Use it');
            expect(need('crop-cancel').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cancel);
            expect(heading().textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropTitle);
        });

        it('applies a hint override to the dropzone and keeps the dropzone headline', () => {
            const { container } = mountUpload({ labels: { hint: 'custom' } });

            expect(container.textContent).toContain('custom');
            expect(container.textContent).toContain(DEFAULT_UI_LABELS.uploadDropzone);
            expect(container.textContent).not.toContain(
                formatLabel(DEFAULT_UI_LABELS.uploadHint, { max: '104.9 MB' }),
            );
        });

        it('renders every overridden string of the chain', async () => {
            const { container } = mountUpload({
                labels: MEMBERS,
                convertPdf: vi.fn(() => new Promise<File>(() => {})),
            });
            expect(container.textContent).toContain(MEMBERS.fileLabel);
            expect(container.textContent).toContain(MEMBERS.hint);
            await pick(makeFile('doc.pdf', 'application/pdf'));
            expect(need('image-upload-pdf-converting').textContent).toBe(MEMBERS.converting);
        });

        it('renders the custom actions and pending preview, and forwards every crop label', async () => {
            const { container } = mountUpload({
                hasFile: true,
                recropUrl: 'https://example.test/full.jpg',
                labels: MEMBERS,
            });
            expect(need('image-upload-recrop').textContent).toBe(MEMBERS.recrop);
            expect(need('image-upload-remove').textContent).toBe(MEMBERS.remove);
            expect(container.textContent).toContain(MEMBERS.previewLabel);

            fireEvent.click(need('image-upload-recrop'));
            await flush();

            expect(document.querySelector('[role="dialog"]')!.getAttribute('aria-labelledby')).toBe(
                heading().id,
            );
            expect(heading().textContent?.trim()).toBe(MEMBERS.cropTitle);
            expect(nameOf('dialog-close')).toBe(MEMBERS.cropClose);
            expect(nameOf('crop-zoom-in')).toBe(MEMBERS.zoomIn);
            expect(nameOf('crop-zoom-out')).toBe(MEMBERS.zoomOut);
            expect(nameOf('crop-rotate-left')).toBe(MEMBERS.rotateLeft);
            expect(nameOf('crop-rotate-right')).toBe(MEMBERS.rotateRight);
            expect(nameOf('crop-flip')).toBe(MEMBERS.flip);
            expect(nameOf('crop-reset')).toBe(MEMBERS.cropReset);
            expect(need('crop-cancel').textContent?.trim()).toBe(MEMBERS.cropCancel);
            expect(need('crop-apply').textContent?.trim()).toBe(MEMBERS.cropApply);
        });

        it('forwards the loading-failure and processing wording to the dialog', () => {
            mountStubbed({ labels: MEMBERS });

            expect(dialog().labels).toEqual({
                close: MEMBERS.cropClose,
                zoomIn: MEMBERS.zoomIn,
                zoomOut: MEMBERS.zoomOut,
                rotateLeft: MEMBERS.rotateLeft,
                rotateRight: MEMBERS.rotateRight,
                flip: MEMBERS.flip,
                reset: MEMBERS.cropReset,
                cancel: MEMBERS.cropCancel,
                processing: MEMBERS.cropProcessing,
                apply: MEMBERS.cropApply,
                loadError: MEMBERS.cropLoadError,
                loadErrorHint: MEMBERS.cropLoadErrorHint,
                variants: MEMBERS.cropVariants,
                auto: MEMBERS.cropVariantAuto,
                aspectRatio: MEMBERS.cropAspectRatio,
                ratioOnly: MEMBERS.cropRatioOnly,
                ratioFree: MEMBERS.cropRatioFree,
                variantsStatus: MEMBERS.cropVariantsStatus,
                variantsPending: MEMBERS.cropVariantsPending,
                applyAll: MEMBERS.cropApplyAll,
                useOriginal: MEMBERS.cropUseOriginal,
                useOriginalHint: MEMBERS.cropUseOriginalHint,
            });
            expect(dialog().title).toBe(MEMBERS.cropTitle);
        });

        /**
         * The chain is complete when the dialog's own contract holds nothing this component
         * cannot override. Read from the dialog's source, because a string added there is
         * otherwise unreachable through the upload without anything going red.
         */
        it('leaves no string of the dialog unreachable through this component', () => {
            const source = readFileSync(
                resolve(
                    dirname(fileURLToPath(import.meta.url)),
                    '../image-crop-dialog/ImageCropDialog.tsx',
                ),
                'utf8',
            );
            const body = /export interface ImageCropDialogLabels \{\n([\s\S]*?)\n\}/.exec(
                source,
            )?.[1];
            const members = [...(body ?? '').matchAll(/^ {4}(\w+): string;$/gm)].map(
                ([, name]) => name,
            );
            expect(members.length).toBeGreaterThan(0);

            mountStubbed({ labels: MEMBERS });

            expect(Object.keys(dialog().labels as object).sort()).toEqual(members.sort());
        });

        it('forwards no key at all for a label that was not given', () => {
            mountStubbed({ labels: { cropApply: 'Use it' } });

            // A key present with `undefined` would blank the dialog's own wording.
            expect(dialog().labels).toStrictEqual({ apply: 'Use it' });
            expect(dialog().title).toBeUndefined();
        });

        it('does not leak any contract crop string when every one is overridden', async () => {
            mountUpload({ labels: MEMBERS });
            await pick(makeFile());

            const html = document.body.innerHTML;
            for (const string of [
                DEFAULT_UI_LABELS.cropTitle,
                DEFAULT_UI_LABELS.close,
                DEFAULT_UI_LABELS.cropZoomIn,
                DEFAULT_UI_LABELS.cropZoomOut,
                DEFAULT_UI_LABELS.cropRotateLeft,
                DEFAULT_UI_LABELS.cropRotateRight,
                DEFAULT_UI_LABELS.cropFlip,
                DEFAULT_UI_LABELS.cancel,
                DEFAULT_UI_LABELS.cropApply,
            ]) {
                expect(html).not.toContain(`>${string}<`);
                expect(html).not.toContain(`"${string}"`);
            }
            // The positive guard: the dialog did render, with the overrides.
            expect(heading().textContent?.trim()).toBe(MEMBERS.cropTitle);
        });

        it('reports the custom conversion error for a non-Error rejection, but an Error message wins', async () => {
            const nonError = vi.fn();
            mountUpload({
                labels: MEMBERS,
                convertPdf: vi.fn().mockRejectedValue('boom'),
                onError: nonError,
            });
            await pick(makeFile('doc.pdf', 'application/pdf'));
            expect(nonError.mock.calls[0]).toEqual([MEMBERS.convertError]);
            cleanup();

            const error = vi.fn();
            mountUpload({
                labels: MEMBERS,
                convertPdf: vi.fn().mockRejectedValue(new Error('backend says no')),
                onError: error,
            });
            await pick(makeFile('doc.pdf', 'application/pdf'));
            expect(error.mock.calls[0]).toEqual(['backend says no']);
        });
    });

    describe('explicit label and hint props', () => {
        it('lets an explicit label win over labels.fileLabel', () => {
            const { container } = mountUpload({
                label: 'Upload a photo',
                labels: { fileLabel: 'nope' },
            });

            expect(container.textContent).toContain('Upload a photo');
            expect(container.textContent).not.toContain('nope');
        });

        it('keeps an explicitly empty hint empty, even when labels.hint is set', () => {
            const { container } = mountUpload({ hint: '', labels: { hint: 'nope' } });

            expect(container.textContent).not.toContain('nope');
            expect(container.textContent).not.toContain(
                formatLabel(DEFAULT_UI_LABELS.uploadHint, { max: '104.9 MB' }),
            );
        });

        it('lets an explicit hint win over labels.hint', () => {
            const { container } = mountUpload({ hint: 'explicit', labels: { hint: 'nope' } });

            expect(container.textContent).toContain('explicit');
            expect(container.textContent).not.toContain('nope');
        });
    });

    // Crop variants: one photograph cropped into several named shapes from one dialog. The field
    // forwards the list in and carries the resulting crop list out.
    describe('crop variants', () => {
        const variants: CropVariant[] = [
            {
                name: 'portrait',
                label: 'Portrait',
                ratios: [{ name: '3:4', label: '3:4', value: 3 / 4 }],
            },
            { name: 'banner', label: 'Banner', ratios: [{ name: '4:1', label: '4:1', value: 4 }] },
        ];
        const selection = {
            rect: { x: 0, y: 0, width: 1, height: 1 },
            rotate: 0,
            flip: false,
            auto: false,
        } as const;
        const crops: CropResult[] = [
            { ...selection, ratio: '3:4', name: 'portrait', file: makeFile('p.jpg', 'image/jpeg') },
            { ...selection, ratio: '4:1', name: 'banner', file: makeFile('b.jpg', 'image/jpeg') },
        ];
        const stored = {
            hasFile: true,
            previewUrl: 'https://example.test/img.jpg',
            recropUrl: 'https://example.test/full.jpg',
        };

        it('hands its variants to the dialog', () => {
            mountStubbed({ variants });

            expect(dialog().variants).toBe(variants);
        });

        it('forwards an absent variants prop as absent, not as an empty list', () => {
            mountStubbed();
            expect(dialog().variants).toBeUndefined();
        });

        it('lets the argument decide, not the prop, when crops arrive without variants', async () => {
            // The real dialog cannot answer with this pair; the stand-in can, and it pins who decides.
            const onSelect = vi.fn();
            mountStubbed({ onSelect });
            await pick(makeFile('photo.png', 'image/png'));
            const cropped = makeFile('cropped.png', 'image/png');
            await answer(cropped, crops);
            expect(onSelect.mock.calls[0]).toEqual([
                { cropped, original: expect.any(File), crops },
            ]);
            cleanup();

            const onRecrop = vi.fn();
            mountStubbed({ ...stored, onRecrop });
            fireEvent.click(need('image-upload-recrop'));
            await answer(cropped, crops);
            expect(onRecrop.mock.calls[0]).toEqual([{ cropped, crops }]);
        });

        it('carries the crop list on select beside the cropped file and the original', async () => {
            const onSelect = vi.fn();
            mountStubbed({ variants, onSelect });
            const original = makeFile('photo.png', 'image/png');
            await pick(original);
            const cropped = makeFile('cropped.png', 'image/png');

            await answer(cropped, crops);

            expect(onSelect.mock.calls[0]).toEqual([{ cropped, original, crops }]);
        });

        it('carries the crop list on recrop', async () => {
            const onRecrop = vi.fn();
            mountStubbed({ variants, ...stored, onRecrop });
            fireEvent.click(need('image-upload-recrop'));
            const cropped = makeFile('cropped.png', 'image/png');

            await answer(cropped, crops);

            expect(onRecrop.mock.calls[0]).toEqual([{ cropped, crops }]);
        });

        it('omits the crop list when the dialog gives none, whether or not variants were given', async () => {
            // A variants dialog whose picture never loaded answers with one argument, like a
            // dialog with no variants: the key is decided by what arrived, not by the prop.
            for (const given of [undefined, variants]) {
                const onSelect = vi.fn();
                mountStubbed({ variants: given, onSelect });
                await pick(makeFile('photo.png', 'image/png'));
                await answer(makeFile('cropped.png', 'image/png'));
                const [selected] = onSelect.mock.calls[0] as [object];
                expect('crops' in selected).toBe(false);
                cleanup();

                const onRecrop = vi.fn();
                mountStubbed({ variants: given, ...stored, onRecrop });
                fireEvent.click(need('image-upload-recrop'));
                await answer(makeFile('cropped.png', 'image/png'));
                const [recropped] = onRecrop.mock.calls[0] as [object];
                expect('crops' in recropped).toBe(false);
                cleanup();
            }
        });
    });

    // Every colour is a role. Each state is read where it renders, with a positive guard so a
    // state that rendered nothing cannot pass.
    describe('colour', () => {
        const FIXED = /\b(?:bg|text|ring|border)-(?:white|black|gray|slate|zinc|neutral|stone)\b/;

        it('draws the two actions with no fixed-palette colour', () => {
            const { container } = mountUpload({
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                recropUrl: 'https://example.test/full.jpg',
            });
            const html = container.innerHTML;

            expect(html).toContain('data-testid="image-upload-recrop"');
            expect(html).toContain('data-testid="image-upload-remove"');
            expect(html).not.toMatch(FIXED);
        });

        it('draws the converting line in the muted ink and no fixed-palette colour', async () => {
            const { container } = mountUpload({
                convertPdf: vi.fn(() => new Promise<File>(() => {})),
            });
            await pick(makeFile('doc.pdf', 'application/pdf'));

            const line = need('image-upload-pdf-converting');
            expect(line.classList.contains('text-muted-foreground')).toBe(true);
            expect(container.innerHTML).not.toMatch(FIXED);
        });
    });

    // The translation's own cases: what a React consumer hands the root, and how a mount that
    // runs twice behaves.
    describe('the React translation', () => {
        it('lets a consumer className win through tailwind-merge on the root', () => {
            const { root } = mountStubbed({ className: 'space-y-6 mt-4' });

            expect(root.classList.contains('space-y-6')).toBe(true);
            expect(root.classList.contains('mt-4')).toBe(true);
            expect(root.classList.contains('space-y-2')).toBe(false);
        });

        it('lands data-*, id and aria attributes on the root, where the Vue fallthrough lands', () => {
            const { root } = mountStubbed({
                ...({ 'data-section': 'bike' } as Props),
                id: 'bike-photo',
                'aria-describedby': 'bike-photo-note',
            });

            expect(root.getAttribute('data-section')).toBe('bike');
            expect(root.id).toBe('bike-photo');
            expect(root.getAttribute('aria-describedby')).toBe('bike-photo-note');
            expect(root.classList.contains('space-y-2')).toBe(true);
        });

        it('lets an undefined-valued prop erase nothing the family writes', () => {
            const { container, root } = mountStubbed({
                accept: undefined,
                round: undefined,
                outputType: undefined,
                className: undefined,
                labels: undefined,
            });

            expect(container.querySelector('input[type="file"]')?.getAttribute('accept')).toBe(
                'image/jpeg,image/png,application/pdf',
            );
            expect(container.querySelector('[role="button"]')!.classList).toContain('rounded-xl');
            expect(dialog().outputType).toBe('image/jpeg');
            expect(dialog().labels).toStrictEqual({});
            expect(root.className).toBe('space-y-2');
        });

        // ADR 0025, the ancestor case: the dropzone inside acts, and a consumer's listener lands
        // on the root around it, so the DOM's order holds and the dropzone's own runs first.
        it("runs the dropzone's own click first and the consumer's root onClick after it", () => {
            const order: string[] = [];
            vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {
                order.push('own');
            });
            const { container } = mountStubbed({ onClick: () => order.push('consumer') });

            fireEvent.click(container.querySelector('[role="button"]')!);

            expect(order).toEqual(['own', 'consumer']);
        });

        it('mounts under StrictMode with one object URL, and revokes it once on unmount', async () => {
            const onSelect = vi.fn();
            const { unmount } = mountStubbed({ onSelect }, (node) => (
                <StrictMode>{node}</StrictMode>
            ));
            const file = makeFile();
            await pick(file);

            expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
            expect(dialog().open).toBe(true);
            // The double effect run on mount revoked nothing it had not created.
            expect(URL.revokeObjectURL).not.toHaveBeenCalled();

            unmount();

            expect(vi.mocked(URL.revokeObjectURL).mock.calls).toEqual([['blob:mock-0']]);
        });

        it('builds exactly one cropper under StrictMode, sizes its canvas inline, and tears it down', async () => {
            const { unmount } = mountUpload({}, (node) => <StrictMode>{node}</StrictMode>);
            await pick(makeFile());

            const built = CropperMock.mock.results.map(
                (result) => result.value as { destroy: ReturnType<typeof vi.fn> },
            );
            const alive = built.filter((cropper) => cropper.destroy.mock.calls.length === 0);
            expect(alive).toHaveLength(1);
            // The Vue family's scoped rule, restated as three inline styles after every
            // construction.
            for (const canvas of canvases) {
                expect(canvas.style).toMatchObject({
                    display: 'block',
                    width: '100%',
                    height: '100%',
                });
            }
            expect(canvases.length).toBe(built.length);

            unmount();

            expect(built.every((cropper) => cropper.destroy.mock.calls.length === 1)).toBe(true);
        });
    });

    // Review focus 5: a file the upload cannot use. Each case was settled against the Vue family
    // in a probe outside the repository, and the React family answers the same.
    describe('a file the upload cannot use', () => {
        it('reports nothing and creates no object URL when convertPdf resolves after unmount', async () => {
            let resolveConvert!: (file: File) => void;
            const onSelect = vi.fn();
            const onError = vi.fn();
            const error = vi.spyOn(console, 'error');
            const { unmount } = mountStubbed({
                onSelect,
                onError,
                convertPdf: vi.fn(
                    () =>
                        new Promise<File>((resolve) => {
                            resolveConvert = resolve;
                        }),
                ),
            });
            await pick(makeFile('doc.pdf', 'application/pdf'));

            unmount();
            resolveConvert(makeFile('converted.png'));
            await flush();

            expect(onSelect).not.toHaveBeenCalled();
            expect(onError).not.toHaveBeenCalled();
            // The Vue family creates one here and never revokes it (probed); this one does not.
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(error).not.toHaveBeenCalled();
        });

        it('reports nothing when convertPdf rejects after unmount', async () => {
            let rejectConvert!: (reason: Error) => void;
            const onError = vi.fn();
            const error = vi.spyOn(console, 'error');
            const { unmount } = mountStubbed({
                onError,
                convertPdf: vi.fn(
                    () =>
                        new Promise<File>((_resolve, reject) => {
                            rejectConvert = reject;
                        }),
                ),
            });
            await pick(makeFile('doc.pdf', 'application/pdf'));

            unmount();
            rejectConvert(new Error('the renderer said no'));
            await flush();

            expect(onError).not.toHaveBeenCalled();
            expect(error).not.toHaveBeenCalled();
        });

        it('drops a second file chosen while the first converts, and opens on the first', async () => {
            let resolveConvert!: (file: File) => void;
            const convertPdf = vi.fn(
                () =>
                    new Promise<File>((resolve) => {
                        resolveConvert = resolve;
                    }),
            );
            const onSelect = vi.fn();
            mountStubbed({ convertPdf, onSelect });
            await pick(makeFile('doc.pdf', 'application/pdf'));
            await pick(makeFile('second.png'));

            expect(convertPdf).toHaveBeenCalledTimes(1);
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(document.querySelector<HTMLInputElement>('input[type="file"]')!.disabled).toBe(
                true,
            );

            const converted = makeFile('converted.png');
            resolveConvert(converted);
            await flush();
            expect(dialog().open).toBe(true);
            expect(vi.mocked(URL.createObjectURL).mock.calls).toEqual([[converted]]);

            const cropped = makeFile('cropped.png');
            await answer(cropped);
            expect(onSelect.mock.calls).toEqual([[{ cropped, original: converted }]]);
        });

        it('drops a second file that arrives before the converting state is drawn', async () => {
            const convertPdf = vi.fn(() => new Promise<File>(() => {}));
            mountStubbed({ convertPdf });
            const { onSelect: handOn } = vi.mocked(FileUpload).mock.lastCall![0];

            // Both inside one act, straight from the dropzone's callback: nothing has re-rendered
            // in between, so neither the dropzone's inactive state nor this render's
            // `convertingPdf` can stop the second, and only the upload's own guard does.
            act(() => {
                handOn?.(makeFile('doc.pdf', 'application/pdf'));
                handOn?.(makeFile('second.png'));
            });
            await flush();

            expect(convertPdf).toHaveBeenCalledTimes(1);
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(dialog().open).toBe(false);
        });

        it('refuses a file whose type accept does not name, as the Vue family does', async () => {
            const convertPdf = vi.fn();
            mountStubbed({ convertPdf });

            await pick(makeFile('a.gif', 'image/gif'));

            expect(refusals()).toEqual(['“a.gif” is not a file type this field takes.']);
            expect(convertPdf).not.toHaveBeenCalled();
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(dialog().open).toBe(false);
        });

        it('still opens the dialog when disabled arrives while a conversion runs, as the Vue family does', async () => {
            let resolveConvert!: (file: File) => void;
            const wrapper = mountStubbed({
                convertPdf: vi.fn(
                    () =>
                        new Promise<File>((resolve) => {
                            resolveConvert = resolve;
                        }),
                ),
            });
            await pick(makeFile('doc.pdf', 'application/pdf'));

            wrapper.setProps({ disabled: true });
            resolveConvert(makeFile('converted.png'));
            await flush();

            expect(dialog().open).toBe(true);
        });

        it('reports remove pressed while the crop dialog is open, and keeps the dialog open', async () => {
            const onRemove = vi.fn();
            const onRecrop = vi.fn();
            const wrapper = mountStubbed({ ...storedFile(), onRemove, onRecrop });
            fireEvent.click(need('image-upload-recrop'));

            fireEvent.click(need('image-upload-remove'));
            expect(onRemove).toHaveBeenCalledTimes(1);
            expect(dialog().open).toBe(true);

            // The caller clears what it stores; the dialog stays on the stored picture.
            wrapper.setProps({ hasFile: false, previewUrl: null, recropUrl: null });
            expect(dialog().open).toBe(true);
            expect(dialog().src).toBe('https://example.test/full.jpg');

            const cropped = makeFile('cropped.png');
            await answer(cropped);
            expect(onRecrop.mock.calls).toEqual([[{ cropped }]]);
        });

        it('opens nothing for a recrop with recropUrl null', () => {
            mountStubbed({ ...storedFile(), recropUrl: null });

            fireEvent.click(need('image-upload-recrop'));

            expect(dialog().open).toBe(false);
            expect(dialog().src).toBeNull();
        });

        it('reports one select for two answers, and none for an answer after cancel', async () => {
            const onSelect = vi.fn();
            mountStubbed({ onSelect });
            await pick(makeFile());

            // Both before a re-render, as two presses landing in one task would.
            await act(async () => {
                dialog().onApply?.(makeFile('c1.png'));
                dialog().onApply?.(makeFile('c2.png'));
            });
            expect(onSelect).toHaveBeenCalledTimes(1);
            expect((onSelect.mock.calls[0]![0] as { cropped: File }).cropped.name).toBe('c1.png');
            expect(vi.mocked(URL.revokeObjectURL).mock.calls).toEqual([['blob:mock-0']]);

            await pick(makeFile());
            await act(async () => {
                dialog().onCancel?.();
                dialog().onApply?.(makeFile('c3.png'));
            });
            expect(onSelect).toHaveBeenCalledTimes(1);
        });

        it('lets a newer pick supersede the one the dialog is open on', async () => {
            const onSelect = vi.fn();
            mountStubbed({ onSelect });
            const first = makeFile('first.png');
            const second = makeFile('second.png');
            await pick(first);
            await pick(second);

            expect(vi.mocked(URL.revokeObjectURL).mock.calls).toEqual([['blob:mock-0']]);
            expect(dialog().src).toBe('blob:mock-1');

            const cropped = makeFile('cropped.png');
            await answer(cropped);
            expect(onSelect.mock.calls).toEqual([[{ cropped, original: second }]]);
        });

        function storedFile(): Props {
            return {
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                recropUrl: 'https://example.test/full.jpg',
            };
        }
    });

    describe('without a PDF converter', () => {
        const accepted = (): string | null =>
            document.querySelector('input[type="file"]')!.getAttribute('accept');

        async function drop(file: File): Promise<void> {
            fireEvent.drop(document.querySelector<HTMLElement>('[role="button"]')!, {
                dataTransfer: { files: [file] },
            });
            await flush();
        }

        it('offers images only without a PDF converter', () => {
            mountStubbed({ convertPdf: undefined });
            expect(accepted()).toBe('image/jpeg,image/png');
        });

        it('offers PDF with a converter, as before', () => {
            mountStubbed({ convertPdf: vi.fn() });
            expect(accepted()).toBe('image/jpeg,image/png,application/pdf');
        });

        it('keeps an explicit accept', () => {
            const { setProps } = mountStubbed({ convertPdf: undefined, accept: 'image/webp' });
            expect(accepted()).toBe('image/webp');
            setProps({ convertPdf: vi.fn(), accept: 'image/png' });
            expect(accepted()).toBe('image/png');
        });

        // The dropzone refuses a type its `accept` does not name, dropped or picked, so a PDF
        // without a converter stops there and never reaches the upload's own PDF check.
        it('refuses a dropped PDF without a converter, as a type its accept does not name', async () => {
            const onError = vi.fn();
            const onSelect = vi.fn();
            mountStubbed({ convertPdf: undefined, onError, onSelect });
            await drop(makeFile('invoice.pdf', 'application/pdf'));

            expect(refusals()).toEqual(['“invoice.pdf” is not a file type this field takes.']);
            expect(onError).not.toHaveBeenCalled();
            expect(dialog().open).toBe(false);
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(onSelect).not.toHaveBeenCalled();
        });

        it('refuses a picked PDF the same way, and still opens on an image', async () => {
            const onError = vi.fn();
            mountStubbed({ convertPdf: undefined, onError });
            await pick(makeFile('invoice.pdf', 'application/pdf'));
            expect(refusals()).toEqual(['“invoice.pdf” is not a file type this field takes.']);
            expect(URL.createObjectURL).not.toHaveBeenCalled();

            await pick(makeFile('photo.png', 'image/png'));
            expect(dialog().open).toBe(true);
        });

        it('reports a PDF an explicit accept lets through, without a converter', async () => {
            const onError = vi.fn();
            const onSelect = vi.fn();
            mountStubbed({
                convertPdf: undefined,
                accept: 'image/png,application/pdf',
                onError,
                onSelect,
            });
            await drop(makeFile('invoice.pdf', 'application/pdf'));

            expect(onError.mock.calls).toEqual([[DEFAULT_UI_LABELS.uploadPdfUnsupported]]);
            expect(dialog().open).toBe(false);
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(onSelect).not.toHaveBeenCalled();
        });

        it('takes its own words for it', async () => {
            const onError = vi.fn();
            mountStubbed({
                convertPdf: undefined,
                accept: 'image/png,application/pdf',
                onError,
                labels: { pdfUnsupported: 'Only photos, please.' },
            });
            await drop(makeFile('invoice.pdf', 'application/pdf'));

            expect(onError.mock.calls).toEqual([['Only photos, please.']]);
        });

        it('names no PDF in its default hint without a converter', () => {
            const { root } = mountStubbed({ convertPdf: undefined });
            expect(root.textContent).toContain('JPG or PNG · max. 104.9 MB');
            expect(root.textContent).not.toContain('PDF');
        });

        it('keeps the PDF hint with a converter, as before', () => {
            const { root } = mountStubbed({ convertPdf: vi.fn() });
            expect(root.textContent).toContain(
                formatLabel(DEFAULT_UI_LABELS.uploadHint, { max: '104.9 MB' }),
            );
        });

        // Fails if: the hint this component fills itself, or the dropzone it draws, keeps the other unit.
        it.each([
            ['without a converter', undefined, 'JPG or PNG · max. 100 MB'],
            ['with a converter', vi.fn(), 'JPG, PNG or PDF · max. 100 MB'],
        ])('writes its sizes in units of 1024 with byteUnit, %s', async (_, convertPdf, line) => {
            const { root } = mountStubbed({ convertPdf, byteUnit: 'binary' });
            expect(root.textContent).toContain(line);
            const photo = makeFile('frame.png');
            Object.defineProperty(photo, 'size', { value: 100 * 1024 * 1024 + 1 });
            await drop(photo);
            expect(root.textContent).toContain(
                '“frame.png” is too large (100.1 MB) – the maximum is 100 MB.',
            );
        });

        it('lets a given hint win without a converter', () => {
            const { root, setProps } = mountStubbed({ convertPdf: undefined, hint: 'Photos only' });
            expect(root.textContent).toContain('Photos only');
            setProps({ hint: undefined, labels: { hint: 'Snapshots' } });
            expect(root.textContent).toContain('Snapshots');
            expect(root.textContent).not.toContain('JPG or PNG');
        });

        it('passes a w:h ratio to the dialog', () => {
            mountStubbed({ aspectRatio: '1:1' });
            expect(dialog().aspectRatio).toBe('1:1');
        });
    });
});
