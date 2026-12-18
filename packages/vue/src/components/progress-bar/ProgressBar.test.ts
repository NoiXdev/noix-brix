import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatShare } from '@noix-dev/brix-core';
import { provideUiLanguage } from '../../language';
import { stateToneDotClasses, type StateTone } from '../badge';
import ProgressBar from './ProgressBar.vue';

const PHOTOS = 'Uploading photos for job 1042';

const draw = (props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) =>
    mount(ProgressBar, { props: { value: 31, label: PHOTOS, ...props }, attrs });

type Drawn = ReturnType<typeof draw>;
const slot = (wrapper: Drawn, name: string) => wrapper.find(`[data-slot="${name}"]`);
const track = (wrapper: Drawn) => slot(wrapper, 'progress-bar-track');
const fill = (wrapper: Drawn) => slot(wrapper, 'progress-bar-fill');
const tokens = (wrapper: Drawn, name: string) => slot(wrapper, name).classes();

afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('ProgressBar', () => {
    it('names the track by its label', () => {
        const wrapper = draw();
        const label = slot(wrapper, 'progress-bar-label');
        expect(label.text()).toBe(PHOTOS);
        expect(track(wrapper).attributes()).toMatchObject({
            role: 'progressbar',
            'aria-labelledby': label.attributes('id'),
            'aria-valuemin': '0',
            'aria-valuemax': '100',
            'aria-valuenow': '31',
        });
    });

    it('routes aria-label and aria-labelledby to the track and everything else to the root', () => {
        const wrapper = draw(
            { label: undefined },
            { 'aria-label': 'Photos', id: 'photos', 'data-job': '1042', class: 'w-40' },
        );
        const root = slot(wrapper, 'progress-bar');
        expect(root.attributes('aria-label')).toBeUndefined();
        expect(root.attributes()).toMatchObject({ id: 'photos', 'data-job': '1042' });
        expect(root.classes()).toEqual(expect.arrayContaining(['grid', 'min-w-0', 'w-40']));
        expect(track(wrapper).attributes('aria-label')).toBe('Photos');
        const named = draw({ label: undefined }, { 'aria-labelledby': 'job-cell' });
        expect(slot(named, 'progress-bar').attributes('aria-labelledby')).toBeUndefined();
        expect(track(named).attributes('aria-labelledby')).toBe('job-cell');
    });

    it('is indeterminate without a value', () => {
        const wrapper = draw({ value: null, readout: 'Reading the file…' });
        expect(track(wrapper).attributes('aria-valuenow')).toBeUndefined();
        expect(track(wrapper).attributes('aria-valuetext')).toBe('Reading the file…');
        expect(fill(wrapper).classes()).toEqual(
            expect.arrayContaining([
                'animate-table-progress',
                'w-1/3',
                'motion-reduce:animate-none',
            ]),
        );
    });

    it('writes the whole percent and the exact width', () => {
        const wrapper = draw({ value: 9.6, max: 31 });
        expect(track(wrapper).attributes('aria-valuenow')).toBe('31');
        const width = (fill(wrapper).element as HTMLElement).style.width;
        expect(width.startsWith('30.967')).toBe(true);
    });

    it('clamps', () => {
        const below = draw({ value: -5 });
        expect(track(below).attributes('aria-valuenow')).toBe('0');
        expect(fill(below).exists()).toBe(false);
        const above = draw({ value: 150 });
        expect(track(above).attributes('aria-valuenow')).toBe('100');
        expect((fill(above).element as HTMLElement).style.width).toBe('100%');
        const empty = draw({ value: 5, max: 0 });
        expect(track(empty).attributes('aria-valuenow')).toBe('0');
        expect(fill(empty).exists()).toBe(false);
    });

    it('builds the value text', () => {
        const both = draw({ value: 9.6, max: 31, readout: '9.6 MB of 31 MB', share: '31%' });
        expect(track(both).attributes('aria-valuetext')).toBe('9.6 MB of 31 MB, 31%');
        const plain = draw({ value: 18, max: 52 });
        expect(track(plain).attributes('aria-valuetext')).toBe(formatShare(350, 'en'));
        expect(track(plain).attributes('aria-valuetext')).toBe('35%');
        const German = defineComponent({
            setup() {
                provideUiLanguage(ref('de'));
                return () => h(ProgressBar, { value: 18, max: 52, label: PHOTOS });
            },
        });
        const german = mount(German);
        expect(german.find('[data-slot="progress-bar-track"]').attributes('aria-valuetext')).toBe(
            '35 %',
        );
        const none = draw({ value: null });
        expect(track(none).attributes('aria-valuetext')).toBeUndefined();
    });

    it('places the readout', () => {
        const props = { readout: '9.6 MB of 31 MB', share: '31%' };
        const head = draw({ ...props });
        const inHead = slot(head, 'progress-bar-head').find('[data-slot="progress-bar-readout"]');
        expect(inHead.attributes('aria-hidden')).toBe('true');
        expect(inHead.text()).toBe('9.6 MB of 31 MB31%');
        const end = draw({ ...props, readoutPosition: 'end' });
        expect(
            slot(end, 'progress-bar-head').find('[data-slot="progress-bar-readout"]').exists(),
        ).toBe(false);
        const after = slot(end, 'progress-bar-readout');
        expect(after.element.previousElementSibling).toBe(track(end).element);
        expect(after.classes()).toEqual(
            expect.arrayContaining(['text-xs', 'text-muted-foreground']),
        );
        const none = draw({ ...props, readoutPosition: 'none' });
        expect(slot(none, 'progress-bar-readout').exists()).toBe(false);
        expect(track(none).attributes('aria-valuetext')).toBe('9.6 MB of 31 MB, 31%');
    });

    it('draws the second line truncated with its whole text in title', () => {
        const wrapper = draw({ detail: 'rear-hub-close-up.jpg' });
        const detail = slot(wrapper, 'progress-bar-detail');
        expect(detail.text()).toBe('rear-hub-close-up.jpg');
        expect(detail.attributes('title')).toBe('rear-hub-close-up.jpg');
        expect(detail.classes()).toContain('truncate');
    });

    it("draws each tone's fill", () => {
        for (const tone of Object.keys(stateToneDotClasses) as StateTone[]) {
            expect(fill(draw({ tone })).classes()).toContain(stateToneDotClasses[tone]);
        }
        expect(fill(draw()).classes()).toContain('bg-primary');
    });

    it('draws the sm size', () => {
        expect(tokens(draw({ size: 'sm' }), 'progress-bar-track')).toContain('h-1');
    });

    it('warns once in development without a name', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = draw({ label: undefined });
        void wrapper.setProps({ value: 40 });
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]?.[0]).toContain('`ProgressBar` needs a name');
        warn.mockClear();
        draw({ label: undefined }, { 'aria-labelledby': 'job-cell' });
        expect(warn).not.toHaveBeenCalled();
    });

    it('announces at a quarter, at most every 10 s, and at the end, only with announce', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(0);
        const wrapper = draw({ value: 0, announce: true });
        const status = () => slot(wrapper, 'progress-bar-status');
        expect(status().attributes('role')).toBe('status');
        expect(status().text()).toBe('');
        await wrapper.setProps({ value: 30 });
        expect(status().text()).toBe(`${PHOTOS}: 30%`);
        vi.setSystemTime(5_000);
        await wrapper.setProps({ value: 55 });
        expect(status().text()).toBe(`${PHOTOS}: 30%`);
        vi.setSystemTime(10_000);
        await wrapper.setProps({ value: 60 });
        expect(status().text()).toBe(`${PHOTOS}: 60%`);
        vi.setSystemTime(10_001);
        await wrapper.setProps({ value: 100 });
        expect(status().text()).toBe(`${PHOTOS}: done`);
        expect(slot(draw(), 'progress-bar-status').exists()).toBe(false);
    });

    it('keeps the 10 s window through a small drop, and speaks a restart as a new run', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(0);
        const wrapper = draw({ value: 0, announce: true });
        const status = () => slot(wrapper, 'progress-bar-status');
        await wrapper.setProps({ value: 50 });
        expect(status().text()).toBe(`${PHOTOS}: 50%`);
        vi.setSystemTime(1_000);
        await wrapper.setProps({ value: 49 });
        await wrapper.setProps({ value: 51 });
        expect(status().text()).toBe(`${PHOTOS}: 50%`);
        await wrapper.setProps({ value: 80 });
        vi.setSystemTime(12_000);
        await wrapper.setProps({ value: 80.5 });
        expect(status().text()).toBe(`${PHOTOS}: 81%`);
        vi.setSystemTime(13_000);
        await wrapper.setProps({ value: 0 });
        await wrapper.setProps({ value: 25 });
        expect(status().text()).toBe(`${PHOTOS}: 25%`);
        vi.setSystemTime(2_000);
        await wrapper.setProps({ value: 100 });
        expect(status().text()).toBe(`${PHOTOS}: done`);
    });

    it('names the announcement from aria-labelledby when there is no label', async () => {
        const cell = document.createElement('span');
        cell.id = 'job-cell';
        cell.textContent = 'Job 1042';
        document.body.append(cell);
        const wrapper = draw(
            { label: undefined, value: 0, announce: true },
            { 'aria-labelledby': 'job-cell' },
        );
        await wrapper.setProps({ value: 100 });
        await nextTick();
        expect(slot(wrapper, 'progress-bar-status').text()).toBe('Job 1042: done');
        cell.remove();
    });
});
