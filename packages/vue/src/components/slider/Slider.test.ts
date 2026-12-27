import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { SliderRoot } from 'reka-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { provideUiLabels } from '../../labels';
import { FormField } from '../form-field';
import type { FormFieldSlotProps } from '../form-field';
import Slider from './Slider.vue';

/** jsdom has no `ResizeObserver`, which the engine measures each thumb with. */
class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    // jsdom has no pointer capture, which the engine takes on a press.
    HTMLElement.prototype.setPointerCapture = () => {};
    HTMLElement.prototype.releasePointerCapture = () => {};
    HTMLElement.prototype.hasPointerCapture = () => false;
});
afterEach(() => {
    vi.unstubAllGlobals();
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

/** Mounts a slider and lets the engine find its thumbs, which it does after the first render. */
async function make(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(Slider, {
        props: { 'aria-label': 'Spare tubes', ...props },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await flushPromises();
    return wrapper;
}

const thumbs = (wrapper: VueWrapper) => wrapper.findAll('[role="slider"]');
const press = async (wrapper: VueWrapper, key: string, index = 0, shiftKey = false) => {
    const thumb = thumbs(wrapper)[index]!;
    (thumb.element as HTMLElement).focus();
    await thumb.trigger('keydown', { key, shiftKey });
    await flushPromises();
};
const values = (wrapper: VueWrapper) =>
    (wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);

function boxesBySlot(boxes: Record<string, [number, number]>) {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
    ) {
        const [left, right] = boxes[this.dataset.slot ?? ''] ?? [0, 0];
        return { left, right, top: 0, bottom: 0, width: right - left, height: 0 } as DOMRect;
    });
}

describe('Slider', () => {
    describe('one thumb', () => {
        it('is a slider with its bounds and value, named by aria-label', async () => {
            const wrapper = await make({ modelValue: 30 });
            const [thumb] = thumbs(wrapper);
            expect(thumbs(wrapper)).toHaveLength(1);
            expect(thumb!.attributes()).toMatchObject({
                'aria-valuemin': '0',
                'aria-valuemax': '100',
                'aria-valuenow': '30',
                'aria-label': 'Spare tubes',
                tabindex: '0',
                'data-slot': 'slider-thumb',
            });
            expect(thumb!.attributes('aria-valuetext')).toBeUndefined();
            expect(wrapper.attributes('data-slot')).toBe('slider');
            expect(wrapper.attributes('role')).toBeUndefined();
        });

        it('steps with the arrows, ten steps with Page keys and Shift, and goes to the ends', async () => {
            const wrapper = await make({ modelValue: 30, step: 5 });
            await press(wrapper, 'ArrowRight');
            await wrapper.setProps({ modelValue: 35 });
            await press(wrapper, 'ArrowLeft');
            await press(wrapper, 'PageUp');
            await press(wrapper, 'ArrowUp', 0, true);
            await press(wrapper, 'Home');
            await press(wrapper, 'End');
            expect(values(wrapper)).toEqual([35, 30, 85, 85, 0, 100]);
        });

        it('keeps its own value when none is given, starting at min', async () => {
            const wrapper = await make({ min: 10, max: 20 });
            expect(thumbs(wrapper)[0]!.attributes('aria-valuenow')).toBe('10');
            await press(wrapper, 'ArrowRight');
            expect(thumbs(wrapper)[0]!.attributes('aria-valuenow')).toBe('11');
            expect(values(wrapper)).toEqual([11]);
        });

        it('draws a value outside the bounds at the nearer bound', async () => {
            const wrapper = await make({ modelValue: 150, max: 100 });
            expect(thumbs(wrapper)[0]!.attributes('aria-valuenow')).toBe('100');
            const low = await make({ modelValue: -10 });
            expect(thumbs(low)[0]!.attributes('aria-valuenow')).toBe('0');
        });

        it('emits commit with the value when a key press ends, and not for no change', async () => {
            const wrapper = await make({ modelValue: 100 });
            await press(wrapper, 'ArrowRight');
            expect(wrapper.emitted('commit')).toBeUndefined();
            await press(wrapper, 'ArrowLeft');
            expect(wrapper.emitted('commit')).toEqual([[99]]);
        });

        it('says the formatted value, and shows it with the ends', async () => {
            const wrapper = await make({
                modelValue: 18,
                min: 1,
                max: 24,
                format: (value: number) => `${value} ${value === 1 ? 'month' : 'months'}`,
            });
            expect(thumbs(wrapper)[0]!.attributes('aria-valuetext')).toBe('18 months');
            expect(wrapper.get('[data-slot="slider-value"]').text()).toBe('18 months');
            expect(wrapper.get('[data-slot="slider-min"]').text()).toBe('1 month');
            expect(wrapper.get('[data-slot="slider-max"]').text()).toBe('24 months');
            expect(wrapper.get('[data-slot="slider-min"]').attributes('aria-hidden')).toBe('true');
            expect(wrapper.get('[data-slot="slider-max"]').attributes('aria-hidden')).toBe('true');
        });

        it('draws words of its own at the ends, and keeps format for the value', async () => {
            const format = (value: number) => `${value} bar`;
            const wrapper = await make({
                modelValue: 4,
                min: 2,
                max: 8,
                format,
                minLabel: 'Soft ride',
                maxLabel: 'Fast road',
            });
            expect(wrapper.get('[data-slot="slider-min"]').text()).toBe('Soft ride');
            expect(wrapper.get('[data-slot="slider-max"]').text()).toBe('Fast road');
            expect(wrapper.get('[data-slot="slider-min"]').attributes('aria-hidden')).toBe('true');
            expect(wrapper.get('[data-slot="slider-max"]').attributes('aria-hidden')).toBe('true');
            expect(wrapper.get('[data-slot="slider-value"]').text()).toBe('4 bar');
            expect(thumbs(wrapper)[0]!.attributes('aria-valuetext')).toBe('4 bar');
            expect(thumbs(wrapper)[0]!.attributes('aria-valuemin')).toBe('2');
            expect(thumbs(wrapper)[0]!.attributes('aria-valuemax')).toBe('8');
        });

        it('takes words for one end only, and keeps format for the other and for a range', async () => {
            const wrapper = await make({
                modelValue: [3, 6],
                min: 2,
                max: 8,
                format: (value: number) => `${value} bar`,
                maxLabel: 'Fast road',
            });
            expect(wrapper.get('[data-slot="slider-min"]').text()).toBe('2 bar');
            expect(wrapper.get('[data-slot="slider-max"]').text()).toBe('Fast road');
            expect(thumbs(wrapper).map((thumb) => thumb.attributes('aria-valuetext'))).toEqual([
                '3 bar',
                '6 bar',
            ]);
        });

        it('measures the ends again when their words change, and hides an end they push under the caption', async () => {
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
            const wrapper = await make({ modelValue: 3, marker: { value: 50, label: 'Default' } });
            await nextTick();
            const min = () => wrapper.get('[data-slot="slider-min"]');
            expect(min().classes()).not.toContain('invisible');
            await wrapper.setProps({ minLabel: 'Soft ride, gentle on tyres' });
            await flushPromises();
            expect(min().text()).toBe('Soft ride, gentle on tyres');
            expect(min().classes()).toContain('invisible');
            expect(wrapper.get('[data-slot="slider-max"]').classes()).not.toContain('invisible');
        });

        it('draws no end words with hideBounds, and describes nothing by them', async () => {
            const wrapper = await make({ modelValue: 3, hideBounds: true, minLabel: 'Soft ride' });
            expect(wrapper.find('[data-slot="slider-bounds"]').exists()).toBe(false);
            expect(thumbs(wrapper)[0]!.attributes('aria-describedby')).toBeUndefined();
        });

        it('describes each thumb by the end words, after the caption, and keeps them hidden', async () => {
            const wrapper = await make({
                modelValue: [3, 6],
                min: 2,
                max: 8,
                minLabel: 'Soft ride',
                maxLabel: 'Fast road',
                marker: { value: 4, label: 'Default' },
            });
            const said = (index: number) =>
                thumbs(wrapper)
                    [index]!.attributes('aria-describedby')!
                    .split(' ')
                    .map((id) => document.getElementById(id)?.textContent);
            expect(said(0)).toEqual(['Default', 'Soft ride', 'Fast road']);
            expect(said(1)).toEqual(['Default', 'Soft ride', 'Fast road']);
            expect(wrapper.get('[data-slot="slider-min"]').attributes('aria-hidden')).toBe('true');
            expect(wrapper.get('[data-slot="slider-max"]').attributes('aria-hidden')).toBe('true');
        });

        it('describes a thumb by one end word after a description of the caller', async () => {
            const wrapper = await make({
                modelValue: 3,
                maxLabel: 'Fast road',
                'aria-describedby': 'pressure-hint',
            });
            const ids = thumbs(wrapper)[0]!.attributes('aria-describedby')!.split(' ');
            expect(ids[0]).toBe('pressure-hint');
            expect(ids).toHaveLength(2);
            expect(document.getElementById(ids[1]!)?.textContent).toBe('Fast road');
            expect(wrapper.get('[data-slot="slider-min"]').attributes('id')).toBeUndefined();
        });

        it('describes nothing by the numbers, nor by an empty word, which draws none', async () => {
            const wrapper = await make({
                modelValue: 3,
                format: (value: number) => `${value} bar`,
                minLabel: '',
            });
            expect(wrapper.get('[data-slot="slider-min"]').text()).toBe('');
            expect(wrapper.get('[data-slot="slider-max"]').text()).toBe('100 bar');
            expect(thumbs(wrapper)[0]!.attributes('aria-describedby')).toBeUndefined();
        });

        it('hides the value and the ends on request', async () => {
            const wrapper = await make({ modelValue: 3, hideValue: true, hideBounds: true });
            expect(wrapper.find('[data-slot="slider-value"]').exists()).toBe(false);
            expect(wrapper.find('[data-slot="slider-bounds"]').exists()).toBe(false);
        });

        it('draws look A: the track, the fill and the thumb', async () => {
            const wrapper = await make({ modelValue: 40 });
            expect(wrapper.classes()).toEqual(
                expect.arrayContaining([
                    '[--brix-slider-thumb:1rem]',
                    '[--brix-slider-track:0.25rem]',
                ]),
            );
            expect(wrapper.get('[data-slot="slider-track"]').classes()).toEqual(
                expect.arrayContaining(['bg-muted', 'h-(--brix-slider-track)', 'rounded-full']),
            );
            expect(wrapper.get('[data-slot="slider-range"]').classes()).toContain('bg-primary');
            const thumb = wrapper.get('[data-slot="slider-thumb"]');
            expect(thumb.classes()).toEqual(
                expect.arrayContaining([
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
                ]),
            );
            expect(wrapper.get('[data-slot="slider-control"]').classes()).toContain('h-5');
        });

        it('marks the thumb and the row while a pointer drags', async () => {
            const wrapper = await make({ modelValue: 40 });
            const control = wrapper.get('[data-slot="slider-control"]');
            await control.trigger('pointerdown');
            expect(control.attributes('data-dragging')).toBe('');
            expect(wrapper.get('[role="slider"]').attributes('data-dragging')).toBe('');
            await control.trigger('pointerup');
            expect(control.attributes('data-dragging')).toBeUndefined();
            expect(wrapper.get('[role="slider"]').attributes('data-dragging')).toBeUndefined();
        });
    });

    describe('disabled and invalid', () => {
        it('fades the whole slider by half and takes no key', async () => {
            const wrapper = await make({ modelValue: 30, disabled: true });
            expect(wrapper.classes()).toContain('opacity-50');
            const thumb = thumbs(wrapper)[0]!;
            expect(thumb.attributes('tabindex')).toBeUndefined();
            expect(thumb.attributes('data-disabled')).toBe('');
            expect(thumb.attributes('aria-disabled')).toBe('true');
            expect(thumb.classes()).not.toContain('hover:ring-4');
            await thumb.trigger('keydown', { key: 'ArrowRight' });
            await flushPromises();
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            const control = wrapper.get('[data-slot="slider-control"]');
            await control.trigger('pointerdown');
            expect(control.attributes('data-dragging')).toBeUndefined();
        });

        it('takes the disabled attribute a field hands it', async () => {
            const wrapper = await make({ modelValue: 30 }, { disabled: true });
            expect(wrapper.classes()).toContain('opacity-50');
            expect(wrapper.attributes('disabled')).toBeUndefined();
        });

        it('puts aria-invalid on the thumb, which draws the invalid look', async () => {
            const wrapper = await make({ modelValue: 30 }, { 'aria-invalid': 'true' });
            const thumb = thumbs(wrapper)[0]!;
            expect(thumb.attributes('aria-invalid')).toBe('true');
            expect(wrapper.attributes('aria-invalid')).toBeUndefined();
            expect(thumb.classes()).toEqual(
                expect.arrayContaining([
                    'aria-invalid:inset-ring-destructive',
                    'aria-invalid:ring-3',
                    'aria-invalid:ring-destructive/20',
                    'dark:aria-invalid:ring-destructive/40',
                ]),
            );
        });
    });

    describe('a range', () => {
        const days = (value: number) => `${value} days`;

        it('draws two thumbs named From and To in a group, and the value with one unit', async () => {
            const wrapper = await make({ modelValue: [10, 40], format: days });
            expect(wrapper.attributes('role')).toBe('group');
            expect(wrapper.attributes('aria-label')).toBe('Spare tubes');
            const [from, to] = thumbs(wrapper);
            expect(from!.attributes('aria-label')).toBe('From');
            expect(to!.attributes('aria-label')).toBe('To');
            expect(from!.attributes('aria-valuetext')).toBe('10 days');
            expect(to!.attributes('aria-valuetext')).toBe('40 days');
            expect(wrapper.get('[data-slot="slider-value"]').text()).toBe('10 – 40 days');
        });

        it('names the thumbs in the provided wording', async () => {
            const wrapper = mount(
                {
                    setup() {
                        provideUiLabels({ sliderFrom: 'Von', sliderTo: 'Bis' });
                        return () => h(Slider, { modelValue: [1, 2], 'aria-label': 'Window' });
                    },
                },
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            await flushPromises();
            expect(thumbs(wrapper).map((thumb) => thumb.attributes('aria-label'))).toEqual([
                'Von',
                'Bis',
            ]);
        });

        it('moves each thumb by keyboard and emits a pair', async () => {
            const wrapper = await make({ modelValue: [10, 40] });
            await press(wrapper, 'ArrowRight', 0);
            await press(wrapper, 'ArrowLeft', 1);
            expect(values(wrapper)).toEqual([
                [11, 40],
                [10, 39],
            ]);
        });

        it('lets the thumbs meet and never pass by keyboard', async () => {
            const wrapper = await make({ modelValue: [30, 30] });
            await press(wrapper, 'ArrowRight', 0);
            await press(wrapper, 'PageUp', 0);
            await press(wrapper, 'ArrowLeft', 1);
            expect(values(wrapper)).toEqual([]);
            expect(wrapper.emitted('commit')).toBeUndefined();
            await press(wrapper, 'ArrowRight', 1);
            await press(wrapper, 'ArrowLeft', 0);
            expect(values(wrapper)).toEqual([
                [30, 31],
                [29, 30],
            ]);
        });

        it('sends Home and End to the thumb that has focus, as far as the other', async () => {
            const wrapper = await make({ modelValue: [10, 40] });
            await press(wrapper, 'Home', 1);
            await press(wrapper, 'End', 0);
            await press(wrapper, 'Home', 0);
            await press(wrapper, 'End', 1);
            expect(values(wrapper)).toEqual([
                [10, 10],
                [40, 40],
                [0, 40],
                [10, 100],
            ]);
            expect(document.activeElement).toBe(thumbs(wrapper)[1]!.element);
        });

        it('moves the focused thumb with Home where the other already sits at min', async () => {
            const wrapper = await make({ modelValue: [0, 40] });
            await press(wrapper, 'Home', 1);
            expect(values(wrapper)).toEqual([[0, 0]]);
            expect(wrapper.emitted('commit')).toEqual([[[0, 0]]]);
            expect(document.activeElement).toBe(thumbs(wrapper)[1]!.element);
        });

        it('holds the dragged thumb at the other, and keeps focus on it', async () => {
            const wrapper = await make({ modelValue: [10, 40] });
            const root = wrapper.findComponent(SliderRoot);
            const [from] = thumbs(wrapper);
            // A press on a thumb focuses it, and the engine moves that one.
            await from!.trigger('pointerdown');
            (from!.element as HTMLElement).focus();
            // The engine moved the first thumb past the second and sorted the pair.
            root.vm.$emit('update:modelValue', [25, 40]);
            await wrapper.setProps({ modelValue: [25, 40] });
            root.vm.$emit('update:modelValue', [40, 55]);
            await nextTick();
            expect(values(wrapper)).toEqual([
                [25, 40],
                [40, 40],
            ]);
            expect(document.activeElement).toBe(from!.element);
            expect(wrapper.get('[data-slot="slider-thumb"]').attributes('data-dragging')).toBe('');
        });

        it('gives a met pair to the thumb a drag travels toward', async () => {
            const wrapper = await make({ modelValue: [30, 30] });
            const root = wrapper.findComponent(SliderRoot);
            // The later thumb is drawn on top, so a press on the pair lands on it.
            const top = thumbs(wrapper)[1]!;
            await top.trigger('pointerdown');
            root.vm.$emit('update:modelValue', [25, 30]);
            await nextTick();
            await top.trigger('pointerup');
            await top.trigger('pointerdown');
            root.vm.$emit('update:modelValue', [30, 36]);
            expect(values(wrapper)).toEqual([
                [25, 30],
                [30, 36],
            ]);
        });

        it('draws a pair given out of order in order', async () => {
            const wrapper = await make({ modelValue: [60, 20] });
            expect(thumbs(wrapper).map((t) => t.attributes('aria-valuenow'))).toEqual(['20', '60']);
        });
    });

    describe('the marker and the ticks', () => {
        it('draws a tick across the track and a caption that describes the thumb', async () => {
            const wrapper = await make(
                {
                    modelValue: 18,
                    min: 1,
                    max: 24,
                    marker: { value: 12, label: 'Default: 12 months' },
                },
                { 'aria-describedby': 'hint' },
            );
            const marker = wrapper.get('[data-slot="slider-marker"]');
            expect(marker.attributes('aria-hidden')).toBe('true');
            expect(marker.attributes('style')).toContain(
                'left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.4782',
            );
            const caption = wrapper.get('[data-slot="slider-caption"]');
            expect(caption.text()).toBe('Default: 12 months');
            const described = thumbs(wrapper)[0]!.attributes('aria-describedby')!.split(' ');
            expect(described).toEqual(['hint', caption.attributes('id')]);
        });

        it('draws a marker without a caption, and no bounds line when both are left out', async () => {
            const wrapper = await make({ modelValue: 3, marker: { value: 5 }, hideBounds: true });
            expect(wrapper.find('[data-slot="slider-marker"]').exists()).toBe(true);
            expect(wrapper.find('[data-slot="slider-bounds"]').exists()).toBe(false);
            expect(thumbs(wrapper)[0]!.attributes('aria-describedby')).toBeUndefined();
        });

        it('does not draw an end label the caption would cover', async () => {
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
            const wrapper = await make({
                modelValue: 3,
                marker: { value: 1, label: 'Default: 1' },
            });
            await nextTick();
            expect(wrapper.get('[data-slot="slider-min"]').classes()).toContain('invisible');
            expect(wrapper.get('[data-slot="slider-max"]').classes()).not.toContain('invisible');
        });

        it('holds a caption that would spill past an end to that end, and centres the rest', async () => {
            const at = async (marker: [number, number]) => {
                boxesBySlot({
                    'slider-bounds': [0, 300],
                    'slider-marker': marker,
                    'slider-caption': [0, 90],
                    'slider-min': [0, 10],
                    'slider-max': [280, 300],
                });
                const wrapper = await make({
                    modelValue: 50,
                    marker: { value: 50, label: 'Reorder at 0%' },
                });
                await nextTick();
                const caption = wrapper.get('[data-slot="slider-caption"]');
                const seen = {
                    align: caption.attributes('data-align'),
                    classes: caption.classes(),
                    left: (caption.element as HTMLElement).style.left,
                };
                wrapper.unmount();
                vi.restoreAllMocks();
                return seen;
            };
            const start = await at([4, 6]);
            expect(start.align).toBe('start');
            expect(start.classes).toContain('start-0');
            expect(start.classes).not.toContain('-translate-x-1/2');
            expect(start.left).toBe('');
            const end = await at([294, 296]);
            expect(end.align).toBe('end');
            expect(end.classes).toContain('end-0');
            expect(end.left).toBe('');
            const middle = await at([149, 151]);
            expect(middle.align).toBe('center');
            expect(middle.classes).toContain('-translate-x-1/2');
            expect(middle.left).not.toBe('');
        });

        it('hides the end label a caption held to that end covers', async () => {
            boxesBySlot({
                'slider-bounds': [0, 300],
                'slider-marker': [4, 6],
                'slider-caption': [-40, 50],
                'slider-min': [0, 10],
                'slider-max': [280, 300],
            });
            const wrapper = await make({
                modelValue: 50,
                marker: { value: 0, label: 'Reorder at 0%' },
            });
            await nextTick();
            expect(wrapper.get('[data-slot="slider-min"]').classes()).toContain('invisible');
            expect(wrapper.get('[data-slot="slider-max"]').classes()).not.toContain('invisible');
        });

        it('draws a tick at every step behind a prop, and none above 21 stops', async () => {
            const wrapper = await make({ modelValue: 25, max: 50, step: 5, ticks: true });
            expect(wrapper.findAll('[data-slot="slider-tick"]')).toHaveLength(11);
            expect(wrapper.get('[data-slot="slider-control"]').classes()).toContain('h-7');
            const fine = await make({ modelValue: 25, ticks: true });
            expect(fine.findAll('[data-slot="slider-tick"]')).toHaveLength(0);
            expect(fine.get('[data-slot="slider-control"]').classes()).not.toContain('h-7');
            const none = await make({ modelValue: 25, max: 50, step: 5 });
            expect(none.findAll('[data-slot="slider-tick"]')).toHaveLength(0);
        });
    });

    describe('in a FormField', () => {
        it('puts the value at the end of the label line, named by the field', async () => {
            const wrapper = mount(
                () =>
                    h(
                        FormField,
                        {
                            id: 'keep',
                            label: 'Keep finished jobs for',
                            hint: 'Older jobs move to the archive.',
                        },
                        {
                            default: ({ attrs }: FormFieldSlotProps) =>
                                h(Slider, {
                                    ...attrs,
                                    modelValue: 18,
                                    min: 1,
                                    max: 24,
                                    format: (value: number) => `${value} months`,
                                }),
                        },
                    ),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            await nextTick();
            expect(wrapper.get('[data-slot="form-field-label-end"]').text()).toBe('18 months');
            expect(wrapper.find('[data-slot="slider-value"]').exists()).toBe(false);
            const thumb = wrapper.get('[role="slider"]');
            expect(thumb.attributes('id')).toBe('keep');
            expect(thumb.attributes('aria-labelledby')).toBe('keep-label');
            expect(thumb.attributes('aria-describedby')).toBe('keep-hint');
        });

        it('leaves the label line alone with hideValue', async () => {
            const wrapper = mount(
                () =>
                    h(
                        FormField,
                        { label: 'Spare tubes' },
                        {
                            default: ({ attrs }: FormFieldSlotProps) =>
                                h(Slider, { ...attrs, modelValue: 4, hideValue: true }),
                        },
                    ),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            await nextTick();
            expect(wrapper.find('[data-slot="form-field-label-line"]').exists()).toBe(false);
        });
    });

    it('submits its value under its name inside a form', async () => {
        const wrapper = mount(
            () => h('form', [h(Slider, { modelValue: 7, name: 'tubes', 'aria-label': 'Tubes' })]),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        const data = new FormData(wrapper.element as HTMLFormElement);
        expect([...data.entries()]).toEqual([['tubes', '7']]);
    });

    it('says each thumb of a disabled range is disabled, and an enabled one is not', async () => {
        const off = await make({ modelValue: [10, 40], disabled: true });
        expect(thumbs(off).map((t) => t.attributes('aria-disabled'))).toEqual(['true', 'true']);
        const on = await make({ modelValue: [10, 40] });
        expect(thumbs(on).some((t) => t.attributes('aria-disabled') !== undefined)).toBe(false);
    });

    it('submits each end of a range, and nothing while disabled', async () => {
        const draw = (disabled: boolean) =>
            mount(
                () =>
                    h('form', [
                        h(Slider, {
                            modelValue: [10, 40],
                            name: 'window',
                            disabled,
                            'aria-label': 'Window',
                        }),
                    ]),
                { attachTo: document.body },
            );
        const range = draw(false);
        const off = draw(true);
        mounted.push(range, off);
        await flushPromises();
        expect([...new FormData(range.element as HTMLFormElement).entries()]).toEqual([
            ['window[]', '10'],
            ['window[]', '40'],
        ]);
        expect([...new FormData(off.element as HTMLFormElement).entries()]).toEqual([]);
    });

    describe('tabindex', () => {
        it('takes a single thumb out of the tab order with -1, and keeps its keys', async () => {
            const wrapper = await make({ modelValue: 30 }, { tabindex: -1 });
            const [thumb] = thumbs(wrapper);
            expect(thumb!.attributes('tabindex')).toBe('-1');
            expect(wrapper.attributes('tabindex')).toBeUndefined();
            await press(wrapper, 'ArrowRight');
            expect(values(wrapper)).toEqual([31]);
        });

        it('gives both ends of a range the value, and the group none', async () => {
            const wrapper = await make({ modelValue: [10, 40] }, { tabindex: '-1' });
            expect(thumbs(wrapper).map((t) => t.attributes('tabindex'))).toEqual(['-1', '-1']);
            expect(wrapper.attributes('tabindex')).toBeUndefined();
            await press(wrapper, 'ArrowRight', 1);
            expect(values(wrapper)).toEqual([[10, 41]]);
        });

        it('keeps 0 on the thumbs, follows a change, and drops it while disabled', async () => {
            const wrapper = await make({ modelValue: [10, 40] }, { tabindex: 0 });
            expect(thumbs(wrapper).map((t) => t.attributes('tabindex'))).toEqual(['0', '0']);
            expect(wrapper.attributes('tabindex')).toBeUndefined();
            await wrapper.setProps({ tabindex: -1 } as never);
            expect(thumbs(wrapper).map((t) => t.attributes('tabindex'))).toEqual(['-1', '-1']);
            const off = await make({ modelValue: 30, disabled: true }, { tabindex: 0 });
            expect(thumbs(off)[0]!.attributes('tabindex')).toBeUndefined();
            expect(off.attributes('tabindex')).toBeUndefined();
        });

        // The markup with no `tabindex`, pinned before the attribute was routed to the thumbs.
        it('leaves the markup as it was when none is given', async () => {
            const one = await make({ modelValue: 30, marker: { value: 50, label: 'Usual' } });
            const range = await make({
                modelValue: [10, 40],
                name: 'window',
                ticks: true,
                step: 10,
            });
            const off = await make({ modelValue: [10, 40], disabled: true, hideBounds: true });
            expect(one.html()).toMatchInlineSnapshot(`
              "<div data-slot="slider" class="grid min-w-0 gap-1.5 [--brix-slider-thumb:1rem] [--brix-slider-track:0.25rem]">
                <div data-slot="slider-value" class="text-end text-sm leading-none font-semibold text-foreground tabular-nums">30</div>
                <!--v-if--><span data-slider-impl="" dir="ltr" data-orientation="horizontal" style="--reka-slider-thumb-transform: translateX(-50%);" data-slot="slider-control" class="relative flex h-5 w-full cursor-pointer touch-none items-center select-none data-dragging:cursor-grabbing" aria-disabled="false"><span data-orientation="horizontal" data-slot="slider-track" class="relative h-(--brix-slider-track) grow overflow-hidden rounded-full bg-muted"><span data-orientation="horizontal" style="left: 0%; right: 70%;" data-slot="slider-range" class="absolute h-full bg-primary"></span></span><span data-slot="slider-marker" aria-hidden="true" class="pointer-events-none absolute top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-[1px] bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.5);"></span><span data-reka-collection-item="" data-slot="slider-thumb" aria-label="Spare tubes" aria-describedby="v-0-marker" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer hover:ring-4 hover:ring-primary/15 data-dragging:cursor-grabbing data-dragging:ring-6 data-dragging:ring-primary/20 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" role="slider" tabindex="0" data-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" style="transform: var(--reka-slider-thumb-transform); position: absolute; left: calc(30% + 0px);" aria-valuenow="30"></span>
                <!--v-if--></span>
                <!--v-if-->
                <!-- The value in a form: one field for one thumb, \`name[]\` for each end of a range. -->
                <!--v-if-->
                <div data-slot="slider-bounds" class="relative h-4 text-xs leading-4 text-muted-foreground tabular-nums"><span data-slot="slider-min" aria-hidden="true" class="absolute left-0">0</span><span id="v-0-marker" data-slot="slider-caption" data-align="center" class="absolute whitespace-nowrap -translate-x-1/2" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.5);">Usual</span><span data-slot="slider-max" aria-hidden="true" class="absolute right-0">100</span></div>
                <!--v-if-->
              </div>"
            `);
            expect(range.html()).toMatchInlineSnapshot(`
              "<div aria-label="Spare tubes" data-slot="slider" role="group" class="grid min-w-0 gap-1.5 [--brix-slider-thumb:1rem] [--brix-slider-track:0.25rem]">
                <div data-slot="slider-value" class="text-end text-sm leading-none font-semibold text-foreground tabular-nums">10 – 40</div>
                <!--v-if--><span data-slider-impl="" dir="ltr" data-orientation="horizontal" style="--reka-slider-thumb-transform: translateX(-50%);" data-slot="slider-control" class="relative flex w-full cursor-pointer touch-none items-center select-none data-dragging:cursor-grabbing h-7" aria-disabled="false"><span data-orientation="horizontal" data-slot="slider-track" class="relative h-(--brix-slider-track) grow overflow-hidden rounded-full bg-muted"><span data-orientation="horizontal" style="left: 10%; right: 60%;" data-slot="slider-range" class="absolute h-full bg-primary"></span></span>
                <!--v-if--><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.1);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.2);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.3);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.4);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.5);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.6);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.7);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.8);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 0.9);"></span><span data-slot="slider-tick" aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground" style="left: calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * 1);"></span><span data-reka-collection-item="" data-slot="slider-thumb" aria-label="From" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer hover:ring-4 hover:ring-primary/15 data-dragging:cursor-grabbing data-dragging:ring-6 data-dragging:ring-primary/20 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" role="slider" tabindex="0" data-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" style="transform: var(--reka-slider-thumb-transform); position: absolute; left: calc(10% + 0px);" aria-valuenow="10"></span><span data-reka-collection-item="" data-slot="slider-thumb" aria-label="To" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer hover:ring-4 hover:ring-primary/15 data-dragging:cursor-grabbing data-dragging:ring-6 data-dragging:ring-primary/20 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" role="slider" tabindex="0" data-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" style="transform: var(--reka-slider-thumb-transform); position: absolute; left: calc(40% + 0px);" aria-valuenow="40"></span>
                <!--v-if--></span>
                <!--v-if-->
                <!-- The value in a form: one field for one thumb, \`name[]\` for each end of a range. --><input type="hidden" name="window[]" value="10"><input type="hidden" name="window[]" value="40">
                <div data-slot="slider-bounds" class="relative h-4 text-xs leading-4 text-muted-foreground tabular-nums"><span data-slot="slider-min" aria-hidden="true" class="absolute left-0">0</span>
                  <!--v-if--><span data-slot="slider-max" aria-hidden="true" class="absolute right-0">100</span>
                </div>
                <!--v-if-->
              </div>"
            `);
            expect(off.html()).toMatchInlineSnapshot(`
              "<div aria-label="Spare tubes" data-slot="slider" role="group" class="grid min-w-0 gap-1.5 [--brix-slider-thumb:1rem] [--brix-slider-track:0.25rem] opacity-50">
                <div data-slot="slider-value" class="text-end text-sm leading-none font-semibold text-foreground tabular-nums">10 – 40</div>
                <!--v-if--><span data-slider-impl="" dir="ltr" data-orientation="horizontal" style="--reka-slider-thumb-transform: translateX(-50%);" data-slot="slider-control" class="relative flex h-5 w-full touch-none items-center select-none data-dragging:cursor-grabbing cursor-not-allowed" aria-disabled="true" data-disabled=""><span data-disabled="" data-orientation="horizontal" data-slot="slider-track" class="relative h-(--brix-slider-track) grow overflow-hidden rounded-full bg-muted"><span data-disabled="" data-orientation="horizontal" style="left: 10%; right: 60%;" data-slot="slider-range" class="absolute h-full bg-primary"></span></span>
                <!--v-if--><span data-reka-collection-item="" data-slot="slider-thumb" aria-label="From" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-not-allowed aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" role="slider" aria-disabled="true" data-disabled="" data-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" style="transform: var(--reka-slider-thumb-transform); position: absolute; left: calc(10% + 0px);" aria-valuenow="10"></span><span data-reka-collection-item="" data-slot="slider-thumb" aria-label="To" class="block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-not-allowed aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40" role="slider" aria-disabled="true" data-disabled="" data-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" style="transform: var(--reka-slider-thumb-transform); position: absolute; left: calc(40% + 0px);" aria-valuenow="40"></span>
                <!--v-if--></span>
                <!--v-if-->
                <!-- The value in a form: one field for one thumb, \`name[]\` for each end of a range. -->
                <!--v-if-->
                <!--v-if-->
                <!--v-if-->
              </div>"
            `);
        });
    });

    it('puts other attributes and listeners on the root', async () => {
        const onClick = vi.fn();
        const wrapper = await make(
            { modelValue: 3 },
            { 'data-testid': 'tubes', onClick, class: 'w-64' },
        );
        expect(wrapper.attributes('data-testid')).toBe('tubes');
        expect(wrapper.classes()).toContain('w-64');
        await wrapper.trigger('click');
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
