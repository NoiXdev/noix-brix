import {
    DEFAULT_UI_LABELS,
    centredRect,
    formatLabel,
    type CropRatio,
    type CropRect,
    type CropResult,
    type CropSelection,
    type CropPixelRect,
    type CropPixelVariant,
    type CropVariant,
    type Quarter,
} from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import CropVariantStrip from './CropVariantStrip.vue';
// The door, not `./ImageCropDialog.vue`: a consumer mounts what the subpath exports.
import { ImageCropDialog } from './index';

// Cropper.js drives real DOM and canvas interaction that jsdom cannot do, so the module's
// constructor is replaced and the suite asserts the emitted File and the calls made on the
// cropper, not pixel output.
const { mockSelection, mockImage, mockCanvas, CropperMock } = vi.hoisted(() => {
    const mockSelection = {
        aspectRatio: 0,
        movable: false,
        resizable: false,
        initialCoverage: 0,
        // The selection's box on screen, in the pixels of the cropper's own canvas. `$change`
        // is a spy and does not move it, so a test that wants a dragged box sets these.
        x: 0,
        y: 0,
        width: 200,
        height: 100,
        $change: vi.fn(),
        $toCanvas: vi.fn(),
    };
    // A real `EventTarget` under it: `cropper-image` is an element, and the dialog listens on it
    // for the transforms the library performs on its own (a wheel, a pinch).
    const mockImage = Object.assign(new EventTarget(), {
        $rotate: vi.fn(),
        $scale: vi.fn(),
        $setTransform: vi.fn(),
        // Resolves once the library has sized and centred its own picture, which happens after
        // the stage's `<img>` has fired `load`. Resolved by default; the test that holds it open
        // is the one that cares when.
        $ready: vi.fn(() => Promise.resolve()),
        // Natural image pixels to stage pixels: the image is shown at a quarter of its size.
        $getTransform: vi.fn(() => [0.25, 0, 0, 0.25, 0, 0]),
        // Where the displayed picture sits in the page. The canvas's own corner is subtracted
        // from it, so the frame begins 40px right of and 20px below the canvas's top left.
        getBoundingClientRect: () => ({ left: 140, top: 60 }) as DOMRect,
    });
    // The canvas element the library draws its own checkerboard on when `background` is set. An
    // `EventTarget` as well: it is the element that says when a gesture on the crop has ended.
    const mockCanvas = Object.assign(new EventTarget(), {
        background: false,
        getBoundingClientRect: () => ({ left: 100, top: 40 }) as DOMRect,
    });
    // A `function`, not an arrow: the component calls `new Cropper(...)`, and vitest 4 only
    // constructs mocks whose implementation is a function or a class.
    const CropperMock = vi.fn().mockImplementation(function () {
        return {
            getCropperSelection: () => mockSelection,
            getCropperImage: () => mockImage,
            getCropperCanvas: () => mockCanvas,
            destroy: vi.fn(),
        };
    });
    return { mockSelection, mockImage, mockCanvas, CropperMock };
});

vi.mock('cropperjs', () => ({ default: CropperMock }));

/**
 * THE DOUBLE COMPOSES A REAL MATRIX, with the library's own multiply and the library's own order.
 * `$transform` post-multiplies the operand onto the matrix it already holds
 * (`$setTransform(multiplyMatrices(this.$matrix, [a, b, c, d, e, f]))`, `cropper.js:1871`), so the
 * newest operation is the one that acts first on a point and a mirror is therefore taken in the
 * picture's own, already turned frame. `$rotate` and `$scale` used to be bare spies here, which is
 * exactly why a flip composed 180 degrees out of place passed the whole suite: assertions about
 * which calls were made cannot tell `R·S` from `S·R`, and nothing composed the two.
 *
 * `multiplyMatrices` is the real module's (`cropper.js:435`), reached through `importActual`
 * because this file replaces the module for the component.
 */
const { multiplyMatrices } = await vi.importActual<typeof import('cropperjs')>('cropperjs');

/** The scale the cropper settles the picture at here: a quarter of its natural size. */
const FIT = 0.25;

let matrix: number[] = [FIT, 0, 0, FIT, 0, 0];

/**
 * The matrix is OFFERED before it is applied, exactly as `$setTransform` offers it: a cancelable
 * `transform` event on the image, and a listener that refuses it leaves the picture where it was
 * (`cropper.js:1922`). Returns what `dispatchEvent` returns, which is what the library reads.
 */
function applyMatrix(next: number[]): boolean {
    const allowed = mockImage.dispatchEvent(
        new CustomEvent('transform', { detail: { matrix: next }, cancelable: true }),
    );
    if (allowed) matrix = next;
    return allowed;
}

function compose(operand: number[]): void {
    applyMatrix(multiplyMatrices(matrix, operand));
}

/** A transform the library performs on its own: a wheel notch over the stage, or a pinch. */
function pictureTransform(next: number[]): boolean {
    return applyMatrix(next);
}

/**
 * A pinch as the canvas really delivers one. `cropper-canvas` classifies a two-pointer gesture
 * per frame from measured rates, and only a frame whose rotate-rate is exactly 0 is emitted as
 * `ACTION_SCALE`; anything else is an `ACTION_TRANSFORM`, which bakes that frame's turn and scale
 * into ONE operand `[cos·s, sin·s, -sin·s, cos·s]` (`cropper.js:987`, `:1477`). So every frame of
 * a gesture made by human fingers carries some twist, and its zoom rides on the same matrix —
 * which is why a listener that drops an off-axis matrix whole drops the zoom with it.
 */
function pinch(scale: number, degrees: number): boolean {
    const [cos = 1, sin = 0] = rotateOperand(`${degrees}deg`);
    const operand = [cos * scale, sin * scale, -sin * scale, cos * scale, 0, 0];
    return applyMatrix(multiplyMatrices(matrix, operand));
}

/**
 * cropperjs dragging its own selection. The canvas says `action` on every frame of the gesture
 * and `actionend` once, when the pointer goes up (`cropper.js:1021`, `:1035`); the box itself is
 * the element's own x/y/width/height, which the library has already moved by then.
 */
function dragFrame(box: { x: number; y: number; width: number; height: number }): void {
    Object.assign(mockSelection, box);
    mockCanvas.dispatchEvent(new CustomEvent('action', { detail: { action: 'move' } }));
}

function dragEnd(): void {
    mockCanvas.dispatchEvent(new CustomEvent('actionend', { detail: { action: 'move' } }));
}

/** cropperjs's own rotation operand, `[cos, sin, -sin, cos]` (`cropper.js:1745`). */
function rotateOperand(angle: string): number[] {
    const radian = (Number.parseFloat(angle) * Math.PI) / 180;
    const cos = Math.cos(radian);
    const sin = Math.sin(radian);
    return [cos, sin, -sin, cos, 0, 0];
}

/**
 * The picture's orientation alone: the composed matrix divided by its own scale, and tidied, so a
 * turn reads as ±1 and the cosine of a right angle stops being 6e-17. `|| 0` is for the negative
 * zero that rounding a tiny negative produces, which `toEqual` would hold against a plain 0.
 */
function stageOrientation(): number[] {
    const scale = Math.hypot(matrix[0]!, matrix[1]!) || 1;
    return matrix.slice(0, 4).map((value) => Math.round((value / scale) * 1e6) / 1e6 || 0);
}

/** The scale the picture is at, which is the half of its matrix the orientation divides out. */
function stageScale(): number {
    return Math.hypot(matrix[0]!, matrix[1]!);
}

/**
 * The linear part of a CSS transform list, composed as the browser composes it: the functions
 * apply right to left on a point, which is the same post-multiplication the library performs — so
 * the stage's matrix and the tile's transform can be read with one rule and compared. Only the
 * functions the strip writes are understood, so a strip that started writing another one is
 * reported rather than silently ignored.
 */
function cssOrientation(transform: string): number[] {
    let composed = [1, 0, 0, 1, 0, 0];
    for (const [, name = '', argument = ''] of transform.matchAll(/([a-zA-Z]+)\(([^)]*)\)/g)) {
        if (name === 'translate') continue;
        if (name === 'scaleX') {
            composed = multiplyMatrices(composed, [Number(argument), 0, 0, 1, 0, 0]);
        } else if (name === 'rotate') {
            composed = multiplyMatrices(composed, rotateOperand(argument));
        } else {
            throw new Error(`the strip wrote an unread transform function: ${name}`);
        }
    }
    return composed.slice(0, 4).map((value) => Math.round(value * 1e6) / 1e6 || 0);
}

/**
 * The orientation the open variant's tile paints, read off that tile's own preview image. Every
 * tile shares the turn and the mirror -- they belong to the picture, not to a variant -- so the
 * first tile's image would answer the same today. The helper picks the open one anyway so that
 * its name is true, and so that it is already pointing at the right tile if orientation ever
 * stops being shared.
 */
function tileOrientation(): number[] {
    const open = need('crop-variant-strip').querySelector('[role="tab"][aria-selected="true"]');
    if (!open) throw new Error('the strip marked no tile as open');
    const image = open.querySelector('img');
    if (!image) throw new Error('the open tile painted no preview');
    return cssOrientation(image.style.transform);
}

const fakeCanvas = {
    toBlob: (cb: (blob: Blob | null) => void) => cb(new Blob(['x'], { type: 'image/png' })),
};

const mounted: VueWrapper[] = [];

/** The dialog is teleported to `body`, so everything is read from the document. */
async function open(props: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
    const wrapper = mount(ImageCropDialog, {
        props: { open: true, src: 'blob:fake-image', ...props },
        attachTo: document.body,
        ...extra,
    });
    mounted.push(wrapper);
    await flushPromises();
    return wrapper;
}

/** The dialog's heading, which the panel names itself by. */
const heading = (): HTMLElement => document.querySelector('[role="dialog"] h2') as HTMLElement;

const byId = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);

function need(id: string): HTMLElement {
    const found = byId(id);
    if (!found) throw new Error(`no element with data-testid="${id}"`);
    return found;
}

async function click(id: string): Promise<void> {
    need(id).click();
    await flushPromises();
}

async function apply(props: Record<string, unknown> = {}) {
    const wrapper = await open(props);
    await click('crop-apply');
    return wrapper;
}

async function clickAt(selector: string, index: number): Promise<void> {
    const element = document.querySelectorAll(selector)[index] as HTMLElement | undefined;
    if (!element) throw new Error(`no element ${index} matching ${selector}`);
    element.click();
    await flushPromises();
}

const WIDE: CropRatio = { name: 'wide', label: '16:9', value: 16 / 9 };
const STANDARD: CropRatio = { name: 'standard', label: '4:3', value: 4 / 3 };
const CLASSIC: CropRatio = { name: 'classic', label: '3:2', value: 1.5 };
const SQUARE: CropRatio = { name: 'square', label: '1:1', value: 1 };

/** The source is 1600 x 1000 and shown at a quarter of its size. */
const NATURAL = { width: 1600, height: 1000 };
/**
 * The displayed frame in the pixels the selection is measured in: 1600 x 1000 at 0.25, offset
 * by the corner the two mocked rects imply. A quarter turn swaps the two edges.
 */
const FRAME = { x: 40, y: 20, width: 400, height: 250 };
const FRAME_ASPECT = 1.6;
const TURNED_ASPECT = 0.625;

function stored(ratio: string, rect: CropRect, over: Partial<CropSelection> = {}): CropSelection {
    return { ratio, rect, rotate: 0, flip: false, auto: false, ...over };
}

/** Three variants nobody has framed: each one starts on the auto box of its first ratio. */
function plainVariants(): CropVariant[] {
    return [
        { name: 'detail', label: 'Detail', ratios: [STANDARD, CLASSIC] },
        { name: 'hero', label: 'Hero', ratios: [WIDE] },
        { name: 'badge', label: 'Badge', ratios: [SQUARE] },
    ];
}

const DETAIL_RECT: CropRect = { x: 0.075, y: 0.15, width: 0.625, height: 0.75 };
const HERO_RECT: CropRect = { x: 0.2, y: 0.1, width: 0.5, height: 0.45 };
const BADGE_RECT: CropRect = { x: 0.3, y: 0, width: 0.625, height: 1 };

/**
 * The same three with a stored box each, every one of them already exact at frame aspect 1.6,
 * so what the assertions read back is the restore and not a re-fit of the fixture.
 */
function framedVariants(): CropVariant[] {
    const [detail, hero, badge] = plainVariants() as [CropVariant, CropVariant, CropVariant];
    return [
        { ...detail, selection: stored('standard', DETAIL_RECT) },
        { ...hero, selection: stored('wide', HERO_RECT) },
        { ...badge, selection: stored('square', BADGE_RECT) },
    ];
}

/**
 * The three framed variants, with a stored turn (and, unless it is turned off, a mirror) carried
 * by the first of them — the one the restore reads the picture's own transform from.
 */
function turnedVariants(rotate: Quarter, flip = true): CropVariant[] {
    const [detail, ...rest] = framedVariants() as [CropVariant, ...CropVariant[]];
    return [{ ...detail, selection: stored('standard', DETAIL_RECT, { rotate, flip }) }, ...rest];
}

/**
 * The same three, with the picture's turn and mirror stored on the second variant: the first
 * carries no selection at all and the third disagrees about the turn, so what the dialog reads
 * and what it ignores are both visible.
 */
function storedTransformVariants(): CropVariant[] {
    const [detail, hero, badge] = framedVariants() as [CropVariant, CropVariant, CropVariant];
    return [
        { ...detail, selection: undefined },
        { ...hero, selection: stored('wide', HERO_RECT, { rotate: 180, flip: true }) },
        { ...badge, selection: stored('square', BADGE_RECT, { rotate: 90 }) },
    ];
}

/**
 * The `load` event on the stage's image, with a natural size given to it because jsdom reports 0
 * for both. On its own, without the flush: the restore waits for the library to lay the picture
 * out, so a test that holds that readiness open needs the handler to have run and the restore not
 * to have followed it yet.
 */
function fireLoad(): void {
    const image = document.querySelector('img') as HTMLImageElement;
    Object.defineProperty(image, 'naturalWidth', { value: NATURAL.width, configurable: true });
    Object.defineProperty(image, 'naturalHeight', { value: NATURAL.height, configurable: true });
    image.dispatchEvent(new Event('load'));
}

/** Lets the picture load and the restore that follows it run out. */
async function load(): Promise<void> {
    fireLoad();
    await flushPromises();
}

async function openLoaded(props: Record<string, unknown> = {}) {
    const wrapper = await open(props);
    await load();
    return wrapper;
}

/** The strip is where the dialog's state becomes visible to this suite. */
function strip(wrapper: VueWrapper) {
    return wrapper.findComponent(CropVariantStrip);
}

function selectionsOf(wrapper: VueWrapper): Record<string, CropSelection> {
    return strip(wrapper).props('selections');
}

function rectsOf(wrapper: VueWrapper): Record<string, CropRect> {
    return Object.fromEntries(
        Object.entries(selectionsOf(wrapper)).map(([name, selection]) => [name, selection.rect]),
    );
}

/** The box the dialog last laid on the cropper, in canvas pixels. */
function lastChange(): number[] {
    const calls = mockSelection.$change.mock.calls;
    if (calls.length === 0) throw new Error('the selection was never changed');
    return calls[calls.length - 1] as number[];
}

describe('ImageCropDialog', () => {
    beforeEach(() => {
        CropperMock.mockClear();
        mockSelection.aspectRatio = 0;
        mockSelection.movable = false;
        mockSelection.resizable = false;
        mockSelection.initialCoverage = 0;
        mockSelection.x = 0;
        mockSelection.y = 0;
        mockSelection.width = 200;
        mockSelection.height = 100;
        mockSelection.$change = vi.fn();
        mockSelection.$toCanvas = vi.fn().mockResolvedValue(fakeCanvas);
        matrix = [FIT, 0, 0, FIT, 0, 0];
        mockImage.$rotate = vi.fn((angle: string) => compose(rotateOperand(angle)));
        mockImage.$scale = vi.fn((x: number, y: number = x) => compose([x, 0, 0, y, 0, 0]));
        mockImage.$setTransform = vi.fn((next: number[]) => applyMatrix(next));
        mockImage.$ready = vi.fn(() => Promise.resolve());
        mockImage.$getTransform = vi.fn(() => [...matrix]);
        mockCanvas.background = false;
    });

    afterEach(() => {
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
    });

    /**
     * The canvas cropperjs would produce from the `$toCanvas` options: it fits the requested
     * size into the selection's aspect ratio (`getAdjustedSizes`, contain), deriving a missing
     * edge, and the canvas truncates to whole pixels.
     */
    function exportSize(): { width: number; height: number } {
        const [options] = mockSelection.$toCanvas.mock.calls[0] as [
            { width?: number; height?: number },
        ];
        const aspect = mockSelection.width / mockSelection.height;
        let width = options.width ?? options.height! * aspect;
        let height = options.height ?? width / aspect;
        if (width / height > aspect) {
            width = height * aspect;
        } else {
            height = width / aspect;
        }
        return { width: Math.trunc(width), height: Math.trunc(height) };
    }

    // The stage shows a scaled-down image; exporting at stage size is what turns a scan
    // into a thumbnail.
    describe('export resolution', () => {
        it('exports the crop at the original image resolution, not at screen size', async () => {
            await apply();

            expect(exportSize()).toEqual({ width: 800, height: 400 });
        });

        it('keeps the original resolution for a rotated image', async () => {
            mockImage.$getTransform = vi.fn(() => [0, 0.25, -0.25, 0, 0, 0]);

            await apply();

            expect(exportSize()).toEqual({ width: 800, height: 400 });
        });

        it('keeps the original resolution for a flipped image', async () => {
            mockImage.$getTransform = vi.fn(() => [-0.25, 0, 0, 0.25, 0, 0]);

            await apply();

            expect(exportSize()).toEqual({ width: 800, height: 400 });
        });

        it('caps the long edge so a huge scan stays under the upload limit', async () => {
            mockImage.$getTransform = vi.fn(() => [0.05, 0, 0, 0.05, 0, 0]);

            await apply();

            expect(exportSize()).toEqual({ width: 3000, height: 1500 });
        });

        // A selection smaller than one original pixel rounded an edge to zero: cropperjs then
        // returns an empty canvas, toBlob yields null and nothing is emitted (a 1x1 logo).
        // At this scale the short edge is 408 / 1000 = 0.408 original pixels, which rounds to
        // 0, so only the floor of one lifts it.
        it('never exports an edge below one pixel for a tiny image', async () => {
            mockSelection.width = 850;
            mockSelection.height = 408;
            mockImage.$getTransform = vi.fn(() => [1000, 0, 0, 1000, 0, 0]);

            await apply();

            expect(exportSize()).toEqual({ width: 2, height: 1 });
        });

        it('keeps the original resolution for a portrait crop', async () => {
            mockSelection.width = 100;
            mockSelection.height = 200;

            await apply();

            expect(exportSize()).toEqual({ width: 400, height: 800 });
        });
    });

    describe('output format', () => {
        it('emits a JPEG by default, on a white ground', async () => {
            const wrapper = await apply();

            const [file] = wrapper.emitted('apply')![0] as [File];
            expect(file.type).toBe('image/jpeg');
            expect(file.name).toBe('cropped.jpg');

            const [options] = mockSelection.$toCanvas.mock.calls[0] as [
                { beforeDraw: (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void },
            ];
            const ctx = { fillStyle: '', fillRect: vi.fn() };
            options.beforeDraw(
                ctx as unknown as CanvasRenderingContext2D,
                { width: 800, height: 400 } as HTMLCanvasElement,
            );
            expect(ctx.fillStyle).toBe('#ffffff');
            expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 800, 400);
        });

        it('emits a PNG when asked to keep transparency', async () => {
            const wrapper = await apply({ outputType: 'image/png' });

            const [file] = wrapper.emitted('apply')![0] as [File];
            expect(file.type).toBe('image/png');
            expect(file.name).toBe('cropped.png');
            const [options] = mockSelection.$toCanvas.mock.calls[0] as [{ beforeDraw?: unknown }];
            expect(options.beforeDraw).toBeUndefined();
        });
    });

    // A re-crop loads the stored original from file storage, another origin. Without CORS mode
    // the canvas is tainted and toBlob throws a SecurityError on Apply.
    it('loads the source in CORS mode so the crop can be exported', async () => {
        await open({ src: 'https://files.example.test/original.jpg' });

        expect(document.querySelector('img')?.getAttribute('crossorigin')).toBe('anonymous');
    });

    // The width moved from a `class` override onto the `xl` step; this pins that it is the same
    // width the dialog has always had.
    it('draws at the xl step, 5xl wide', async () => {
        await open();

        const tokens = document.querySelector('[role="dialog"]')!.className.split(/\s+/);
        expect(tokens).toContain('max-w-5xl');
        expect(tokens).not.toContain('max-w-2xl');
    });

    it('constructs the cropper once, on the shown image, when mounted open with a source', async () => {
        await open();

        expect(CropperMock).toHaveBeenCalledTimes(1);
        expect(CropperMock.mock.calls[0]![0]).toBe(document.querySelector('img'));
        expect(mockSelection.movable).toBe(true);
        expect(mockSelection.resizable).toBe(true);
        expect(mockSelection.initialCoverage).toBe(0.85);
    });

    it.each([
        [1, 1],
        [0.5, 0.5],
        [0, 0.85],
        [1.2, 0.85],
        [NaN, 0.85],
    ])('opens the box on %s of the picture as %s', async (initialCoverage, used) => {
        await open({ initialCoverage });

        expect(mockSelection.initialCoverage).toBe(used);
    });

    // Review focus 3. The stage is a fixed dark ground, so an image with alpha whose content
    // is dark would be judged against nothing and vanish. What shows through is the
    // cropper's own canvas, which draws a checkerboard behind the image when `background` is
    // set. The library's default template sets it, but a default is not a promise: the
    // component asks for it itself, so a library change or a custom template cannot remove it.
    describe('an image with transparency', () => {
        it('has the cropper canvas draw its checkerboard behind the image', async () => {
            await open({ outputType: 'image/png' });

            expect(mockCanvas.background).toBe(true);
        });

        it('asks for it again when the cropper is rebuilt by Reset', async () => {
            await open({ outputType: 'image/png' });
            mockCanvas.background = false;

            await click('crop-reset');

            expect(CropperMock).toHaveBeenCalledTimes(2);
            expect(mockCanvas.background).toBe(true);
        });

        it('keeps the PNG export free of the white ground a JPEG gets', async () => {
            await apply({ outputType: 'image/png' });

            const [options] = mockSelection.$toCanvas.mock.calls[0] as [{ beforeDraw?: unknown }];
            expect(options.beforeDraw).toBeUndefined();
        });
    });

    // Review focus 4. The stage is a fixed swatch, and its error is ink on that swatch: the two
    // are chosen together, so a stage that became a role while the ink stayed white would
    // print white on a light page.
    describe('when the source image cannot be loaded', () => {
        it('leaves the contract wording on the stage and blocks Apply', async () => {
            await open({ src: 'blob:gone' });
            expect(byId('crop-load-error')).toBeNull();

            document.querySelector('img')!.dispatchEvent(new Event('error'));
            await flushPromises();

            const alert = need('crop-load-error');
            expect(alert.getAttribute('role')).toBe('alert');
            expect(alert.textContent).toContain(DEFAULT_UI_LABELS.cropLoadError);
            expect(alert.textContent).toContain(DEFAULT_UI_LABELS.cropLoadErrorHint);
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
        });

        it('says it in the wording the labels contract provides, not a fixed language', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({
                        cropLoadError: 'Bild nicht ladbar',
                        cropLoadErrorHint: 'Erneut',
                    });
                    return () => h(ImageCropDialog, { open: true, src: 'blob:gone' });
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            document.querySelector('img')!.dispatchEvent(new Event('error'));
            await flushPromises();

            expect(need('crop-load-error').textContent).toContain('Bild nicht ladbar');
            expect(need('crop-load-error').textContent).toContain('Erneut');
        });

        it('sits on the stage swatch and is lettered in white at the three recorded weights', async () => {
            await open({ src: 'blob:gone' });
            document.querySelector('img')!.dispatchEvent(new Event('error'));
            await flushPromises();

            const stage = need('crop-stage');
            const alert = need('crop-load-error');
            expect(stage.classList.contains('bg-gray-950')).toBe(true);
            // The overlay takes the stage's own ground rather than naming a second one.
            expect(alert.classList.contains('bg-inherit')).toBe(true);
            expect(stage.contains(alert)).toBe(true);
            expect(alert.querySelector('p:nth-of-type(1)')!.classList.contains('text-white')).toBe(
                true,
            );
            expect(
                alert.querySelector('p:nth-of-type(2)')!.classList.contains('text-white/60'),
            ).toBe(true);
            expect(alert.querySelector('svg')!.classList.contains('text-white/40')).toBe(true);
        });

        it('clears the failure once an image does load', async () => {
            await open({ src: 'blob:gone' });
            const img = document.querySelector('img')!;
            img.dispatchEvent(new Event('error'));
            await flushPromises();
            expect(byId('crop-load-error')).not.toBeNull();

            img.dispatchEvent(new Event('load'));
            await flushPromises();

            expect(byId('crop-load-error')).toBeNull();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });

        it('keeps the failure through Reset, since the same picture does not load again', async () => {
            await open({ src: 'blob:gone' });
            document.querySelector('img')!.dispatchEvent(new Event('error'));
            await flushPromises();
            expect(byId('crop-load-error')).not.toBeNull();

            await click('crop-reset');
            await flushPromises();

            expect(byId('crop-load-error')).not.toBeNull();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
        });

        it('starts clean again when a new source is opened', async () => {
            const wrapper = await open({ src: 'blob:gone' });
            document.querySelector('img')!.dispatchEvent(new Event('error'));
            await flushPromises();
            expect(byId('crop-load-error')).not.toBeNull();

            await wrapper.setProps({ src: 'blob:another' });
            await flushPromises();

            expect(byId('crop-load-error')).toBeNull();
        });
    });

    it('renders no dialog when the source is null, even while open', async () => {
        const wrapper = await open({ src: null });

        expect(CropperMock).not.toHaveBeenCalled();
        expect(document.querySelector('[role="dialog"]')).toBeNull();

        // The positive half: the same mount does render once a source arrives.
        await wrapper.setProps({ src: 'blob:fake-image' });
        await flushPromises();
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    });

    describe('aspect ratio', () => {
        it('applies the aspectRatio prop to the cropper selection', async () => {
            await open({ aspectRatio: 0.875 });

            expect(mockSelection.aspectRatio).toBe(0.875);
        });

        it('follows a later change of the prop without rebuilding the cropper', async () => {
            const wrapper = await open({ aspectRatio: 1 });

            await wrapper.setProps({ aspectRatio: 2 });

            expect(mockSelection.aspectRatio).toBe(2);
            expect(CropperMock).toHaveBeenCalledTimes(1);
        });
    });

    describe('closing', () => {
        it('emits apply with a cropped File when Apply is pressed', async () => {
            const wrapper = await open();

            await click('crop-apply');

            expect(mockSelection.$toCanvas).toHaveBeenCalledTimes(1);
            expect(wrapper.emitted('apply')).toHaveLength(1);
            expect(wrapper.emitted('apply')![0]![0]).toBeInstanceOf(File);
        });

        it('emits cancel and no apply when Cancel is pressed', async () => {
            const wrapper = await open();

            await click('crop-cancel');

            expect(wrapper.emitted('cancel')).toHaveLength(1);
            expect(wrapper.emitted('apply')).toBeUndefined();
        });

        it('emits cancel when the close button is pressed', async () => {
            const wrapper = await open();

            await click('dialog-close');

            expect(wrapper.emitted('cancel')).toHaveLength(1);
        });

        it('emits cancel on Escape', async () => {
            const wrapper = await open();

            document.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await flushPromises();

            expect(wrapper.emitted('cancel')).toHaveLength(1);
        });
    });

    describe('cropper lifetime', () => {
        it('tears the cropper down on unmount', async () => {
            const wrapper = await open();
            const instance = CropperMock.mock.results[0]!.value;

            wrapper.unmount();

            expect(instance.destroy).toHaveBeenCalled();
        });

        // Toggling `open` on a still-mounted wrapper exercises the watcher's else branch,
        // which a refactor that moved teardown into onBeforeUnmount alone would silently break.
        it('tears the cropper down when closed without unmounting', async () => {
            const wrapper = await open();
            const instance = CropperMock.mock.results[0]!.value;

            await wrapper.setProps({ open: false });

            expect(instance.destroy).toHaveBeenCalled();
        });

        it('mounts a fresh cropper on reopen, not a stale one', async () => {
            const wrapper = await open();
            const first = CropperMock.mock.results[0]!.value;

            await wrapper.setProps({ open: false });
            await wrapper.setProps({ open: true });
            await flushPromises();

            expect(CropperMock).toHaveBeenCalledTimes(2);
            expect(CropperMock.mock.results[1]!.value).not.toBe(first);
        });
    });

    describe('toolbar', () => {
        it('zooms in and out by a multiplicative step', async () => {
            await open();

            await click('crop-zoom-in');
            await click('crop-zoom-out');

            expect(mockImage.$scale).toHaveBeenNthCalledWith(1, 1.1, 1.1);
            expect(mockImage.$scale).toHaveBeenNthCalledWith(2, 1 / 1.1, 1 / 1.1);
        });

        it('rotates a quarter turn either way', async () => {
            await open();

            await click('crop-rotate-left');
            await click('crop-rotate-right');

            expect(mockImage.$rotate).toHaveBeenNthCalledWith(1, '-90deg');
            expect(mockImage.$rotate).toHaveBeenNthCalledWith(2, '90deg');
        });

        // `$scale` is relative: the library multiplies the image's matrix by it, so `(1, 1)` is
        // the identity and leaves a mirrored image mirrored. Every press multiplies by -1,
        // which is what makes a second press undo the first.
        it('multiplies by -1 on every press, so a second press undoes the first', async () => {
            await open();

            await click('crop-flip');
            await click('crop-flip');

            expect(mockImage.$scale).toHaveBeenCalledTimes(2);
            expect(mockImage.$scale).toHaveBeenNthCalledWith(1, -1, 1);
            expect(mockImage.$scale).toHaveBeenNthCalledWith(2, -1, 1);
        });

        // The mirror is of the frame on screen, and the library post-multiplies: the operand
        // acts in the picture's own frame, so under a quarter turn `(-1, 1)` would mirror the
        // picture's own horizontal axis, which is the screen's vertical one. The conjugate
        // `(1, -1)` is what mirrors the screen's.
        it('mirrors across the screen after a quarter turn, not across the turned picture', async () => {
            await open();

            await click('crop-rotate-right');
            await click('crop-flip');

            expect(mockImage.$scale).toHaveBeenCalledWith(1, -1);
            expect(stageOrientation()).toEqual([0, 1, 1, 0]);
        });

        it('rebuilds the cropper on Reset', async () => {
            await open();
            const first = CropperMock.mock.results[0]!.value;

            await click('crop-reset');

            expect(first.destroy).toHaveBeenCalled();
            expect(CropperMock).toHaveBeenCalledTimes(2);
        });

        it('disables Apply and shows the processing wording while exporting', async () => {
            mockSelection.$toCanvas = vi.fn(() => new Promise(() => {}));
            await open();

            need('crop-apply').click();
            await flushPromises();

            expect(need('crop-apply').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropProcessing);
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
        });
    });

    describe('labels', () => {
        const customLabels = {
            close: 'Dismiss',
            zoomIn: 'Closer',
            zoomOut: 'Farther',
            rotateLeft: 'Turn left',
            rotateRight: 'Turn right',
            flip: 'Mirror',
            reset: 'Start over',
            cancel: 'Never mind',
            processing: 'Working',
            apply: 'Use it',
        };

        const nameOf = (id: string): string | null => need(id).getAttribute('aria-label');

        it('reads the title, the button and the aria wording from the labels contract', async () => {
            await open();

            expect(heading().textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropTitle);
            expect(document.querySelector('[role="dialog"]')!.getAttribute('aria-labelledby')).toBe(
                heading().id,
            );
            expect(nameOf('dialog-close')).toBe(DEFAULT_UI_LABELS.close);
            expect(nameOf('crop-zoom-in')).toBe(DEFAULT_UI_LABELS.cropZoomIn);
            expect(nameOf('crop-zoom-out')).toBe(DEFAULT_UI_LABELS.cropZoomOut);
            expect(nameOf('crop-rotate-left')).toBe(DEFAULT_UI_LABELS.cropRotateLeft);
            expect(nameOf('crop-rotate-right')).toBe(DEFAULT_UI_LABELS.cropRotateRight);
            expect(nameOf('crop-flip')).toBe(DEFAULT_UI_LABELS.cropFlip);
            expect(nameOf('crop-reset')).toBe(DEFAULT_UI_LABELS.reset);
            expect(need('crop-zoom-in').getAttribute('title')).toBe(DEFAULT_UI_LABELS.cropZoomIn);
            expect(need('crop-cancel').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cancel);
            expect(need('crop-apply').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropApply);
        });

        it('renders a caller-supplied title and labels', async () => {
            await open({ title: 'Trim the picture', labels: customLabels });

            expect(heading().textContent?.trim()).toBe('Trim the picture');
            expect(nameOf('dialog-close')).toBe('Dismiss');
            expect(nameOf('crop-zoom-in')).toBe('Closer');
            expect(nameOf('crop-zoom-out')).toBe('Farther');
            expect(nameOf('crop-rotate-left')).toBe('Turn left');
            expect(nameOf('crop-rotate-right')).toBe('Turn right');
            expect(nameOf('crop-flip')).toBe('Mirror');
            expect(nameOf('crop-reset')).toBe('Start over');
            expect(need('crop-flip').getAttribute('title')).toBe('Mirror');
            expect(need('crop-cancel').textContent?.trim()).toBe('Never mind');
            expect(need('crop-apply').textContent?.trim()).toBe('Use it');
        });

        it('shows the caller-supplied processing wording while exporting', async () => {
            mockSelection.$toCanvas = vi.fn(() => new Promise(() => {}));
            await open({ labels: customLabels });

            need('crop-apply').click();
            await flushPromises();

            expect(need('crop-apply').textContent?.trim()).toBe('Working');
        });

        it('keeps the contract wording for labels a partial override omits', async () => {
            await open({ labels: { apply: 'Use it' } });

            expect(need('crop-apply').textContent?.trim()).toBe('Use it');
            expect(need('crop-cancel').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cancel);
            expect(nameOf('dialog-close')).toBe(DEFAULT_UI_LABELS.close);
        });

        it('re-renders when the labels prop changes', async () => {
            const wrapper = await open({ labels: { cancel: 'Never mind' } });
            expect(need('crop-cancel').textContent?.trim()).toBe('Never mind');

            await wrapper.setProps({ labels: { cancel: 'Back out' } });

            expect(need('crop-cancel').textContent?.trim()).toBe('Back out');
        });

        it('follows the wording an ancestor provides', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ cropApply: 'Anwenden', cropTitle: 'Zuschneiden' });
                    return () => h(ImageCropDialog, { open: true, src: 'blob:fake-image' });
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();

            expect(need('crop-apply').textContent?.trim()).toBe('Anwenden');
            expect(heading().textContent?.trim()).toBe('Zuschneiden');
        });
    });

    // One rectangle per variant, one cropper, one loaded image. The fractions are of the
    // DISPLAYED frame, so every number below is read against a 400 x 250 frame (1.6) that a
    // quarter turn makes 250 x 400 (0.625).
    describe('crop variants', () => {
        it('opens on the first variant and shows one tile per variant', async () => {
            const wrapper = await openLoaded({ variants: plainVariants() });
            const tiles = [...document.querySelectorAll('[role="tab"]')];

            expect(byId('crop-variant-strip')).not.toBeNull();
            expect(tiles).toHaveLength(3);
            expect(tiles.map((tile) => tile.getAttribute('aria-selected'))).toEqual([
                'true',
                'false',
                'false',
            ]);
            expect(strip(wrapper).props('current')).toBe('detail');
            expect(strip(wrapper).props('frameAspect')).toBe(FRAME_ASPECT);
            // One entry per variant: the strip's frameless tile stays unreachable in real use.
            expect(Object.keys(selectionsOf(wrapper))).toEqual(['detail', 'hero', 'badge']);
            expect(selectionsOf(wrapper).detail).toEqual({
                ratio: 'standard',
                rect: centredRect(4 / 3, FRAME_ASPECT),
                rotate: 0,
                flip: false,
                auto: true,
            });
            // The open variant's own ratios, and its box on the cropper.
            expect(need('crop-ratio-row').textContent).toContain('4:3');
            expect(need('crop-ratio-row').textContent).toContain('3:2');
            expect(mockSelection.aspectRatio).toBe(4 / 3);
            expect(mockSelection.$change).toHaveBeenCalledTimes(1);
        });

        it('holds the cropper to the open variant, not to the aspectRatio prop', async () => {
            const wrapper = await openLoaded({ variants: plainVariants(), aspectRatio: 2 });
            expect(mockSelection.aspectRatio).toBe(4 / 3);

            await wrapper.setProps({ aspectRatio: 3 });

            expect(mockSelection.aspectRatio).toBe(4 / 3);
        });

        it('gives the crop stage a tabpanel the tiles point at, and it names them back', async () => {
            await openLoaded({ variants: plainVariants() });

            const stage = need('crop-stage');
            const panelId = stage.getAttribute('id');
            const tiles = [...document.querySelectorAll('[role="tab"]')];
            expect(stage.getAttribute('role')).toBe('tabpanel');
            expect(panelId).toBeTruthy();
            for (const tile of tiles) {
                expect(tile.getAttribute('aria-controls')).toBe(panelId);
                expect(tile.getAttribute('id')).toBeTruthy();
            }
            // The panel takes its name from the tile that is open, so it is not an unnamed
            // region, and the name follows the switch.
            expect(stage.getAttribute('aria-labelledby')).toBe(tiles[0]!.getAttribute('id'));

            await clickAt('[role="tab"]', 1);

            expect(stage.getAttribute('aria-labelledby')).toBe(tiles[1]!.getAttribute('id'));
            expect(new Set(tiles.map((tile) => tile.getAttribute('id'))).size).toBe(3);
        });

        it('writes the open variant back before switching to another', async () => {
            const wrapper = await openLoaded({ variants: plainVariants() });
            // A drag: a 200 x 150 box at (40, 25) inside the frame, which is 4:3 as displayed.
            mockSelection.x = FRAME.x + 40;
            mockSelection.y = FRAME.y + 25;
            mockSelection.width = 200;
            mockSelection.height = 150;

            await clickAt('[role="tab"]', 1);

            expect(selectionsOf(wrapper).detail).toEqual({
                ratio: 'standard',
                rect: { x: 0.1, y: 0.1, width: 0.5, height: 0.6 },
                rotate: 0,
                flip: false,
                // A rectangle a person moved is no longer the computed one.
                auto: false,
            });
            expect(strip(wrapper).props('current')).toBe('hero');
            expect(mockSelection.$change).toHaveBeenCalledTimes(2);
            expect(mockSelection.aspectRatio).toBe(16 / 9);
        });

        it('re-fits the rectangle when the ratio changes', async () => {
            // The open variant starts on a box nobody has chosen, so the ratio change is also
            // what makes it chosen.
            const [detail, ...rest] = framedVariants() as [CropVariant, ...CropVariant[]];
            const wrapper = await openLoaded({
                variants: [
                    { ...detail, selection: stored('standard', DETAIL_RECT, { auto: true }) },
                    ...rest,
                ],
            });
            expect(selectionsOf(wrapper).detail!.auto).toBe(true);

            // 1000 x 750 of a 1600 x 1000 image, moved to 3:2: same centre, same height.
            await clickAt('[role="radio"]', 1);

            expect(selectionsOf(wrapper).detail).toEqual({
                ratio: 'classic',
                rect: { x: 0.0359375, y: 0.15, width: 0.703125, height: 0.75 },
                rotate: 0,
                flip: false,
                auto: false,
            });
            expect(mockSelection.aspectRatio).toBe(1.5);
            expect(lastChange()).toEqual([
                FRAME.x + 0.0359375 * FRAME.width,
                FRAME.y + 0.15 * FRAME.height,
                0.703125 * FRAME.width,
                0.75 * FRAME.height,
            ]);
            // The variants nobody is looking at keep their boxes.
            expect(rectsOf(wrapper).hero).toEqual(HERO_RECT);
            expect(rectsOf(wrapper).badge).toEqual(BADGE_RECT);
        });

        it('re-fits every rectangle when the image turns', async () => {
            const wrapper = await openLoaded({ variants: framedVariants() });

            await click('crop-rotate-right');

            expect(mockImage.$rotate).toHaveBeenCalledWith('90deg');
            expect(strip(wrapper).props('rotate')).toBe(90);
            expect(strip(wrapper).props('frameAspect')).toBe(TURNED_ASPECT);
            // Every box keeps its ratio against the frame's new aspect, around its own centre.
            expect(rectsOf(wrapper)).toEqual({
                detail: { x: 0, y: 0.290625, width: 1, height: 0.46875 },
                hero: { x: 0, y: 0.14921875, width: 1, height: 0.3515625 },
                badge: { x: 0, y: 0.1875, width: 1, height: 0.625 },
            });
            // The turned frame is 250 x 400, and the open variant is laid on it again.
            expect(lastChange()).toEqual([FRAME.x, FRAME.y + 0.290625 * 400, 250, 0.46875 * 400]);
        });

        it('mirrors every rectangle when the image is flipped', async () => {
            const wrapper = await openLoaded({ variants: framedVariants() });

            await click('crop-flip');

            expect(mockImage.$scale).toHaveBeenCalledTimes(1);
            expect(mockImage.$scale).toHaveBeenCalledWith(-1, 1);
            expect(strip(wrapper).props('flip')).toBe(true);
            expect(strip(wrapper).props('frameAspect')).toBe(FRAME_ASPECT);
            // x -> 1 - x - width, exactly, and nothing else moves.
            expect(rectsOf(wrapper)).toEqual({
                detail: { x: 0.3, y: 0.15, width: 0.625, height: 0.75 },
                hero: { x: 0.3, y: 0.1, width: 0.5, height: 0.45 },
                badge: { x: 0.075, y: 0, width: 0.625, height: 1 },
            });
            expect(lastChange()).toEqual([
                FRAME.x + 0.3 * FRAME.width,
                FRAME.y + 0.15 * FRAME.height,
                0.625 * FRAME.width,
                0.75 * FRAME.height,
            ]);
        });

        /**
         * THE TURN AND THE MIRROR COMPOSE IN ONE ORDER, and these say which. The spec fixes it —
         * "turn by `rotate`, mirror if `flip`, then cut" — and the strip paints it,
         * `scaleX(-1) rotate(Ndeg)`: the mirror is taken across the frame AS DISPLAYED, so the
         * composite is `S·R`. cropperjs post-multiplies, so a `$scale(-1, 1)` issued after the
         * turn composes `R·S`, which for 90 and 270 is the same picture 180 degrees away: a stage
         * that disagrees with the tile beside it, a stored `{rotate, flip}` that does not
         * determine the picture, and a box that frames other content than it framed a press ago.
         */
        describe('the turn and the mirror', () => {
            /**
             * The orientation a sequence of toolbar presses leaves on the stage, each sequence in
             * a dialog of its own so that both orders start from the same picture.
             */
            async function orientationAfter(...ids: string[]): Promise<number[]> {
                matrix = [FIT, 0, 0, FIT, 0, 0];
                const wrapper = await openLoaded({ variants: framedVariants() });
                for (const id of ids) await click(id);
                const orientation = stageOrientation();
                mounted.splice(mounted.indexOf(wrapper), 1);
                wrapper.unmount();
                document.body.innerHTML = '';
                return orientation;
            }

            it('mirrors the frame as displayed when the picture is already turned', async () => {
                await openLoaded({ variants: framedVariants() });

                await click('crop-rotate-right');
                await click('crop-flip');

                // `S·R(90)` maps (x, y) to (y, x), a reflection about y = x. `R·S(90)` maps it to
                // (-y, -x), the same reflection turned by 180 degrees.
                expect(stageOrientation()).toEqual([0, 1, 1, 0]);
                expect(tileOrientation()).toEqual(stageOrientation());
            });

            it('mirrors the same way at the other quarter turn', async () => {
                await openLoaded({ variants: framedVariants() });

                await click('crop-rotate-left');
                await click('crop-flip');

                expect(stageOrientation()).toEqual([0, -1, -1, 0]);
                expect(tileOrientation()).toEqual(stageOrientation());
            });

            it('restores a stored quarter turn and mirror the way the tile paints them', async () => {
                await openLoaded({ variants: turnedVariants(90) });

                expect(stageOrientation()).toEqual([0, 1, 1, 0]);
                expect(tileOrientation()).toEqual(stageOrientation());
            });

            it('restores the other quarter turn the same way', async () => {
                await openLoaded({ variants: turnedVariants(270) });

                expect(stageOrientation()).toEqual([0, -1, -1, 0]);
                expect(tileOrientation()).toEqual(stageOrientation());
            });

            it('reaches one picture whichever way the pair is pressed', async () => {
                const rotateThenFlip = await orientationAfter('crop-rotate-right', 'crop-flip');
                const flipThenRotate = await orientationAfter('crop-flip', 'crop-rotate-right');

                // Both orders end at `{rotate: 90, flip: true}`. A pair that did not determine
                // the picture would be a rectangle whose meaning depends on a press order
                // nobody wrote down.
                expect(flipThenRotate).toEqual(rotateThenFlip);
                expect(rotateThenFlip).toEqual([0, 1, 1, 0]);
            });
        });

        it('changes no rectangle when the image is zoomed, and lays the box on again', async () => {
            const wrapper = await openLoaded({ variants: framedVariants() });

            await click('crop-zoom-in');
            await click('crop-zoom-out');

            expect(mockImage.$scale).toHaveBeenNthCalledWith(1, 1.1, 1.1);
            expect(mockImage.$scale).toHaveBeenNthCalledWith(2, 1 / 1.1, 1 / 1.1);
            expect(rectsOf(wrapper)).toEqual({
                detail: DETAIL_RECT,
                hero: HERO_RECT,
                badge: BADGE_RECT,
            });
            // A cropper selection does not follow the picture: it keeps its own place in the
            // canvas while the image scales under it. So the rectangle is untouched and the box
            // is laid on the frame again, once per click, or the two would frame different
            // things and Apply would export the one nobody saw.
            expect(mockSelection.$change).toHaveBeenCalledTimes(3);
            expect(lastChange()).toEqual([
                FRAME.x + DETAIL_RECT.x * FRAME.width,
                FRAME.y + DETAIL_RECT.y * FRAME.height,
                DETAIL_RECT.width * FRAME.width,
                DETAIL_RECT.height * FRAME.height,
            ]);

            // And the view-only promise survives a switch: the box on the canvas is still the
            // one the dialog put there, so there is nothing of the person's to write back. (The
            // mocked selection never moves, so a dialog that wrote back regardless would
            // replace the stored box with the mock's own.)
            await clickAt('[role="tab"]', 1);

            expect(rectsOf(wrapper).detail).toEqual(DETAIL_RECT);
        });

        /**
         * The box is the library's to move, and it moves it without saying so. Everything the
         * open variant shows of its own rectangle — the tile, the dashed edge, the `auto` word and
         * the footer's count — went on describing the box from before the drag until the person
         * clicked something else.
         */
        describe('a drag of the crop box', () => {
            const DRAGGED = { x: 140, y: 95, width: 200, height: 150 };
            /** The same box as fractions of the 400 x 250 frame at its corner. */
            const DRAGGED_RECT: CropRect = { x: 0.25, y: 0.3, width: 0.5, height: 0.6 };

            it('settles into the open variant when the gesture ends', async () => {
                const wrapper = await openLoaded({ variants: plainVariants() });
                expect(need('crop-variants-status').textContent).toBe(
                    formatLabel(DEFAULT_UI_LABELS.cropVariantsStatus, { set: 0, total: 3 }),
                );

                dragFrame(DRAGGED);
                await flushPromises();

                // Not while the pointer is still moving: the strip would re-render every frame.
                expect(rectsOf(wrapper).detail).toEqual(centredRect(4 / 3, FRAME_ASPECT));

                dragEnd();
                await flushPromises();

                expect(selectionsOf(wrapper).detail).toEqual({
                    ratio: 'standard',
                    rect: DRAGGED_RECT,
                    rotate: 0,
                    flip: false,
                    auto: false,
                });
                // A rectangle somebody drew is not a computed one, so the count and the sentence
                // that names the ones nobody has framed both follow the drag.
                expect(need('crop-variants-status').textContent).toBe(
                    formatLabel(DEFAULT_UI_LABELS.cropVariantsStatus, { set: 1, total: 3 }),
                );
                expect(byId('crop-variants-pending')?.textContent).toBe(
                    formatLabel(DEFAULT_UI_LABELS.cropVariantsPending, { names: 'Hero, Badge' }),
                );
            });

            it('settles into the variant that is open, not the one that was', async () => {
                const wrapper = await openLoaded({ variants: plainVariants() });
                await clickAt('[role="tab"]', 1);

                dragFrame(DRAGGED);
                dragEnd();
                await flushPromises();

                expect(selectionsOf(wrapper).hero!.rect).toEqual(DRAGGED_RECT);
                expect(selectionsOf(wrapper).hero!.auto).toBe(false);
                expect(selectionsOf(wrapper).detail!.auto).toBe(true);
                expect(rectsOf(wrapper).detail).toEqual(centredRect(4 / 3, FRAME_ASPECT));
            });
        });

        /**
         * The library moves the picture without being asked: a wheel over the stage is its own
         * `scaleStep`, and a pinch is an `ACTION_TRANSFORM` that scales and turns at once. Neither
         * passes through the toolbar, so neither was bracketed — the box stayed where it was while
         * the picture moved under it, and Apply exported the stored rectangle instead of the
         * framing on screen.
         */
        describe('a transform the dialog did not make', () => {
            it('brings a wheel zoom under the bracket the zoom buttons have', async () => {
                const wrapper = await openLoaded({ variants: framedVariants() });
                // The person drags the box first, then scrolls over the stage.
                Object.assign(mockSelection, { x: 100, y: 70, width: 250, height: 150 });

                const applied = pictureTransform([0.3, 0, 0, 0.3, 0, 0]);
                await flushPromises();

                // The library's own application is refused and the dialog performs the same
                // matrix itself, so the read-back lands before the picture moves and the box is
                // laid on the frame that replaces it.
                expect(applied).toBe(false);
                expect(mockImage.$setTransform).toHaveBeenCalledWith([0.3, 0, 0, 0.3, 0, 0]);
                expect(rectsOf(wrapper).detail).toEqual({
                    x: 0.15,
                    y: 0.2,
                    width: 0.625,
                    height: 0.6,
                });
                // 1600 x 1000 at 0.3 is 480 x 300, at the same corner.
                expect(lastChange()).toEqual([112, 80, 300, 180]);
            });

            it('takes the zoom out of a twisting pinch and leaves the turn it cannot describe', async () => {
                const wrapper = await openLoaded({ variants: turnedVariants(90) });
                expect(stageOrientation()).toEqual([0, 1, 1, 0]);
                const before = rectsOf(wrapper);

                // 20 per cent in and three degrees round, which is what two fingers produce.
                const applied = pinch(1.2, 3);
                await flushPromises();

                expect(applied).toBe(false);
                // The turn is dropped and the zoom is not: the matrix the dialog performs in the
                // library's place is the picture's OWN orientation at the pinch's scale. A bare
                // `[z, 0, 0, z]` would read [1, 0, 0, 1] here, having thrown the stored quarter
                // turn and mirror away; dropping the frame whole leaves the scale at FIT.
                expect(stageOrientation()).toEqual([0, 1, 1, 0]);
                expect(stageScale()).toBeCloseTo(FIT * 1.2, 10);
                // A zoom changes no fraction, and the box is laid on the frame that replaces it.
                expect(rectsOf(wrapper)).toEqual(before);
            });

            it('leaves the library to fit the picture before the set is on the stage', async () => {
                await open({ variants: framedVariants() });

                const applied = pictureTransform([FIT, 0, 0, FIT, 0, 0]);

                // There is no frame and no rectangle to bracket yet, so the fitting the library
                // does on its own `load` goes through untouched.
                expect(applied).toBe(true);
                expect(mockImage.$setTransform).not.toHaveBeenCalled();
            });
        });

        it('leaves the image alone until there is a frame to track the turn against', async () => {
            const wrapper = await open({ variants: storedTransformVariants() });

            await click('crop-rotate-right');
            await click('crop-flip');

            // Turning the picture now would not be tracked: `rotate` would say 0 while the
            // picture is at 90, and the restore would add the stored turn on top of it.
            expect(mockImage.$rotate).not.toHaveBeenCalled();
            expect(mockImage.$scale).not.toHaveBeenCalled();

            await load();

            // The restore is the only thing that has touched the image, and the set agrees.
            expect(mockImage.$rotate.mock.calls).toEqual([['180deg']]);
            expect(mockImage.$scale.mock.calls).toEqual([[-1, 1]]);
            expect(strip(wrapper).props('rotate')).toBe(180);
            expect(strip(wrapper).props('frameAspect')).toBe(FRAME_ASPECT);
        });

        it('drops the frame and the rectangles when a new source arrives', async () => {
            const wrapper = await openLoaded({ variants: storedTransformVariants() });
            expect(strip(wrapper).props('rotate')).toBe(180);

            await wrapper.setProps({ src: 'blob:another' });
            await flushPromises();

            // Nothing known about the old picture may describe the new one, not for the tick
            // between the source and its load either.
            expect(strip(wrapper).exists()).toBe(false);
            expect(byId('crop-ratio-row')).toBeNull();

            await load();

            expect(strip(wrapper).exists()).toBe(true);
            expect(strip(wrapper).props('rotate')).toBe(180);
            // Once per picture, and not twice on top of each other.
            expect(mockImage.$rotate.mock.calls).toEqual([['180deg'], ['180deg']]);
        });

        it('resets only the open variant, keeps its ratio and marks it auto', async () => {
            const wrapper = await openLoaded({ variants: framedVariants() });

            await click('crop-reset');

            expect(selectionsOf(wrapper).detail).toEqual({
                ratio: 'standard',
                rect: centredRect(4 / 3, FRAME_ASPECT),
                rotate: 0,
                flip: false,
                auto: true,
            });
            expect(rectsOf(wrapper).hero).toEqual(HERO_RECT);
            expect(rectsOf(wrapper).badge).toEqual(BADGE_RECT);
            // Neither the image's transform nor the cropper itself is touched.
            expect(mockImage.$rotate).not.toHaveBeenCalled();
            expect(mockImage.$scale).not.toHaveBeenCalled();
            expect(CropperMock).toHaveBeenCalledTimes(1);
        });

        it('restores nothing before the image has loaded', async () => {
            const wrapper = await open({ variants: framedVariants() });

            expect(strip(wrapper).exists()).toBe(false);
            expect(byId('crop-ratio-row')).toBeNull();
            expect(document.querySelectorAll('[role="tab"]')).toHaveLength(0);
            expect(mockSelection.$change).not.toHaveBeenCalled();

            await load();

            expect(strip(wrapper).exists()).toBe(true);
            for (const rect of Object.values(rectsOf(wrapper))) {
                for (const edge of Object.values(rect)) expect(Number.isFinite(edge)).toBe(true);
            }
            for (const edge of lastChange()) expect(Number.isFinite(edge)).toBe(true);
        });

        /**
         * Hands back one resolver per `$ready` call the component makes, so a test can hold the
         * library's layout open across the stage image's own `load` and let it go afterwards —
         * and can let an earlier picture's wait go after a later one has replaced it.
         */
        function heldLayouts(): (() => void)[] {
            const settles: (() => void)[] = [];
            mockImage.$ready = vi.fn(
                () =>
                    new Promise<void>((resolve) => {
                        settles.push(() => resolve());
                    }),
            );
            return settles;
        }

        it('lays the first rectangle on the frame the cropper settled on, not on the unfitted one', async () => {
            // cropperjs sizes and centres its own copy of the picture when THAT one is handled,
            // and for a source already in hand (a `data:` URI) the stage's `<img>` fires `load`
            // first — so across that handler the transform still reports the unfitted scale of 1.
            // Hold the layout open over it at 1, move the scale to the settled 0.25, let go.
            const settles = heldLayouts();
            mockImage.$getTransform = vi.fn(() => [1, 0, 0, 1, 0, 0]);
            const wrapper = await open({ variants: framedVariants() });

            fireLoad();
            await flushPromises();

            // Nothing is laid on a frame that is still being fitted, and the set paints nothing
            // while the wait is on.
            expect(mockSelection.$change).not.toHaveBeenCalled();
            expect(strip(wrapper).exists()).toBe(false);

            mockImage.$getTransform = vi.fn(() => [0.25, 0, 0, 0.25, 0, 0]);
            settles[0]!();
            await flushPromises();

            // The unfitted frame would have been the natural 1600 x 1000 at the same corner, so
            // the box would read [160, 170, 1000, 750]: the right shape in the wrong place.
            expect(lastChange()).toEqual([
                FRAME.x + DETAIL_RECT.x * FRAME.width,
                FRAME.y + DETAIL_RECT.y * FRAME.height,
                DETAIL_RECT.width * FRAME.width,
                DETAIL_RECT.height * FRAME.height,
            ]);
            expect(strip(wrapper).exists()).toBe(true);
            expect(rectsOf(wrapper).detail).toEqual(DETAIL_RECT);
        });

        it("reserves the strip's column before the picture loads, so the stage keeps one width", async () => {
            const wrapper = await open({ variants: framedVariants() });
            // The column is there and empty: the stage is already as wide as it will ever be.
            const column = need('crop-variant-column');
            expect(byId('crop-variant-strip')).toBeNull();

            await load();

            // The same box, now with the strip in it. The stage is therefore never re-sized
            // under a cropper that has already fitted a picture to it, which is what keeps the
            // frame a rectangle was converted against the frame it is laid on.
            expect(need('crop-variant-column')).toBe(column);
            expect(need('crop-variant-strip').parentElement).toBe(column);
            expect(strip(wrapper).exists()).toBe(true);
        });

        it('reserves no such column for a dialog that was given no variants', async () => {
            await openLoaded();

            expect(byId('crop-variant-column')).toBeNull();
            expect(byId('crop-variant-strip')).toBeNull();
        });

        it('drops a layout that belongs to a picture the dialog has already replaced', async () => {
            const settles = heldLayouts();
            const wrapper = await open({ variants: storedTransformVariants() });
            fireLoad();
            await flushPromises();

            await wrapper.setProps({ src: 'blob:another' });
            await flushPromises();
            // The first picture's wait comes back now, to a stage that is on another picture.
            settles[0]!();
            await flushPromises();

            expect(strip(wrapper).exists()).toBe(false);
            expect(mockSelection.$change).not.toHaveBeenCalled();
            expect(mockImage.$rotate).not.toHaveBeenCalled();

            // And it has not spent the new picture's restore either: that one still happens,
            // once, when its own two signals are both in.
            fireLoad();
            await flushPromises();
            settles[1]!();
            await flushPromises();

            expect(strip(wrapper).exists()).toBe(true);
            expect(mockImage.$rotate.mock.calls).toEqual([['180deg']]);
            expect(rectsOf(wrapper).hero).toEqual(HERO_RECT);
        });

        /**
         * Reset before the picture is on the stage is the single-crop branch: there is nothing to
         * re-frame yet, so it tears the cropper down and builds another over the same `<img>`.
         * That starts a second wait for a layout while the first is still outstanding, and the
         * first one's picture goes on loading — `destroy()` only takes the canvas out of the
         * document. Both waits therefore come back, and if the generation did not move with the
         * cropper they both come back as current: two restores, the stored turn applied twice,
         * and `rotate` reporting half of what the picture is at.
         */
        it('restores once when Reset is pressed inside the load window', async () => {
            const settles = heldLayouts();
            const wrapper = await open({ variants: turnedVariants(90, false) });
            fireLoad();
            await flushPromises();

            await click('crop-reset');

            expect(CropperMock).toHaveBeenCalledTimes(2);

            // The first cropper's wait comes back to a stage that has been rebuilt, then the
            // second one's comes back to its own.
            settles[0]!();
            await flushPromises();
            settles[1]!();
            await flushPromises();

            expect(mockImage.$rotate.mock.calls).toEqual([['90deg']]);
            expect(stageOrientation()).toEqual([0, 1, -1, 0]);
            expect(strip(wrapper).props('rotate')).toBe(90);
            expect(strip(wrapper).props('frameAspect')).toBe(TURNED_ASPECT);
        });

        it('falls back to the first variant when the list is replaced by a shorter one', async () => {
            const wrapper = await openLoaded({ variants: plainVariants() });
            await clickAt('[role="tab"]', 2);
            expect(strip(wrapper).props('current')).toBe('badge');

            await wrapper.setProps({ variants: plainVariants().slice(0, 2) });
            await flushPromises();

            expect(strip(wrapper).props('current')).toBe('detail');
            expect(Object.keys(selectionsOf(wrapper))).toEqual(['detail', 'hero']);
            expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
            for (const edge of lastChange()) expect(Number.isFinite(edge)).toBe(true);
        });

        it('puts the image back the way it was stored', async () => {
            const wrapper = await openLoaded({ variants: storedTransformVariants() });

            expect(mockImage.$rotate.mock.calls).toEqual([['180deg']]);
            expect(mockImage.$scale.mock.calls).toEqual([[-1, 1]]);
            expect(strip(wrapper).props('rotate')).toBe(180);
            expect(strip(wrapper).props('flip')).toBe(true);
            expect(strip(wrapper).props('frameAspect')).toBe(FRAME_ASPECT);
            // Normalised across the set, the variant that carried none included.
            for (const selection of Object.values(selectionsOf(wrapper))) {
                expect(selection.rotate).toBe(180);
                expect(selection.flip).toBe(true);
            }

            // And not again: a new list while the dialog is open re-reads the variants, and
            // putting the turn back a second time would compound it on the picture — 180 on top
            // of 180 is none at all.
            await wrapper.setProps({ variants: storedTransformVariants() });
            await flushPromises();

            expect(mockImage.$rotate).toHaveBeenCalledTimes(1);
            expect(mockImage.$scale).toHaveBeenCalledTimes(1);
            expect(strip(wrapper).props('rotate')).toBe(180);
        });

        it('warns once about a duplicate variant name and keeps the later one', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const [detail, hero] = plainVariants() as [CropVariant, CropVariant];
            const wrapper = await openLoaded({
                variants: [detail, hero, { ...detail, label: 'Detail again', ratios: [SQUARE] }],
            });

            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn.mock.calls[0]![0]).toContain('detail');
            expect(Object.keys(selectionsOf(wrapper))).toEqual(['detail', 'hero']);
            expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
            // The later definition wins, in the first one's place.
            expect(selectionsOf(wrapper).detail!.ratio).toBe('square');
            expect(rectsOf(wrapper).detail).toEqual(centredRect(1, FRAME_ASPECT));
            expect(document.querySelector('[role="tab"]')!.getAttribute('aria-label')).toContain(
                'Detail again',
            );

            // Once per list, not once per reading of it: the variants are read again on every
            // reopen, and the same array is not news a second time.
            await wrapper.setProps({ open: false });
            await wrapper.setProps({ open: true });
            await flushPromises();
            await load();

            expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
            expect(warn).toHaveBeenCalledTimes(1);
            warn.mockRestore();
        });

        it('says a variant that allows no ratio is free, and frames the whole image', async () => {
            const wrapper = await openLoaded({
                variants: [{ name: 'any', label: 'Any', ratios: [] }],
            });

            // The row stays, and says which constraint is in force. It used to be left out for
            // this variant alone, so opening it moved the dialog and the footer under it;
            // restoring the `ratios.length > 0` guard makes this element null again.
            expect(byId('crop-ratio-row')).not.toBeNull();
            expect(byId('crop-ratio-chip')?.textContent?.trim()).toBe('Free');
            expect(byId('crop-ratio-row')?.querySelector('[role="radiogroup"]')).toBeNull();
            expect(selectionsOf(wrapper).any).toEqual({
                ratio: '',
                rect: { x: 0, y: 0, width: 1, height: 1 },
                rotate: 0,
                flip: false,
                auto: true,
            });
            // A free box drags freely: the library gates on a positive number, so what matters
            // is that the ratio it is given is not one.
            expect(mockSelection.aspectRatio > 0).toBe(false);
            expect(lastChange()).toEqual([FRAME.x, FRAME.y, FRAME.width, FRAME.height]);
        });

        it('treats an empty variants list as no variants at all', async () => {
            const wrapper = await openLoaded({ variants: [] });

            expect(strip(wrapper).exists()).toBe(false);
            expect(byId('crop-ratio-row')).toBeNull();
            expect(need('crop-stage').hasAttribute('role')).toBe(false);
            expect(need('crop-stage').hasAttribute('id')).toBe(false);
            expect(mockSelection.$change).not.toHaveBeenCalled();

            // Reset keeps today's meaning: the cropper is torn down and built again.
            await click('crop-reset');

            expect(CropperMock).toHaveBeenCalledTimes(2);
        });
    });

    // The whole set, exported. Four variants, so the order the files come back in is not an
    // order three of anything could fall into by accident, and the open variant is not the last.
    describe('applying the whole set', () => {
        /**
         * Four rectangles, each already exact at its variant's ratio against frame aspect 1.6,
         * so what the assertions read back is the stored box and not a re-fit of it.
         */
        const SET_RECTS = {
            listing: { x: 0.075, y: 0.15, width: 0.625, height: 0.75 },
            detail: { x: 0.1, y: 0.25, width: 0.46875, height: 0.5 },
            hero: { x: 0.2, y: 0.1, width: 0.5, height: 0.45 },
            square: { x: 0.3, y: 0, width: 0.625, height: 1 },
        } satisfies Record<string, CropRect>;

        /**
         * Four variants in an order that is neither the alphabet's (detail, hero, listing,
         * square) nor their ratios', so the export's order can only come from the list as it
         * was given. The turn and the mirror are stored on the first variant alone and
         * normalised onto the set, which is what every result then carries.
         */
        function orderedVariants(): CropVariant[] {
            return [
                {
                    name: 'listing',
                    label: 'Listing',
                    ratios: [STANDARD, CLASSIC],
                    selection: stored('standard', SET_RECTS.listing, { rotate: 180, flip: true }),
                },
                {
                    name: 'detail',
                    label: 'Detail',
                    ratios: [CLASSIC],
                    selection: stored('classic', SET_RECTS.detail),
                },
                {
                    name: 'hero',
                    label: 'Hero',
                    ratios: [WIDE],
                    selection: stored('wide', SET_RECTS.hero),
                },
                {
                    name: 'square',
                    label: 'Square',
                    ratios: [SQUARE],
                    selection: stored('square', SET_RECTS.square),
                },
            ];
        }

        /** The box a rectangle becomes on the cropper, in the canvas pixels `$change` takes. */
        const boxOf = (rect: CropRect): number[] => [
            FRAME.x + rect.x * FRAME.width,
            FRAME.y + rect.y * FRAME.height,
            rect.width * FRAME.width,
            rect.height * FRAME.height,
        ];

        /**
         * Mounts a loaded dialog, hands it to `read`, and takes it down again: two variant
         * lists in one case would otherwise stand in the document at the same time, where
         * every `data-testid` query finds the first dialog's element.
         */
        async function withDialog<T>(
            props: Record<string, unknown>,
            read: (wrapper: VueWrapper) => T | Promise<T>,
        ): Promise<T> {
            const wrapper = await openLoaded(props);
            try {
                return await read(wrapper);
            } finally {
                mounted.splice(mounted.indexOf(wrapper), 1);
                wrapper.unmount();
                document.body.innerHTML = '';
            }
        }

        /** The arguments of the single `apply` a press of the button emits. */
        function applyArgs(props: Record<string, unknown>): Promise<unknown[]> {
            return withDialog(props, async (wrapper) => {
                await click('crop-apply');
                const emitted = wrapper.emitted('apply')!;
                expect(emitted).toHaveLength(1);
                return emitted[0]!;
            });
        }

        function cropsOf(wrapper: VueWrapper): CropResult[] {
            const [, crops] = wrapper.emitted('apply')![0] as [File, CropResult[]];
            return crops;
        }

        /**
         * The footer's variant line as a reader sees it — the two statements and the join
         * between them, which neither statement can see on its own — then each statement, and
         * the wording on the apply button. Runs of whitespace are collapsed, which cannot
         * invent a separator that is missing.
         */
        const footer = () => ({
            line: byId('crop-variants-line')?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
            status: byId('crop-variants-status')?.textContent?.trim() ?? null,
            pending: byId('crop-variants-pending')?.textContent?.trim() ?? null,
            apply: need('crop-apply').textContent?.trim(),
        });

        const status = (set: number, total: number): string =>
            formatLabel(DEFAULT_UI_LABELS.cropVariantsStatus, { set, total });

        const applyAll = (count: number): string =>
            formatLabel(DEFAULT_UI_LABELS.cropApplyAll, { count });

        it('emits one result per variant, in the order they were given', async () => {
            const [, crops] = (await applyArgs({ variants: orderedVariants() })) as [
                File,
                CropResult[],
            ];

            // The whole public format, per variant: the name, the file named after it, the
            // ratio, the rectangle, the turn and the mirror the set shares, and the auto flag.
            expect(crops.map((crop) => ({ ...crop, file: crop.file.name }))).toEqual([
                {
                    name: 'listing',
                    file: 'cropped-listing.jpg',
                    ratio: 'standard',
                    rect: SET_RECTS.listing,
                    rotate: 180,
                    flip: true,
                    auto: false,
                },
                {
                    name: 'detail',
                    file: 'cropped-detail.jpg',
                    ratio: 'classic',
                    rect: SET_RECTS.detail,
                    rotate: 180,
                    flip: true,
                    auto: false,
                },
                {
                    name: 'hero',
                    file: 'cropped-hero.jpg',
                    ratio: 'wide',
                    rect: SET_RECTS.hero,
                    rotate: 180,
                    flip: true,
                    auto: false,
                },
                {
                    name: 'square',
                    file: 'cropped-square.jpg',
                    ratio: 'square',
                    rect: SET_RECTS.square,
                    rotate: 180,
                    flip: true,
                    auto: false,
                },
            ]);
            for (const crop of crops) expect(crop.file).toBeInstanceOf(File);
            // One export per variant, through the one path there is.
            expect(mockSelection.$toCanvas).toHaveBeenCalledTimes(4);
        });

        it("emits the first variant's file as the first argument", async () => {
            const [file, crops] = (await applyArgs({ variants: orderedVariants() })) as [
                File,
                CropResult[],
            ];

            // The first variant is the primary one, and it is that File itself, not a second
            // export of the same rectangle.
            expect(file.name).toBe('cropped-listing.jpg');
            expect(file.type).toBe('image/jpeg');
            expect(file).toBe(crops[0]!.file);

            // The extension follows the output type, exactly as the single crop's name does.
            const [png] = (await applyArgs({
                variants: orderedVariants(),
                outputType: 'image/png',
            })) as [File];
            expect(png.name).toBe('cropped-listing.png');
            expect(png.type).toBe('image/png');
        });

        it('emits a single argument when there are no variants', async () => {
            // The pin for the caller who passes none: not a second argument that is undefined,
            // no second argument at all. An empty list is that same caller.
            expect(await applyArgs({})).toHaveLength(1);
            expect(await applyArgs({ variants: [] })).toHaveLength(1);

            const [file] = (await applyArgs({})) as [File];
            expect(file.name).toBe('cropped.jpg');
        });

        it('counts the set variants in the status line and names the ones that are not', async () => {
            const [listing, detail, hero, square] = orderedVariants() as [
                CropVariant,
                CropVariant,
                CropVariant,
                CropVariant,
            ];
            // Two of the four have never been framed, so they keep the auto flag the restore
            // gives a variant that carries no selection.
            const half = [
                listing,
                { ...detail, selection: undefined },
                hero,
                { ...square, selection: undefined },
            ];

            const pending = formatLabel(DEFAULT_UI_LABELS.cropVariantsPending, {
                names: 'Detail, Square',
            });

            expect(await withDialog({ variants: half }, footer)).toEqual({
                // The whole line, so the join between the two statements is pinned: they are
                // separate elements, and a template newline between them is not a space.
                line: `${status(2, 4)} ${pending}`,
                status: status(2, 4),
                pending,
                apply: applyAll(4),
            });

            // And nobody is named when every variant carries a box somebody chose.
            expect(await withDialog({ variants: orderedVariants() }, footer)).toEqual({
                line: status(4, 4),
                status: status(4, 4),
                pending: null,
                apply: applyAll(4),
            });
        });

        it('shows the plain apply wording when there is exactly one variant', async () => {
            // One variant is a plain apply: `cropApplyAll` is for a set.
            expect(await withDialog({ variants: [orderedVariants()[2]!] }, footer)).toEqual({
                line: status(1, 1),
                status: status(1, 1),
                pending: null,
                apply: DEFAULT_UI_LABELS.cropApply,
            });

            // And the footer says nothing about variants at all to the caller who has none.
            expect(await withDialog({}, footer)).toEqual({
                line: null,
                status: null,
                pending: null,
                apply: DEFAULT_UI_LABELS.cropApply,
            });
        });

        /**
         * The footer's variant wording follows `variantsReady`, the flag the export itself
         * gates on, rather than merely having variants: before the picture has loaded there are
         * no rectangles, so there is nothing to count, and a press exports the one crop the
         * cropper frames. Wording and behaviour cannot disagree, and this is the case that says
         * so — every other footer case mounts through a loaded picture.
         */
        it('says nothing of the set, and exports the single crop, before the picture loads', async () => {
            const wrapper = await open({ variants: orderedVariants() });

            expect(footer()).toEqual({
                line: null,
                status: null,
                pending: null,
                apply: DEFAULT_UI_LABELS.cropApply,
            });

            await click('crop-apply');

            const args = wrapper.emitted('apply')![0]!;
            expect(args).toHaveLength(1);
            expect((args[0] as File).name).toBe('cropped.jpg');
        });

        it('lays every variant on the cropper in turn and leaves the open one on it', async () => {
            const wrapper = await openLoaded({ variants: orderedVariants() });
            // The load has already laid the open variant on the cropper once.
            const laid = mockSelection.$change.mock.calls.length;

            await click('crop-apply');

            expect(mockSelection.$change.mock.calls.slice(laid)).toEqual([
                boxOf(SET_RECTS.listing),
                boxOf(SET_RECTS.detail),
                boxOf(SET_RECTS.hero),
                boxOf(SET_RECTS.square),
                // The variant the strip says is open is what the stage frames afterwards.
                boxOf(SET_RECTS.listing),
            ]);
            expect(mockSelection.aspectRatio).toBe(4 / 3);
            expect(strip(wrapper).props('current')).toBe('listing');
        });

        it('exports the box the person last dragged, not the one that was stored', async () => {
            const [listing, ...rest] = orderedVariants() as [CropVariant, ...CropVariant[]];
            const wrapper = await openLoaded({
                variants: [
                    {
                        ...listing,
                        selection: stored('standard', SET_RECTS.listing, {
                            rotate: 180,
                            flip: true,
                            auto: true,
                        }),
                    },
                    ...rest,
                ],
            });
            // A drag of the open variant's box: 200 x 150 at (40, 25) inside the frame.
            mockSelection.x = FRAME.x + 40;
            mockSelection.y = FRAME.y + 25;
            mockSelection.width = 200;
            mockSelection.height = 150;

            await click('crop-apply');

            // Apply straight after a drag exports what the person is looking at, and a
            // rectangle somebody moved is no longer a computed one.
            expect(cropsOf(wrapper)[0]).toMatchObject({
                name: 'listing',
                rect: { x: 0.1, y: 0.1, width: 0.5, height: 0.6 },
                auto: false,
            });
        });

        /** The last box the dialog laid on the cropper, which is what the stage frames. */
        const framedAfter = (laid: number): number[] | undefined =>
            mockSelection.$change.mock.calls.slice(laid).at(-1) as number[] | undefined;

        it('puts the open variant back on the cropper when an export fails mid-loop', async () => {
            // A cross-origin picture taints the canvas, and `toBlob` then raises a
            // SecurityError that surfaces as a rejection — on the second variant here.
            let exports = 0;
            mockSelection.$toCanvas = vi.fn(() => {
                exports += 1;
                return exports === 2
                    ? Promise.reject(new Error('tainted canvas'))
                    : Promise.resolve(fakeCanvas);
            });
            // The rejection is not swallowed: it reaches the application's error handler, and
            // catching it here is also what keeps it from being reported as an unhandled one.
            const reported: unknown[] = [];
            const wrapper = await open(
                { variants: orderedVariants() },
                { global: { config: { errorHandler: (error: unknown) => reported.push(error) } } },
            );
            await load();
            const laid = mockSelection.$change.mock.calls.length;

            await click('crop-apply');

            // The stage is left framing the variant the strip says is open, at its ratio. An
            // unwinding loop would leave another variant's box there — and `written` with it,
            // so the next read-back would write that box into the open variant's selection.
            expect(framedAfter(laid)).toEqual(boxOf(SET_RECTS.listing));
            expect(mockSelection.aspectRatio).toBe(4 / 3);
            expect(strip(wrapper).props('current')).toBe('listing');
            // Nothing half-exported is handed over, and the dialog stays usable.
            expect(wrapper.emitted('apply')).toBeUndefined();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
            expect(reported).toEqual([new Error('tainted canvas')]);
        });

        it('emits nothing when one variant yields no file', async () => {
            // The first variant's canvas yields no blob, which is what a crop smaller than a
            // pixel used to do. A set with a hole in it is not a shorter set: the consumer
            // would store it as authoritative, and a missing first variant would quietly
            // promote the second to primary.
            mockSelection.$toCanvas = vi
                .fn()
                .mockResolvedValue({ toBlob: (cb: (blob: Blob | null) => void) => cb(null) });
            const wrapper = await openLoaded({ variants: orderedVariants() });
            const laid = mockSelection.$change.mock.calls.length;

            await click('crop-apply');

            expect(wrapper.emitted('apply')).toBeUndefined();
            // A failed export is a failed apply: the rest of the set is not exported either.
            expect(mockSelection.$toCanvas).toHaveBeenCalledTimes(1);
            expect(framedAfter(laid)).toEqual(boxOf(SET_RECTS.listing));
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });
    });

    // ADR 0013: every glyph sits behind a named slot, with the inline SVG as its default.
    describe('icons', () => {
        const SLOTS = [
            ['zoom-in-icon', 'crop-zoom-in'],
            ['zoom-out-icon', 'crop-zoom-out'],
            ['rotate-left-icon', 'crop-rotate-left'],
            ['rotate-right-icon', 'crop-rotate-right'],
            ['flip-icon', 'crop-flip'],
            ['reset-icon', 'crop-reset'],
            ['close-icon', 'dialog-close'],
        ] as const;

        it.each(SLOTS)('draws a default glyph for %s', async (_slot, id) => {
            await open();

            expect(need(id).querySelector('svg')).not.toBeNull();
        });

        it.each(SLOTS)('lets the %s slot replace the glyph', async (slot, id) => {
            await open({}, { slots: { [slot]: '<i data-testid="custom-glyph">g</i>' } });

            expect(need(id).querySelector('[data-testid="custom-glyph"]')).not.toBeNull();
            expect(need(id).querySelector('svg')).toBeNull();
        });

        async function failToLoad(): Promise<void> {
            document.querySelector('img')!.dispatchEvent(new Event('error'));
            await flushPromises();
        }

        it('draws a default glyph for the load error', async () => {
            await open({ src: 'blob:gone' });
            await failToLoad();

            expect(need('crop-load-error').querySelector('svg')).not.toBeNull();
        });

        it('lets the load-error-icon slot replace the load error glyph', async () => {
            await open(
                { src: 'blob:gone' },
                { slots: { 'load-error-icon': '<i data-testid="custom-glyph">g</i>' } },
            );
            await failToLoad();

            const alert = need('crop-load-error');
            expect(alert.querySelector('[data-testid="custom-glyph"]')).not.toBeNull();
            expect(alert.querySelector('svg')).toBeNull();
        });

        it('hides every default glyph from the accessibility tree', async () => {
            await open();

            for (const [, id] of SLOTS) {
                expect(need(id).querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
            }
        });
    });

    // The colour rule: a role for everything that carries structure, and one fixed swatch, the
    // stage, which says why it is one.
    describe('colour', () => {
        const FIXED =
            /^(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d+)?)$/;

        /** The fixed-palette utilities a class list carries, variants and alpha peeled off. */
        function fixedIn(element: Element): string[] {
            return [...element.classList].filter((cls) => {
                const name = cls
                    .split(':')
                    .pop()!
                    .replace(/\/[\w.]+$/, '');
                const parts = name.split('-');
                return parts.length > 1 && FIXED.test(parts.slice(1).join('-'));
            });
        }

        it('names a fixed-palette utility only inside the stage', async () => {
            await open({ src: 'blob:gone' });
            document.querySelector('img')!.dispatchEvent(new Event('error'));
            await flushPromises();
            const panel = document.querySelector('[role="dialog"]')!;
            const stage = need('crop-stage');

            const outside = [panel, ...panel.querySelectorAll('*')]
                .filter((element) => !stage.contains(element))
                .flatMap((element) => fixedIn(element));

            // Positive guard: the walk does see the stage's own swatch, so an empty list
            // outside it means something.
            expect(fixedIn(stage)).toContain('bg-gray-950');
            expect(outside).toEqual([]);
        });

        it('keeps the stage the only fixed-palette site once the variants are shown', async () => {
            const wrapper = await openLoaded({ variants: plainVariants() });
            const panel = document.querySelector('[role="dialog"]')!;
            const stage = need('crop-stage');

            const outside = [panel, ...panel.querySelectorAll('*')]
                .filter((element) => !stage.contains(element))
                .flatMap((element) => fixedIn(element));

            // Positive guard: the walk really does reach the strip and the ratio row.
            expect(strip(wrapper).exists()).toBe(true);
            expect(panel.contains(need('crop-variant-strip'))).toBe(true);
            expect(panel.contains(need('crop-ratio-row'))).toBe(true);
            expect(fixedIn(stage)).toContain('bg-gray-950');
            expect(outside).toEqual([]);
        });

        it('draws the toolbar band and its separators from the muted and border roles', async () => {
            await open();
            const band = need('crop-toolbar');

            expect(band.classList.contains('bg-muted')).toBe(true);
            expect(band.classList.contains('border-border')).toBe(true);
            const separators = band.querySelectorAll('[role="separator"]');
            expect(separators).toHaveLength(3);
            for (const separator of separators) {
                expect(separator.classList.contains('bg-border')).toBe(true);
            }
        });

        it('builds the toolbar from the package button, in its ghost variant', async () => {
            await open();

            for (const id of [
                'crop-zoom-in',
                'crop-zoom-out',
                'crop-rotate-left',
                'crop-rotate-right',
                'crop-flip',
                'crop-reset',
            ]) {
                expect(need(id).getAttribute('data-slot')).toBe('button');
                expect(need(id).getAttribute('data-variant')).toBe('ghost');
            }
        });

        it('builds the dialog from the package dialog, so its panel is the popover role', async () => {
            await open();

            expect(
                document.querySelector('[role="dialog"]')!.classList.contains('bg-popover'),
            ).toBe(true);
        });
    });

    // Stage 3: a pixel rectangle instead of a file, toolbars with groups left out, and a ratio
    // written as w:h. Without the new props everything is as it was.
    describe('a rectangle for the server', () => {
        // The double has no `scalable` or `rotatable` of its own until the dialog writes one.
        beforeEach(() => {
            delete (mockImage as unknown as { scalable?: boolean }).scalable;
            delete (mockImage as unknown as { rotatable?: boolean }).rotatable;
        });

        const flags = () => mockImage as unknown as { scalable?: boolean; rotatable?: boolean };

        const separators = (): number =>
            need('crop-toolbar').querySelectorAll('[role="separator"]').length;
        const tools = (): string[] =>
            [...need('crop-toolbar').querySelectorAll('[data-testid]')].map((el) =>
                el.getAttribute('data-testid')!,
            );

        /** The selection box on the stage: a quarter in from the left, a fifth down, half each. */
        function placeBox(): void {
            Object.assign(mockSelection, { x: 140, y: 70, width: 200, height: 125 });
        }

        it('applies a file as before without output', async () => {
            const wrapper = await openLoaded();
            await click('crop-apply');
            expect(wrapper.emitted('apply')![0]![0]).toBeInstanceOf(File);
            expect(wrapper.emitted('apply-rect')).toBeUndefined();
            expect(tools()).toEqual([
                'crop-zoom-in',
                'crop-zoom-out',
                'crop-rotate-left',
                'crop-rotate-right',
                'crop-flip',
                'crop-reset',
            ]);
            expect(separators()).toBe(3);
        });

        it('emits a pixel rectangle and renders no file with output rect', async () => {
            const wrapper = await openLoaded({ output: 'rect' });
            placeBox();
            await click('crop-apply');

            expect(mockSelection.$toCanvas).not.toHaveBeenCalled();
            expect(wrapper.emitted('apply')).toBeUndefined();
            const [rect, rects] = wrapper.emitted('apply-rect')![0] as [CropPixelRect, unknown];
            // 0.25, 0.2, 0.5 x 0.5 of a 1600 x 1000 original.
            expect(rect).toEqual({
                x: 400,
                y: 200,
                width: 800,
                height: 500,
                naturalWidth: 1600,
                naturalHeight: 1000,
                rotate: 0,
                flip: false,
            });
            expect(rects).toBeUndefined();
            expect(need('crop-apply').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropApply);
        });

        it('reports the turn and the mirror with the rectangle, in the original grid', async () => {
            const wrapper = await openLoaded({ output: 'rect' });
            await click('crop-rotate-right');
            await click('crop-flip');
            // The turned frame is 250 x 400 at the fit: its left half, top quarter.
            Object.assign(mockSelection, { x: 40, y: 20, width: 125, height: 100 });
            await click('crop-apply');

            const [rect] = wrapper.emitted('apply-rect')![0] as [CropPixelRect];
            // Mirrored back: the right half of the turned frame, x 0.5-1, y 0-0.25; turned back
            // (u, v) = (Y, 1 - X): u 0-0.25 of 1600, v 0-0.5 of 1000.
            expect(rect).toEqual({
                x: 0,
                y: 0,
                width: 400,
                height: 500,
                naturalWidth: 1600,
                naturalHeight: 1000,
                rotate: 90,
                flip: true,
            });
        });

        it('emits one pixel rectangle per variant', async () => {
            const wrapper = await openLoaded({ output: 'rect', variants: framedVariants() });
            await click('crop-apply');

            expect(mockSelection.$toCanvas).not.toHaveBeenCalled();
            expect(wrapper.emitted('apply')).toBeUndefined();
            const [rect, rects] = wrapper.emitted('apply-rect')![0] as [
                CropPixelRect,
                CropPixelVariant[],
            ];
            const pixels = (x: number, y: number, width: number, height: number) => ({
                x,
                y,
                width,
                height,
                naturalWidth: 1600,
                naturalHeight: 1000,
                rotate: 0,
                flip: false,
            });
            expect(rects).toEqual([
                {
                    name: 'detail',
                    ratio: 'standard',
                    auto: false,
                    rect: pixels(120, 150, 1000, 750),
                },
                { name: 'hero', ratio: 'wide', auto: false, rect: pixels(320, 100, 800, 450) },
                { name: 'badge', ratio: 'square', auto: false, rect: pixels(480, 0, 1000, 1000) },
            ]);
            expect(rect).toEqual(rects[0]!.rect);
        });

        it('emits nothing for a picture that failed to load', async () => {
            const wrapper = await open({ output: 'rect' });
            document.querySelector('img')!.dispatchEvent(new Event('error'));
            await flushPromises();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
            await click('crop-apply');
            expect(wrapper.emitted('apply-rect')).toBeUndefined();
        });

        it('hides the rotate buttons', async () => {
            await open({ rotatable: false });
            expect(tools()).toEqual(['crop-zoom-in', 'crop-zoom-out', 'crop-flip', 'crop-reset']);
            expect(separators()).toBe(2);
        });

        it('hides the flip button', async () => {
            await open({ flippable: false });
            expect(tools()).toEqual([
                'crop-zoom-in',
                'crop-zoom-out',
                'crop-rotate-left',
                'crop-rotate-right',
                'crop-reset',
            ]);
            expect(separators()).toBe(2);
        });

        it('hides the zoom buttons and turns off wheel zoom', async () => {
            await open({ zoomable: false });
            expect(tools()).toEqual([
                'crop-rotate-left',
                'crop-rotate-right',
                'crop-flip',
                'crop-reset',
            ]);
            expect(separators()).toBe(2);
            expect((mockImage as unknown as { scalable?: boolean }).scalable).toBe(false);
        });

        it('turns wheel zoom off again after Reset rebuilds the cropper', async () => {
            await open({ zoomable: false });
            (mockImage as unknown as { scalable?: boolean }).scalable = true;
            await click('crop-reset');
            expect((mockImage as unknown as { scalable?: boolean }).scalable).toBe(false);
        });

        it('draws no separator at the edge when groups are hidden', async () => {
            await open({ rotatable: false, flippable: false, zoomable: false });
            expect(tools()).toEqual(['crop-reset']);
            expect(separators()).toBe(0);
        });

        it('still restores a stored turn and mirror with the controls hidden', async () => {
            // The library's own `$scale` does nothing while the picture is not scalable, which
            // is what `zoomable` false sets; the mirror is a scale, so the dialog has to lift
            // that for its own moves.
            mockImage.$scale = vi.fn((x: number, y: number = x) => {
                if ((mockImage as unknown as { scalable?: boolean }).scalable === false) return;
                compose([x, 0, 0, y, 0, 0]);
            });
            const wrapper = await openLoaded({
                output: 'rect',
                rotatable: false,
                flippable: false,
                zoomable: false,
                variants: turnedVariants(90),
            });

            expect(mockImage.$rotate).toHaveBeenCalledWith('90deg');
            // S·R(90) maps (x, y) to (y, x).
            expect(stageOrientation()).toEqual([0, 1, 1, 0]);
            expect((mockImage as unknown as { scalable?: boolean }).scalable).toBe(false);
            await click('crop-apply');
            const [rect] = wrapper.emitted('apply-rect')![0] as [CropPixelRect];
            expect(rect).toMatchObject({ rotate: 90, flip: true });
        });

        it('turns the library twist off with output rect, so a pinch cannot turn the picture', async () => {
            await open({ output: 'rect' });
            expect(flags().rotatable).toBe(false);
        });

        it('leaves the library gestures as they were for a file', async () => {
            await open({ rotatable: false });
            expect(flags().rotatable).toBeUndefined();
            expect(flags().scalable).toBeUndefined();
        });

        it('turns the twist off again after Reset rebuilds the cropper', async () => {
            await open({ output: 'rect' });
            flags().rotatable = true;
            await click('crop-reset');
            expect(flags().rotatable).toBe(false);
        });

        it('still turns by a quarter with the twist off', async () => {
            // The library's own `$rotate` does nothing while the picture is not rotatable.
            mockImage.$rotate = vi.fn((angle: string) => {
                if (flags().rotatable === false) return;
                compose(rotateOperand(angle));
            });
            const wrapper = await openLoaded({ output: 'rect' });
            await click('crop-rotate-right');

            expect(stageOrientation()).toEqual([0, 1, -1, 0]);
            expect(flags().rotatable).toBe(false);
            await click('crop-apply');
            const [rect] = wrapper.emitted('apply-rect')![0] as [CropPixelRect];
            expect(rect.rotate).toBe(90);
        });

        it('keeps a locked square when the box overhangs a wide picture', async () => {
            const wrapper = await openLoaded({ output: 'rect', aspectRatio: '1:1' });
            // A square on the stage, taller than the 250px frame: it hangs over the top and the
            // bottom of the picture.
            Object.assign(mockSelection, { x: 90, y: 0, width: 300, height: 300 });
            await click('crop-apply');

            const [rect] = wrapper.emitted('apply-rect')![0] as [CropPixelRect];
            expect(rect).toMatchObject({ x: 300, y: 0, width: 1000, height: 1000 });
        });

        it('reports one rectangle for a double press of Apply', async () => {
            const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
            try {
                const wrapper = await openLoaded({ output: 'rect' });
                need('crop-apply').click();
                need('crop-apply').click();
                await flushPromises();
                expect(wrapper.emitted('apply-rect')).toHaveLength(1);
                now.mockReturnValue(1600);
                await click('crop-apply');
                expect(wrapper.emitted('apply-rect')).toHaveLength(2);
            } finally {
                now.mockRestore();
            }
        });

        it('keeps Apply disabled with output rect until the picture has loaded', async () => {
            await open({ output: 'rect' });
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
            await load();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });

        it('keeps Apply enabled before the load for a file, as before', async () => {
            await open();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });

        it('takes a ratio as 16:9', async () => {
            await open({ aspectRatio: '16:9' });
            expect(mockSelection.aspectRatio).toBeCloseTo(16 / 9);
        });

        it('follows a later ratio written as w:h', async () => {
            const wrapper = await open({ aspectRatio: '1:1' });
            await wrapper.setProps({ aspectRatio: ' 4 : 3 ' });
            expect(mockSelection.aspectRatio).toBeCloseTo(4 / 3);
        });

        it('crops freely and warns for an unreadable ratio', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            try {
                const wrapper = await open({ aspectRatio: 'wide' });
                expect(mockSelection.aspectRatio).toBe(0);
                expect(warn).toHaveBeenCalledTimes(1);
                expect(String(warn.mock.calls[0]![0])).toContain('wide');
                await wrapper.setProps({ title: 'Part photo' });
                expect(warn).toHaveBeenCalledTimes(1);
            } finally {
                warn.mockRestore();
            }
        });
    });

    // Stage 3d: finishing with the whole picture, when the ratio is free and there are no variants.
    describe('ImageCropDialog, use as is', () => {
        const footerButtons = (): HTMLElement[] => [
            ...need('crop-cancel').parentElement!.querySelectorAll<HTMLElement>('button'),
        ];
        const asIs = (): HTMLElement | undefined =>
            footerButtons().find((b) => b.textContent?.trim() === 'Use as is');
        const describedText = (el: HTMLElement): string =>
            (el.getAttribute('aria-describedby') ?? '')
                .split(' ')
                .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
                .join(' ');

        // The footer's markup without the prop is BASE's but for one `<!--v-if-->` between Cancel
        // and Apply, the comment an unrendered `v-if` leaves; it is not drawn and read by nothing.
        it('draws the footer it drew without the prop, beside the empty comment', async () => {
            await openLoaded();
            expect(need('crop-cancel').parentElement!.innerHTML).toMatchInlineSnapshot(`
              "<!-- The status stands left of the buttons through \`mr-auto\` in the footer's own
                               flex row, so it needs no wrapper and a narrow dialog still wraps it onto its
                               own line. Two spans rather than two paragraphs: one line, two statements.
                               Their separator is an INTERPOLATED space and not the newline above it: Vue's
                               condense mode drops a whitespace-only text node that holds a newline
                               altogether, so the two statements rendered as one word ("...setNot set: ...").
                               An interpolation is not whitespace to that pass, so it survives. The suite
                               reads the paragraph's own text, which is the only place that join is visible. --><!--v-if--><button data-v-cdad8139="" data-slot="button" data-variant="outline" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2" type="button" data-testid="crop-cancel">Cancel</button><!--v-if--><button data-v-cdad8139="" data-slot="button" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 bg-primary text-primary-foreground [a]:hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2" type="button" data-testid="crop-apply">Apply</button>"
            `);
        });

        it('offers Use as is between Cancel and Apply, described by its hint', async () => {
            await openLoaded({ allowOriginal: true });
            expect(footerButtons().map((b) => b.textContent?.trim())).toEqual([
                'Cancel',
                'Use as is',
                'Apply',
            ]);
            expect(describedText(asIs()!)).toBe(
                'Keeps the whole picture, without turning or mirroring it.',
            );
            expect(asIs()!.getAttribute('type')).toBe('button');
        });

        it('emits apply-original with no argument, and never apply', async () => {
            const wrapper = await openLoaded({ allowOriginal: true });
            asIs()!.click();
            await flushPromises();
            expect(wrapper.emitted('apply-original')).toEqual([[]]);
            expect(wrapper.emitted('apply')).toBeUndefined();
            expect(mockSelection.$toCanvas).not.toHaveBeenCalled();
        });

        it('drops a second press', async () => {
            const wrapper = await openLoaded({ allowOriginal: true });
            asIs()!.click();
            asIs()!.click();
            await flushPromises();
            expect(wrapper.emitted('apply-original')).toEqual([[]]);
        });

        it('emits the whole picture as the rectangle with output rect', async () => {
            const wrapper = await openLoaded({ allowOriginal: true, output: 'rect' });
            await click('crop-rotate-right');
            await click('crop-flip');
            asIs()!.click();
            await flushPromises();
            expect(wrapper.emitted('apply-rect')).toEqual([
                [
                    {
                        x: 0,
                        y: 0,
                        width: 1600,
                        height: 1000,
                        naturalWidth: 1600,
                        naturalHeight: 1000,
                        rotate: 0,
                        flip: false,
                    },
                ],
            ]);
            expect(wrapper.emitted('apply')).toBeUndefined();
            expect(wrapper.emitted('apply-original')).toBeUndefined();
        });

        it('shows its hint under the buttons while the picture is turned or mirrored', async () => {
            await openLoaded({ allowOriginal: true });
            const hint = (): HTMLElement =>
                document.getElementById(asIs()!.getAttribute('aria-describedby')!)!;
            expect(hint().className).toBe('sr-only');
            await click('crop-rotate-right');
            expect(hint().classList).not.toContain('sr-only');
            expect([...hint().classList]).toEqual(
                expect.arrayContaining(['text-muted-foreground', 'text-xs', 'basis-full']),
            );
            await click('crop-rotate-left');
            expect(hint().className).toBe('sr-only');
            await click('crop-flip');
            expect(hint().classList).not.toContain('sr-only');
            expect(describedText(asIs()!)).toBe(
                'Keeps the whole picture, without turning or mirroring it.',
            );
        });

        it('draws no Use as is with a fixed ratio or with variants', async () => {
            await openLoaded({ allowOriginal: true, aspectRatio: '1:1' });
            expect(asIs()).toBeUndefined();
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            document.body.innerHTML = '';
            await openLoaded({ allowOriginal: true, variants: framedVariants() });
            expect(asIs()).toBeUndefined();
        });

        it('takes its words from the labels prop', async () => {
            await openLoaded({
                allowOriginal: true,
                labels: { useOriginal: 'Keep it', useOriginalHint: 'The whole photo.' },
            });
            const button = footerButtons().find((b) => b.textContent?.trim() === 'Keep it')!;
            expect(describedText(button)).toBe('The whole photo.');
        });
    });
});

/**
 * Issue 188: the crop dialog opened from a button inside a container of the application's own
 * that closes on a `document` keydown and skips a cancelled key. The first Escape says `cancel`
 * and closes the crop dialog alone; the focus goes back to the button that opened it.
 */
describe('ImageCropDialog over a container that closes on a document Escape', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        document.body.innerHTML = '';
    });

    it('cancels and closes only the crop dialog, with the focus back on its opener', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const cancels: unknown[] = [];
        const host = defineComponent({
            data: () => ({ open: false }),
            render() {
                return [
                    h('button', {
                        type: 'button',
                        id: 'crop-opener',
                        onClick: () => (this.open = true),
                    }),
                    h(ImageCropDialog, {
                        open: this.open,
                        src: 'blob:fake-image',
                        onCancel: () => {
                            cancels.push(true);
                            this.open = false;
                        },
                    }),
                ];
            },
        });
        mounted.push(mount(host, { attachTo: document.body }));
        const opener = document.getElementById('crop-opener') as HTMLButtonElement;
        opener.focus();
        opener.click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        const focused = document.activeElement as HTMLElement;
        expect(document.querySelector('[role="dialog"]')?.contains(focused)).toBe(true);

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        focused.dispatchEvent(event);
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(cancels).toHaveLength(1);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(opener);
    });
});
