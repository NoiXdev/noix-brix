import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { UiLanguageProvider } from '../../language';
import { MeterList, type MeterListProps } from './MeterList';
import {
    METER_LEADING,
    METER_LIST_INLINE,
    METER_LIST_STACKED,
    METER_ROW,
    METER_ROW_TRACK,
} from './meterClasses';
import type { MeterItem } from './meterItem';

afterEach(cleanup);

const NBSP = '\u00a0';

const survey: MeterItem[] = [
    { id: 'early', label: '08:00 to 12:00', value: 41 },
    { id: 'midday', label: '09:00 to 14:00', value: 27 },
    {
        id: 'late',
        label: '10:00 to 16:00, with a late pick-up window for jobs left over the week',
        value: 15,
    },
    { id: 'closed', label: 'Closed on Saturdays', value: 4 },
];

const services: MeterItem[] = [
    { id: 'service', label: 'Service', value: 52 },
    { id: 'tyres', label: 'Tyre change', value: 38 },
    { id: 'brakes', label: 'Brake bleed', value: 17 },
    { id: 'wheels', label: 'Wheel build', value: 6 },
];

const evenings: MeterItem[] = [
    { id: 'tuesday', label: 'Tuesday', value: 12 },
    { id: 'thursday', label: 'Thursday', value: 12 },
    { id: 'friday', label: 'Friday', value: 5 },
];

const pickUp: MeterItem[] = [
    { id: 'monday', label: 'Monday', value: 0 },
    { id: 'wednesday', label: 'Wednesday', value: 0 },
    { id: 'saturday', label: 'Saturday', value: 0 },
];

const draw = (props: Partial<MeterListProps> = {}): HTMLElement =>
    render(
        <MeterList
            items={survey}
            label="Saturday opening hours"
            total="87 answers"
            locale="en"
            {...props}
        />,
    ).container;

const all = (root: ParentNode, name: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`),
];
const one = (root: ParentNode, name: string): HTMLElement | null =>
    root.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const classes = (el: Element | null | undefined): string[] => [...(el?.classList ?? [])];
const tracks = (root: ParentNode) => all(root, 'meter-track');
const valueTexts = (root: ParentNode) =>
    tracks(root).map((track) => track.getAttribute('aria-valuetext'));
const widths = (root: ParentNode) => all(root, 'meter-fill').map((fill) => fill.style.width);
const labelIdOf = (item: Element) =>
    item.querySelector('[data-slot="meter-label"] span')?.getAttribute('id');
const trackOf = (item: Element) => item.querySelector('[data-slot="meter-track"]')!;

describe('MeterList', () => {
    it('draws the head and names the list by its label', () => {
        const root = draw();
        const head = one(root, 'meter-list-head')!;
        expect(head.textContent).toContain('Saturday opening hours');
        expect(one(root, 'meter-list-total')!.textContent).toBe('87 answers');
        const list = one(root, 'meter-list-items')!;
        expect(list.tagName).toBe('UL');
        expect(list.getAttribute('role')).toBe('list');
        const name = head.querySelector('span')!;
        expect(name.textContent).toBe('Saturday opening hours');
        expect(list.getAttribute('aria-labelledby')).toBe(name.id);
        expect(all(root, 'meter-item')).toHaveLength(4);
    });

    it('takes each share of the sum, adding up to 100%', () => {
        const root = draw();
        expect(valueTexts(root)).toEqual(['41, 47.1%', '27, 31%', '15, 17.3%', '4, 4.6%']);
        expect(widths(root)).toEqual(['47.1%', '31%', '17.3%', '4.6%']);
        for (const track of tracks(root)) expect(track.getAttribute('aria-valuemax')).toBe('87');
    });

    it('takes each share of outOf on its own', () => {
        const root = draw({ items: services, outOf: 64 });
        expect(valueTexts(root)).toEqual(['52, 81.3%', '38, 59.4%', '17, 26.6%', '6, 9.4%']);
        for (const track of tracks(root)) expect(track.getAttribute('aria-valuemax')).toBe('64');
    });

    it('writes values only when outOf is 0 or below', () => {
        const root = draw({ items: services, outOf: 0 });
        expect(valueTexts(root)).toEqual(['52', '38', '17', '6']);
        for (const readout of all(root, 'meter-readout')) {
            expect(readout.querySelector('span')).toBeNull();
        }
        expect(all(root, 'meter-fill')).toHaveLength(0);
    });

    it('marks every option with the highest count above 0', () => {
        const root = draw({ items: evenings, markLeading: true });
        const marks = all(root, 'meter-leading');
        expect(marks.map((mark) => mark.textContent)).toEqual(['Leading', 'Leading']);
        const items = all(root, 'meter-item');
        for (const at of [0, 1]) {
            const labelId = labelIdOf(items[at]!);
            expect(labelId).toBeTruthy();
            expect(marks[at]!.id).toBeTruthy();
            expect(trackOf(items[at]!).getAttribute('aria-labelledby')).toBe(
                `${labelId} ${marks[at]!.id}`,
            );
        }
        expect(trackOf(items[2]!).getAttribute('aria-labelledby')).toBe(labelIdOf(items[2]!));
    });

    it('marks nothing when nothing is counted', () => {
        const root = draw({ items: pickUp, markLeading: true });
        expect(all(root, 'meter-leading')).toHaveLength(0);
        expect(valueTexts(root)).toEqual(['0, 0%', '0, 0%', '0, 0%']);
        expect(all(root, 'meter-fill')).toHaveLength(0);
    });

    it('marks nothing without markLeading', () => {
        expect(all(draw({ items: evenings }), 'meter-leading')).toHaveLength(0);
    });

    it('draws the leading mark as the neutral badge', () => {
        const mark = one(draw({ markLeading: true }), 'meter-leading');
        for (const token of METER_LEADING.split(' ')) expect(classes(mark)).toContain(token);
        expect(classes(mark)).toContain('bg-muted');
        expect(classes(mark)).toContain('text-foreground');
    });

    it('stacked by default: a head and a track per item, the label at 400', () => {
        const root = draw();
        const list = one(root, 'meter-list-items');
        for (const token of METER_LIST_STACKED.split(' ')) expect(classes(list)).toContain(token);
        for (const item of all(root, 'meter-item')) {
            expect(item.querySelector('[data-slot="meter-head"]')).not.toBeNull();
            expect(item.querySelector('[data-slot="meter-track"]')).not.toBeNull();
            const label = item.querySelector('[data-slot="meter-label"]');
            expect(classes(label)).toContain('font-normal');
            expect(classes(label)).not.toContain('font-semibold');
        }
    });

    it('inline: one grid row per item with label, track, count and share', () => {
        const root = draw({ layout: 'inline' });
        expect(classes(one(root, 'meter-list-items'))).toEqual(
            expect.arrayContaining(METER_LIST_INLINE.split(' ')),
        );
        const rows = all(root, 'meter-item');
        expect(rows).toHaveLength(4);
        for (const row of rows) {
            for (const token of METER_ROW.split(' ')) expect(classes(row)).toContain(token);
            expect(classes(row)).toContain('grid-cols-subgrid');
            expect(row.querySelector('[data-slot="meter-head"]')).toBeNull();
        }
        const value = rows[0]!.querySelector('[data-slot="meter-value"]')!;
        const share = rows[0]!.querySelector('[data-slot="meter-share"]')!;
        expect(value.textContent).toBe('41');
        expect(share.textContent).toBe('47.1%');
        expect(value.getAttribute('aria-hidden')).toBe('true');
        expect(share.getAttribute('aria-hidden')).toBe('true');
        const track = trackOf(rows[0]!);
        for (const token of METER_ROW_TRACK.split(' ')) expect(classes(track)).toContain(token);
        expect(track.getAttribute('aria-valuetext')).toBe('41, 47.1%');
    });

    it('draws the items in the order given', () => {
        const root = draw({ items: [survey[3]!, survey[0]!] });
        expect(valueTexts(root)).toEqual(['4, 8.9%', '41, 91.1%']);
    });

    it("one fill for the list, an item's own wins", () => {
        const root = draw({
            tone: 'success',
            items: [
                survey[0]!,
                { ...survey[1]!, tone: 'warning' },
                { ...survey[2]!, role: '--series-3' },
                survey[3]!,
            ],
        });
        const fills = all(root, 'meter-fill');
        expect(classes(fills[0])).toContain('bg-success');
        expect(classes(fills[1])).toContain('bg-warning');
        expect(classes(fills[1])).not.toContain('bg-success');
        expect(fills[2]!.getAttribute('style')).toContain('background-color: var(--series-3)');
        expect(classes(fills[2])).not.toContain('bg-success');
        expect(classes(fills[3])).toContain('bg-success');
        for (const fill of all(draw({ role: '--series-2', tone: 'success' }), 'meter-fill')) {
            expect(fill.getAttribute('style')).toContain('background-color: var(--series-2)');
            expect(classes(fill)).not.toContain('bg-success');
        }
    });

    it('readout, unit, format, locale and size apply to every item', () => {
        const value = draw({ readout: 'value', unit: 'votes', size: 'sm' });
        expect(all(value, 'meter-readout').map((readout) => readout.textContent)).toEqual([
            `41${NBSP}votes`,
            `27${NBSP}votes`,
            `15${NBSP}votes`,
            `4${NBSP}votes`,
        ]);
        for (const track of tracks(value)) {
            expect(classes(track)).toContain('h-1');
            expect(classes(track)).not.toContain('h-2');
        }
        const none = draw({ readout: 'none' });
        expect(all(none, 'meter-readout')).toHaveLength(0);
        expect(valueTexts(none)[0]).toBe('41, 47.1%');
        const formatted = draw({ format: (count: number) => `${count} people` });
        expect(valueTexts(formatted)[0]).toBe('41 people, 47.1%');
        const german = draw({
            locale: 'de',
            items: [{ id: 'a', label: 'Service', value: 1234 }],
            outOf: 5000,
        });
        const percent = new Intl.NumberFormat('de', {
            style: 'percent',
            maximumFractionDigits: 1,
        }).format(0.247);
        expect(valueTexts(german)).toEqual([
            `${new Intl.NumberFormat('de').format(1234)}, ${percent}`,
        ]);
        const inline = draw({ layout: 'inline', readout: 'share' });
        expect(all(inline, 'meter-value')[0]!.textContent).toBe('');
        expect(all(inline, 'meter-share')[0]!.textContent).toBe('47.1%');
        const inlineValue = draw({ layout: 'inline', readout: 'value' });
        expect(all(inlineValue, 'meter-value')[0]!.textContent).toBe('41');
        expect(all(inlineValue, 'meter-share')[0]!.textContent).toBe('');
    });

    it('the root takes class and attributes; aria-label names the list without a label', () => {
        const root = draw({
            label: undefined,
            total: undefined,
            className: 'w-80',
            id: 'survey',
            'aria-label': 'Saturday opening hours',
            ...{ 'data-x': 'y' },
        });
        const meter = one(root, 'meter-list')!;
        expect(classes(meter)).toContain('w-80');
        expect(classes(meter)).toContain('@container/meter-list');
        expect(meter.id).toBe('survey');
        expect(meter.getAttribute('data-x')).toBe('y');
        expect(meter.getAttribute('aria-label')).toBeNull();
        expect(one(root, 'meter-list-head')).toBeNull();
        const list = one(root, 'meter-list-items')!;
        expect(list.getAttribute('aria-label')).toBe('Saturday opening hours');
        expect(list.getAttribute('aria-labelledby')).toBeNull();
        const pointed = draw({ label: undefined, 'aria-labelledby': 'x' });
        expect(one(pointed, 'meter-list-items')!.getAttribute('aria-labelledby')).toBe('x');
        expect(one(pointed, 'meter-list')!.getAttribute('aria-labelledby')).toBeNull();
    });

    it('the provided language writes numbers and shares when no locale is given', () => {
        const { container } = render(
            <UiLanguageProvider language="de">
                <MeterList items={[{ id: 'a', label: 'Service', value: 1234 }]} outOf={5000} />
            </UiLanguageProvider>,
        );
        expect(valueTexts(container)[0]?.startsWith(new Intl.NumberFormat('de').format(1234))).toBe(
            true,
        );
    });

    it('pins a nothing-counted list to a range of 0 to 1', () => {
        const root = draw({ items: pickUp });
        for (const track of tracks(root)) {
            expect(track.getAttribute('aria-valuemin')).toBe('0');
            expect(track.getAttribute('aria-valuemax')).toBe('1');
            expect(track.getAttribute('aria-valuenow')).toBe('0');
        }
    });

    it("an item's unknown tone or role is ignored, and the list's fill stands", () => {
        const items = [
            { ...survey[0]!, tone: 'teal' as never },
            { ...survey[1]!, role: 'red' },
        ];
        for (const fill of all(draw({ items, tone: 'success' }), 'meter-fill')) {
            expect(classes(fill)).toContain('bg-success');
            expect(classes(fill)).not.toContain('bg-primary');
        }
        cleanup();
        for (const fill of all(draw({ items, role: '--series-2' }), 'meter-fill')) {
            expect(fill.getAttribute('style')).toContain('background-color: var(--series-2)');
            expect(classes(fill)).not.toContain('bg-primary');
        }
    });

    it('an inline row with readout share and no share written writes the value', () => {
        const root = draw({ items: services, outOf: 0, layout: 'inline', readout: 'share' });
        expect(all(root, 'meter-value').map((cell) => cell.textContent)).toEqual([
            '52',
            '38',
            '17',
            '6',
        ]);
        for (const cell of all(root, 'meter-share')) expect(cell.textContent).toBe('');
    });

    it('reads the leading word from the label overrides', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ meterLeading: 'Most picked' }}>
                <MeterList items={evenings} markLeading locale="en" />
            </UiLabelsProvider>,
        );
        expect(all(container, 'meter-leading').map((mark) => mark.textContent)).toEqual([
            'Most picked',
            'Most picked',
        ]);
    });

    it('names the list by its label even when a caller gives aria-labelledby', () => {
        const root = draw({ 'aria-labelledby': 'elsewhere' });
        const name = one(root, 'meter-list-head')!.querySelector('span')!;
        expect(one(root, 'meter-list-items')!.getAttribute('aria-labelledby')).toBe(
            name.getAttribute('id'),
        );
        expect(one(root, 'meter-list')!.getAttribute('aria-labelledby')).toBeNull();
    });
});
