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
import { StrictMode, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { installDomShims } from '../../test/dom';
import { UiLabelsProvider } from '../../labels';
import { CropVariantStrip, type CropVariantStripProps } from './CropVariantStrip';
// The door, not `./ImageCropDialog`: a consumer mounts what the subpath exports.
import { ImageCropDialog } from './index';

installDomShims();

// Cropper.js drives real DOM and canvas interaction that jsdom cannot do, so the module's
// constructor is replaced and the suite asserts the reported File and the calls made on the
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
    // Its `style` is what the dialog sizes it through, in place of the Vue family's scoped rule.
    const mockCanvas = Object.assign(new EventTarget(), {
        background: false,
        style: {} as Record<string, string>,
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

// The strip is where the dialog's state becomes visible to this suite, as the Vue suite reads
// it through `findComponent(...).props()`. The real strip still renders: the spy only records
// the props it was last drawn with.
vi.mock('./CropVariantStrip', async (importOriginal) => {
    const real = await importOriginal<typeof import('./CropVariantStrip')>();
    return { ...real, CropVariantStrip: vi.fn(real.CropVariantStrip) };
});

const stripSpy = vi.mocked(CropVariantStrip);

/**
 * THE DOUBLE COMPOSES A REAL MATRIX, with the library's own multiply and the library's own order.
 * `$transform` post-multiplies the operand onto the matrix it already holds
 * (`$setTransform(multiplyMatrices(this.$matrix, [a, b, c, d, e, f]))`, `cropper.js:1871`), so the
 * newest operation is the one that acts first on a point and a mirror is therefore taken in the
 * picture's own, already turned frame. Assertions about which calls were made cannot tell `R·S`
 * from `S·R`, and nothing but a composed matrix can.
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
    let applied = false;
    act(() => {
        applied = applyMatrix(next);
    });
    return applied;
}

/**
 * A pinch as the canvas really delivers one: every frame of a gesture made by human fingers
 * carries some twist, and its zoom rides on the same matrix (`cropper.js:987`, `:1477`).
 */
function pinch(scale: number, degrees: number): boolean {
    const [cos = 1, sin = 0] = rotateOperand(`${degrees}deg`);
    const operand = [cos * scale, sin * scale, -sin * scale, cos * scale, 0, 0];
    return pictureTransform(multiplyMatrices(matrix, operand));
}

/**
 * cropperjs dragging its own selection. The canvas says `action` on every frame of the gesture
 * and `actionend` once, when the pointer goes up (`cropper.js:1021`, `:1035`); the box itself is
 * the element's own x/y/width/height, which the library has already moved by then.
 */
function dragFrame(box: { x: number; y: number; width: number; height: number }): void {
    Object.assign(mockSelection, box);
    act(() => {
        mockCanvas.dispatchEvent(new CustomEvent('action', { detail: { action: 'move' } }));
    });
}

function dragEnd(): void {
    act(() => {
        mockCanvas.dispatchEvent(new CustomEvent('actionend', { detail: { action: 'move' } }));
    });
}

/** cropperjs's own rotation operand, `[cos, sin, -sin, cos]` (`cropper.js:1745`). */
function rotateOperand(angle: string): number[] {
    const radian = (Number.parseFloat(angle) * Math.PI) / 180;
    const cos = Math.cos(radian);
    const sin = Math.sin(radian);
    return [cos, sin, -sin, cos, 0, 0];
}

/** The picture's orientation alone: the composed matrix divided by its own scale, tidied. */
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
 * apply right to left on a point, which is the same post-multiplication the library performs.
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

/** The orientation the open variant's tile paints, read off that tile's own preview image. */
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

/** Lets the effects, the promises the dialog awaits and the engine's own timers run out. */
async function flush(): Promise<void> {
    await act(async () => {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
    });
}

interface Mounted {
    onApply: Mock;
    onCancel: Mock;
    setProps(next: Record<string, unknown>): Promise<void>;
    unmount(): void;
}

const mounted: Mounted[] = [];

/** The dialog is portalled to `body`, so everything is read from the document. */
async function open(
    props: Record<string, unknown> = {},
    wrap: (node: ReactNode) => ReactNode = (node) => node,
): Promise<Mounted> {
    const onApply = vi.fn();
    const onCancel = vi.fn();
    let current: Record<string, unknown> = {
        open: true,
        src: 'blob:fake-image',
        onApply,
        onCancel,
        ...props,
    };
    const draw = () => wrap(<ImageCropDialog {...(current as { open: boolean; src: null })} />);
    const result = render(draw());
    let gone = false;
    const handle: Mounted = {
        onApply,
        onCancel,
        async setProps(next) {
            current = { ...current, ...next };
            result.rerender(draw());
            await flush();
        },
        unmount() {
            if (gone) return;
            gone = true;
            result.unmount();
        },
    };
    mounted.push(handle);
    await flush();
    return handle;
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
    act(() => {
        need(id).click();
    });
    await flush();
}

async function apply(props: Record<string, unknown> = {}) {
    const wrapper = await open(props);
    await click('crop-apply');
    return wrapper;
}

async function clickAt(selector: string, index: number): Promise<void> {
    const element = document.querySelectorAll(selector)[index] as HTMLElement | undefined;
    if (!element) throw new Error(`no element ${index} matching ${selector}`);
    act(() => {
        element.click();
    });
    await flush();
}

function stageImage(): HTMLImageElement {
    return need('crop-stage').querySelector('img') as HTMLImageElement;
}

function fail(): void {
    act(() => {
        stageImage().dispatchEvent(new Event('error'));
    });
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

/** The same three with a stored box each, every one of them already exact at frame aspect 1.6. */
function framedVariants(): CropVariant[] {
    const [detail, hero, badge] = plainVariants() as [CropVariant, CropVariant, CropVariant];
    return [
        { ...detail, selection: stored('standard', DETAIL_RECT) },
        { ...hero, selection: stored('wide', HERO_RECT) },
        { ...badge, selection: stored('square', BADGE_RECT) },
    ];
}

/** The three framed variants, with a stored turn (and, unless turned off, a mirror) on the first. */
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
    const image = stageImage();
    Object.defineProperty(image, 'naturalWidth', { value: NATURAL.width, configurable: true });
    Object.defineProperty(image, 'naturalHeight', { value: NATURAL.height, configurable: true });
    act(() => {
        image.dispatchEvent(new Event('load'));
    });
}

/** Lets the picture load and the restore that follows it run out. */
async function load(): Promise<void> {
    fireLoad();
    await flush();
}

async function openLoaded(props: Record<string, unknown> = {}) {
    const wrapper = await open(props);
    await load();
    return wrapper;
}

/** Whether the strip is on the stage now. */
const stripShown = (): boolean => byId('crop-variant-strip') !== null;

/** The props the strip on the stage was last drawn with. */
function stripProps(): CropVariantStripProps {
    if (!stripShown()) throw new Error('the strip is not on the stage');
    const last = stripSpy.mock.calls.at(-1);
    if (!last) throw new Error('the strip was never drawn');
    return last[0];
}

function selectionsOf(): Record<string, CropSelection> {
    return stripProps().selections;
}

function rectsOf(): Record<string, CropRect> {
    return Object.fromEntries(
        Object.entries(selectionsOf()).map(([name, selection]) => [name, selection.rect]),
    );
}

/** The box the dialog last laid on the cropper, in canvas pixels. */
function lastChange(): number[] {
    const calls = mockSelection.$change.mock.calls;
    if (calls.length === 0) throw new Error('the selection was never changed');
    return calls[calls.length - 1] as number[];
}

/** Every cropper the dialog built, and how many of them were not torn down again. */
function croppers(): { built: number; alive: number; destroyed: boolean[] } {
    const instances = CropperMock.mock.results.map((result) => result.value as { destroy: Mock });
    const destroyed = instances.map((instance) => instance.destroy.mock.calls.length > 0);
    return {
        built: instances.length,
        alive: destroyed.filter((gone) => !gone).length,
        destroyed,
    };
}

const classesOf = (element: Element): string[] => element.className.split(/\s+/);

describe('ImageCropDialog', () => {
    beforeEach(() => {
        CropperMock.mockClear();
        stripSpy.mockClear();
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
        mockCanvas.style = {};
    });

    afterEach(() => {
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        cleanup();
        vi.restoreAllMocks();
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
        // returns an empty canvas, toBlob yields null and nothing is reported (a 1x1 logo).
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
        it('reports a JPEG by default, on a white ground', async () => {
            const wrapper = await apply();

            const [file] = wrapper.onApply.mock.calls[0] as [File];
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

        it('reports a PNG when asked to keep transparency', async () => {
            const wrapper = await apply({ outputType: 'image/png' });

            const [file] = wrapper.onApply.mock.calls[0] as [File];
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

        expect(stageImage().getAttribute('crossorigin')).toBe('anonymous');
    });

    it('draws at the xl step, 5xl wide', async () => {
        await open();

        const tokens = classesOf(document.querySelector('[role="dialog"]')!);
        expect(tokens).toContain('max-w-5xl');
        expect(tokens).not.toContain('max-w-2xl');
    });

    it('constructs the cropper once, on the shown image, when mounted open with a source', async () => {
        await open();

        expect(CropperMock).toHaveBeenCalledTimes(1);
        expect(CropperMock.mock.calls[0]![0]).toBe(stageImage());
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

    // The Vue family sizes the library's canvas with a scoped rule. A React family has no scoped
    // stylesheet, and a class or a rule in the package stylesheet would either add tokens the Vue
    // family does not have or ship to every consumer, so the canvas is sized inline, once per
    // cropper the dialog builds.
    describe('the cropper canvas', () => {
        const SIZED = { display: 'block', width: '100%', height: '100%' };

        it('fills the stage from the first cropper on', async () => {
            await open();

            expect(mockCanvas.style).toEqual(SIZED);
            expect(classesOf(need('crop-stage'))).toContain('crop-stage');
        });

        it('is sized again after every construction: Reset, a new source and a reopen', async () => {
            const wrapper = await open();

            mockCanvas.style = {};
            await click('crop-reset');
            expect(CropperMock).toHaveBeenCalledTimes(2);
            expect(mockCanvas.style).toEqual(SIZED);

            mockCanvas.style = {};
            await wrapper.setProps({ src: 'blob:another' });
            expect(CropperMock).toHaveBeenCalledTimes(3);
            expect(mockCanvas.style).toEqual(SIZED);

            await wrapper.setProps({ open: false });
            mockCanvas.style = {};
            await wrapper.setProps({ open: true });
            expect(CropperMock).toHaveBeenCalledTimes(4);
            expect(mockCanvas.style).toEqual(SIZED);
        });
    });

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

    describe('when the source image cannot be loaded', () => {
        it('leaves the contract wording on the stage and blocks Apply', async () => {
            await open({ src: 'blob:gone' });
            expect(byId('crop-load-error')).toBeNull();

            fail();
            await flush();

            const alert = need('crop-load-error');
            expect(alert.getAttribute('role')).toBe('alert');
            expect(alert.textContent).toContain(DEFAULT_UI_LABELS.cropLoadError);
            expect(alert.textContent).toContain(DEFAULT_UI_LABELS.cropLoadErrorHint);
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
        });

        it('says it in the wording the labels contract provides, not a fixed language', async () => {
            await open({ src: 'blob:gone' }, (node) => (
                <UiLabelsProvider
                    labels={{ cropLoadError: 'Bild nicht ladbar', cropLoadErrorHint: 'Erneut' }}
                >
                    {node}
                </UiLabelsProvider>
            ));
            fail();
            await flush();

            expect(need('crop-load-error').textContent).toContain('Bild nicht ladbar');
            expect(need('crop-load-error').textContent).toContain('Erneut');
        });

        it('sits on the stage swatch and is lettered in white at the three recorded weights', async () => {
            await open({ src: 'blob:gone' });
            fail();
            await flush();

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
            fail();
            await flush();
            expect(byId('crop-load-error')).not.toBeNull();

            act(() => {
                stageImage().dispatchEvent(new Event('load'));
            });
            await flush();

            expect(byId('crop-load-error')).toBeNull();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });

        it('keeps the failure through Reset, since the same picture does not load again', async () => {
            await open({ src: 'blob:gone' });
            fail();
            await flush();
            expect(byId('crop-load-error')).not.toBeNull();

            await click('crop-reset');
            await flush();

            expect(byId('crop-load-error')).not.toBeNull();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
        });

        it('starts clean again when a new source is opened', async () => {
            const wrapper = await open({ src: 'blob:gone' });
            fail();
            await flush();
            expect(byId('crop-load-error')).not.toBeNull();

            await wrapper.setProps({ src: 'blob:another' });
            await flush();

            expect(byId('crop-load-error')).toBeNull();
        });

        // Review focus 3: an Apply pressed anyway reports nothing.
        it('reports nothing when Apply is pressed on a failed picture', async () => {
            const wrapper = await open({ src: 'blob:gone' });
            fail();
            await flush();

            fireEvent.click(need('crop-apply'));
            await flush();

            expect(wrapper.onApply).not.toHaveBeenCalled();
            expect(mockSelection.$toCanvas).not.toHaveBeenCalled();
        });
    });

    it('renders no dialog when the source is null, even while open', async () => {
        const wrapper = await open({ src: null });

        expect(CropperMock).not.toHaveBeenCalled();
        expect(document.querySelector('[role="dialog"]')).toBeNull();

        // The positive half: the same mount does render once a source arrives.
        await wrapper.setProps({ src: 'blob:fake-image' });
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
        it('reports apply with a cropped File when Apply is pressed', async () => {
            const wrapper = await open();

            await click('crop-apply');

            expect(mockSelection.$toCanvas).toHaveBeenCalledTimes(1);
            expect(wrapper.onApply).toHaveBeenCalledTimes(1);
            expect(wrapper.onApply.mock.calls[0]![0]).toBeInstanceOf(File);
        });

        it('reports cancel and no apply when Cancel is pressed', async () => {
            const wrapper = await open();

            await click('crop-cancel');

            expect(wrapper.onCancel).toHaveBeenCalledTimes(1);
            expect(wrapper.onApply).not.toHaveBeenCalled();
        });

        it('reports cancel when the close button is pressed', async () => {
            const wrapper = await open();

            await click('dialog-close');

            expect(wrapper.onCancel).toHaveBeenCalledTimes(1);
        });

        it('reports cancel on Escape', async () => {
            const wrapper = await open();

            fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
            await flush();

            expect(wrapper.onCancel).toHaveBeenCalledTimes(1);
        });
    });

    describe('cropper lifetime', () => {
        it('tears the cropper down on unmount', async () => {
            const wrapper = await open();
            const instance = CropperMock.mock.results[0]!.value;

            wrapper.unmount();

            expect(instance.destroy).toHaveBeenCalled();
            expect(croppers().alive).toBe(0);
        });

        it('tears the cropper down when closed without unmounting', async () => {
            const wrapper = await open();
            const instance = CropperMock.mock.results[0]!.value;

            await wrapper.setProps({ open: false });

            expect(instance.destroy).toHaveBeenCalled();
            expect(croppers().alive).toBe(0);
        });

        it('mounts a fresh cropper on reopen, not a stale one', async () => {
            const wrapper = await open();
            const first = CropperMock.mock.results[0]!.value;

            await wrapper.setProps({ open: false });
            await wrapper.setProps({ open: true });

            expect(CropperMock).toHaveBeenCalledTimes(2);
            expect(CropperMock.mock.results[1]!.value).not.toBe(first);
            expect(croppers().alive).toBe(1);
        });

        // Review focus 2. The effect that builds the cropper runs, is cleaned up and runs again
        // under StrictMode. That double run happens on mount, while the stage's `<img>` is not
        // there yet (the dialog portals its content a commit later), so it builds nothing; the
        // image's arrival is an ordinary re-run. What has to hold is that no cropper leaks: one
        // stands, every earlier one was destroyed, through a new source and a reopen too.
        it('leaves exactly one cropper alive under StrictMode, every earlier one destroyed', async () => {
            const wrapper = await open({}, (node) => <StrictMode>{node}</StrictMode>);

            expect(croppers()).toEqual({ built: 1, alive: 1, destroyed: [false] });
            // And the one that stands is the one the toolbar drives.
            await click('crop-zoom-in');
            expect(mockImage.$scale).toHaveBeenCalledWith(1.1, 1.1);

            await wrapper.setProps({ src: 'blob:another' });
            expect(croppers()).toEqual({ built: 2, alive: 1, destroyed: [true, false] });

            await wrapper.setProps({ open: false });
            expect(croppers().alive).toBe(0);
            await wrapper.setProps({ open: true });
            expect(croppers()).toEqual({ built: 3, alive: 1, destroyed: [true, true, false] });
        });

        it('restores a variant set once under StrictMode', async () => {
            await open({ variants: storedTransformVariants() }, (node) => (
                <StrictMode>{node}</StrictMode>
            ));
            await load();

            expect(croppers().alive).toBe(1);
            expect(mockImage.$rotate.mock.calls).toEqual([['180deg']]);
            expect(stripProps().rotate).toBe(180);
        });

        it('replaces the cropper when the source changes while the dialog is open', async () => {
            const wrapper = await open();

            await wrapper.setProps({ src: 'blob:another' });

            const { built, alive, destroyed } = croppers();
            expect(built).toBe(2);
            expect(alive).toBe(1);
            expect(destroyed).toEqual([true, false]);
            expect(CropperMock.mock.calls[1]![0]).toBe(stageImage());
            expect(stageImage().getAttribute('src')).toBe('blob:another');
        });

        it('tears the cropper of an open dialog down on unmount, under StrictMode too', async () => {
            const wrapper = await open({}, (node) => <StrictMode>{node}</StrictMode>);

            wrapper.unmount();

            expect(croppers().alive).toBe(0);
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

        it('multiplies by -1 on every press, so a second press undoes the first', async () => {
            await open();

            await click('crop-flip');
            await click('crop-flip');

            expect(mockImage.$scale).toHaveBeenCalledTimes(2);
            expect(mockImage.$scale).toHaveBeenNthCalledWith(1, -1, 1);
            expect(mockImage.$scale).toHaveBeenNthCalledWith(2, -1, 1);
        });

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

            await click('crop-apply');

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

            await click('crop-apply');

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
            await open({}, (node) => (
                <UiLabelsProvider labels={{ cropApply: 'Anwenden', cropTitle: 'Zuschneiden' }}>
                    {node}
                </UiLabelsProvider>
            ));

            expect(need('crop-apply').textContent?.trim()).toBe('Anwenden');
            expect(heading().textContent?.trim()).toBe('Zuschneiden');
        });
    });

    // What the React package adds to every component. The Vue family's root is `Dialog`, so a
    // fallthrough attribute lands where that dialog puts its own: on the panel.
    describe('attributes from the caller', () => {
        const panel = (): HTMLElement => document.querySelector('[role="dialog"]')!;

        it('puts the consumer className on the panel and lets it win a conflict', async () => {
            await open({ className: 'max-w-md' });

            expect(classesOf(panel())).toContain('max-w-md');
            expect(classesOf(panel())).not.toContain('max-w-5xl');
        });

        it('lands a data attribute on the panel', async () => {
            await open({ 'data-shape-set': 'listing' });

            expect(panel().getAttribute('data-shape-set')).toBe('listing');
        });

        it('lets an undefined attribute erase nothing the dialog writes', async () => {
            await open({
                size: undefined,
                closeLabel: undefined,
                footer: undefined,
                title: undefined,
                className: undefined,
            });

            expect(classesOf(panel())).toContain('max-w-5xl');
            expect(need('dialog-close').getAttribute('aria-label')).toBe(DEFAULT_UI_LABELS.close);
            expect(heading().textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropTitle);
            expect(byId('crop-apply')).not.toBeNull();
        });

        // The Vue family takes none of the dialog's switches, and neither does this one: they are
        // out of the type, and one passed anyway (untyped, or cast) does not reach the dialog.
        it('takes none of the dialog switches, and one passed anyway leaves every way to cancel', async () => {
            const switches = {
                persistent: true,
                hideClose: true,
                edge: 'end',
                description: 'A description nobody asked for',
                deferPointerDownOutside: true,
            };
            // @ts-expect-error -- `persistent` is not a prop of this family.
            void (<ImageCropDialog open src={null} persistent />);
            // @ts-expect-error -- `hideClose` is not a prop of this family.
            void (<ImageCropDialog open src={null} hideClose />);
            // @ts-expect-error -- `edge` is not a prop of this family.
            void (<ImageCropDialog open src={null} edge="end" />);
            // @ts-expect-error -- `description` is not a prop of this family.
            void (<ImageCropDialog open src={null} description="no" />);
            // @ts-expect-error -- `deferPointerDownOutside` is not a prop of this family.
            void (<ImageCropDialog open src={null} deferPointerDownOutside />);

            const wrapper = await open(switches);

            expect(document.body.textContent).not.toContain(switches.description);
            expect(classesOf(panel())).toContain('max-w-5xl');
            await click('dialog-close');
            expect(wrapper.onCancel).toHaveBeenCalledTimes(1);
            fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
            await flush();
            expect(wrapper.onCancel).toHaveBeenCalledTimes(2);
        });
    });

    // One rectangle per variant, one cropper, one loaded image. The fractions are of the
    // DISPLAYED frame, so every number below is read against a 400 x 250 frame (1.6) that a
    // quarter turn makes 250 x 400 (0.625).
    describe('crop variants', () => {
        it('opens on the first variant and shows one tile per variant', async () => {
            await openLoaded({ variants: plainVariants() });
            const tiles = [...document.querySelectorAll('[role="tab"]')];

            expect(byId('crop-variant-strip')).not.toBeNull();
            expect(tiles).toHaveLength(3);
            expect(tiles.map((tile) => tile.getAttribute('aria-selected'))).toEqual([
                'true',
                'false',
                'false',
            ]);
            expect(stripProps().current).toBe('detail');
            expect(stripProps().frameAspect).toBe(FRAME_ASPECT);
            // One entry per variant: the strip's frameless tile stays unreachable in real use.
            expect(Object.keys(selectionsOf())).toEqual(['detail', 'hero', 'badge']);
            expect(selectionsOf().detail).toEqual({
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
            expect(stage.getAttribute('aria-labelledby')).toBe(tiles[0]!.getAttribute('id'));

            await clickAt('[role="tab"]', 1);

            expect(stage.getAttribute('aria-labelledby')).toBe(tiles[1]!.getAttribute('id'));
            expect(new Set(tiles.map((tile) => tile.getAttribute('id'))).size).toBe(3);
        });

        it('writes the open variant back before switching to another', async () => {
            await openLoaded({ variants: plainVariants() });
            // A drag: a 200 x 150 box at (40, 25) inside the frame, which is 4:3 as displayed.
            mockSelection.x = FRAME.x + 40;
            mockSelection.y = FRAME.y + 25;
            mockSelection.width = 200;
            mockSelection.height = 150;

            await clickAt('[role="tab"]', 1);

            expect(selectionsOf().detail).toEqual({
                ratio: 'standard',
                rect: { x: 0.1, y: 0.1, width: 0.5, height: 0.6 },
                rotate: 0,
                flip: false,
                // A rectangle a person moved is no longer the computed one.
                auto: false,
            });
            expect(stripProps().current).toBe('hero');
            expect(mockSelection.$change).toHaveBeenCalledTimes(2);
            expect(mockSelection.aspectRatio).toBe(16 / 9);
        });

        it('re-fits the rectangle when the ratio changes', async () => {
            const [detail, ...rest] = framedVariants() as [CropVariant, ...CropVariant[]];
            await openLoaded({
                variants: [
                    { ...detail, selection: stored('standard', DETAIL_RECT, { auto: true }) },
                    ...rest,
                ],
            });
            expect(selectionsOf().detail!.auto).toBe(true);

            // 1000 x 750 of a 1600 x 1000 image, moved to 3:2: same centre, same height.
            await clickAt('[role="radio"]', 1);

            expect(selectionsOf().detail).toEqual({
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
            expect(rectsOf().hero).toEqual(HERO_RECT);
            expect(rectsOf().badge).toEqual(BADGE_RECT);
        });

        it('re-fits every rectangle when the image turns', async () => {
            await openLoaded({ variants: framedVariants() });

            await click('crop-rotate-right');

            expect(mockImage.$rotate).toHaveBeenCalledWith('90deg');
            expect(stripProps().rotate).toBe(90);
            expect(stripProps().frameAspect).toBe(TURNED_ASPECT);
            expect(rectsOf()).toEqual({
                detail: { x: 0, y: 0.290625, width: 1, height: 0.46875 },
                hero: { x: 0, y: 0.14921875, width: 1, height: 0.3515625 },
                badge: { x: 0, y: 0.1875, width: 1, height: 0.625 },
            });
            expect(lastChange()).toEqual([FRAME.x, FRAME.y + 0.290625 * 400, 250, 0.46875 * 400]);
        });

        it('mirrors every rectangle when the image is flipped', async () => {
            await openLoaded({ variants: framedVariants() });

            await click('crop-flip');

            expect(mockImage.$scale).toHaveBeenCalledTimes(1);
            expect(mockImage.$scale).toHaveBeenCalledWith(-1, 1);
            expect(stripProps().flip).toBe(true);
            expect(stripProps().frameAspect).toBe(FRAME_ASPECT);
            expect(rectsOf()).toEqual({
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

        describe('the turn and the mirror', () => {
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

                expect(flipThenRotate).toEqual(rotateThenFlip);
                expect(rotateThenFlip).toEqual([0, 1, 1, 0]);
            });
        });

        it('changes no rectangle when the image is zoomed, and lays the box on again', async () => {
            await openLoaded({ variants: framedVariants() });

            await click('crop-zoom-in');
            await click('crop-zoom-out');

            expect(mockImage.$scale).toHaveBeenNthCalledWith(1, 1.1, 1.1);
            expect(mockImage.$scale).toHaveBeenNthCalledWith(2, 1 / 1.1, 1 / 1.1);
            expect(rectsOf()).toEqual({
                detail: DETAIL_RECT,
                hero: HERO_RECT,
                badge: BADGE_RECT,
            });
            expect(mockSelection.$change).toHaveBeenCalledTimes(3);
            expect(lastChange()).toEqual([
                FRAME.x + DETAIL_RECT.x * FRAME.width,
                FRAME.y + DETAIL_RECT.y * FRAME.height,
                DETAIL_RECT.width * FRAME.width,
                DETAIL_RECT.height * FRAME.height,
            ]);

            await clickAt('[role="tab"]', 1);

            expect(rectsOf().detail).toEqual(DETAIL_RECT);
        });

        describe('a drag of the crop box', () => {
            const DRAGGED = { x: 140, y: 95, width: 200, height: 150 };
            /** The same box as fractions of the 400 x 250 frame at its corner. */
            const DRAGGED_RECT: CropRect = { x: 0.25, y: 0.3, width: 0.5, height: 0.6 };

            it('settles into the open variant when the gesture ends', async () => {
                await openLoaded({ variants: plainVariants() });
                expect(need('crop-variants-status').textContent).toBe(
                    formatLabel(DEFAULT_UI_LABELS.cropVariantsStatus, { set: 0, total: 3 }),
                );

                dragFrame(DRAGGED);
                await flush();

                // Not while the pointer is still moving: the strip would re-render every frame.
                expect(rectsOf().detail).toEqual(centredRect(4 / 3, FRAME_ASPECT));

                dragEnd();
                await flush();

                expect(selectionsOf().detail).toEqual({
                    ratio: 'standard',
                    rect: DRAGGED_RECT,
                    rotate: 0,
                    flip: false,
                    auto: false,
                });
                expect(need('crop-variants-status').textContent).toBe(
                    formatLabel(DEFAULT_UI_LABELS.cropVariantsStatus, { set: 1, total: 3 }),
                );
                expect(byId('crop-variants-pending')?.textContent).toBe(
                    formatLabel(DEFAULT_UI_LABELS.cropVariantsPending, { names: 'Hero, Badge' }),
                );
            });

            it('settles into the variant that is open, not the one that was', async () => {
                await openLoaded({ variants: plainVariants() });
                await clickAt('[role="tab"]', 1);

                dragFrame(DRAGGED);
                dragEnd();
                await flush();

                expect(selectionsOf().hero!.rect).toEqual(DRAGGED_RECT);
                expect(selectionsOf().hero!.auto).toBe(false);
                expect(selectionsOf().detail!.auto).toBe(true);
                expect(rectsOf().detail).toEqual(centredRect(4 / 3, FRAME_ASPECT));
            });
        });

        describe('a transform the dialog did not make', () => {
            it('brings a wheel zoom under the bracket the zoom buttons have', async () => {
                await openLoaded({ variants: framedVariants() });
                // The person drags the box first, then scrolls over the stage.
                Object.assign(mockSelection, { x: 100, y: 70, width: 250, height: 150 });

                const applied = pictureTransform([0.3, 0, 0, 0.3, 0, 0]);
                await flush();

                expect(applied).toBe(false);
                expect(mockImage.$setTransform).toHaveBeenCalledWith([0.3, 0, 0, 0.3, 0, 0]);
                expect(rectsOf().detail).toEqual({
                    x: 0.15,
                    y: 0.2,
                    width: 0.625,
                    height: 0.6,
                });
                // 1600 x 1000 at 0.3 is 480 x 300, at the same corner.
                expect(lastChange()).toEqual([112, 80, 300, 180]);
            });

            it('takes the zoom out of a twisting pinch and leaves the turn it cannot describe', async () => {
                await openLoaded({ variants: turnedVariants(90) });
                expect(stageOrientation()).toEqual([0, 1, 1, 0]);
                const before = rectsOf();

                const applied = pinch(1.2, 3);
                await flush();

                expect(applied).toBe(false);
                expect(stageOrientation()).toEqual([0, 1, 1, 0]);
                expect(stageScale()).toBeCloseTo(FIT * 1.2, 10);
                expect(rectsOf()).toEqual(before);
            });

            it('leaves the library to fit the picture before the set is on the stage', async () => {
                await open({ variants: framedVariants() });

                const applied = pictureTransform([FIT, 0, 0, FIT, 0, 0]);

                expect(applied).toBe(true);
                expect(mockImage.$setTransform).not.toHaveBeenCalled();
            });
        });

        it('leaves the image alone until there is a frame to track the turn against', async () => {
            await open({ variants: storedTransformVariants() });

            await click('crop-rotate-right');
            await click('crop-flip');

            expect(mockImage.$rotate).not.toHaveBeenCalled();
            expect(mockImage.$scale).not.toHaveBeenCalled();

            await load();

            expect(mockImage.$rotate.mock.calls).toEqual([['180deg']]);
            expect(mockImage.$scale.mock.calls).toEqual([[-1, 1]]);
            expect(stripProps().rotate).toBe(180);
            expect(stripProps().frameAspect).toBe(FRAME_ASPECT);
        });

        it('drops the frame and the rectangles when a new source arrives', async () => {
            const wrapper = await openLoaded({ variants: storedTransformVariants() });
            expect(stripProps().rotate).toBe(180);

            await wrapper.setProps({ src: 'blob:another' });

            expect(stripShown()).toBe(false);
            expect(byId('crop-ratio-row')).toBeNull();

            await load();

            expect(stripShown()).toBe(true);
            expect(stripProps().rotate).toBe(180);
            // Once per picture, and not twice on top of each other.
            expect(mockImage.$rotate.mock.calls).toEqual([['180deg'], ['180deg']]);
        });

        it('resets only the open variant, keeps its ratio and marks it auto', async () => {
            await openLoaded({ variants: framedVariants() });

            await click('crop-reset');

            expect(selectionsOf().detail).toEqual({
                ratio: 'standard',
                rect: centredRect(4 / 3, FRAME_ASPECT),
                rotate: 0,
                flip: false,
                auto: true,
            });
            expect(rectsOf().hero).toEqual(HERO_RECT);
            expect(rectsOf().badge).toEqual(BADGE_RECT);
            expect(mockImage.$rotate).not.toHaveBeenCalled();
            expect(mockImage.$scale).not.toHaveBeenCalled();
            expect(CropperMock).toHaveBeenCalledTimes(1);
        });

        it('restores nothing before the image has loaded', async () => {
            await open({ variants: framedVariants() });

            expect(stripShown()).toBe(false);
            expect(byId('crop-ratio-row')).toBeNull();
            expect(document.querySelectorAll('[role="tab"]')).toHaveLength(0);
            expect(mockSelection.$change).not.toHaveBeenCalled();

            await load();

            expect(stripShown()).toBe(true);
            for (const rect of Object.values(rectsOf())) {
                for (const edge of Object.values(rect)) expect(Number.isFinite(edge)).toBe(true);
            }
            for (const edge of lastChange()) expect(Number.isFinite(edge)).toBe(true);
        });

        /** One resolver per `$ready` call the component makes. */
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
            const settles = heldLayouts();
            mockImage.$getTransform = vi.fn(() => [1, 0, 0, 1, 0, 0]);
            await open({ variants: framedVariants() });

            fireLoad();
            await flush();

            expect(mockSelection.$change).not.toHaveBeenCalled();
            expect(stripShown()).toBe(false);

            mockImage.$getTransform = vi.fn(() => [0.25, 0, 0, 0.25, 0, 0]);
            settles[0]!();
            await flush();

            expect(lastChange()).toEqual([
                FRAME.x + DETAIL_RECT.x * FRAME.width,
                FRAME.y + DETAIL_RECT.y * FRAME.height,
                DETAIL_RECT.width * FRAME.width,
                DETAIL_RECT.height * FRAME.height,
            ]);
            expect(stripShown()).toBe(true);
            expect(rectsOf().detail).toEqual(DETAIL_RECT);
        });

        it("reserves the strip's column before the picture loads, so the stage keeps one width", async () => {
            await open({ variants: framedVariants() });
            const column = need('crop-variant-column');
            expect(byId('crop-variant-strip')).toBeNull();

            await load();

            expect(need('crop-variant-column')).toBe(column);
            expect(need('crop-variant-strip').parentElement).toBe(column);
            expect(stripShown()).toBe(true);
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
            await flush();

            await wrapper.setProps({ src: 'blob:another' });
            // The first picture's wait comes back now, to a stage that is on another picture.
            settles[0]!();
            await flush();

            expect(stripShown()).toBe(false);
            expect(mockSelection.$change).not.toHaveBeenCalled();
            expect(mockImage.$rotate).not.toHaveBeenCalled();

            fireLoad();
            await flush();
            settles.at(-1)!();
            await flush();

            expect(stripShown()).toBe(true);
            expect(mockImage.$rotate.mock.calls).toEqual([['180deg']]);
            expect(rectsOf().hero).toEqual(HERO_RECT);
        });

        it('restores once when Reset is pressed inside the load window', async () => {
            const settles = heldLayouts();
            await open({ variants: turnedVariants(90, false) });
            fireLoad();
            await flush();

            await click('crop-reset');

            expect(CropperMock).toHaveBeenCalledTimes(2);

            settles[0]!();
            await flush();
            settles[1]!();
            await flush();

            expect(mockImage.$rotate.mock.calls).toEqual([['90deg']]);
            expect(stageOrientation()).toEqual([0, 1, -1, 0]);
            expect(stripProps().rotate).toBe(90);
            expect(stripProps().frameAspect).toBe(TURNED_ASPECT);
        });

        it('falls back to the first variant when the list is replaced by a shorter one', async () => {
            const wrapper = await openLoaded({ variants: plainVariants() });
            await clickAt('[role="tab"]', 2);
            expect(stripProps().current).toBe('badge');

            await wrapper.setProps({ variants: plainVariants().slice(0, 2) });

            expect(stripProps().current).toBe('detail');
            expect(Object.keys(selectionsOf())).toEqual(['detail', 'hero']);
            expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
            for (const edge of lastChange()) expect(Number.isFinite(edge)).toBe(true);
        });

        it('puts the image back the way it was stored', async () => {
            const wrapper = await openLoaded({ variants: storedTransformVariants() });

            expect(mockImage.$rotate.mock.calls).toEqual([['180deg']]);
            expect(mockImage.$scale.mock.calls).toEqual([[-1, 1]]);
            expect(stripProps().rotate).toBe(180);
            expect(stripProps().flip).toBe(true);
            expect(stripProps().frameAspect).toBe(FRAME_ASPECT);
            for (const selection of Object.values(selectionsOf())) {
                expect(selection.rotate).toBe(180);
                expect(selection.flip).toBe(true);
            }

            await wrapper.setProps({ variants: storedTransformVariants() });

            expect(mockImage.$rotate).toHaveBeenCalledTimes(1);
            expect(mockImage.$scale).toHaveBeenCalledTimes(1);
            expect(stripProps().rotate).toBe(180);
        });

        it('warns once about a duplicate variant name and keeps the later one', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const [detail, hero] = plainVariants() as [CropVariant, CropVariant];
            const wrapper = await openLoaded({
                variants: [detail, hero, { ...detail, label: 'Detail again', ratios: [SQUARE] }],
            });

            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn.mock.calls[0]![0]).toContain('detail');
            expect(Object.keys(selectionsOf())).toEqual(['detail', 'hero']);
            expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
            expect(selectionsOf().detail!.ratio).toBe('square');
            expect(rectsOf().detail).toEqual(centredRect(1, FRAME_ASPECT));
            expect(document.querySelector('[role="tab"]')!.getAttribute('aria-label')).toContain(
                'Detail again',
            );

            await wrapper.setProps({ open: false });
            await wrapper.setProps({ open: true });
            await load();

            expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
            expect(warn).toHaveBeenCalledTimes(1);
        });

        it('says a variant that allows no ratio is free, and frames the whole image', async () => {
            await openLoaded({
                variants: [{ name: 'any', label: 'Any', ratios: [] }],
            });

            expect(byId('crop-ratio-row')).not.toBeNull();
            expect(byId('crop-ratio-chip')?.textContent?.trim()).toBe('Free');
            expect(byId('crop-ratio-row')?.querySelector('[role="radiogroup"]')).toBeNull();
            expect(selectionsOf().any).toEqual({
                ratio: '',
                rect: { x: 0, y: 0, width: 1, height: 1 },
                rotate: 0,
                flip: false,
                auto: true,
            });
            expect(mockSelection.aspectRatio > 0).toBe(false);
            expect(lastChange()).toEqual([FRAME.x, FRAME.y, FRAME.width, FRAME.height]);
        });

        it('treats an empty variants list as no variants at all', async () => {
            await openLoaded({ variants: [] });

            expect(stripShown()).toBe(false);
            expect(byId('crop-ratio-row')).toBeNull();
            expect(need('crop-stage').hasAttribute('role')).toBe(false);
            expect(need('crop-stage').hasAttribute('id')).toBe(false);
            expect(mockSelection.$change).not.toHaveBeenCalled();

            await click('crop-reset');

            expect(CropperMock).toHaveBeenCalledTimes(2);
        });
    });

    describe('applying the whole set', () => {
        const SET_RECTS = {
            listing: { x: 0.075, y: 0.15, width: 0.625, height: 0.75 },
            detail: { x: 0.1, y: 0.25, width: 0.46875, height: 0.5 },
            hero: { x: 0.2, y: 0.1, width: 0.5, height: 0.45 },
            square: { x: 0.3, y: 0, width: 0.625, height: 1 },
        } satisfies Record<string, CropRect>;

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

        const boxOf = (rect: CropRect): number[] => [
            FRAME.x + rect.x * FRAME.width,
            FRAME.y + rect.y * FRAME.height,
            rect.width * FRAME.width,
            rect.height * FRAME.height,
        ];

        async function withDialog<T>(
            props: Record<string, unknown>,
            read: (wrapper: Mounted) => T | Promise<T>,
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

        /** The arguments of the single `onApply` a press of the button makes. */
        function applyArgs(props: Record<string, unknown>): Promise<unknown[]> {
            return withDialog(props, async (wrapper) => {
                await click('crop-apply');
                expect(wrapper.onApply).toHaveBeenCalledTimes(1);
                return wrapper.onApply.mock.calls[0]!;
            });
        }

        function cropsOf(wrapper: Mounted): CropResult[] {
            const [, crops] = wrapper.onApply.mock.calls[0] as [File, CropResult[]];
            return crops;
        }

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

        it('reports one result per variant, in the order they were given', async () => {
            const [, crops] = (await applyArgs({ variants: orderedVariants() })) as [
                File,
                CropResult[],
            ];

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
            expect(mockSelection.$toCanvas).toHaveBeenCalledTimes(4);
        });

        it("reports the first variant's file as the first argument", async () => {
            const [file, crops] = (await applyArgs({ variants: orderedVariants() })) as [
                File,
                CropResult[],
            ];

            expect(file.name).toBe('cropped-listing.jpg');
            expect(file.type).toBe('image/jpeg');
            expect(file).toBe(crops[0]!.file);

            const [png] = (await applyArgs({
                variants: orderedVariants(),
                outputType: 'image/png',
            })) as [File];
            expect(png.name).toBe('cropped-listing.png');
            expect(png.type).toBe('image/png');
        });

        it('reports a single argument when there are no variants', async () => {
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
                line: `${status(2, 4)} ${pending}`,
                status: status(2, 4),
                pending,
                apply: applyAll(4),
            });

            expect(await withDialog({ variants: orderedVariants() }, footer)).toEqual({
                line: status(4, 4),
                status: status(4, 4),
                pending: null,
                apply: applyAll(4),
            });
        });

        it('shows the plain apply wording when there is exactly one variant', async () => {
            expect(await withDialog({ variants: [orderedVariants()[2]!] }, footer)).toEqual({
                line: status(1, 1),
                status: status(1, 1),
                pending: null,
                apply: DEFAULT_UI_LABELS.cropApply,
            });

            expect(await withDialog({}, footer)).toEqual({
                line: null,
                status: null,
                pending: null,
                apply: DEFAULT_UI_LABELS.cropApply,
            });
        });

        it('says nothing of the set, and exports the single crop, before the picture loads', async () => {
            const wrapper = await open({ variants: orderedVariants() });

            expect(footer()).toEqual({
                line: null,
                status: null,
                pending: null,
                apply: DEFAULT_UI_LABELS.cropApply,
            });

            await click('crop-apply');

            const args = wrapper.onApply.mock.calls[0]!;
            expect(args).toHaveLength(1);
            expect((args[0] as File).name).toBe('cropped.jpg');
        });

        it('lays every variant on the cropper in turn and leaves the open one on it', async () => {
            await openLoaded({ variants: orderedVariants() });
            const laid = mockSelection.$change.mock.calls.length;

            await click('crop-apply');

            expect(mockSelection.$change.mock.calls.slice(laid)).toEqual([
                boxOf(SET_RECTS.listing),
                boxOf(SET_RECTS.detail),
                boxOf(SET_RECTS.hero),
                boxOf(SET_RECTS.square),
                boxOf(SET_RECTS.listing),
            ]);
            expect(mockSelection.aspectRatio).toBe(4 / 3);
            expect(stripProps().current).toBe('listing');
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
            mockSelection.x = FRAME.x + 40;
            mockSelection.y = FRAME.y + 25;
            mockSelection.width = 200;
            mockSelection.height = 150;

            await click('crop-apply');

            expect(cropsOf(wrapper)[0]).toMatchObject({
                name: 'listing',
                rect: { x: 0.1, y: 0.1, width: 0.5, height: 0.6 },
                auto: false,
            });
        });

        const framedAfter = (laid: number): number[] | undefined =>
            mockSelection.$change.mock.calls.slice(laid).at(-1) as number[] | undefined;

        // The Vue suite catches the rejection in the application's error handler. A React
        // application has none for an event handler, so the dialog logs it, as a Vue application
        // with no handler of its own has it logged, and throws nothing past the handler.
        it('puts the open variant back on the cropper when an export fails mid-loop', async () => {
            let exports = 0;
            mockSelection.$toCanvas = vi.fn(() => {
                exports += 1;
                return exports === 2
                    ? Promise.reject(new Error('tainted canvas'))
                    : Promise.resolve(fakeCanvas);
            });
            const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
            const wrapper = await openLoaded({ variants: orderedVariants() });
            const laid = mockSelection.$change.mock.calls.length;

            await click('crop-apply');

            expect(framedAfter(laid)).toEqual(boxOf(SET_RECTS.listing));
            expect(mockSelection.aspectRatio).toBe(4 / 3);
            expect(stripProps().current).toBe('listing');
            expect(wrapper.onApply).not.toHaveBeenCalled();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
            expect(logged.mock.calls).toEqual([[new Error('tainted canvas')]]);
        });

        it('reports nothing when one variant yields no file', async () => {
            mockSelection.$toCanvas = vi
                .fn()
                .mockResolvedValue({ toBlob: (cb: (blob: Blob | null) => void) => cb(null) });
            const wrapper = await openLoaded({ variants: orderedVariants() });
            const laid = mockSelection.$change.mock.calls.length;

            await click('crop-apply');

            expect(wrapper.onApply).not.toHaveBeenCalled();
            expect(mockSelection.$toCanvas).toHaveBeenCalledTimes(1);
            expect(framedAfter(laid)).toEqual(boxOf(SET_RECTS.listing));
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });

        // Review focus 4: a variant nobody framed is still exported, as the computed box it has,
        // and says so in its result.
        it('exports a pending variant with the rest, marked auto', async () => {
            const [listing, detail, hero, square] = orderedVariants() as [
                CropVariant,
                CropVariant,
                CropVariant,
                CropVariant,
            ];
            const wrapper = await openLoaded({
                variants: [listing, { ...detail, selection: undefined }, hero, square],
            });

            await click('crop-apply');

            const crops = cropsOf(wrapper);
            expect(crops.map((crop) => [crop.name, crop.auto])).toEqual([
                ['listing', false],
                ['detail', true],
                ['hero', false],
                ['square', false],
            ]);
            expect(crops[1]!.rect).toEqual(centredRect(1.5, FRAME_ASPECT));
            expect(wrapper.onApply).toHaveBeenCalledTimes(1);
        });

        it('exports one crop for two variants of one name, the later one', async () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            const [listing, detail] = orderedVariants() as [CropVariant, CropVariant];
            const wrapper = await openLoaded({
                variants: [
                    listing,
                    detail,
                    { name: 'listing', label: 'Listing again', ratios: [SQUARE] },
                ],
            });

            await click('crop-apply');

            const crops = cropsOf(wrapper);
            expect(crops.map((crop) => [crop.name, crop.ratio, crop.file.name])).toEqual([
                ['listing', 'square', 'cropped-listing.jpg'],
                ['detail', 'classic', 'cropped-detail.jpg'],
            ]);
        });
    });

    // Review focus 2, 3 and 4: what the dialog answers when it is pressed twice, closed or
    // unmounted mid-export, or handed a box that cannot be drawn. Where the question is what the
    // Vue family does, the answer was settled by mounting it (probed).
    describe('answers given at the wrong moment', () => {
        /** An export that waits until the test lets it go. */
        function heldExport(): { release: () => void } {
            let release: () => void = () => {
                throw new Error('the export was never started');
            };
            mockSelection.$toCanvas = vi.fn(
                () =>
                    new Promise((resolve) => {
                        release = () => resolve(fakeCanvas);
                    }),
            );
            return {
                release: () => {
                    act(() => release());
                },
            };
        }

        /**
         * Two bare presses in one task, outside `act`: nothing renders between them, so the
         * button is still enabled for the second. That is what a script, or two presses that
         * land before the browser has drawn, does. The Vue family exports and reports twice
         * (probed), and so does this one.
         */
        it('reports twice for two presses in one task, as the Vue family does', async () => {
            const wrapper = await open();
            const flags = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
            const before = flags.IS_REACT_ACT_ENVIRONMENT;
            flags.IS_REACT_ACT_ENVIRONMENT = false;
            try {
                const button = need('crop-apply');
                button.click();
                button.click();
                await new Promise((resolve) => setTimeout(resolve, 20));
            } finally {
                flags.IS_REACT_ACT_ENVIRONMENT = before;
            }
            await flush();

            expect(mockSelection.$toCanvas).toHaveBeenCalledTimes(2);
            expect(wrapper.onApply).toHaveBeenCalledTimes(2);
            for (const call of wrapper.onApply.mock.calls) {
                expect(call).toHaveLength(1);
                expect((call[0] as File).name).toBe('cropped.jpg');
            }
        });

        it('ignores a press while the file is being produced', async () => {
            const held = heldExport();
            const wrapper = await open();

            await click('crop-apply');
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
            fireEvent.click(need('crop-apply'));
            await flush();

            expect(mockSelection.$toCanvas).toHaveBeenCalledTimes(1);
            held.release();
            await flush();
            expect(wrapper.onApply).toHaveBeenCalledTimes(1);
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });

        /**
         * Cancel is not locked while the file is produced, and it closes nothing itself: the
         * Vue family reports `cancel`, and when the export then finishes on the still-open
         * dialog it reports `apply` too (probed).
         */
        it('reports cancel during processing, and the apply that finishes after it', async () => {
            const held = heldExport();
            const wrapper = await open();

            await click('crop-apply');
            await click('crop-cancel');
            expect(wrapper.onCancel).toHaveBeenCalledTimes(1);
            expect(wrapper.onApply).not.toHaveBeenCalled();

            held.release();
            await flush();

            expect(wrapper.onApply).toHaveBeenCalledTimes(1);
        });

        it('reports nothing for an export that finishes after the dialog was closed', async () => {
            const held = heldExport();
            const wrapper = await open();

            await click('crop-apply');
            await wrapper.setProps({ open: false });
            held.release();
            await flush();

            expect(wrapper.onApply).not.toHaveBeenCalled();
            // And the dialog that opens next is not left processing.
            await wrapper.setProps({ open: true });
            expect(need('crop-apply').textContent?.trim()).toBe(DEFAULT_UI_LABELS.cropApply);
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });

        it('reports nothing for an export that finishes after the source changed', async () => {
            const held = heldExport();
            const wrapper = await open();

            await click('crop-apply');
            await wrapper.setProps({ src: 'blob:another' });
            held.release();
            await flush();

            expect(wrapper.onApply).not.toHaveBeenCalled();
        });

        it('reports nothing and logs nothing for an export that finishes after unmount', async () => {
            const held = heldExport();
            const logged = vi.spyOn(console, 'error');
            const wrapper = await open();

            await click('crop-apply');
            wrapper.unmount();
            held.release();
            await flush();

            expect(wrapper.onApply).not.toHaveBeenCalled();
            expect(logged).not.toHaveBeenCalled();
            expect(croppers().alive).toBe(0);
        });

        it.each([
            ['no width', { width: 0, height: 100 }, { width: 1 }],
            ['no height', { width: 200, height: 0 }, { height: 1 }],
        ])(
            'reports nothing and throws nothing for a selection with %s',
            async (_name, box, size) => {
                Object.assign(mockSelection, box);
                // The canvas a box with no area gives: empty, so it yields no blob.
                mockSelection.$toCanvas = vi
                    .fn()
                    .mockResolvedValue({ toBlob: (cb: (blob: Blob | null) => void) => cb(null) });
                const wrapper = await open();

                await click('crop-apply');

                expect(mockSelection.$toCanvas).toHaveBeenCalledWith(expect.objectContaining(size));
                expect(wrapper.onApply).not.toHaveBeenCalled();
                expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
            },
        );

        it('reports nothing for a canvas that yields no blob', async () => {
            mockSelection.$toCanvas = vi
                .fn()
                .mockResolvedValue({ toBlob: (cb: (blob: Blob | null) => void) => cb(null) });
            const wrapper = await apply();

            expect(wrapper.onApply).not.toHaveBeenCalled();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
        });

        it('reports nothing and throws nothing when the export rejects, and logs why', async () => {
            mockSelection.$toCanvas = vi.fn(() => Promise.reject(new Error('tainted canvas')));
            const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
            const wrapper = await apply();

            expect(wrapper.onApply).not.toHaveBeenCalled();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(false);
            expect(logged.mock.calls).toEqual([[new Error('tainted canvas')]]);
        });
    });

    // ADR 0013: every glyph sits behind a named node prop, with the inline SVG as its default.
    describe('icons', () => {
        const SLOTS = [
            ['zoomInIcon', 'crop-zoom-in'],
            ['zoomOutIcon', 'crop-zoom-out'],
            ['rotateLeftIcon', 'crop-rotate-left'],
            ['rotateRightIcon', 'crop-rotate-right'],
            ['flipIcon', 'crop-flip'],
            ['resetIcon', 'crop-reset'],
            ['closeIcon', 'dialog-close'],
        ] as const;

        it.each(SLOTS)('draws a default glyph for %s', async (_slot, id) => {
            await open();

            expect(need(id).querySelector('svg')).not.toBeNull();
        });

        it.each(SLOTS)('lets the %s prop replace the glyph', async (slot, id) => {
            await open({ [slot]: <i data-testid="custom-glyph">g</i> });

            expect(need(id).querySelector('[data-testid="custom-glyph"]')).not.toBeNull();
            expect(need(id).querySelector('svg')).toBeNull();
        });

        it.each(SLOTS)(
            'draws the default glyph for %s when the prop holds nothing',
            async (slot, id) => {
                await open({ [slot]: null });

                expect(need(id).querySelector('svg')).not.toBeNull();
            },
        );

        it('draws a default glyph for the load error', async () => {
            await open({ src: 'blob:gone' });
            fail();
            await flush();

            expect(need('crop-load-error').querySelector('svg')).not.toBeNull();
        });

        it('lets the loadErrorIcon prop replace the load error glyph', async () => {
            await open({ src: 'blob:gone', loadErrorIcon: <i data-testid="custom-glyph">g</i> });
            fail();
            await flush();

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

    describe('colour', () => {
        const FIXED =
            /^(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d+)?)$/;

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
            fail();
            await flush();
            const panel = document.querySelector('[role="dialog"]')!;
            const stage = need('crop-stage');

            const outside = [panel, ...panel.querySelectorAll('*')]
                .filter((element) => !stage.contains(element))
                .flatMap((element) => fixedIn(element));

            expect(fixedIn(stage)).toContain('bg-gray-950');
            expect(outside).toEqual([]);
        });

        it('keeps the stage the only fixed-palette site once the variants are shown', async () => {
            await openLoaded({ variants: plainVariants() });
            const panel = document.querySelector('[role="dialog"]')!;
            const stage = need('crop-stage');

            const outside = [panel, ...panel.querySelectorAll('*')]
                .filter((element) => !stage.contains(element))
                .flatMap((element) => fixedIn(element));

            expect(stripShown()).toBe(true);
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

        const scalable = (): boolean | undefined =>
            (mockImage as unknown as { scalable?: boolean }).scalable;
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
            const onApplyRect = vi.fn();
            const wrapper = await openLoaded({ onApplyRect });
            await click('crop-apply');
            expect(wrapper.onApply.mock.calls[0]![0]).toBeInstanceOf(File);
            expect(onApplyRect).not.toHaveBeenCalled();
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
            const onApplyRect = vi.fn();
            const wrapper = await openLoaded({ output: 'rect', onApplyRect });
            placeBox();
            await click('crop-apply');

            expect(mockSelection.$toCanvas).not.toHaveBeenCalled();
            expect(wrapper.onApply).not.toHaveBeenCalled();
            expect(onApplyRect).toHaveBeenCalledTimes(1);
            const [rect, rects] = onApplyRect.mock.calls[0] as [CropPixelRect, unknown];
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
            const onApplyRect = vi.fn();
            await openLoaded({ output: 'rect', onApplyRect });
            await click('crop-rotate-right');
            await click('crop-flip');
            // The turned frame is 250 x 400 at the fit: its left half, top quarter.
            Object.assign(mockSelection, { x: 40, y: 20, width: 125, height: 100 });
            await click('crop-apply');

            const [rect] = onApplyRect.mock.calls[0] as [CropPixelRect];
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
            const onApplyRect = vi.fn();
            const wrapper = await openLoaded({
                output: 'rect',
                onApplyRect,
                variants: framedVariants(),
            });
            await click('crop-apply');

            expect(mockSelection.$toCanvas).not.toHaveBeenCalled();
            expect(wrapper.onApply).not.toHaveBeenCalled();
            const [rect, rects] = onApplyRect.mock.calls[0] as [CropPixelRect, CropPixelVariant[]];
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
            const onApplyRect = vi.fn();
            await open({ output: 'rect', onApplyRect });
            fail();
            await flush();
            expect(need('crop-apply').hasAttribute('disabled')).toBe(true);
            await click('crop-apply');
            expect(onApplyRect).not.toHaveBeenCalled();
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
            expect(scalable()).toBe(false);
        });

        it('turns wheel zoom off again after Reset rebuilds the cropper', async () => {
            await open({ zoomable: false });
            (mockImage as unknown as { scalable?: boolean }).scalable = true;
            await click('crop-reset');
            expect(scalable()).toBe(false);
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
                if (scalable() === false) return;
                compose([x, 0, 0, y, 0, 0]);
            });
            const onApplyRect = vi.fn();
            await openLoaded({
                output: 'rect',
                onApplyRect,
                rotatable: false,
                flippable: false,
                zoomable: false,
                variants: turnedVariants(90),
            });

            expect(mockImage.$rotate).toHaveBeenCalledWith('90deg');
            // S·R(90) maps (x, y) to (y, x).
            expect(stageOrientation()).toEqual([0, 1, 1, 0]);
            expect(scalable()).toBe(false);
            await click('crop-apply');
            const [rect] = onApplyRect.mock.calls[0] as [CropPixelRect];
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
            const onApplyRect = vi.fn();
            await openLoaded({ output: 'rect', onApplyRect });
            await click('crop-rotate-right');

            expect(stageOrientation()).toEqual([0, 1, -1, 0]);
            expect(flags().rotatable).toBe(false);
            await click('crop-apply');
            const [rect] = onApplyRect.mock.calls[0] as [CropPixelRect];
            expect(rect.rotate).toBe(90);
        });

        it('keeps a locked square when the box overhangs a wide picture', async () => {
            const onApplyRect = vi.fn();
            await openLoaded({ output: 'rect', aspectRatio: '1:1', onApplyRect });
            // A square on the stage, taller than the 250px frame: it hangs over the top and the
            // bottom of the picture.
            Object.assign(mockSelection, { x: 90, y: 0, width: 300, height: 300 });
            await click('crop-apply');

            const [rect] = onApplyRect.mock.calls[0] as [CropPixelRect];
            expect(rect).toMatchObject({ x: 300, y: 0, width: 1000, height: 1000 });
        });

        it('reports one rectangle for a double press of Apply', async () => {
            const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
            try {
                const onApplyRect = vi.fn();
                await openLoaded({ output: 'rect', onApplyRect });
                act(() => {
                    need('crop-apply').click();
                    need('crop-apply').click();
                });
                await flush();
                expect(onApplyRect).toHaveBeenCalledTimes(1);
                now.mockReturnValue(1600);
                await click('crop-apply');
                expect(onApplyRect).toHaveBeenCalledTimes(2);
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
            const wrapper = await open({ aspectRatio: 'wide' }, (node) => (
                <StrictMode>{node}</StrictMode>
            ));
            expect(mockSelection.aspectRatio).toBe(0);
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]![0])).toContain('wide');
            await wrapper.setProps({ title: 'Part photo' });
            expect(warn).toHaveBeenCalledTimes(1);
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
        const press = async (el: HTMLElement) => {
            await act(async () => {
                fireEvent.click(el);
            });
            await flush();
        };

        it('draws the footer it drew without the prop', async () => {
            await openLoaded();
            expect(need('crop-cancel').parentElement!.innerHTML).toMatchInlineSnapshot(
                `"<button type="button" data-testid="crop-cancel" data-slot="button" data-variant="outline" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2">Cancel</button><button type="button" data-testid="crop-apply" data-slot="button" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 bg-primary text-primary-foreground [a]:hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2">Apply</button>"`,
            );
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

        it('calls onApplyOriginal with no argument, and never onApply', async () => {
            const onApplyOriginal = vi.fn();
            const dialog = await openLoaded({ allowOriginal: true, onApplyOriginal });
            await press(asIs()!);
            expect(onApplyOriginal.mock.calls).toEqual([[]]);
            expect(dialog.onApply).not.toHaveBeenCalled();
        });

        it('drops a second press', async () => {
            const onApplyOriginal = vi.fn();
            await openLoaded({ allowOriginal: true, onApplyOriginal });
            await act(async () => {
                fireEvent.click(asIs()!);
                fireEvent.click(asIs()!);
            });
            await flush();
            expect(onApplyOriginal).toHaveBeenCalledTimes(1);
        });

        it('reports the whole picture as the rectangle with output rect', async () => {
            const onApplyRect = vi.fn();
            const onApplyOriginal = vi.fn();
            const dialog = await openLoaded({
                allowOriginal: true,
                output: 'rect',
                onApplyRect,
                onApplyOriginal,
            });
            await press(need('crop-rotate-right'));
            await press(need('crop-flip'));
            await press(asIs()!);
            expect(onApplyRect.mock.calls).toEqual([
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
            expect(dialog.onApply).not.toHaveBeenCalled();
            expect(onApplyOriginal).not.toHaveBeenCalled();
        });

        it('shows its hint under the buttons while the picture is turned or mirrored', async () => {
            await openLoaded({ allowOriginal: true });
            const hint = (): HTMLElement =>
                document.getElementById(asIs()!.getAttribute('aria-describedby')!)!;
            expect(hint().className).toBe('sr-only');
            await press(need('crop-rotate-right'));
            expect(hint().classList).not.toContain('sr-only');
            expect([...hint().classList]).toEqual(
                expect.arrayContaining(['text-muted-foreground', 'text-xs', 'basis-full']),
            );
            await press(need('crop-rotate-left'));
            expect(hint().className).toBe('sr-only');
            await press(need('crop-flip'));
            expect(hint().classList).not.toContain('sr-only');
            expect(describedText(asIs()!)).toBe(
                'Keeps the whole picture, without turning or mirroring it.',
            );
        });

        it('draws no Use as is with a fixed ratio or with variants', async () => {
            const first = await openLoaded({ allowOriginal: true, aspectRatio: '1:1' });
            expect(asIs()).toBeUndefined();
            first.unmount();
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
 * that closes on a `document` keydown and skips a cancelled key. The first Escape reports cancel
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
        cleanup();
        document.body.innerHTML = '';
    });

    it('cancels and closes only the crop dialog, with the focus back on its opener', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const onCancel = vi.fn();
        function Host() {
            const [open, setOpen] = useState(false);
            return (
                <>
                    <button type="button" id="crop-opener" onClick={() => setOpen(true)} />
                    <ImageCropDialog
                        open={open}
                        src="blob:fake-image"
                        onApply={() => {}}
                        onCancel={() => {
                            onCancel();
                            setOpen(false);
                        }}
                    />
                </>
            );
        }
        render(<Host />);
        const opener = document.getElementById('crop-opener') as HTMLButtonElement;
        act(() => opener.focus());
        act(() => opener.click());
        await flush();
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const focused = document.activeElement as HTMLElement;
        expect(document.querySelector('[role="dialog"]')?.contains(focused)).toBe(true);

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => void focused.dispatchEvent(event));
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(opener);
    });
});
