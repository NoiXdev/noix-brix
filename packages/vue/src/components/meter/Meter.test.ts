import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { provideUiLabels } from '../../labels';
import { provideUiLanguage } from '../../language';
import { stateToneDotClasses, type StateTone } from '../badge';
import Meter from './Meter.vue';
import { METER_BAR_FILL, METER_BAR_SHARE_ALONE } from './meterBarClasses';

const NBSP = '\u00a0';

const draw = (props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) =>
    mount(Meter, {
        props: { value: 14, max: 40, label: 'Inner tubes on the shelf', locale: 'en', ...props },
        attrs,
    });

type Drawn = ReturnType<typeof draw>;
const slot = (wrapper: Drawn, name: string) => wrapper.find(`[data-slot="${name}"]`);
const track = (wrapper: Drawn) => slot(wrapper, 'meter-track');
const fill = (wrapper: Drawn) => slot(wrapper, 'meter-fill');
const valueText = (wrapper: Drawn) => track(wrapper).attributes('aria-valuetext');
const fillStyle = (wrapper: Drawn) => (fill(wrapper).element as HTMLElement).style;
/** The readout's own text, before the share's span. */
const ownText = (element: Element) =>
    [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join('')
        .trim();

describe('Meter', () => {
    it('draws the label, the readout and a track named by the label', () => {
        const wrapper = draw();
        expect(slot(wrapper, 'meter-head').exists()).toBe(true);
        const label = slot(wrapper, 'meter-label');
        expect(label.text()).toBe('Inner tubes on the shelf');
        const readout = slot(wrapper, 'meter-readout');
        expect(readout.attributes('aria-hidden')).toBe('true');
        expect(ownText(readout.element)).toBe('14');
        expect(readout.find('span').text()).toBe('35%');
        const bar = track(wrapper);
        expect(bar.attributes('role')).toBe('meter');
        expect(label.attributes('id')).toBeTruthy();
        expect(bar.attributes('aria-labelledby')).toBe(label.attributes('id'));
        expect(bar.attributes('aria-valuemin')).toBe('0');
        expect(bar.attributes('aria-valuemax')).toBe('40');
        expect(bar.attributes('aria-valuenow')).toBe('14');
        expect(bar.attributes('aria-valuetext')).toBe('14, 35%');
    });

    it('draws the fill from the inline start at its share', () => {
        const wrapper = draw();
        expect(fillStyle(wrapper).width).toBe('35%');
        for (const token of METER_BAR_FILL.split(' '))
            expect(fill(wrapper).classes()).toContain(token);
        expect(fill(wrapper).classes()).toContain('bg-primary');
        expect(wrapper.find('[tabindex]').exists()).toBe(false);
        expect(wrapper.find('button, a, input').exists()).toBe(false);
    });

    it('draws no fill at 0 and writes 0 and 0%', () => {
        const wrapper = draw({ value: 0, max: 12 });
        expect(fill(wrapper).exists()).toBe(false);
        expect(valueText(wrapper)).toBe('0, 0%');
    });

    it('never draws a fill under 4px and writes a tiny share to a tenth', () => {
        const wrapper = draw({ value: 1, max: 400 });
        expect(fillStyle(wrapper).width).toBe('0.3%');
        expect(fill(wrapper).classes()).toContain('min-w-1');
        expect(valueText(wrapper)).toBe('1, 0.3%');
    });

    it('fills the whole track at the maximum', () => {
        const wrapper = draw({ value: 20, max: 20, tone: 'success' });
        expect(fillStyle(wrapper).width).toBe('100%');
        expect(fill(wrapper).classes()).toContain('bg-success');
        expect(valueText(wrapper)).toBe('20, 100%');
    });

    it('above the maximum fills the track, clamps aria-valuenow and writes the true value', () => {
        const wrapper = draw({ value: 44, max: 40, unit: 'h', tone: 'danger' });
        expect(fillStyle(wrapper).width).toBe('100%');
        expect(track(wrapper).attributes('aria-valuenow')).toBe('40');
        expect(valueText(wrapper)).toBe(`44${NBSP}h, 110%`);
        const readout = slot(wrapper, 'meter-readout');
        expect(ownText(readout.element)).toBe(`44${NBSP}h`);
        expect(readout.find('span').text()).toBe('110%');
        expect(fill(wrapper).classes()).toContain('bg-destructive');
    });

    it('reads a negative or non-finite value as 0', () => {
        for (const value of [-3, NaN]) {
            const wrapper = draw({ value });
            expect(track(wrapper).attributes('aria-valuenow')).toBe('0');
            expect(valueText(wrapper)).toBe('0, 0%');
            expect(fill(wrapper).exists()).toBe(false);
        }
    });

    it('with a maximum of 0 or below writes the value only, on a range of 0 to 1', () => {
        const wrapper = draw({ value: 5, max: 0 });
        expect(track(wrapper).attributes('aria-valuemax')).toBe('1');
        expect(track(wrapper).attributes('aria-valuenow')).toBe('0');
        expect(valueText(wrapper)).toBe('5');
        const readout = slot(wrapper, 'meter-readout');
        expect(readout.text()).toBe('5');
        expect(readout.find('span').exists()).toBe(false);
        expect(fill(wrapper).exists()).toBe(false);
    });

    it('readout value, share and none hide from sight only', () => {
        const value = draw({ readout: 'value' });
        expect(slot(value, 'meter-readout').text()).toBe('14');
        const share = draw({ readout: 'share' });
        const shown = slot(share, 'meter-readout');
        expect(shown.text()).toBe('35%');
        expect(shown.find('span').classes()).toEqual(METER_BAR_SHARE_ALONE.split(' '));
        const none = draw({ readout: 'none' });
        expect(slot(none, 'meter-readout').exists()).toBe(false);
        expect(slot(none, 'meter-head').exists()).toBe(true);
        expect(slot(none, 'meter-label').exists()).toBe(true);
        for (const wrapper of [value, share, none]) expect(valueText(wrapper)).toBe('14, 35%');
    });

    it('format and unit write the value', () => {
        const formatted = draw({ format: (value: number) => `${value} of 40` });
        expect(ownText(slot(formatted, 'meter-readout').element)).toBe('14 of 40');
        expect(valueText(formatted)).toBe('14 of 40, 35%');
        const unit = draw({ value: 3.2, max: 5, unit: 'GB' });
        expect(valueText(unit)).toBe(`3.2${NBSP}GB, 64%`);
    });

    it("takes the tone's fill", () => {
        for (const tone of Object.keys(stateToneDotClasses) as StateTone[]) {
            const classes = fill(draw({ tone })).classes();
            expect(classes).toContain(stateToneDotClasses[tone]);
            expect(classes).not.toContain('bg-primary');
        }
        expect(fill(draw({ tone: 'teal' })).classes()).toContain('bg-primary');
    });

    it("takes a role over the tone, and ignores anything that is not a custom property's name", () => {
        const named = draw({ role: '--series-2', tone: 'success' });
        expect(fill(named).attributes('style')).toContain('background-color: var(--series-2)');
        expect(fill(named).classes()).not.toContain('bg-success');
        expect(fill(named).classes()).not.toContain('bg-primary');
        for (const role of ['red', '--x;color:red']) {
            const ignored = fill(draw({ role }));
            expect(ignored.classes()).toContain('bg-primary');
            expect(ignored.attributes('style') ?? '').not.toContain('background-color');
        }
    });

    it('size sm draws the 4px track', () => {
        const classes = track(draw({ size: 'sm' })).classes();
        expect(classes).toContain('h-1');
        expect(classes).not.toContain('h-2');
    });

    it("without a label names the track by the caller's aria-label or aria-labelledby", () => {
        const labelled = draw({ label: undefined }, { 'aria-label': 'Brake pads reserved' });
        expect(track(labelled).attributes('aria-label')).toBe('Brake pads reserved');
        expect(slot(labelled, 'meter').attributes('aria-label')).toBeUndefined();
        expect(slot(labelled, 'meter-label').exists()).toBe(false);
        const head = slot(labelled, 'meter-head');
        expect(head.findAll('[data-slot]').map((part) => part.attributes('data-slot'))).toEqual([
            'meter-readout',
        ]);
        const pointed = draw({ label: undefined }, { 'aria-labelledby': 'x' });
        expect(track(pointed).attributes('aria-labelledby')).toBe('x');
        expect(slot(pointed, 'meter').attributes('aria-labelledby')).toBeUndefined();
    });

    it('lands class and other attributes on the root', () => {
        const wrapper = draw({ class: 'w-60' }, { id: 'tubes', title: 'Tubes', 'data-x': 'y' });
        const root = slot(wrapper, 'meter');
        expect(root.classes()).toContain('w-60');
        expect(root.classes()).toContain('grid');
        expect(root.attributes('id')).toBe('tubes');
        expect(root.attributes('title')).toBe('Tubes');
        expect(root.attributes('data-x')).toBe('y');
        const bar = track(wrapper);
        expect(bar.attributes('id')).toBeUndefined();
        expect(bar.attributes('title')).toBeUndefined();
        expect(bar.attributes('data-x')).toBeUndefined();
    });

    it('reads its value text from the label overrides', () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ meterValueText: '{share} ({value})' });
                return () => h(Meter, { value: 14, max: 40, label: 'Inner tubes', locale: 'en' });
            },
        });
        const bar = mount(Host).get('[data-slot="meter-track"]');
        expect(bar.attributes('aria-valuetext')).toBe('35% (14)');
    });

    it('the provided language writes numbers and shares when no locale is given', () => {
        const Host = (language: string) =>
            defineComponent({
                setup() {
                    provideUiLanguage(language);
                    return () => h(Meter, { value: 1234.5, max: 5000, label: 'Spokes' });
                },
            });
        const german = mount(Host('de')).get('[data-slot="meter-track"]');
        const percent = new Intl.NumberFormat('de', {
            style: 'percent',
            maximumFractionDigits: 1,
        }).format(0.247);
        expect(german.attributes('aria-valuetext')).toBe(
            `${new Intl.NumberFormat('de').format(1234.5)}, ${percent}`,
        );
        const runtime = new Intl.NumberFormat().format(1234.5);
        const malformed = mount(Host('en_US')).get('[data-slot="meter-track"]');
        expect(malformed.attributes('aria-valuetext')?.startsWith(runtime)).toBe(true);
    });

    it('names the track by its label even when a caller gives aria-labelledby', () => {
        const wrapper = draw({}, { 'aria-labelledby': 'elsewhere' });
        const label = slot(wrapper, 'meter-label');
        expect(track(wrapper).attributes('aria-labelledby')).toBe(label.attributes('id'));
        expect(slot(wrapper, 'meter').attributes('aria-labelledby')).toBeUndefined();
    });

    it('takes an attribute that arrives after mounting, when it mounted with none', async () => {
        const extra = ref<Record<string, string>>({});
        const Host = defineComponent({
            setup() {
                return () => h(Meter, { value: 14, max: 40, label: 'Tubes', ...extra.value });
            },
        });
        const wrapper = mount(Host);
        expect(wrapper.get('[data-slot="meter"]').attributes('data-x')).toBeUndefined();
        extra.value = { 'data-x': 'y', 'aria-label': 'Tubes on the shelf' };
        await nextTick();
        const root = wrapper.get('[data-slot="meter"]');
        expect(root.attributes('data-x')).toBe('y');
        expect(root.attributes('aria-label')).toBeUndefined();
        expect(wrapper.get('[data-slot="meter-track"]').attributes('aria-label')).toBe(
            'Tubes on the shelf',
        );
    });
});
