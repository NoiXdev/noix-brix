import { mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { defineComponent, h } from 'vue';
import { provideUiLanguage } from '../../language';
import { describe, expect, it } from 'vitest';
import SegmentedBar from './SegmentedBar.vue';
import type { BarSegment } from './barSegment';
import { stateToneDotClasses } from '../badge';
import { STATUS_DOT_DOT_LG, STATUS_DOT_HOLLOW } from '../status-dot/statusDotClasses';
import {
    SEGMENTED_BAR_HATCH,
    SEGMENTED_BAR_SERIES,
    SEGMENTED_BAR_STEPS,
} from './segmentedBarClasses';

const phases: BarSegment[] = [
    { id: 'diagnosis', label: 'Diagnosis', value: 25 },
    { id: 'strip-down', label: 'Strip-down', value: 40 },
    { id: 'repair', label: 'Repair', value: 110 },
    { id: 'test-ride', label: 'Test ride', value: 15 },
    { id: 'clean-up', label: 'Clean-up', value: 20 },
];

const draw = (props: Record<string, unknown> = {}) =>
    mount(SegmentedBar, { props: { segments: phases, locale: 'en', ...props } });

const partsOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="segmented-bar-part"]');

describe('SegmentedBar', () => {
    it('draws parts in order, each growing by its share of the total', () => {
        const parts = partsOf(draw());
        expect(parts.map((part) => part.attributes('data-segment'))).toEqual([
            'diagnosis',
            'strip-down',
            'repair',
            'test-ride',
            'clean-up',
        ]);
        const grows = parts.map((part) => Number((part.element as HTMLElement).style.flexGrow));
        [25, 40, 110, 15, 20].forEach((value, at) => expect(grows[at]).toBeCloseTo(value / 210));
    });

    it('fills the track whatever the values add up to', () => {
        const grows = (values: number[]) =>
            partsOf(
                draw({
                    segments: values.map((value, at) => ({ id: `p${at}`, label: `P${at}`, value })),
                }),
            ).map((part) => Number((part.element as HTMLElement).style.flexGrow));
        for (const values of [
            [0.2, 0.3],
            [0.004, 0.006],
            [2_000_000, 3_000_000],
        ]) {
            const shares = grows(values);
            expect(shares[0]).toBeCloseTo(0.4);
            expect(shares[1]).toBeCloseTo(0.6);
        }
    });

    it('keeps a 4px minimum and rounds only the outer ends', () => {
        for (const part of partsOf(draw())) {
            expect(part.classes()).toContain('min-w-1');
            expect(part.classes()).toContain('first:rounded-s-[5px]');
            expect(part.classes()).toContain('last:rounded-e-[5px]');
        }
    });

    it('leaves a zero part out of the bar but in the legend', () => {
        const wrapper = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 10 },
                { id: 'b', label: 'Strip-down', value: 0 },
                { id: 'c', label: 'Repair', value: -4 },
            ],
            unit: 'min',
        });
        expect(partsOf(wrapper).map((part) => part.attributes('data-segment'))).toEqual(['a']);
        const items = wrapper.findAll('[data-slot="segmented-bar-item"]');
        expect(items.map((item) => item.attributes('data-segment'))).toEqual(['a', 'b', 'c']);
        expect(items[1]!.find('.sr-only').text()).toBe('Strip-down, 0\u00a0min, 0%');
        expect(items[2]!.find('.sr-only').text()).toBe('Repair, 0\u00a0min, 0%');
    });

    it('takes the series roles by default and steps on request', () => {
        const series = partsOf(draw()).map((part) => part.classes());
        expect(series[0]).toContain('bg-(--series-1)');
        expect(series[4]).toContain('bg-(--series-5)');

        const steps = partsOf(draw({ palette: 'steps' })).map((part) => part.classes());
        expect(steps[0]).toContain('bg-primary');
        expect(steps[1]).toContain('bg-[color-mix(in_oklab,var(--primary)_80%,var(--card))]');
        expect(steps[4]).toContain('bg-[color-mix(in_oklab,var(--primary)_35%,var(--card))]');
    });

    it('cycles the palette past five parts', () => {
        const six = [...phases, { id: 'handover', label: 'Handover', value: 5 }];
        const parts = partsOf(draw({ segments: six }));
        expect(parts[5]!.classes()).toContain('bg-(--series-1)');
    });

    it('lets a segment name its role', () => {
        const wrapper = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 10 },
                { id: 'b', label: 'Waiting for parts', value: 5, role: '--warning' },
            ],
        });
        const part = partsOf(wrapper)[1]!;
        expect((part.element as HTMLElement).style.backgroundColor).toBe('var(--warning)');
        expect(part.classes().some((name) => name.startsWith('bg-'))).toBe(false);
        const square = wrapper.findAll('[data-slot="segmented-bar-item"]')[1]!.find('.size-2\\.5');
        expect((square.element as HTMLElement).style.backgroundColor).toBe('var(--warning)');
    });

    it('takes no value for a role, only a custom property name', () => {
        const wrapper = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 10 },
                { id: 'b', label: 'Strip-down', value: 5, role: 'red; background: url(x)' },
            ],
        });
        const part = partsOf(wrapper)[1]!;
        expect((part.element as HTMLElement).getAttribute('style')).not.toContain('url');
        expect(part.classes()).toContain('bg-(--series-2)');
    });

    it('reads the legend as the content', () => {
        const wrapper = draw({ unit: 'min' });
        const track = wrapper.find('[data-slot="segmented-bar-track"]');
        expect(track.attributes('aria-hidden')).toBe('true');
        expect(track.attributes('role')).toBeUndefined();
        const first = wrapper.find('[data-slot="segmented-bar-item"]');
        expect(first.find('.sr-only').text()).toBe('Diagnosis, 25\u00a0min, 11.9%');
        expect(first.findAll('[aria-hidden="true"]')).toHaveLength(3);
        expect(wrapper.find('[data-slot="segmented-bar-legend"]').element.tagName).toBe('UL');
    });

    it('prints shares that add up to 100', () => {
        const shares = draw()
            .findAll('[data-slot="segmented-bar-share"]')
            .map((share) => share.text());
        expect(shares).toEqual(['11.9%', '19.1%', '52.4%', '7.1%', '9.5%']);
    });

    it('names the bar when there is no legend', () => {
        const wrapper = draw({ legend: false, unit: 'min' });
        const track = wrapper.find('[data-slot="segmented-bar-track"]');
        expect(track.attributes('role')).toBe('img');
        expect(track.attributes('aria-hidden')).toBeUndefined();
        expect(track.attributes('aria-label')).toBe(
            'Diagnosis, 25\u00a0min, 11.9%, Strip-down, 40\u00a0min, 19.1%, Repair, 110\u00a0min, ' +
                '52.4%, Test ride, 15\u00a0min, 7.1%, Clean-up, 20\u00a0min, 9.5%',
        );
        expect(wrapper.find('[data-slot="segmented-bar-legend"]').exists()).toBe(false);
    });

    it("prefixes the bar's name with the label", () => {
        const wrapper = draw({
            legend: false,
            label: 'Labour on job #1042',
            segments: [{ id: 'a', label: 'Repair', value: 1 }],
        });
        expect(wrapper.find('[data-slot="segmented-bar-track"]').attributes('aria-label')).toBe(
            'Labour on job #1042, Repair, 1, 100%',
        );
    });

    it('formats values with the unit and the formatter', () => {
        const wrapper = draw({
            unit: 'min',
            format: (value: number) => `${value * 2}`,
            segments: [{ id: 'a', label: 'Repair', value: 1500 }],
        });
        expect(wrapper.find('[data-slot="segmented-bar-value"]').text()).toBe('3000\u00a0min100%');
        const plain = draw({ segments: [{ id: 'a', label: 'Repair', value: 1500 }] });
        expect(plain.find('[data-slot="segmented-bar-value"]').text()).toBe('1,500100%');
        const german = draw({
            locale: 'de',
            segments: [{ id: 'a', label: 'Reparatur', value: 1500 }],
        });
        expect(german.find('[data-slot="segmented-bar-value"]').text()).toBe('1.500100\u00a0%');
    });

    it('formats in the runtime’s own locale when the tag is malformed', () => {
        const runtime = new Intl.NumberFormat().format(1500);
        const segments = [{ id: 'a', label: 'Repair', value: 1500 }];
        for (const locale of ['en_US', '']) {
            const value = draw({ locale, segments }).get('[data-slot="segmented-bar-value"]');
            expect(value.text().startsWith(runtime)).toBe(true);
        }
        const Host = defineComponent({
            setup() {
                provideUiLanguage('en_US');
                return () => h(SegmentedBar, { segments });
            },
        });
        const provided = mount(Host).get('[data-slot="segmented-bar-value"]');
        expect(provided.text().startsWith(runtime)).toBe(true);
    });

    it('is taller at md', () => {
        expect(draw().find('[data-slot="segmented-bar-track"]').classes()).toContain('h-2.5');
        const tall = draw({ size: 'md' }).find('[data-slot="segmented-bar-track"]').classes();
        expect(tall).toContain('h-3.5');
        expect(tall).not.toContain('h-2.5');
    });

    it('draws heading and total', () => {
        const wrapper = draw({ label: 'Labour on job #1042', total: '3 h 30 min' });
        const head = wrapper.find('[data-slot="segmented-bar-head"]');
        expect(head.find('.font-semibold').text()).toBe('Labour on job #1042');
        expect(head.find('[data-slot="segmented-bar-total"]').text()).toBe('3 h 30 min');
        expect(draw().find('[data-slot="segmented-bar-head"]').exists()).toBe(false);
    });

    it('keeps an empty row when every part is zero', () => {
        const wrapper = draw({
            segments: phases.map((phase) => ({ ...phase, value: 0 })),
        });
        expect(wrapper.find('[data-slot="segmented-bar-track"]').exists()).toBe(true);
        expect(partsOf(wrapper)).toHaveLength(0);
        expect(
            wrapper.findAll('[data-slot="segmented-bar-share"]').map((share) => share.text()),
        ).toEqual(['0%', '0%', '0%', '0%', '0%']);
    });

    it('lands class and attributes on the root', () => {
        const wrapper = mount(SegmentedBar, {
            props: { segments: phases, class: 'w-36' },
            attrs: { id: 'labour', 'data-testid': 'bar' },
        });
        const root = wrapper.find('[data-slot="segmented-bar"]');
        expect(root.classes()).toContain('w-36');
        expect(root.attributes('id')).toBe('labour');
        expect(root.attributes('data-testid')).toBe('bar');
    });

    it('takes no focus', () => {
        expect(draw().find('[tabindex]').exists()).toBe(false);
    });
});

describe('SegmentedBar, a segment picks its step', () => {
    const fillOf = (classes: string[], palette: readonly string[]) =>
        classes.filter((name) => palette.includes(name));
    const squaresOf = (wrapper: ReturnType<typeof draw>) =>
        wrapper
            .findAll('[data-slot="segmented-bar-item"]')
            .map((item) => item.find('.size-2\\.5').classes());

    it('takes the step it names, out of position, on the part and its square', () => {
        const wrapper = draw({
            palette: 'steps',
            segments: [
                { id: 'a', label: 'Diagnosis', value: 10, step: 4 },
                { id: 'b', label: 'Repair', value: 20, step: 1 },
            ],
        });
        const parts = partsOf(wrapper).map((part) => part.classes());
        expect(fillOf(parts[0]!, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[3]]);
        expect(fillOf(parts[1]!, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[0]]);
        const squares = squaresOf(wrapper);
        expect(fillOf(squares[0]!, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[3]]);
        expect(fillOf(squares[1]!, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[0]]);
    });

    it('lets role win over step', () => {
        const wrapper = draw({
            palette: 'steps',
            segments: [{ id: 'a', label: 'Waiting', value: 10, step: 2, role: '--warning' }],
        });
        const part = partsOf(wrapper)[0]!;
        expect((part.element as HTMLElement).style.backgroundColor).toBe('var(--warning)');
        expect(fillOf(part.classes(), SEGMENTED_BAR_STEPS)).toEqual([]);
        expect(fillOf(squaresOf(wrapper)[0]!, SEGMENTED_BAR_STEPS)).toEqual([]);
    });

    it('ignores a step that is not 1 to 5 and takes the position', () => {
        const invalid = [0, 6, 2.5, '3', -1, Number.NaN];
        const wrapper = draw({
            palette: 'steps',
            segments: invalid.map((step, index) => ({
                id: `s${index}`,
                label: `Part ${index}`,
                value: 1,
                step,
            })),
        });
        const parts = partsOf(wrapper).map((part) => part.classes());
        parts.forEach((classes, index) => {
            expect(fillOf(classes, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[index % 5]]);
        });
    });

    it('mixes segments with and without a step', () => {
        const wrapper = draw({
            palette: 'steps',
            segments: [
                { id: 'a', label: 'Diagnosis', value: 1 },
                { id: 'b', label: 'Strip-down', value: 1, step: 5 },
                { id: 'c', label: 'Repair', value: 1 },
                { id: 'd', label: 'Test ride', value: 1, step: 1 },
            ],
        });
        const parts = partsOf(wrapper).map((part) => fillOf(part.classes(), SEGMENTED_BAR_STEPS));
        expect(parts).toEqual([
            [SEGMENTED_BAR_STEPS[0]],
            [SEGMENTED_BAR_STEPS[4]],
            [SEGMENTED_BAR_STEPS[2]],
            [SEGMENTED_BAR_STEPS[0]],
        ]);
    });

    it('ignores step with the series palette', () => {
        const wrapper = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 1, step: 3 },
                { id: 'b', label: 'Repair', value: 1, step: 5 },
            ],
        });
        const parts = partsOf(wrapper).map((part) => part.classes());
        expect(fillOf(parts[0]!, SEGMENTED_BAR_SERIES)).toEqual([SEGMENTED_BAR_SERIES[0]]);
        expect(fillOf(parts[1]!, SEGMENTED_BAR_SERIES)).toEqual([SEGMENTED_BAR_SERIES[1]]);
        expect(fillOf(parts[0]!, SEGMENTED_BAR_STEPS)).toEqual([]);
    });
});

describe('SegmentedBar, a segment names a state tone', () => {
    /** Repair jobs by state, with one of each tone. */
    const jobs: BarSegment[] = [
        { id: 'ready', label: 'Ready for pickup', value: 6, tone: 'success' },
        { id: 'bench', label: 'On the bench', value: 4, tone: 'info' },
        { id: 'late', label: 'Overdue', value: 2, tone: 'warning' },
        { id: 'returned', label: 'Returned', value: 1, tone: 'danger' },
        { id: 'parts', label: 'Waiting for parts', value: 3, tone: 'neutral' },
    ];
    const squaresOf = (wrapper: ReturnType<typeof draw>) =>
        wrapper
            .findAll('[data-slot="segmented-bar-item"]')
            .map((item) => item.find('[aria-hidden="true"]').classes());
    const hollow = STATUS_DOT_HOLLOW.split(' ');
    const dot = STATUS_DOT_DOT_LG.split(' ');
    const hatch = SEGMENTED_BAR_HATCH.split(' ');

    it("fills the part and its square from StatusDot's dot classes", () => {
        const wrapper = draw({ segments: jobs });
        const parts = partsOf(wrapper).map((part) => part.classes());
        const squares = squaresOf(wrapper);
        (['success', 'info', 'warning', 'danger'] as const).forEach((tone, at) => {
            expect(parts[at]).toContain(stateToneDotClasses[tone]);
            expect(squares[at]).toContain(stateToneDotClasses[tone]);
            expect(squares[at]).toContain('rounded-[3px]');
            expect(
                parts[at]!.filter((name) => SEGMENTED_BAR_SERIES.includes(name as never)),
            ).toEqual([]);
        });
    });

    it("hatches a neutral part inside StatusDot's ring, and draws its swatch as that ring", () => {
        const wrapper = draw({ segments: jobs });
        const part = partsOf(wrapper)[4]!.classes();
        for (const name of [...hollow, ...hatch]) expect(part).toContain(name);
        expect(part).not.toContain(stateToneDotClasses.neutral);
        expect(part).toContain('last:rounded-e-[5px]');
        const swatch = squaresOf(wrapper)[4]!;
        expect([...swatch].sort()).toEqual([...dot, ...hollow].sort());
    });

    it('keeps the part growing by its share', () => {
        const grows = partsOf(draw({ segments: jobs })).map((part) =>
            Number((part.element as HTMLElement).style.flexGrow),
        );
        [6, 4, 2, 1, 3].forEach((value, at) => expect(grows[at]).toBeCloseTo(value / 16));
    });

    it('lets role win over tone', () => {
        const wrapper = draw({
            segments: [
                {
                    id: 'a',
                    label: 'Waiting for parts',
                    value: 1,
                    tone: 'neutral',
                    role: '--warning',
                },
            ],
        });
        const part = partsOf(wrapper)[0]!;
        expect((part.element as HTMLElement).style.backgroundColor).toBe('var(--warning)');
        expect(
            part.classes().some((name) => name.startsWith('bg-') || name.startsWith('shadow-')),
        ).toBe(false);
        const swatch = squaresOf(wrapper)[0]!;
        expect(swatch).toContain('rounded-[3px]');
        expect(swatch).not.toContain(hollow[1]);
    });

    it('ignores step for a toned part and keeps the others in position', () => {
        const wrapper = draw({
            palette: 'steps',
            segments: [
                { id: 'a', label: 'Diagnosis', value: 1 },
                { id: 'b', label: 'Ready for pickup', value: 1, tone: 'success', step: 4 },
                { id: 'c', label: 'Repair', value: 1 },
            ],
        });
        const parts = partsOf(wrapper).map((part) => part.classes());
        expect(parts[1]).toContain(stateToneDotClasses.success);
        expect(parts[1]!.filter((name) => SEGMENTED_BAR_STEPS.includes(name as never))).toEqual([]);
        expect(parts[2]).toContain(SEGMENTED_BAR_STEPS[2]);
    });

    it('ignores a tone that is not one of the five', () => {
        const wrapper = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 1 },
                { id: 'b', label: 'Repair', value: 1, tone: 'teal' as never },
            ],
        });
        expect(partsOf(wrapper)[1]!.classes()).toContain(SEGMENTED_BAR_SERIES[1]);
    });

    it('compiles the hatch and the ring of a neutral part and its swatch', async () => {
        const wrapper = draw({ segments: jobs });
        const css = (await compile('@tailwind utilities;', { base: '/' })).build([
            ...partsOf(wrapper)[4]!.classes(),
            ...squaresOf(wrapper)[4]!,
        ]);
        expect(css).toMatch(
            /background-image:\s*repeating-linear-gradient\(135deg,\s*color-mix\(in oklab,\s*var\(--muted-foreground\) 35%,\s*transparent\)/,
        );
        expect(css).toMatch(
            /--tw-shadow:\s*inset 0 0 0 1\.5px var\(--tw-shadow-color,\s*var\(--muted-foreground\)\)/,
        );
        expect(css).toMatch(/\.rounded-full\s*\{\s*border-radius:/);
        expect(css).toMatch(/background-color:\s*transparent/);
    });
});
