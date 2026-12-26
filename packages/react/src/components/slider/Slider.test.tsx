import { useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { FormField } from '../form-field';
import { Slider, type SliderProps } from './Slider';

installDomShims();
beforeAll(() => {
    // jsdom has no pointer capture, which the engine takes on a press and asks about on a move.
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const thumbs = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>('[role="slider"]'));
const part = (container: HTMLElement, slot: string) =>
    container.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
const press = (container: HTMLElement, key: string, index = 0, shiftKey = false) => {
    const thumb = thumbs(container)[index]!;
    act(() => thumb.focus());
    fireEvent.keyDown(thumb, { key, shiftKey });
};

type Value = number | [number, number];

/** A parent that owns the value and records what the slider reports. */
function owned(initial: Value, props: Partial<SliderProps> = {}) {
    const changes: Value[] = [];
    const commits: Value[] = [];
    function Parent() {
        const [value, setValue] = useState<Value>(initial);
        return (
            <Slider
                aria-label="Spare tubes"
                {...props}
                value={value}
                onValueChange={(next) => {
                    changes.push(next);
                    setValue(next);
                }}
                onCommit={(next) => commits.push(next)}
            />
        );
    }
    const view = render(<Parent />);
    return { ...view, changes, commits };
}

/** Lays the control out 100px wide from 0, so a pointer's clientX is the value on 0..100. */
function boxesBySlot(boxes: Record<string, [number, number]>) {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        const [left, right] = boxes[this.dataset.slot ?? ''] ?? [0, 0];
        return { left, right, top: 0, bottom: 0, width: right - left, height: 0 } as DOMRect;
    });
}

function layOut(container: HTMLElement) {
    const control = part(container, 'slider-control')!;
    control.getBoundingClientRect = () =>
        ({ left: 0, right: 100, width: 100, top: 0, bottom: 20, height: 20 }) as DOMRect;
    control.hasPointerCapture = () => true;
    return control;
}

describe('Slider', () => {
    describe('one thumb', () => {
        it('is a slider with its bounds and value, named by aria-label', () => {
            const { container } = render(<Slider aria-label="Spare tubes" value={30} />);
            const [thumb] = thumbs(container);
            expect(thumbs(container)).toHaveLength(1);
            expect(thumb!.getAttribute('aria-valuemin')).toBe('0');
            expect(thumb!.getAttribute('aria-valuemax')).toBe('100');
            expect(thumb!.getAttribute('aria-valuenow')).toBe('30');
            expect(thumb!.getAttribute('aria-label')).toBe('Spare tubes');
            expect(thumb!.getAttribute('tabindex')).toBe('0');
            expect(thumb!.getAttribute('data-slot')).toBe('slider-thumb');
            expect(thumb!.hasAttribute('aria-valuetext')).toBe(false);
            const root = container.firstElementChild!;
            expect(root.getAttribute('data-slot')).toBe('slider');
            expect(root.hasAttribute('role')).toBe(false);
            expect(root.hasAttribute('aria-label')).toBe(false);
        });

        it('steps with the arrows, ten steps with Page keys and Shift, and goes to the ends', () => {
            const { container, changes } = owned(30, { step: 5 });
            press(container, 'ArrowRight');
            press(container, 'ArrowLeft');
            press(container, 'PageUp');
            press(container, 'ArrowUp', 0, true);
            press(container, 'Home');
            press(container, 'End');
            expect(changes).toEqual([35, 30, 80, 100, 0, 100]);
        });

        it('keeps its own value when none is given, starting at min', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <Slider aria-label="Tubes" min={10} max={20} onValueChange={onValueChange} />,
            );
            expect(thumbs(container)[0]!.getAttribute('aria-valuenow')).toBe('10');
            press(container, 'ArrowRight');
            expect(thumbs(container)[0]!.getAttribute('aria-valuenow')).toBe('11');
            expect(onValueChange).toHaveBeenCalledWith(11);
        });

        it('draws a value outside the bounds at the nearer bound', () => {
            const high = render(<Slider aria-label="Tubes" value={150} />);
            expect(thumbs(high.container)[0]!.getAttribute('aria-valuenow')).toBe('100');
            cleanup();
            const low = render(<Slider aria-label="Tubes" value={-10} />);
            expect(thumbs(low.container)[0]!.getAttribute('aria-valuenow')).toBe('0');
        });

        it('calls onCommit with the value when a key press ends, and not for no change', async () => {
            const { container, commits } = owned(100);
            press(container, 'ArrowRight');
            await Promise.resolve();
            expect(commits).toEqual([]);
            press(container, 'ArrowLeft');
            await Promise.resolve();
            expect(commits).toEqual([99]);
        });

        it('says the formatted value, and shows it with the ends', () => {
            const { container } = render(
                <Slider
                    aria-label="Keep"
                    value={18}
                    min={1}
                    max={24}
                    format={(value) => `${value} ${value === 1 ? 'month' : 'months'}`}
                />,
            );
            expect(thumbs(container)[0]!.getAttribute('aria-valuetext')).toBe('18 months');
            expect(part(container, 'slider-value')!.textContent).toBe('18 months');
            expect(part(container, 'slider-min')!.textContent).toBe('1 month');
            expect(part(container, 'slider-max')!.textContent).toBe('24 months');
            expect(part(container, 'slider-min')!.getAttribute('aria-hidden')).toBe('true');
            expect(part(container, 'slider-max')!.getAttribute('aria-hidden')).toBe('true');
        });

        it('draws words of its own at the ends, and keeps format for the value', () => {
            const { container } = render(
                <Slider
                    aria-label="Tyre pressure"
                    value={4}
                    min={2}
                    max={8}
                    format={(value) => `${value} bar`}
                    minLabel="Soft ride"
                    maxLabel="Fast road"
                />,
            );
            expect(part(container, 'slider-min')!.textContent).toBe('Soft ride');
            expect(part(container, 'slider-max')!.textContent).toBe('Fast road');
            expect(part(container, 'slider-min')!.getAttribute('aria-hidden')).toBe('true');
            expect(part(container, 'slider-max')!.getAttribute('aria-hidden')).toBe('true');
            expect(part(container, 'slider-value')!.textContent).toBe('4 bar');
            expect(thumbs(container)[0]!.getAttribute('aria-valuetext')).toBe('4 bar');
            expect(thumbs(container)[0]!.getAttribute('aria-valuemin')).toBe('2');
            expect(thumbs(container)[0]!.getAttribute('aria-valuemax')).toBe('8');
        });

        it('takes words for one end only, and keeps format for the other and for a range', () => {
            const { container } = render(
                <Slider
                    aria-label="Tyre pressure"
                    value={[3, 6]}
                    min={2}
                    max={8}
                    format={(value) => `${value} bar`}
                    maxLabel="Fast road"
                />,
            );
            expect(part(container, 'slider-min')!.textContent).toBe('2 bar');
            expect(part(container, 'slider-max')!.textContent).toBe('Fast road');
            expect(thumbs(container).map((thumb) => thumb.getAttribute('aria-valuetext'))).toEqual([
                '3 bar',
                '6 bar',
            ]);
        });

        it('measures the ends again when their words change, and hides an end they push under the caption', () => {
            // Each end is as wide as its text, 12px a character; the caption sits centred on a
            // marker at 150 of a 300px row.
            vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
                this: HTMLElement,
            ) {
                const slot = this.dataset.slot ?? '';
                const text = (this.textContent ?? '').length * 12;
                const box: Record<string, [number, number]> = {
                    'slider-bounds': [0, 300],
                    'slider-marker': [150, 150],
                    'slider-caption': [0, 90],
                    'slider-min': [0, text],
                    'slider-max': [300 - text, 300],
                };
                const [left, right] = box[slot] ?? [0, 0];
                return {
                    left,
                    right,
                    top: 0,
                    bottom: 0,
                    width: right - left,
                    height: 0,
                } as DOMRect;
            });
            const view = (minLabel?: string) => (
                <Slider
                    aria-label="Tyre pressure"
                    value={3}
                    marker={{ value: 50, label: 'Default' }}
                    minLabel={minLabel}
                />
            );
            const { container, rerender } = render(view());
            expect(part(container, 'slider-min')!.classList.contains('invisible')).toBe(false);
            rerender(view('Soft ride, gentle on tyres'));
            expect(part(container, 'slider-min')!.textContent).toBe('Soft ride, gentle on tyres');
            expect(part(container, 'slider-min')!.classList.contains('invisible')).toBe(true);
            expect(part(container, 'slider-max')!.classList.contains('invisible')).toBe(false);
        });

        it('draws no end words with hideBounds, and describes nothing by them', () => {
            const { container } = render(
                <Slider aria-label="Tyre pressure" value={3} hideBounds minLabel="Soft ride" />,
            );
            expect(part(container, 'slider-bounds')).toBeNull();
            expect(thumbs(container)[0]!.getAttribute('aria-describedby')).toBeNull();
        });

        it('describes each thumb by the end words, after the caption, and keeps them hidden', () => {
            const { container } = render(
                <Slider
                    aria-label="Tyre pressure"
                    defaultValue={[3, 6]}
                    min={2}
                    max={8}
                    minLabel="Soft ride"
                    maxLabel="Fast road"
                    marker={{ value: 4, label: 'Default' }}
                />,
            );
            const said = (index: number) =>
                thumbs(container)
                    [index]!.getAttribute('aria-describedby')!
                    .split(' ')
                    .map((id) => document.getElementById(id)?.textContent);
            expect(said(0)).toEqual(['Default', 'Soft ride', 'Fast road']);
            expect(said(1)).toEqual(['Default', 'Soft ride', 'Fast road']);
            expect(part(container, 'slider-min')!.getAttribute('aria-hidden')).toBe('true');
            expect(part(container, 'slider-max')!.getAttribute('aria-hidden')).toBe('true');
        });

        it('describes a thumb by one end word after a description of the caller', () => {
            const { container } = render(
                <Slider
                    aria-label="Tyre pressure"
                    value={3}
                    maxLabel="Fast road"
                    aria-describedby="pressure-hint"
                />,
            );
            const ids = thumbs(container)[0]!.getAttribute('aria-describedby')!.split(' ');
            expect(ids[0]).toBe('pressure-hint');
            expect(ids).toHaveLength(2);
            expect(document.getElementById(ids[1]!)?.textContent).toBe('Fast road');
            expect(part(container, 'slider-min')!.getAttribute('id')).toBeNull();
        });

        it('describes nothing by the numbers, nor by an empty word, which draws none', () => {
            const { container } = render(
                <Slider
                    aria-label="Tyre pressure"
                    value={3}
                    format={(value) => `${value} bar`}
                    minLabel=""
                />,
            );
            expect(part(container, 'slider-min')!.textContent).toBe('');
            expect(part(container, 'slider-max')!.textContent).toBe('100 bar');
            expect(thumbs(container)[0]!.getAttribute('aria-describedby')).toBeNull();
        });

        it('hides the value and the ends on request', () => {
            const { container } = render(
                <Slider aria-label="Tubes" value={3} hideValue hideBounds />,
            );
            expect(part(container, 'slider-value')).toBeNull();
            expect(part(container, 'slider-bounds')).toBeNull();
        });

        it('draws look A: the track, the fill and the thumb', () => {
            const { container } = render(<Slider aria-label="Tubes" value={40} />);
            const root = container.firstElementChild!;
            expect(root.classList).toContain('[--brix-slider-thumb:1rem]');
            expect(root.classList).toContain('[--brix-slider-track:0.25rem]');
            const track = part(container, 'slider-track')!.classList;
            for (const name of ['bg-muted', 'h-(--brix-slider-track)', 'rounded-full']) {
                expect(track).toContain(name);
            }
            expect(part(container, 'slider-range')!.classList).toContain('bg-primary');
            const thumb = thumbs(container)[0]!.classList;
            for (const name of [
                'bg-background',
                'inset-ring-2',
                'inset-ring-primary',
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
                'hover:ring-4',
                'hover:ring-primary/15',
                'data-dragging:ring-6',
                'data-dragging:ring-primary/20',
            ]) {
                expect(thumb).toContain(name);
            }
            expect(part(container, 'slider-control')!.classList).toContain('h-5');
        });

        it('marks the thumb and the row while a pointer drags', () => {
            const { container } = owned(40);
            const control = layOut(container);
            fireEvent.pointerDown(control, { button: 0, clientX: 60, pointerId: 1 });
            expect(control.getAttribute('data-dragging')).toBe('');
            expect(thumbs(container)[0]!.getAttribute('data-dragging')).toBe('');
            fireEvent.pointerUp(control, { pointerId: 1 });
            expect(control.hasAttribute('data-dragging')).toBe(false);
            expect(thumbs(container)[0]!.hasAttribute('data-dragging')).toBe(false);
        });
    });

    describe('disabled and invalid', () => {
        it('fades the whole slider by half and takes no key', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <Slider aria-label="Tubes" value={30} disabled onValueChange={onValueChange} />,
            );
            expect(container.firstElementChild!.classList).toContain('opacity-50');
            const thumb = thumbs(container)[0]!;
            expect(thumb.hasAttribute('tabindex')).toBe(false);
            expect(thumb.getAttribute('data-disabled')).toBe('');
            expect(thumb.getAttribute('aria-disabled')).toBe('true');
            expect(thumb.classList).not.toContain('hover:ring-4');
            fireEvent.keyDown(thumb, { key: 'ArrowRight' });
            expect(onValueChange).not.toHaveBeenCalled();
            const control = part(container, 'slider-control')!;
            fireEvent.pointerDown(control, { button: 0, clientX: 60 });
            expect(control.hasAttribute('data-dragging')).toBe(false);
        });

        it('puts aria-invalid on the thumb, which draws the invalid look', () => {
            const { container } = render(<Slider aria-label="Tubes" value={30} aria-invalid />);
            const thumb = thumbs(container)[0]!;
            expect(thumb.getAttribute('aria-invalid')).toBe('true');
            expect(container.firstElementChild!.hasAttribute('aria-invalid')).toBe(false);
            for (const name of [
                'aria-invalid:inset-ring-destructive',
                'aria-invalid:ring-3',
                'aria-invalid:ring-destructive/20',
                'dark:aria-invalid:ring-destructive/40',
            ]) {
                expect(thumb.classList).toContain(name);
            }
        });
    });

    describe('a range', () => {
        const days = (value: number) => `${value} days`;

        it('draws two thumbs named From and To in a group, and the value with one unit', () => {
            const { container } = render(
                <Slider aria-label="Spare tubes" value={[10, 40]} format={days} />,
            );
            const root = container.firstElementChild!;
            expect(root.getAttribute('role')).toBe('group');
            expect(root.getAttribute('aria-label')).toBe('Spare tubes');
            const [from, to] = thumbs(container);
            expect(from!.getAttribute('aria-label')).toBe('From');
            expect(to!.getAttribute('aria-label')).toBe('To');
            expect(from!.getAttribute('aria-valuetext')).toBe('10 days');
            expect(to!.getAttribute('aria-valuetext')).toBe('40 days');
            expect(part(container, 'slider-value')!.textContent).toBe('10 – 40 days');
        });

        it('names the thumbs in the provided wording', () => {
            const { container } = render(
                <UiLabelsProvider labels={{ sliderFrom: 'Von', sliderTo: 'Bis' }}>
                    <Slider aria-label="Window" value={[1, 2]} />
                </UiLabelsProvider>,
            );
            expect(thumbs(container).map((thumb) => thumb.getAttribute('aria-label'))).toEqual([
                'Von',
                'Bis',
            ]);
        });

        it('moves each thumb by keyboard and reports a pair', () => {
            const { container, changes } = owned([10, 40]);
            press(container, 'ArrowRight', 0);
            press(container, 'ArrowLeft', 1);
            expect(changes).toEqual([
                [11, 40],
                [11, 39],
            ]);
        });

        it('lets the thumbs meet and never pass by keyboard', () => {
            const { container, changes, commits } = owned([30, 30]);
            press(container, 'ArrowRight', 0);
            press(container, 'PageUp', 0);
            press(container, 'ArrowLeft', 1);
            expect(changes).toEqual([]);
            expect(commits).toEqual([]);
            press(container, 'ArrowRight', 1);
            press(container, 'ArrowLeft', 0);
            expect(changes).toEqual([
                [30, 31],
                [29, 31],
            ]);
        });

        it('sends Home and End to the thumb that has focus, as far as the other', () => {
            const { container, changes } = owned([10, 40]);
            press(container, 'Home', 1);
            press(container, 'End', 0);
            press(container, 'Home', 0);
            press(container, 'End', 1);
            // End on the first thumb, which already meets the second, moves nothing.
            expect(changes).toEqual([
                [10, 10],
                [0, 10],
                [0, 100],
            ]);
            expect(document.activeElement).toBe(thumbs(container)[1]);
        });

        it('moves the focused thumb with Home where the other already sits at min', () => {
            const { container, changes, commits } = owned([0, 40]);
            press(container, 'Home', 1);
            expect(changes).toEqual([[0, 0]]);
            expect(commits).toEqual([[0, 0]]);
            expect(document.activeElement).toBe(thumbs(container)[1]);
        });

        it('holds the dragged thumb at the other, and keeps focus on it', async () => {
            const { container, changes, commits } = owned([10, 40]);
            const control = layOut(container);
            fireEvent.pointerDown(control, { button: 0, clientX: 25, pointerId: 1 });
            fireEvent.pointerMove(control, { clientX: 55, pointerId: 1 });
            expect(changes).toEqual([
                [25, 40],
                [40, 40],
            ]);
            expect(document.activeElement).toBe(thumbs(container)[0]);
            expect(thumbs(container)[0]!.getAttribute('data-dragging')).toBe('');
            fireEvent.pointerMove(control, { clientX: 30, pointerId: 1 });
            fireEvent.pointerUp(control, { pointerId: 1 });
            await Promise.resolve();
            expect(changes.at(-1)).toEqual([30, 40]);
            expect(commits).toEqual([[30, 40]]);
        });

        it('gives a met pair to the thumb a drag travels toward', () => {
            const { container, changes } = owned([30, 30]);
            const control = layOut(container);
            fireEvent.pointerDown(control, { button: 0, clientX: 25, pointerId: 1 });
            fireEvent.pointerUp(control, { pointerId: 1 });
            expect(changes).toEqual([[25, 30]]);
            cleanup();
            const again = owned([30, 30]);
            const row = layOut(again.container);
            fireEvent.pointerDown(row, { button: 0, clientX: 36, pointerId: 1 });
            expect(again.changes).toEqual([[30, 36]]);
        });

        it('draws a pair given out of order in order', () => {
            const { container } = render(<Slider aria-label="Window" value={[60, 20]} />);
            expect(thumbs(container).map((t) => t.getAttribute('aria-valuenow'))).toEqual([
                '20',
                '60',
            ]);
        });
    });

    describe('the marker and the ticks', () => {
        it('draws a tick across the track and a caption that describes the thumb', () => {
            const { container } = render(
                <Slider
                    aria-label="Keep"
                    aria-describedby="hint"
                    value={18}
                    min={1}
                    max={24}
                    marker={{ value: 12, label: 'Default: 12 months' }}
                />,
            );
            const marker = part(container, 'slider-marker')!;
            expect(marker.getAttribute('aria-hidden')).toBe('true');
            expect(marker.style.left).toContain(
                'calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.4782',
            );
            const caption = part(container, 'slider-caption')!;
            expect(caption.textContent).toBe('Default: 12 months');
            const described = thumbs(container)[0]!.getAttribute('aria-describedby')!.split(' ');
            expect(described).toEqual(['hint', caption.id]);
        });

        it('draws a marker without a caption, and no bounds line when both are left out', () => {
            const { container } = render(
                <Slider aria-label="Tubes" value={3} marker={{ value: 5 }} hideBounds />,
            );
            expect(part(container, 'slider-marker')).not.toBeNull();
            expect(part(container, 'slider-bounds')).toBeNull();
            expect(thumbs(container)[0]!.hasAttribute('aria-describedby')).toBe(false);
        });

        it('does not draw an end label the caption would cover', () => {
            const boxes: Record<string, [number, number]> = {
                'slider-min': [0, 40],
                'slider-caption': [30, 120],
                'slider-max': [260, 300],
            };
            vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
                this: HTMLElement,
            ) {
                const [left, right] = boxes[this.dataset.slot ?? ''] ?? [0, 0];
                return {
                    left,
                    right,
                    top: 0,
                    bottom: 0,
                    width: right - left,
                    height: 0,
                } as DOMRect;
            });
            const { container } = render(
                <Slider aria-label="Tubes" value={3} marker={{ value: 1, label: 'Default: 1' }} />,
            );
            expect(part(container, 'slider-min')!.classList).toContain('invisible');
            expect(part(container, 'slider-max')!.classList).not.toContain('invisible');
        });

        it('holds a caption that would spill past an end to that end, and centres the rest', () => {
            const at = (marker: [number, number]) => {
                boxesBySlot({
                    'slider-bounds': [0, 300],
                    'slider-marker': marker,
                    'slider-caption': [0, 90],
                    'slider-min': [0, 10],
                    'slider-max': [280, 300],
                });
                const { container } = render(
                    <Slider
                        aria-label="Spokes"
                        value={50}
                        marker={{ value: 50, label: 'Reorder at 0%' }}
                    />,
                );
                const caption = part(container, 'slider-caption')!;
                const seen = {
                    align: caption.getAttribute('data-align'),
                    classes: [...caption.classList],
                    left: caption.style.left,
                };
                cleanup();
                vi.restoreAllMocks();
                return seen;
            };
            const start = at([4, 6]);
            expect(start.align).toBe('start');
            expect(start.classes).toContain('start-0');
            expect(start.classes).not.toContain('-translate-x-1/2');
            expect(start.left).toBe('');
            const end = at([294, 296]);
            expect(end.align).toBe('end');
            expect(end.classes).toContain('end-0');
            expect(end.left).toBe('');
            const middle = at([149, 151]);
            expect(middle.align).toBe('center');
            expect(middle.classes).toContain('-translate-x-1/2');
            expect(middle.left).not.toBe('');
        });

        it('hides the end label a caption held to that end covers', () => {
            boxesBySlot({
                'slider-bounds': [0, 300],
                'slider-marker': [4, 6],
                'slider-caption': [-40, 50],
                'slider-min': [0, 10],
                'slider-max': [280, 300],
            });
            const { container } = render(
                <Slider
                    aria-label="Spokes"
                    value={50}
                    marker={{ value: 0, label: 'Reorder at 0%' }}
                />,
            );
            expect(part(container, 'slider-min')!.classList).toContain('invisible');
            expect(part(container, 'slider-max')!.classList).not.toContain('invisible');
        });

        it('draws a tick at every step behind a prop, and none above 21 stops', () => {
            const stepped = render(<Slider aria-label="T" value={25} max={50} step={5} ticks />);
            expect(stepped.container.querySelectorAll('[data-slot="slider-tick"]')).toHaveLength(
                11,
            );
            expect(part(stepped.container, 'slider-control')!.classList).toContain('h-7');
            cleanup();
            const fine = render(<Slider aria-label="T" value={25} ticks />);
            expect(fine.container.querySelectorAll('[data-slot="slider-tick"]')).toHaveLength(0);
            expect(part(fine.container, 'slider-control')!.classList).not.toContain('h-7');
            cleanup();
            const none = render(<Slider aria-label="T" value={25} max={50} step={5} />);
            expect(none.container.querySelectorAll('[data-slot="slider-tick"]')).toHaveLength(0);
        });
    });

    describe('in a FormField', () => {
        it('puts the value at the end of the label line, named by the field', () => {
            const { container } = render(
                <FormField
                    id="keep"
                    label="Keep finished jobs for"
                    hint="Older jobs move to the archive."
                >
                    {(field) => (
                        <Slider
                            {...field.attrs}
                            value={18}
                            min={1}
                            max={24}
                            format={(value) => `${value} months`}
                        />
                    )}
                </FormField>,
            );
            expect(part(container, 'form-field-label-end')!.textContent).toBe('18 months');
            expect(part(container, 'slider-value')).toBeNull();
            const thumb = thumbs(container)[0]!;
            expect(thumb.id).toBe('keep');
            expect(thumb.getAttribute('aria-labelledby')).toBe('keep-label');
            expect(thumb.getAttribute('aria-describedby')).toBe('keep-hint');
        });

        it('leaves the label line alone with hideValue', () => {
            const { container } = render(
                <FormField label="Spare tubes">
                    {(field) => <Slider {...field.attrs} value={4} hideValue />}
                </FormField>,
            );
            expect(part(container, 'form-field-label-line')).toBeNull();
        });
    });

    it('submits its value under its name inside a form', () => {
        const { container } = render(
            <form>
                <Slider aria-label="Tubes" value={7} name="tubes" />
            </form>,
        );
        const data = new FormData(container.querySelector('form')!);
        expect([...data.entries()]).toEqual([['tubes', '7']]);
    });

    it('says each thumb of a disabled range is disabled, and an enabled one is not', () => {
        const off = render(<Slider aria-label="Window" value={[10, 40]} disabled />);
        expect(thumbs(off.container).map((t) => t.getAttribute('aria-disabled'))).toEqual([
            'true',
            'true',
        ]);
        cleanup();
        const on = render(<Slider aria-label="Window" value={[10, 40]} />);
        expect(thumbs(on.container).some((t) => t.hasAttribute('aria-disabled'))).toBe(false);
    });

    it('submits each end of a range, and nothing while disabled', () => {
        const range = render(
            <form>
                <Slider aria-label="Window" value={[10, 40]} name="window" />
            </form>,
        );
        expect([...new FormData(range.container.querySelector('form')!).entries()]).toEqual([
            ['window[]', '10'],
            ['window[]', '40'],
        ]);
        cleanup();
        const off = render(
            <form>
                <Slider aria-label="Window" value={[10, 40]} name="window" disabled />
            </form>,
        );
        expect([...new FormData(off.container.querySelector('form')!).entries()]).toEqual([]);
    });

    describe('tabIndex', () => {
        it('takes a single thumb out of the tab order with -1, and keeps its keys', () => {
            const view = owned(30, { tabIndex: -1 });
            const [thumb] = thumbs(view.container);
            expect(thumb!.getAttribute('tabindex')).toBe('-1');
            expect(view.container.firstElementChild!.hasAttribute('tabindex')).toBe(false);
            press(view.container, 'ArrowRight');
            expect(view.changes).toEqual([31]);
        });

        it('gives both ends of a range the value, and the group none', () => {
            const view = owned([10, 40], { tabIndex: -1 });
            expect(thumbs(view.container).map((t) => t.getAttribute('tabindex'))).toEqual([
                '-1',
                '-1',
            ]);
            expect(view.container.firstElementChild!.hasAttribute('tabindex')).toBe(false);
            press(view.container, 'ArrowRight', 1);
            expect(view.changes).toEqual([[10, 41]]);
        });

        it('keeps 0 on the thumbs, follows a change, and drops it while disabled', () => {
            const view = render(<Slider aria-label="Window" value={[10, 40]} tabIndex={0} />);
            const tabs = () => thumbs(view.container).map((t) => t.getAttribute('tabindex'));
            expect(tabs()).toEqual(['0', '0']);
            expect(view.container.firstElementChild!.hasAttribute('tabindex')).toBe(false);
            view.rerender(<Slider aria-label="Window" value={[10, 40]} tabIndex={-1} />);
            expect(tabs()).toEqual(['-1', '-1']);
            cleanup();
            const off = render(<Slider aria-label="Tubes" value={30} disabled tabIndex={0} />);
            expect(thumbs(off.container)[0]!.hasAttribute('tabindex')).toBe(false);
            expect(off.container.firstElementChild!.hasAttribute('tabindex')).toBe(false);
        });

        // The markup with no `tabIndex`, pinned before the prop was routed to the thumbs. The id the
        // caption takes from `useId` counts every render of the run, so it is written out.
        const markup = (container: HTMLElement) =>
            container.innerHTML.replace(/_r_\w+_-marker/g, 'ID-marker');
        it('leaves the markup as it was when none is given', () => {
            const one = render(
                <Slider aria-label="Tubes" value={30} marker={{ value: 50, label: 'Usual' }} />,
            );
            expect(markup(one.container)).toMatchInlineSnapshot(
                `"<div data-slot="slider" class="grid min-w-0 gap-1.5 [--brix-slider-thumb:1rem] [--brix-slider-track:0.25rem]"><div data-slot="slider-value" class="text-end text-sm leading-none font-semibold text-foreground tabular-nums">30</div><span dir="ltr" data-orientation="horizontal" data-slot="slider-control" class="relative flex h-5 w-full cursor-pointer touch-none items-center select-none data-dragging:cursor-grabbing" style="--radix-slider-thumb-transform: translateX(-50%);"><span data-orientation="horizontal" data-slot="slider-track" class="relative h-(--brix-slider-track) grow overflow-hidden rounded-full bg-muted"><span data-orientation="horizontal" data-slot="slider-range" class="absolute h-full bg-primary" style="left: 0%; right: 70%;"></span></span><span data-slot="slider-marker" aria-hidden="true" class="pointer-events-none absolute top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-[1px] bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.5);"></span><span style="transform: var(--radix-slider-thumb-transform); position: absolute; left: calc(30% + 0px);"><span role="slider" aria-label="Tubes" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" data-orientation="horizontal" tabindex="0" data-slot="slider-thumb" aria-describedby="ID-marker" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer hover:ring-4 hover:ring-primary/15 data-dragging:cursor-grabbing data-dragging:ring-6 data-dragging:ring-primary/20 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" style="" data-radix-collection-item="" aria-valuenow="30"></span></span></span><div data-slot="slider-bounds" class="relative h-4 text-xs leading-4 text-muted-foreground tabular-nums"><span data-slot="slider-min" aria-hidden="true" class="absolute left-0">0</span><span id="ID-marker" data-slot="slider-caption" data-align="center" class="absolute whitespace-nowrap -translate-x-1/2" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.5);">Usual</span><span data-slot="slider-max" aria-hidden="true" class="absolute right-0">100</span></div></div>"`,
            );
            cleanup();
            const range = render(
                <Slider aria-label="Window" value={[10, 40]} name="window" ticks step={10} />,
            );
            expect(markup(range.container)).toMatchInlineSnapshot(
                `"<div aria-label="Window" role="group" data-slot="slider" class="grid min-w-0 gap-1.5 [--brix-slider-thumb:1rem] [--brix-slider-track:0.25rem]"><div data-slot="slider-value" class="text-end text-sm leading-none font-semibold text-foreground tabular-nums">10 – 40</div><span dir="ltr" data-orientation="horizontal" data-slot="slider-control" class="relative flex w-full cursor-pointer touch-none items-center select-none data-dragging:cursor-grabbing h-7" style="--radix-slider-thumb-transform: translateX(-50%);"><span data-orientation="horizontal" data-slot="slider-track" class="relative h-(--brix-slider-track) grow overflow-hidden rounded-full bg-muted"><span data-orientation="horizontal" data-slot="slider-range" class="absolute h-full bg-primary" style="left: 10%; right: 60%;"></span></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.1);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.2);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.3);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.4);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.5);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.6);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.7);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.8);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.9);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 1);"></span><span style="transform: var(--radix-slider-thumb-transform); position: absolute; left: calc(10% + 0px);"><span role="slider" aria-label="From" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" data-orientation="horizontal" tabindex="0" data-slot="slider-thumb" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer hover:ring-4 hover:ring-primary/15 data-dragging:cursor-grabbing data-dragging:ring-6 data-dragging:ring-primary/20 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" style="" data-radix-collection-item="" aria-valuenow="10"></span></span><span style="transform: var(--radix-slider-thumb-transform); position: absolute; left: calc(40% + 0px);"><span role="slider" aria-label="To" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" data-orientation="horizontal" tabindex="0" data-slot="slider-thumb" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer hover:ring-4 hover:ring-primary/15 data-dragging:cursor-grabbing data-dragging:ring-6 data-dragging:ring-primary/20 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" style="" data-radix-collection-item="" aria-valuenow="40"></span></span></span><input type="hidden" value="10" name="window[]"><input type="hidden" value="40" name="window[]"><div data-slot="slider-bounds" class="relative h-4 text-xs leading-4 text-muted-foreground tabular-nums"><span data-slot="slider-min" aria-hidden="true" class="absolute left-0">0</span><span data-slot="slider-max" aria-hidden="true" class="absolute right-0">100</span></div></div>"`,
            );
            cleanup();
            const off = render(<Slider aria-label="Window" value={[10, 40]} disabled hideBounds />);
            expect(markup(off.container)).toMatchInlineSnapshot(
                `"<div aria-label="Window" role="group" data-slot="slider" class="grid min-w-0 gap-1.5 [--brix-slider-thumb:1rem] [--brix-slider-track:0.25rem] opacity-50"><div data-slot="slider-value" class="text-end text-sm leading-none font-semibold text-foreground tabular-nums">10 – 40</div><span dir="ltr" data-orientation="horizontal" aria-disabled="true" data-disabled="" data-slot="slider-control" class="relative flex h-5 w-full touch-none items-center select-none data-dragging:cursor-grabbing cursor-not-allowed" style="--radix-slider-thumb-transform: translateX(-50%);"><span data-disabled="" data-orientation="horizontal" data-slot="slider-track" class="relative h-(--brix-slider-track) grow overflow-hidden rounded-full bg-muted"><span data-orientation="horizontal" data-disabled="" data-slot="slider-range" class="absolute h-full bg-primary" style="left: 10%; right: 60%;"></span></span><span style="transform: var(--radix-slider-thumb-transform); position: absolute; left: calc(10% + 0px);"><span role="slider" aria-label="From" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" data-orientation="horizontal" data-disabled="" data-slot="slider-thumb" aria-disabled="true" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-not-allowed aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" style="" data-radix-collection-item="" aria-valuenow="10"></span></span><span style="transform: var(--radix-slider-thumb-transform); position: absolute; left: calc(40% + 0px);"><span role="slider" aria-label="To" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" data-orientation="horizontal" data-disabled="" data-slot="slider-thumb" aria-disabled="true" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-not-allowed aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" style="" data-radix-collection-item="" aria-valuenow="40"></span></span></span></div>"`,
            );
        });
    });

    it('puts other props and handlers on the root', () => {
        const onClick = vi.fn();
        const { container } = render(
            <Slider
                aria-label="Tubes"
                value={3}
                data-testid="tubes"
                className="w-64"
                onClick={onClick}
            />,
        );
        const root = container.firstElementChild as HTMLElement;
        expect(root.getAttribute('data-testid')).toBe('tubes');
        expect(root.classList).toContain('w-64');
        fireEvent.click(root);
        expect(onClick).toHaveBeenCalledTimes(1);
    });
});

describe('Slider types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof Slider>[0]>[] = [
            // @ts-expect-error — the root writes its own `role`, `group` on a range and none on one thumb
            { role: 'textbox' },
        ];
        expect(written).toHaveLength(1);
    });
});
