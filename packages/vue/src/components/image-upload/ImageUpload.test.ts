import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    DEFAULT_UI_LABELS,
    formatLabel,
    type CropResult,
    type CropVariant,
} from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
// The door, not `./ImageUpload.vue`: a consumer mounts what the subpath exports.
import { ImageUpload } from './index';

// The chain tests mount the real FileUpload, FilePreview and ImageCropDialog, so Cropper.js
// (real DOM and canvas interaction that jsdom cannot do) is replaced module-wide.
const { mockSelection, mockImage, CropperMock } = vi.hoisted(() => {
    const mockSelection = {
        aspectRatio: 0,
        movable: false,
        resizable: false,
        initialCoverage: 0,
        // The selection's size on screen, in stage pixels.
        width: 200,
        height: 100,
        $toCanvas: vi.fn(),
    };
    // A real `EventTarget` under it: `cropper-image` is an element, and the dialog listens on it
    // for the transforms the library performs on its own (see `onPictureTransform`).
    const mockImage = Object.assign(new EventTarget(), {
        $rotate: vi.fn(),
        $scale: vi.fn(),
        $setTransform: vi.fn(),
        // Natural image pixels to stage pixels: the image is shown at a quarter of its size.
        $getTransform: vi.fn(() => [0.25, 0, 0, 0.25, 0, 0]),
    });
    // An `EventTarget` as well: the dialog listens on the canvas for the end of a gesture.
    const mockCanvas = Object.assign(new EventTarget(), { background: false });
    // A `function`, not an arrow: vitest 4 only constructs (`new Cropper`) function or class mocks.
    const CropperMock = vi.fn().mockImplementation(function () {
        return {
            getCropperSelection: () => mockSelection,
            getCropperImage: () => mockImage,
            getCropperCanvas: () => mockCanvas,
            destroy: vi.fn(),
        };
    });
    return { mockSelection, mockImage, CropperMock };
});

vi.mock('cropperjs', () => ({ default: CropperMock }));

const fakeCanvas = {
    toBlob: (cb: (blob: Blob | null) => void, type?: string) =>
        cb(new Blob(['x'], { type: type ?? 'image/png' })),
};

function makeFile(name = 'a.png', type = 'image/png'): File {
    return new File(['x'], name, { type });
}

// Stub the crop dialog for the wiring tests: its own construction and export flow is the
// dialog's suite's business, and here only what this component hands it and does with its
// events is asserted.
const ImageCropDialogStub = {
    name: 'ImageCropDialog',
    // `round` is declared so a forward would land as a prop; a stub without it would take it as
    // an attribute and the assertion on it could not fail.
    props: [
        'open',
        'src',
        'aspectRatio',
        'title',
        'labels',
        'outputType',
        'round',
        'variants',
        'initialCoverage',
        'allowOriginal',
    ],
    emits: ['apply', 'apply-original', 'cancel'],
    template: '<div data-testid="crop-dialog-stub" />',
};

const mounted: VueWrapper[] = [];

type Props = Partial<InstanceType<typeof ImageUpload>['$props']>;

function mountUpload(props: Props = {}, extra: Record<string, unknown> = {}): VueWrapper {
    const wrapper = mount(ImageUpload, {
        props: { previewUrl: null, recropUrl: null, hasFile: false, convertPdf: vi.fn(), ...props },
        attachTo: document.body,
        ...extra,
    });
    mounted.push(wrapper);
    return wrapper;
}

function mountStubbed(props: Props = {}): VueWrapper {
    return mountUpload(props, { global: { stubs: { ImageCropDialog: ImageCropDialogStub } } });
}

function findDialog(wrapper: VueWrapper) {
    return wrapper.findComponent(ImageCropDialogStub);
}

async function pick(wrapper: VueWrapper, file: File): Promise<void> {
    const input = wrapper.get('input[type="file"]');
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
    await input.trigger('change');
    await flushPromises();
}

// The real dialog is teleported to `body`, which `wrapper.html()` and `wrapper.text()` never
// see, so everything it draws is read from the document.
const byId = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);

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
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
    });

    it('crops to JPEG by default and hands a PNG request (logos) through to the dialog', () => {
        expect(findDialog(mountStubbed()).props('outputType')).toBe('image/jpeg');
        expect(findDialog(mountStubbed({ outputType: 'image/png' })).props('outputType')).toBe(
            'image/png',
        );
    });

    it('renders the dropzone, and nothing of the actions, when there is no file', () => {
        const wrapper = mountStubbed({ hasFile: false });

        expect(wrapper.find('input[type="file"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="image-upload-recrop"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="image-upload-remove"]').exists()).toBe(false);
    });

    it('renders the preview and the actions, and no dropzone, when a file exists', () => {
        const wrapper = mountStubbed({ hasFile: true, previewUrl: 'https://example.test/img.jpg' });

        expect(wrapper.find('input[type="file"]').exists()).toBe(false);
        expect(wrapper.get('img').attributes('src')).toBe('https://example.test/img.jpg');
        expect(wrapper.find('[data-testid="image-upload-recrop"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="image-upload-remove"]').exists()).toBe(true);
    });

    it('opens the dialog on the picked image as an object URL, and emits select on apply', async () => {
        const wrapper = mountStubbed({ hasFile: false });
        const file = makeFile('photo.png', 'image/png');
        await pick(wrapper, file);

        expect(URL.createObjectURL).toHaveBeenCalledWith(file);
        const dialog = findDialog(wrapper);
        expect(dialog.props('open')).toBe(true);
        expect(dialog.props('src')).toBe('blob:mock-0');

        const cropped = makeFile('cropped.png', 'image/png');
        await dialog.vm.$emit('apply', cropped);

        expect(wrapper.emitted('select')?.[0]).toEqual([{ cropped, original: file }]);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-0');
        expect(dialog.props('open')).toBe(false);
    });

    it('revokes the object URL and emits nothing when the dialog is cancelled', async () => {
        const wrapper = mountStubbed();
        await pick(wrapper, makeFile());

        await findDialog(wrapper).vm.$emit('cancel');

        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-0');
        expect(findDialog(wrapper).props('open')).toBe(false);
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    it('revokes a pending object URL when it unmounts mid-crop', async () => {
        const wrapper = mountStubbed();
        await pick(wrapper, makeFile());
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();

        wrapper.unmount();

        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-0');
    });

    it('converts a PDF before opening the dialog, and emits select with the converted image as original', async () => {
        const converted = makeFile('converted.png', 'image/png');
        const convertPdf = vi.fn().mockResolvedValue(converted);
        const wrapper = mountStubbed({ hasFile: false, convertPdf });
        const file = makeFile('doc.pdf', 'application/pdf');
        await pick(wrapper, file);

        expect(convertPdf).toHaveBeenCalledWith(file);
        expect(URL.createObjectURL).toHaveBeenCalledWith(converted);
        const dialog = findDialog(wrapper);
        expect(dialog.props('open')).toBe(true);

        const cropped = makeFile('cropped.png', 'image/png');
        await dialog.vm.$emit('apply', cropped);

        expect(wrapper.emitted('select')?.[0]).toEqual([{ cropped, original: converted }]);
    });

    it('does not call convertPdf for an image', async () => {
        const convertPdf = vi.fn();
        const wrapper = mountStubbed({ convertPdf });

        await pick(wrapper, makeFile('photo.png', 'image/png'));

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
        const wrapper = mountStubbed({ hasFile: false, convertPdf });
        await pick(wrapper, makeFile('doc.pdf', 'application/pdf'));

        expect(wrapper.get('[data-testid="image-upload-pdf-converting"]').text()).toBe(
            DEFAULT_UI_LABELS.uploadConverting,
        );
        expect(findDialog(wrapper).props('open')).toBe(false);

        resolveConvert(makeFile('converted.png', 'image/png'));
        await flushPromises();

        expect(wrapper.find('[data-testid="image-upload-pdf-converting"]').exists()).toBe(false);
        expect(findDialog(wrapper).props('open')).toBe(true);
    });

    it('opens the dialog on recropUrl and emits recrop (no original) on apply', async () => {
        const wrapper = mountStubbed({
            hasFile: true,
            previewUrl: 'https://example.test/img.jpg',
            recropUrl: 'https://example.test/full.jpg',
        });

        await wrapper.get('[data-testid="image-upload-recrop"]').trigger('click');

        const dialog = findDialog(wrapper);
        expect(dialog.props('open')).toBe(true);
        expect(dialog.props('src')).toBe('https://example.test/full.jpg');
        expect(URL.createObjectURL).not.toHaveBeenCalled();

        const cropped = makeFile('cropped.png', 'image/png');
        await dialog.vm.$emit('apply', cropped);

        expect(wrapper.emitted('recrop')?.[0]).toEqual([{ cropped }]);
        expect(wrapper.emitted('select')).toBeUndefined();
        // The caller owns that URL: closing must not revoke it.
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    });

    it('disables the recrop button when there is no recropUrl, and still offers remove', async () => {
        const wrapper = mountStubbed({ hasFile: true, previewUrl: 'https://example.test/i.jpg' });
        const recrop = wrapper.get('[data-testid="image-upload-recrop"]');

        expect(recrop.attributes('disabled')).toBeDefined();
        await recrop.trigger('click');
        expect(findDialog(wrapper).props('open')).toBe(false);
        expect(wrapper.get('[data-testid="image-upload-remove"]').attributes('disabled')).toBe(
            undefined,
        );
    });

    it('emits remove when the remove button is clicked', async () => {
        const wrapper = mountStubbed({
            hasFile: true,
            previewUrl: 'https://example.test/img.jpg',
            recropUrl: 'https://example.test/full.jpg',
        });

        await wrapper.get('[data-testid="image-upload-remove"]').trigger('click');

        expect(wrapper.emitted('remove')).toHaveLength(1);
    });

    it('emits error and does not open the dialog when convertPdf rejects', async () => {
        const convertPdf = vi.fn().mockRejectedValue(new Error('the renderer said no'));
        const wrapper = mountStubbed({ hasFile: false, convertPdf });
        await pick(wrapper, makeFile('doc.pdf', 'application/pdf'));

        expect(wrapper.emitted('error')?.[0]).toEqual(['the renderer said no']);
        expect(findDialog(wrapper).props('open')).toBe(false);
        expect(wrapper.find('[data-testid="image-upload-pdf-converting"]').exists()).toBe(false);
    });

    it('does not open the dialog on a file select when disabled', async () => {
        const wrapper = mountStubbed({ hasFile: false, disabled: true });
        await pick(wrapper, makeFile('photo.png', 'image/png'));

        expect(findDialog(wrapper).props('open')).toBe(false);
        expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    it.each([
        ['disabled', { disabled: true }],
        ['busy', { busy: true }],
    ] as const)('does not act on recrop or remove clicks when %s', async (_name, state) => {
        const wrapper = mountStubbed({
            hasFile: true,
            previewUrl: 'https://example.test/img.jpg',
            recropUrl: 'https://example.test/full.jpg',
            ...state,
        });

        await wrapper.get('[data-testid="image-upload-recrop"]').trigger('click');
        await wrapper.get('[data-testid="image-upload-remove"]').trigger('click');

        expect(wrapper.get('[data-testid="image-upload-recrop"]').attributes('disabled')).toBe('');
        expect(wrapper.get('[data-testid="image-upload-remove"]').attributes('disabled')).toBe('');
        expect(findDialog(wrapper).props('open')).toBe(false);
        expect(wrapper.emitted('remove')).toBeUndefined();
    });

    it('hands the cropped file on as a JPEG of the right name through the real dialog', async () => {
        const wrapper = mountUpload();
        const original = makeFile('photo.png', 'image/png');
        await pick(wrapper, original);

        need('crop-apply').click();
        await flushPromises();

        const [payload] = wrapper.emitted('select')![0] as [{ cropped: File; original: File }];
        expect(payload.original).toBe(original);
        expect(payload.cropped.name).toBe('cropped.jpg');
        expect(payload.cropped.type).toBe('image/jpeg');
    });

    describe('use as is', () => {
        it('does not offer it by default', async () => {
            const wrapper = mountUpload();
            await pick(wrapper, makeFile());
            expect(byId('crop-apply')).not.toBeNull();
            expect(byId('crop-original')).toBeNull();
        });

        it('answers with the picked file itself, through the real dialog', async () => {
            const wrapper = mountUpload({ allowOriginal: true, outputType: 'image/png' });
            const original = makeFile('logo.jpg', 'image/jpeg');
            await pick(wrapper, original);
            document
                .querySelector('[data-testid="crop-stage"] img')!
                .dispatchEvent(new Event('load'));
            await flushPromises();
            need('crop-original').click();
            await flushPromises();

            expect(wrapper.emitted('select')).toHaveLength(1);
            const [payload] = wrapper.emitted('select')![0] as [{ cropped: File; original: File }];
            expect(payload.cropped).toBe(original);
            expect(payload.original).toBe(original);
            expect('crops' in payload).toBe(false);
            expect(mockSelection.$toCanvas).not.toHaveBeenCalled();
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-0');
            expect(byId('crop-original')).toBeNull();
        });

        it('answers with the converted image for a PDF, never the PDF', async () => {
            const converted = makeFile('page.png', 'image/png');
            const wrapper = mountStubbed({
                allowOriginal: true,
                convertPdf: vi.fn().mockResolvedValue(converted),
            });
            await pick(wrapper, makeFile('doc.pdf', 'application/pdf'));
            await findDialog(wrapper).vm.$emit('apply-original');

            const [payload] = wrapper.emitted('select')![0] as [{ cropped: File; original: File }];
            expect(payload.cropped).toBe(converted);
            expect(payload.original).toBe(converted);
        });

        it('offers it on a fresh pick and not on a re-crop, which holds no file', async () => {
            const fresh = mountStubbed({ allowOriginal: true });
            await pick(fresh, makeFile());
            expect(findDialog(fresh).props('allowOriginal')).toBe(true);

            const stored = mountStubbed({
                allowOriginal: true,
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                recropUrl: 'https://example.test/full.jpg',
            });
            await stored.get('[data-testid="image-upload-recrop"]').trigger('click');
            expect(findDialog(stored).props('open')).toBe(true);
            expect(findDialog(stored).props('allowOriginal')).toBe(false);
        });

        it.each([
            ['a fixed ratio', { aspectRatio: 1 }],
            ['variants', { variants: [{ name: 'tile', label: 'Tile', ratios: [] }] }],
        ] as const)('draws no button with %s', async (_name, props) => {
            const wrapper = mountUpload({ allowOriginal: true, ...props } as Props);
            await pick(wrapper, makeFile());
            expect(byId('crop-apply')).not.toBeNull();
            expect(byId('crop-original')).toBeNull();
        });
    });

    it('hands the share the crop box opens on to the dialog', async () => {
        const wrapper = mountStubbed({ initialCoverage: 1 });
        await pick(wrapper, makeFile());
        expect(findDialog(wrapper).props('initialCoverage')).toBe(1);
    });

    describe('round', () => {
        it('renders the empty dropzone circular', () => {
            const wrapper = mountStubbed({ hasFile: false, round: true });

            expect(wrapper.get('[role="button"]').classes()).toContain('rounded-full');
            expect(wrapper.get('[role="button"]').classes()).not.toContain('rounded-xl');
        });

        it('renders the preview circular when a file exists', () => {
            const wrapper = mountStubbed({
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                round: true,
            });

            const preview = wrapper.get('img').element.parentElement!;
            expect(preview.className).toContain('rounded-full');
            expect(preview.className).not.toContain('rounded-lg');
        });

        it('keeps the rectangular dropzone and preview when round is absent', () => {
            const empty = mountStubbed({ hasFile: false });
            expect(empty.get('[role="button"]').classes()).not.toContain('rounded-full');
            expect(empty.get('[role="button"]').classes()).toContain('rounded-xl');

            const filled = mountStubbed({
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
            });
            const preview = filled.get('img').element.parentElement!;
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
            const wrapper = mountUpload(props);
            await pick(wrapper, makeFile('photo.png', 'image/png'));
            const selectionAspect = mockSelection.aspectRatio;
            need('crop-apply').click();
            await flushPromises();
            const [options] = mockSelection.$toCanvas.mock.calls[0] as [Record<string, unknown>];
            const [payload] = wrapper.emitted('select')![0] as [{ cropped: File }];
            // One mount at a time: the dialog is teleported, so a second would share `body`.
            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);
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
            const dialog = findDialog(mountStubbed({ ...portrait, round: true, hasFile: false }));

            expect(dialog.props('aspectRatio')).toBe(3 / 4);
            expect(dialog.props('round')).toBeUndefined();
            expect(dialog.attributes('round')).toBeUndefined();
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
            const wrapper = mountUpload();

            expect(wrapper.text()).toContain(DEFAULT_UI_LABELS.uploadDropzone);
            expect(wrapper.text()).toContain(
                formatLabel(DEFAULT_UI_LABELS.uploadHint, { max: '104.9 MB' }),
            );
        });

        it('reads the actions and the pending preview from the contract once a file exists', () => {
            const wrapper = mountUpload({ hasFile: true });

            expect(wrapper.get('[data-testid="image-upload-recrop"]').text()).toBe(
                DEFAULT_UI_LABELS.uploadRecrop,
            );
            expect(wrapper.get('[data-testid="image-upload-remove"]').text()).toBe(
                DEFAULT_UI_LABELS.uploadRemove,
            );
            expect(wrapper.text()).toContain(DEFAULT_UI_LABELS.uploadPreviewPending);
        });

        it('reads the conversion error from the contract for a rejection that is not an Error', async () => {
            const wrapper = mountUpload({ convertPdf: vi.fn().mockRejectedValue('boom') });
            await pick(wrapper, makeFile('doc.pdf', 'application/pdf'));

            expect(wrapper.emitted('error')?.[0]).toEqual([DEFAULT_UI_LABELS.uploadConvertError]);
        });

        it('lets the crop dialog keep the contract for every string it is not given', async () => {
            const wrapper = mountUpload();
            await pick(wrapper, makeFile());

            expect(wrapper.emitted('error')).toBeUndefined();
            expect(heading().textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropTitle);
            expect(nameOf('dialog-close')).toBe(DEFAULT_UI_LABELS.close);
            expect(nameOf('crop-zoom-in')).toBe(DEFAULT_UI_LABELS.cropZoomIn);
            expect(nameOf('crop-flip')).toBe(DEFAULT_UI_LABELS.cropFlip);
            expect(need('crop-cancel').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cancel);
            expect(need('crop-apply').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropApply);
        });

        it('follows the wording an ancestor provides, for the dropzone and the dialog alike', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({
                        uploadDropzone: 'Datei wählen',
                        uploadRemove: 'Entfernen',
                        cropApply: 'Übernehmen',
                    });
                    return () =>
                        h(ImageUpload, {
                            previewUrl: null,
                            recropUrl: null,
                            hasFile: false,
                            convertPdf: vi.fn(),
                        });
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            expect(wrapper.text()).toContain('Datei wählen');
            await pick(wrapper, makeFile());

            expect(need('crop-apply').textContent?.trim()).toBe('Übernehmen');
        });

        it('overrides member by member and keeps the contract for the rest', async () => {
            const wrapper = mountUpload({
                hasFile: true,
                labels: { remove: 'Discard', cropApply: 'Use it', hint: 'custom' },
            });

            expect(wrapper.get('[data-testid="image-upload-remove"]').text()).toBe('Discard');
            expect(wrapper.get('[data-testid="image-upload-recrop"]').text()).toBe(
                DEFAULT_UI_LABELS.uploadRecrop,
            );
            await wrapper.get('[data-testid="image-upload-recrop"]').trigger('click');
            await wrapper.setProps({ recropUrl: 'https://example.test/full.jpg' });
            await wrapper.get('[data-testid="image-upload-recrop"]').trigger('click');
            await flushPromises();

            expect(need('crop-apply').textContent?.trim()).toBe('Use it');
            expect(need('crop-cancel').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cancel);
            expect(heading().textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropTitle);
        });

        it('applies a hint override to the dropzone and keeps the dropzone headline', () => {
            const wrapper = mountUpload({ labels: { hint: 'custom' } });

            expect(wrapper.text()).toContain('custom');
            expect(wrapper.text()).toContain(DEFAULT_UI_LABELS.uploadDropzone);
            expect(wrapper.text()).not.toContain(
                formatLabel(DEFAULT_UI_LABELS.uploadHint, { max: '104.9 MB' }),
            );
        });

        it('renders every overridden string of the chain', async () => {
            const wrapper = mountUpload({
                labels: MEMBERS,
                convertPdf: vi.fn(() => new Promise<File>(() => {})),
            });
            expect(wrapper.text()).toContain(MEMBERS.fileLabel);
            expect(wrapper.text()).toContain(MEMBERS.hint);
            await pick(wrapper, makeFile('doc.pdf', 'application/pdf'));
            expect(wrapper.get('[data-testid="image-upload-pdf-converting"]').text()).toBe(
                MEMBERS.converting,
            );
        });

        it('renders the custom actions and pending preview, and forwards every crop label', async () => {
            const wrapper = mountUpload({
                hasFile: true,
                recropUrl: 'https://example.test/full.jpg',
                labels: MEMBERS,
            });
            expect(wrapper.get('[data-testid="image-upload-recrop"]').text()).toBe(MEMBERS.recrop);
            expect(wrapper.get('[data-testid="image-upload-remove"]').text()).toBe(MEMBERS.remove);
            expect(wrapper.text()).toContain(MEMBERS.previewLabel);

            await wrapper.get('[data-testid="image-upload-recrop"]').trigger('click');
            await flushPromises();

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

        it('forwards the loading-failure and processing wording to the dialog', async () => {
            const wrapper = mountStubbed({ labels: MEMBERS });

            expect(findDialog(wrapper).props('labels')).toEqual({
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
            expect(findDialog(wrapper).props('title')).toBe(MEMBERS.cropTitle);
        });

        /**
         * The chain is complete when the dialog's own contract holds nothing this component
         * cannot override. Read from the dialog's source, because a string added there is
         * otherwise unreachable through the upload without anything going red — which is how the
         * seven the variants brought were missed.
         */
        it('leaves no string of the dialog unreachable through this component', () => {
            const source = readFileSync(
                resolve(__dirname, '../image-crop-dialog/props.ts'),
                'utf8',
            );
            const body = /export interface ImageCropDialogLabels \{\n([\s\S]*?)\n\}/.exec(
                source,
            )?.[1];
            const members = [...(body ?? '').matchAll(/^ {4}(\w+): string;$/gm)].map(
                ([, name]) => name,
            );
            expect(members.length).toBeGreaterThan(0);

            const forwarded = findDialog(mountStubbed({ labels: MEMBERS })).props('labels');

            expect(Object.keys(forwarded as object).sort()).toEqual(members.sort());
        });

        it('forwards no key at all for a label that was not given', () => {
            const dialog = findDialog(mountStubbed({ labels: { cropApply: 'Use it' } }));

            // A key present with `undefined` would blank the dialog's own wording.
            expect(dialog.props('labels')).toStrictEqual({ apply: 'Use it' });
            expect(dialog.props('title')).toBeUndefined();
        });

        it('does not leak any contract crop string when every one is overridden', async () => {
            const wrapper = mountUpload({ labels: MEMBERS });
            await pick(wrapper, makeFile());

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

        it('emits the custom conversion error for a non-Error rejection, but an Error message wins', async () => {
            const nonError = mountUpload({
                labels: MEMBERS,
                convertPdf: vi.fn().mockRejectedValue('boom'),
            });
            await pick(nonError, makeFile('doc.pdf', 'application/pdf'));
            expect(nonError.emitted('error')?.[0]).toEqual([MEMBERS.convertError]);

            const error = mountUpload({
                labels: MEMBERS,
                convertPdf: vi.fn().mockRejectedValue(new Error('backend says no')),
            });
            await pick(error, makeFile('doc.pdf', 'application/pdf'));
            expect(error.emitted('error')?.[0]).toEqual(['backend says no']);
        });
    });

    describe('explicit label and hint props', () => {
        it('lets an explicit label win over labels.fileLabel', () => {
            const wrapper = mountUpload({ label: 'Upload a photo', labels: { fileLabel: 'nope' } });

            expect(wrapper.text()).toContain('Upload a photo');
            expect(wrapper.text()).not.toContain('nope');
        });

        it('keeps an explicitly empty hint empty, even when labels.hint is set', () => {
            const wrapper = mountUpload({ hint: '', labels: { hint: 'nope' } });

            expect(wrapper.text()).not.toContain('nope');
            expect(wrapper.text()).not.toContain(
                formatLabel(DEFAULT_UI_LABELS.uploadHint, { max: '104.9 MB' }),
            );
        });

        it('lets an explicit hint win over labels.hint', () => {
            const wrapper = mountUpload({ hint: 'explicit', labels: { hint: 'nope' } });

            expect(wrapper.text()).toContain('explicit');
            expect(wrapper.text()).not.toContain('nope');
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

        it('hands its variants to the dialog', () => {
            const dialog = findDialog(mountStubbed({ variants }));

            expect(dialog.props('variants')).toBe(variants);
        });

        it('forwards an absent variants prop as absent, not as an empty list', () => {
            expect(findDialog(mountStubbed()).props('variants')).toBeUndefined();
        });

        it('lets the argument decide, not the prop, when crops arrive without variants', async () => {
            // The real dialog cannot emit this pair; the stub can, and it pins who decides.
            const select = mountStubbed();
            await pick(select, makeFile('photo.png', 'image/png'));
            const cropped = makeFile('cropped.png', 'image/png');
            await findDialog(select).vm.$emit('apply', cropped, crops);
            expect(select.emitted('select')?.[0]).toEqual([
                { cropped, original: expect.any(File), crops },
            ]);

            const recrop = mountStubbed({
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                recropUrl: 'https://example.test/full.jpg',
            });
            await recrop.get('[data-testid="image-upload-recrop"]').trigger('click');
            await findDialog(recrop).vm.$emit('apply', cropped, crops);
            expect(recrop.emitted('recrop')?.[0]).toEqual([{ cropped, crops }]);
        });

        it('carries the crop list on select beside the cropped file and the original', async () => {
            const wrapper = mountStubbed({ variants });
            const original = makeFile('photo.png', 'image/png');
            await pick(wrapper, original);
            const cropped = makeFile('cropped.png', 'image/png');

            await findDialog(wrapper).vm.$emit('apply', cropped, crops);

            expect(wrapper.emitted('select')?.[0]).toEqual([{ cropped, original, crops }]);
        });

        it('carries the crop list on recrop', async () => {
            const wrapper = mountStubbed({
                variants,
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                recropUrl: 'https://example.test/full.jpg',
            });
            await wrapper.get('[data-testid="image-upload-recrop"]').trigger('click');
            const cropped = makeFile('cropped.png', 'image/png');

            await findDialog(wrapper).vm.$emit('apply', cropped, crops);

            expect(wrapper.emitted('recrop')?.[0]).toEqual([{ cropped, crops }]);
        });

        it('omits the crop list when the dialog gives none, whether or not variants were given', async () => {
            // A variants dialog whose picture never loaded emits one argument, like a dialog with
            // no variants: the key is decided by what arrived, not by the `variants` prop.
            for (const given of [undefined, variants]) {
                const select = mountStubbed({ variants: given });
                await pick(select, makeFile('photo.png', 'image/png'));
                await findDialog(select).vm.$emit('apply', makeFile('cropped.png', 'image/png'));
                const [selected] = select.emitted('select')![0] as [object];
                expect('crops' in selected).toBe(false);

                const recrop = mountStubbed({
                    variants: given,
                    hasFile: true,
                    previewUrl: 'https://example.test/img.jpg',
                    recropUrl: 'https://example.test/full.jpg',
                });
                await recrop.get('[data-testid="image-upload-recrop"]').trigger('click');
                await findDialog(recrop).vm.$emit('apply', makeFile('cropped.png', 'image/png'));
                const [recropped] = recrop.emitted('recrop')![0] as [object];
                expect('crops' in recropped).toBe(false);
            }
        });
    });

    // Every colour is a role: the source's grey and white utilities left with its hand-drawn
    // buttons and its caption. Each state is read where it renders, with a positive guard so a
    // state that rendered nothing cannot pass.
    describe('colour', () => {
        const FIXED = /\b(?:bg|text|ring|border)-(?:white|black|gray|slate|zinc|neutral|stone)\b/;

        it('draws the two actions with no fixed-palette colour', () => {
            const html = mountUpload({
                hasFile: true,
                previewUrl: 'https://example.test/img.jpg',
                recropUrl: 'https://example.test/full.jpg',
            }).html();

            expect(html).toContain('data-testid="image-upload-recrop"');
            expect(html).toContain('data-testid="image-upload-remove"');
            expect(html).not.toMatch(FIXED);
        });

        it('draws the converting line in the muted ink and no fixed-palette colour', async () => {
            const wrapper = mountUpload({ convertPdf: vi.fn(() => new Promise<File>(() => {})) });
            await pick(wrapper, makeFile('doc.pdf', 'application/pdf'));

            const line = wrapper.get('[data-testid="image-upload-pdf-converting"]');
            expect(line.classes()).toContain('text-muted-foreground');
            expect(wrapper.html()).not.toMatch(FIXED);
        });
    });

    describe('without a PDF converter', () => {
        const accepted = (wrapper: VueWrapper): string | undefined =>
            wrapper.get('input[type="file"]').attributes('accept');

        async function drop(wrapper: VueWrapper, file: File): Promise<void> {
            await wrapper
                .get('[role="button"]')
                .trigger('drop', { dataTransfer: { files: [file] } });
            await flushPromises();
        }

        it('offers images only without a PDF converter', () => {
            expect(accepted(mountStubbed({ convertPdf: undefined }))).toBe('image/jpeg,image/png');
        });

        it('offers PDF with a converter, as before', () => {
            expect(accepted(mountStubbed({ convertPdf: vi.fn() }))).toBe(
                'image/jpeg,image/png,application/pdf',
            );
        });

        it('keeps an explicit accept', () => {
            expect(accepted(mountStubbed({ convertPdf: undefined, accept: 'image/webp' }))).toBe(
                'image/webp',
            );
            expect(accepted(mountStubbed({ convertPdf: vi.fn(), accept: 'image/png' }))).toBe(
                'image/png',
            );
        });

        const refusals = (wrapper: VueWrapper): string[] =>
            wrapper.findAll('[data-testid="file-upload-too-large"]').map((line) => line.text());

        // The dropzone refuses a type its `accept` does not name, dropped or picked, so a PDF
        // without a converter stops there and never reaches the upload's own PDF check.
        it('refuses a dropped PDF without a converter, as a type its accept does not name', async () => {
            const wrapper = mountStubbed({ convertPdf: undefined });
            await drop(wrapper, makeFile('invoice.pdf', 'application/pdf'));

            expect(refusals(wrapper)).toEqual([
                '“invoice.pdf” is not a file type this field takes.',
            ]);
            expect(wrapper.emitted('error')).toBeUndefined();
            expect(findDialog(wrapper).props('open')).toBe(false);
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('refuses a picked PDF the same way, and still opens on an image', async () => {
            const wrapper = mountStubbed({ convertPdf: undefined });
            await pick(wrapper, makeFile('invoice.pdf', 'application/pdf'));
            expect(refusals(wrapper)).toEqual([
                '“invoice.pdf” is not a file type this field takes.',
            ]);
            expect(URL.createObjectURL).not.toHaveBeenCalled();

            await pick(wrapper, makeFile('photo.png', 'image/png'));
            expect(findDialog(wrapper).props('open')).toBe(true);
        });

        it('refuses a file whose type accept does not name, with a converter too', async () => {
            const wrapper = mountStubbed({ convertPdf: vi.fn() });
            await pick(wrapper, makeFile('a.gif', 'image/gif'));

            expect(refusals(wrapper)).toEqual(['“a.gif” is not a file type this field takes.']);
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(findDialog(wrapper).props('open')).toBe(false);
        });

        it('reports a PDF an explicit accept lets through, without a converter', async () => {
            const wrapper = mountStubbed({
                convertPdf: undefined,
                accept: 'image/png,application/pdf',
            });
            await drop(wrapper, makeFile('invoice.pdf', 'application/pdf'));

            expect(wrapper.emitted('error')).toEqual([[DEFAULT_UI_LABELS.uploadPdfUnsupported]]);
            expect(findDialog(wrapper).props('open')).toBe(false);
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('takes its own words for it', async () => {
            const wrapper = mountStubbed({
                convertPdf: undefined,
                accept: 'image/png,application/pdf',
                labels: { pdfUnsupported: 'Only photos, please.' },
            });
            await drop(wrapper, makeFile('invoice.pdf', 'application/pdf'));

            expect(wrapper.emitted('error')).toEqual([['Only photos, please.']]);
        });

        it('names no PDF in its default hint without a converter', () => {
            const wrapper = mountStubbed({ convertPdf: undefined });
            expect(wrapper.text()).toContain('JPG or PNG · max. 104.9 MB');
            expect(wrapper.text()).not.toContain('PDF');
        });

        it('keeps the PDF hint with a converter, as before', () => {
            const wrapper = mountStubbed({ convertPdf: vi.fn() });
            expect(wrapper.text()).toContain(
                formatLabel(DEFAULT_UI_LABELS.uploadHint, { max: '104.9 MB' }),
            );
        });

        // Fails if: the hint this component fills itself, or the dropzone it draws, keeps the other unit.
        it.each([
            ['without a converter', undefined, 'JPG or PNG · max. 100 MB'],
            ['with a converter', vi.fn(), 'JPG, PNG or PDF · max. 100 MB'],
        ])('writes its sizes in units of 1024 with byteUnit, %s', async (_, convertPdf, line) => {
            const wrapper = mountStubbed({ convertPdf, byteUnit: 'binary' });
            expect(wrapper.text()).toContain(line);
            const photo = makeFile('frame.png');
            Object.defineProperty(photo, 'size', { value: 100 * 1024 * 1024 + 1 });
            await drop(wrapper, photo);
            expect(wrapper.text()).toContain(
                '“frame.png” is too large (100.1 MB) – the maximum is 100 MB.',
            );
        });

        it('lets a given hint win without a converter', () => {
            expect(mountStubbed({ convertPdf: undefined, hint: 'Photos only' }).text()).toContain(
                'Photos only',
            );
            const labelled = mountStubbed({ convertPdf: undefined, labels: { hint: 'Snapshots' } });
            expect(labelled.text()).toContain('Snapshots');
            expect(labelled.text()).not.toContain('JPG or PNG');
        });

        it('passes a w:h ratio to the dialog', () => {
            expect(findDialog(mountStubbed({ aspectRatio: '1:1' })).props('aspectRatio')).toBe(
                '1:1',
            );
        });
    });
});
