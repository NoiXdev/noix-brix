import { cleanup, render } from '@testing-library/react';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLanguageProvider } from '../../language';
import { SegmentedBar } from './SegmentedBar';
import type { SegmentedBarProps } from './SegmentedBar';
import type { BarSegment } from './barSegment';
import { stateToneDotClasses } from '../badge';
import { STATUS_DOT_DOT_LG, STATUS_DOT_HOLLOW } from '../status-dot/statusDotClasses';
import {
    SEGMENTED_BAR_HATCH,
    SEGMENTED_BAR_SERIES,
    SEGMENTED_BAR_STEPS,
} from './segmentedBarClasses';

afterEach(cleanup);

const phases: BarSegment[] = [
    { id: 'diagnosis', label: 'Diagnosis', value: 25 },
    { id: 'strip-down', label: 'Strip-down', value: 40 },
    { id: 'repair', label: 'Repair', value: 110 },
    { id: 'test-ride', label: 'Test ride', value: 15 },
    { id: 'clean-up', label: 'Clean-up', value: 20 },
];

const draw = (props: Partial<SegmentedBarProps> = {}): HTMLElement =>
    render(<SegmentedBar segments={phases} locale="en" {...props} />).container;

const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement | null =>
    root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
const classes = (el: Element): string[] => [...el.classList];
const spoken = (el: Element): string | null | undefined =>
    el.querySelector('.sr-only')?.textContent;

describe('SegmentedBar', () => {
    it('draws parts in order, each growing by its share of the total', () => {
        const parts = all(draw(), 'segmented-bar-part');
        expect(parts.map((part) => part.dataset.segment)).toEqual([
            'diagnosis',
            'strip-down',
            'repair',
            'test-ride',
            'clean-up',
        ]);
        const grows = parts.map((part) => Number(part.style.flexGrow));
        [25, 40, 110, 15, 20].forEach((value, at) => expect(grows[at]).toBeCloseTo(value / 210));
    });

    it('fills the track whatever the values add up to', () => {
        const grows = (values: number[]) => {
            const root = draw({
                segments: values.map((value, at) => ({ id: `p${at}`, label: `P${at}`, value })),
            });
            const shares = all(root, 'segmented-bar-part').map((part) =>
                Number(part.style.flexGrow),
            );
            cleanup();
            return shares;
        };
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
        for (const part of all(draw(), 'segmented-bar-part')) {
            expect(classes(part)).toContain('min-w-1');
            expect(classes(part)).toContain('first:rounded-s-[5px]');
            expect(classes(part)).toContain('last:rounded-e-[5px]');
        }
    });

    it('leaves a zero part out of the bar but in the legend', () => {
        const root = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 10 },
                { id: 'b', label: 'Strip-down', value: 0 },
                { id: 'c', label: 'Repair', value: -4 },
            ],
            unit: 'min',
        });
        expect(all(root, 'segmented-bar-part').map((part) => part.dataset.segment)).toEqual(['a']);
        const items = all(root, 'segmented-bar-item');
        expect(items.map((item) => item.dataset.segment)).toEqual(['a', 'b', 'c']);
        expect(spoken(items[1]!)).toBe('Strip-down, 0\u00a0min, 0%');
        expect(spoken(items[2]!)).toBe('Repair, 0\u00a0min, 0%');
    });

    it('takes the series roles by default and steps on request', () => {
        const series = all(draw(), 'segmented-bar-part').map(classes);
        expect(series[0]).toContain('bg-(--series-1)');
        expect(series[4]).toContain('bg-(--series-5)');
        cleanup();

        const steps = all(draw({ palette: 'steps' }), 'segmented-bar-part').map(classes);
        expect(steps[0]).toContain('bg-primary');
        expect(steps[1]).toContain('bg-[color-mix(in_oklab,var(--primary)_80%,var(--card))]');
        expect(steps[4]).toContain('bg-[color-mix(in_oklab,var(--primary)_35%,var(--card))]');
    });

    it('cycles the palette past five parts', () => {
        const six = [...phases, { id: 'handover', label: 'Handover', value: 5 }];
        const parts = all(draw({ segments: six }), 'segmented-bar-part');
        expect(classes(parts[5]!)).toContain('bg-(--series-1)');
    });

    it('lets a segment name its role', () => {
        const root = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 10 },
                { id: 'b', label: 'Waiting for parts', value: 5, role: '--warning' },
            ],
        });
        const part = all(root, 'segmented-bar-part')[1]!;
        expect(part.style.backgroundColor).toBe('var(--warning)');
        expect(classes(part).some((name) => name.startsWith('bg-'))).toBe(false);
        const square = all(root, 'segmented-bar-item')[1]!.querySelector<HTMLElement>(
            '.size-2\\.5',
        );
        expect(square!.style.backgroundColor).toBe('var(--warning)');
    });

    it('takes no value for a role, only a custom property name', () => {
        const root = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 10 },
                { id: 'b', label: 'Strip-down', value: 5, role: 'red; background: url(x)' },
            ],
        });
        const part = all(root, 'segmented-bar-part')[1]!;
        expect(part.getAttribute('style') ?? '').not.toContain('url');
        expect(classes(part)).toContain('bg-(--series-2)');
    });

    it('reads the legend as the content', () => {
        const root = draw({ unit: 'min' });
        const track = one(root, 'segmented-bar-track')!;
        expect(track.getAttribute('aria-hidden')).toBe('true');
        expect(track.hasAttribute('role')).toBe(false);
        const first = one(root, 'segmented-bar-item')!;
        expect(spoken(first)).toBe('Diagnosis, 25\u00a0min, 11.9%');
        expect(first.querySelectorAll('[aria-hidden="true"]')).toHaveLength(3);
        expect(one(root, 'segmented-bar-legend')!.tagName).toBe('UL');
    });

    it('prints shares that add up to 100', () => {
        const shares = all(draw(), 'segmented-bar-share').map((share) => share.textContent);
        expect(shares).toEqual(['11.9%', '19.1%', '52.4%', '7.1%', '9.5%']);
    });

    it('names the bar when there is no legend', () => {
        const root = draw({ legend: false, unit: 'min' });
        const track = one(root, 'segmented-bar-track')!;
        expect(track.getAttribute('role')).toBe('img');
        expect(track.hasAttribute('aria-hidden')).toBe(false);
        expect(track.getAttribute('aria-label')).toBe(
            'Diagnosis, 25\u00a0min, 11.9%, Strip-down, 40\u00a0min, 19.1%, Repair, 110\u00a0min, ' +
                '52.4%, Test ride, 15\u00a0min, 7.1%, Clean-up, 20\u00a0min, 9.5%',
        );
        expect(one(root, 'segmented-bar-legend')).toBeNull();
    });

    it("prefixes the bar's name with the label", () => {
        const root = draw({
            legend: false,
            label: 'Labour on job #1042',
            segments: [{ id: 'a', label: 'Repair', value: 1 }],
        });
        expect(one(root, 'segmented-bar-track')!.getAttribute('aria-label')).toBe(
            'Labour on job #1042, Repair, 1, 100%',
        );
    });

    it('formats values with the unit and the formatter', () => {
        const formatted = draw({
            unit: 'min',
            format: (value) => `${value * 2}`,
            segments: [{ id: 'a', label: 'Repair', value: 1500 }],
        });
        expect(one(formatted, 'segmented-bar-value')!.textContent).toBe('3000\u00a0min100%');
        cleanup();
        const plain = draw({ segments: [{ id: 'a', label: 'Repair', value: 1500 }] });
        expect(one(plain, 'segmented-bar-value')!.textContent).toBe('1,500100%');
        cleanup();
        const german = draw({
            locale: 'de',
            segments: [{ id: 'a', label: 'Reparatur', value: 1500 }],
        });
        expect(one(german, 'segmented-bar-value')!.textContent).toBe('1.500100\u00a0%');
    });

    it('formats in the runtime’s own locale when the tag is malformed', () => {
        const runtime = new Intl.NumberFormat().format(1500);
        const segments = [{ id: 'a', label: 'Repair', value: 1500 }];
        for (const locale of ['en_US', '']) {
            const value = one(draw({ locale, segments }), 'segmented-bar-value')!;
            expect(value.textContent!.startsWith(runtime)).toBe(true);
        }
        const provided = render(
            <UiLanguageProvider language="en_US">
                <SegmentedBar segments={segments} />
            </UiLanguageProvider>,
        ).container;
        expect(one(provided, 'segmented-bar-value')!.textContent!.startsWith(runtime)).toBe(true);
    });

    it('is taller at md', () => {
        expect(classes(one(draw(), 'segmented-bar-track')!)).toContain('h-2.5');
        cleanup();
        const tall = classes(one(draw({ size: 'md' }), 'segmented-bar-track')!);
        expect(tall).toContain('h-3.5');
        expect(tall).not.toContain('h-2.5');
    });

    it('draws heading and total', () => {
        const root = draw({ label: 'Labour on job #1042', total: '3 h 30 min' });
        const head = one(root, 'segmented-bar-head')!;
        expect(head.querySelector('.font-semibold')!.textContent).toBe('Labour on job #1042');
        expect(one(head, 'segmented-bar-total')!.textContent).toBe('3 h 30 min');
        cleanup();
        expect(one(draw(), 'segmented-bar-head')).toBeNull();
    });

    it('keeps an empty row when every part is zero', () => {
        const root = draw({ segments: phases.map((phase) => ({ ...phase, value: 0 })) });
        expect(one(root, 'segmented-bar-track')).not.toBeNull();
        expect(all(root, 'segmented-bar-part')).toHaveLength(0);
        expect(all(root, 'segmented-bar-share').map((share) => share.textContent)).toEqual([
            '0%',
            '0%',
            '0%',
            '0%',
            '0%',
        ]);
    });

    it('lands className and attributes on the root', () => {
        const root = render(
            <SegmentedBar segments={phases} className="w-36" id="labour" data-testid="bar" />,
        ).container;
        const bar = one(root, 'segmented-bar')!;
        expect(classes(bar)).toContain('w-36');
        expect(bar.id).toBe('labour');
        expect(bar.dataset.testid).toBe('bar');
    });

    it('takes no focus', () => {
        expect(draw().querySelector('[tabindex]')).toBeNull();
    });
});

describe('SegmentedBar, a segment picks its step', () => {
    const fillOf = (names: string[], palette: readonly string[]) =>
        names.filter((name) => palette.includes(name));
    const partsOf = (root: HTMLElement) => all(root, 'segmented-bar-part').map(classes);
    const squaresOf = (root: HTMLElement) =>
        all(root, 'segmented-bar-item').map((item) =>
            classes(item.querySelector<HTMLElement>('.size-2\\.5')!),
        );
    /** Segments whose `step` is not typed, as a caller's untyped data can be. */
    const loose = (segments: Array<Omit<BarSegment, 'step'> & { step?: unknown }>) =>
        segments as BarSegment[];

    it('takes the step it names, out of position, on the part and its square', () => {
        const root = draw({
            palette: 'steps',
            segments: [
                { id: 'a', label: 'Diagnosis', value: 10, step: 4 },
                { id: 'b', label: 'Repair', value: 20, step: 1 },
            ],
        });
        const parts = partsOf(root);
        expect(fillOf(parts[0]!, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[3]]);
        expect(fillOf(parts[1]!, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[0]]);
        const squares = squaresOf(root);
        expect(fillOf(squares[0]!, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[3]]);
        expect(fillOf(squares[1]!, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[0]]);
    });

    it('lets role win over step', () => {
        const root = draw({
            palette: 'steps',
            segments: [{ id: 'a', label: 'Waiting', value: 10, step: 2, role: '--warning' }],
        });
        const part = all(root, 'segmented-bar-part')[0]!;
        expect(part.style.backgroundColor).toBe('var(--warning)');
        expect(fillOf(classes(part), SEGMENTED_BAR_STEPS)).toEqual([]);
        expect(fillOf(squaresOf(root)[0]!, SEGMENTED_BAR_STEPS)).toEqual([]);
    });

    it('ignores a step that is not 1 to 5 and takes the position', () => {
        const invalid: unknown[] = [0, 6, 2.5, '3', -1, Number.NaN];
        const root = draw({
            palette: 'steps',
            segments: loose(
                invalid.map((step, index) => ({
                    id: `s${index}`,
                    label: `Part ${index}`,
                    value: 1,
                    step,
                })),
            ),
        });
        partsOf(root).forEach((names, index) => {
            expect(fillOf(names, SEGMENTED_BAR_STEPS)).toEqual([SEGMENTED_BAR_STEPS[index % 5]]);
        });
    });

    it('mixes segments with and without a step', () => {
        const root = draw({
            palette: 'steps',
            segments: [
                { id: 'a', label: 'Diagnosis', value: 1 },
                { id: 'b', label: 'Strip-down', value: 1, step: 5 },
                { id: 'c', label: 'Repair', value: 1 },
                { id: 'd', label: 'Test ride', value: 1, step: 1 },
            ],
        });
        expect(partsOf(root).map((names) => fillOf(names, SEGMENTED_BAR_STEPS))).toEqual([
            [SEGMENTED_BAR_STEPS[0]],
            [SEGMENTED_BAR_STEPS[4]],
            [SEGMENTED_BAR_STEPS[2]],
            [SEGMENTED_BAR_STEPS[0]],
        ]);
    });

    it('ignores step with the series palette', () => {
        const root = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 1, step: 3 },
                { id: 'b', label: 'Repair', value: 1, step: 5 },
            ],
        });
        const parts = partsOf(root);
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
    const partsOf = (root: HTMLElement) => all(root, 'segmented-bar-part');
    const squaresOf = (root: HTMLElement) =>
        all(root, 'segmented-bar-item').map((item) =>
            classes(item.querySelector<HTMLElement>('[aria-hidden="true"]')!),
        );
    const hollow = STATUS_DOT_HOLLOW.split(' ');
    const dot = STATUS_DOT_DOT_LG.split(' ');
    const hatch = SEGMENTED_BAR_HATCH.split(' ');

    it("fills the part and its square from StatusDot's dot classes", () => {
        const root = draw({ segments: jobs });
        const parts = partsOf(root).map(classes);
        const squares = squaresOf(root);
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
        const root = draw({ segments: jobs });
        const part = classes(partsOf(root)[4]!);
        for (const name of [...hollow, ...hatch]) expect(part).toContain(name);
        expect(part).not.toContain(stateToneDotClasses.neutral);
        expect(part).toContain('last:rounded-e-[5px]');
        const swatch = squaresOf(root)[4]!;
        expect([...swatch].sort()).toEqual([...dot, ...hollow].sort());
    });

    it('keeps the part growing by its share', () => {
        const grows = partsOf(draw({ segments: jobs })).map((part) => Number(part.style.flexGrow));
        [6, 4, 2, 1, 3].forEach((value, at) => expect(grows[at]).toBeCloseTo(value / 16));
    });

    it('lets role win over tone', () => {
        const root = draw({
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
        const part = partsOf(root)[0]!;
        expect(part.style.backgroundColor).toBe('var(--warning)');
        expect(
            classes(part).some((name) => name.startsWith('bg-') || name.startsWith('shadow-')),
        ).toBe(false);
        const swatch = squaresOf(root)[0]!;
        expect(swatch).toContain('rounded-[3px]');
        expect(swatch).not.toContain(hollow[1]);
    });

    it('ignores step for a toned part and keeps the others in position', () => {
        const root = draw({
            palette: 'steps',
            segments: [
                { id: 'a', label: 'Diagnosis', value: 1 },
                { id: 'b', label: 'Ready for pickup', value: 1, tone: 'success', step: 4 },
                { id: 'c', label: 'Repair', value: 1 },
            ],
        });
        const parts = partsOf(root).map(classes);
        expect(parts[1]).toContain(stateToneDotClasses.success);
        expect(parts[1]!.filter((name) => SEGMENTED_BAR_STEPS.includes(name as never))).toEqual([]);
        expect(parts[2]).toContain(SEGMENTED_BAR_STEPS[2]);
    });

    it('ignores a tone that is not one of the five', () => {
        const root = draw({
            segments: [
                { id: 'a', label: 'Diagnosis', value: 1 },
                { id: 'b', label: 'Repair', value: 1, tone: 'teal' as never },
            ],
        });
        expect(classes(partsOf(root)[1]!)).toContain(SEGMENTED_BAR_SERIES[1]);
    });

    it('compiles the hatch and the ring of a neutral part and its swatch', async () => {
        const root = draw({ segments: jobs });
        const css = (await compile('@tailwind utilities;', { base: '/' })).build([
            ...classes(partsOf(root)[4]!),
            ...squaresOf(root)[4]!,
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
