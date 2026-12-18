import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { provideUiLabels } from '../../labels';
import { provideUiLanguage } from '../../language';
import MeterList from './MeterList.vue';
import {
    METER_LEADING,
    METER_LIST_INLINE,
    METER_LIST_STACKED,
    METER_ROW,
    METER_ROW_TRACK,
} from './meterClasses';
import type { MeterItem } from './meterItem';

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

const draw = (props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) =>
    mount(MeterList, {
        props: {
            items: survey,
            label: 'Saturday opening hours',
            total: '87 answers',
            locale: 'en',
            ...props,
        },
        attrs,
    });

type Drawn = ReturnType<typeof draw>;
const all = (wrapper: Drawn, name: string) => wrapper.findAll(`[data-slot="${name}"]`);
const one = (wrapper: Drawn, name: string) => wrapper.find(`[data-slot="${name}"]`);
const tracks = (wrapper: Drawn) => all(wrapper, 'meter-track');
const valueTexts = (wrapper: Drawn) =>
    tracks(wrapper).map((track) => track.attributes('aria-valuetext'));
const widths = (wrapper: Drawn) =>
    all(wrapper, 'meter-fill').map((fill) => (fill.element as HTMLElement).style.width);

describe('MeterList', () => {
    it('draws the head and names the list by its label', () => {
        const wrapper = draw();
        const head = one(wrapper, 'meter-list-head');
        expect(head.exists()).toBe(true);
        expect(head.text()).toContain('Saturday opening hours');
        expect(one(wrapper, 'meter-list-total').text()).toBe('87 answers');
        const list = one(wrapper, 'meter-list-items');
        expect(list.element.tagName).toBe('UL');
        expect(list.attributes('role')).toBe('list');
        const name = head.find('span');
        expect(name.text()).toBe('Saturday opening hours');
        expect(list.attributes('aria-labelledby')).toBe(name.attributes('id'));
        expect(all(wrapper, 'meter-item')).toHaveLength(4);
    });

    it('takes each share of the sum, adding up to 100%', () => {
        const wrapper = draw();
        expect(valueTexts(wrapper)).toEqual(['41, 47.1%', '27, 31%', '15, 17.3%', '4, 4.6%']);
        expect(widths(wrapper)).toEqual(['47.1%', '31%', '17.3%', '4.6%']);
        for (const track of tracks(wrapper)) expect(track.attributes('aria-valuemax')).toBe('87');
    });

    it('takes each share of outOf on its own', () => {
        const wrapper = draw({ items: services, outOf: 64 });
        expect(valueTexts(wrapper)).toEqual(['52, 81.3%', '38, 59.4%', '17, 26.6%', '6, 9.4%']);
        for (const track of tracks(wrapper)) expect(track.attributes('aria-valuemax')).toBe('64');
    });

    it('writes values only when outOf is 0 or below', () => {
        const wrapper = draw({ items: services, outOf: 0 });
        expect(valueTexts(wrapper)).toEqual(['52', '38', '17', '6']);
        for (const readout of all(wrapper, 'meter-readout')) {
            expect(readout.find('span').exists()).toBe(false);
        }
        expect(all(wrapper, 'meter-fill')).toHaveLength(0);
    });

    it('marks every option with the highest count above 0', () => {
        const wrapper = draw({ items: evenings, markLeading: true });
        const marks = all(wrapper, 'meter-leading');
        expect(marks.map((mark) => mark.text())).toEqual(['Leading', 'Leading']);
        const items = all(wrapper, 'meter-item');
        for (const at of [0, 1]) {
            const labelId = items[at]!.find('[data-slot="meter-label"] span').attributes('id');
            const markId = marks[at]!.attributes('id');
            expect(labelId).toBeTruthy();
            expect(markId).toBeTruthy();
            expect(items[at]!.find('[data-slot="meter-track"]').attributes('aria-labelledby')).toBe(
                `${labelId} ${markId}`,
            );
        }
        const friday = items[2]!;
        const fridayLabel = friday.find('[data-slot="meter-label"] span').attributes('id');
        expect(friday.find('[data-slot="meter-track"]').attributes('aria-labelledby')).toBe(
            fridayLabel,
        );
    });

    it('marks nothing when nothing is counted', () => {
        const wrapper = draw({ items: pickUp, markLeading: true });
        expect(all(wrapper, 'meter-leading')).toHaveLength(0);
        expect(valueTexts(wrapper)).toEqual(['0, 0%', '0, 0%', '0, 0%']);
        expect(all(wrapper, 'meter-fill')).toHaveLength(0);
        for (const track of tracks(wrapper)) {
            expect(track.attributes('aria-valuemin')).toBe('0');
            expect(track.attributes('aria-valuemax')).toBe('1');
            expect(track.attributes('aria-valuenow')).toBe('0');
        }
    });

    it('marks nothing without markLeading', () => {
        expect(all(draw({ items: evenings }), 'meter-leading')).toHaveLength(0);
    });

    it('draws the leading mark as the neutral badge', () => {
        const mark = one(draw({ markLeading: true }), 'meter-leading');
        for (const token of METER_LEADING.split(' ')) expect(mark.classes()).toContain(token);
        expect(mark.classes()).toContain('bg-muted');
        expect(mark.classes()).toContain('text-foreground');
    });

    it('stacked by default: a head and a track per item, the label at 400', () => {
        const wrapper = draw();
        const list = one(wrapper, 'meter-list-items');
        for (const token of METER_LIST_STACKED.split(' ')) expect(list.classes()).toContain(token);
        for (const item of all(wrapper, 'meter-item')) {
            expect(item.find('[data-slot="meter-head"]').exists()).toBe(true);
            expect(item.find('[data-slot="meter-track"]').exists()).toBe(true);
            const label = item.find('[data-slot="meter-label"]');
            expect(label.classes()).toContain('font-normal');
            expect(label.classes()).not.toContain('font-semibold');
        }
    });

    it('inline: one grid row per item with label, track, count and share', () => {
        const wrapper = draw({ layout: 'inline' });
        const list = one(wrapper, 'meter-list-items');
        expect(list.classes()).toEqual(expect.arrayContaining(METER_LIST_INLINE.split(' ')));
        const rows = all(wrapper, 'meter-item');
        expect(rows).toHaveLength(4);
        for (const row of rows) {
            for (const token of METER_ROW.split(' ')) expect(row.classes()).toContain(token);
            expect(row.classes()).toContain('grid-cols-subgrid');
            expect(row.find('[data-slot="meter-head"]').exists()).toBe(false);
        }
        const value = rows[0]!.find('[data-slot="meter-value"]');
        const share = rows[0]!.find('[data-slot="meter-share"]');
        expect(value.text()).toBe('41');
        expect(share.text()).toBe('47.1%');
        expect(value.attributes('aria-hidden')).toBe('true');
        expect(share.attributes('aria-hidden')).toBe('true');
        const track = rows[0]!.find('[data-slot="meter-track"]');
        for (const token of METER_ROW_TRACK.split(' ')) expect(track.classes()).toContain(token);
        expect(track.attributes('aria-valuetext')).toBe('41, 47.1%');
    });

    it('draws the items in the order given', () => {
        const wrapper = draw({ items: [survey[3]!, survey[0]!] });
        expect(valueTexts(wrapper)).toEqual(['4, 8.9%', '41, 91.1%']);
    });

    it("one fill for the list, an item's own wins", () => {
        const wrapper = draw({
            tone: 'success',
            items: [
                survey[0]!,
                { ...survey[1]!, tone: 'warning' },
                { ...survey[2]!, role: '--series-3' },
                survey[3]!,
            ],
        });
        const fills = all(wrapper, 'meter-fill');
        expect(fills[0]!.classes()).toContain('bg-success');
        expect(fills[1]!.classes()).toContain('bg-warning');
        expect(fills[1]!.classes()).not.toContain('bg-success');
        expect(fills[2]!.attributes('style')).toContain('background-color: var(--series-3)');
        expect(fills[2]!.classes()).not.toContain('bg-success');
        expect(fills[3]!.classes()).toContain('bg-success');
        const listRole = all(draw({ role: '--series-2', tone: 'success' }), 'meter-fill');
        for (const fill of listRole) {
            expect(fill.attributes('style')).toContain('background-color: var(--series-2)');
            expect(fill.classes()).not.toContain('bg-success');
        }
    });

    it('readout, unit, format, locale and size apply to every item', () => {
        const value = draw({ readout: 'value', unit: 'votes', size: 'sm' });
        expect(all(value, 'meter-readout').map((readout) => readout.text())).toEqual([
            `41${NBSP}votes`,
            `27${NBSP}votes`,
            `15${NBSP}votes`,
            `4${NBSP}votes`,
        ]);
        for (const track of tracks(value)) {
            expect(track.classes()).toContain('h-1');
            expect(track.classes()).not.toContain('h-2');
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
        expect(all(inline, 'meter-value')[0]!.text()).toBe('');
        expect(all(inline, 'meter-share')[0]!.text()).toBe('47.1%');
        const inlineValue = draw({ layout: 'inline', readout: 'value' });
        expect(all(inlineValue, 'meter-value')[0]!.text()).toBe('41');
        expect(all(inlineValue, 'meter-share')[0]!.text()).toBe('');
    });

    it('the root takes class and attributes; aria-label names the list without a label', () => {
        const wrapper = draw(
            { label: undefined, total: undefined, class: 'w-80' },
            { id: 'survey', 'data-x': 'y', 'aria-label': 'Saturday opening hours' },
        );
        const root = one(wrapper, 'meter-list');
        expect(root.classes()).toContain('w-80');
        expect(root.classes()).toContain('@container/meter-list');
        expect(root.attributes('id')).toBe('survey');
        expect(root.attributes('data-x')).toBe('y');
        expect(root.attributes('aria-label')).toBeUndefined();
        expect(one(wrapper, 'meter-list-head').exists()).toBe(false);
        const list = one(wrapper, 'meter-list-items');
        expect(list.attributes('aria-label')).toBe('Saturday opening hours');
        expect(list.attributes('aria-labelledby')).toBeUndefined();
        const pointed = draw({ label: undefined }, { 'aria-labelledby': 'x' });
        expect(one(pointed, 'meter-list-items').attributes('aria-labelledby')).toBe('x');
        expect(one(pointed, 'meter-list').attributes('aria-labelledby')).toBeUndefined();
    });

    it('the provided language writes numbers and shares when no locale is given', () => {
        const Host = defineComponent({
            setup() {
                provideUiLanguage('de');
                return () =>
                    h(MeterList, {
                        items: [{ id: 'a', label: 'Service', value: 1234 }],
                        outOf: 5000,
                    });
            },
        });
        const track = mount(Host).get('[data-slot="meter-track"]');
        expect(
            track
                .attributes('aria-valuetext')
                ?.startsWith(new Intl.NumberFormat('de').format(1234)),
        ).toBe(true);
    });

    it("an item's unknown tone or role is ignored, and the list's fill stands", () => {
        const items = [
            { ...survey[0]!, tone: 'teal' as never },
            { ...survey[1]!, role: 'red' },
        ];
        for (const fill of all(draw({ items, tone: 'success' }), 'meter-fill')) {
            expect(fill.classes()).toContain('bg-success');
            expect(fill.classes()).not.toContain('bg-primary');
        }
        for (const fill of all(draw({ items, role: '--series-2' }), 'meter-fill')) {
            expect(fill.attributes('style')).toContain('background-color: var(--series-2)');
            expect(fill.classes()).not.toContain('bg-primary');
        }
    });

    it('an inline row with readout share and no share written writes the value', () => {
        const wrapper = draw({ items: services, outOf: 0, layout: 'inline', readout: 'share' });
        expect(all(wrapper, 'meter-value').map((cell) => cell.text())).toEqual([
            '52',
            '38',
            '17',
            '6',
        ]);
        for (const cell of all(wrapper, 'meter-share')) expect(cell.text()).toBe('');
    });

    it('reads the leading word from the label overrides', () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ meterLeading: 'Most picked' });
                return () => h(MeterList, { items: evenings, markLeading: true, locale: 'en' });
            },
        });
        const marks = mount(Host).findAll('[data-slot="meter-leading"]');
        expect(marks.map((mark) => mark.text())).toEqual(['Most picked', 'Most picked']);
    });

    it('names the list by its label even when a caller gives aria-labelledby', () => {
        const wrapper = draw({}, { 'aria-labelledby': 'elsewhere' });
        const name = one(wrapper, 'meter-list-head').find('span');
        expect(one(wrapper, 'meter-list-items').attributes('aria-labelledby')).toBe(
            name.attributes('id'),
        );
        expect(one(wrapper, 'meter-list').attributes('aria-labelledby')).toBeUndefined();
    });

    it('takes an attribute that arrives after mounting, when it mounted with none', async () => {
        const extra = ref<Record<string, string>>({});
        const Host = defineComponent({
            setup() {
                return () => h(MeterList, { items: survey, locale: 'en', ...extra.value });
            },
        });
        const wrapper = mount(Host);
        extra.value = { 'data-x': 'y', 'aria-label': 'Saturday opening hours' };
        await nextTick();
        expect(wrapper.get('[data-slot="meter-list"]').attributes('data-x')).toBe('y');
        expect(wrapper.get('[data-slot="meter-list"]').attributes('aria-label')).toBeUndefined();
        expect(wrapper.get('[data-slot="meter-list-items"]').attributes('aria-label')).toBe(
            'Saturday opening hours',
        );
    });
});
