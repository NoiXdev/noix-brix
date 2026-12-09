import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideUiLabels } from '../../labels';
import Skeleton from './Skeleton.vue';
import SkeletonGroup from './SkeletonGroup.vue';

beforeEach(() => {
    vi.useFakeTimers();
});
afterEach(() => {
    vi.useRealTimers();
});

describe('Skeleton', () => {
    it('hides every skeleton from assistive technology', () => {
        for (const shape of ['line', 'block', 'circle'] as const) {
            const wrapper = mount(Skeleton, {
                props: { shape },
                attrs: { 'aria-hidden': 'false' },
            });
            expect(wrapper.attributes('aria-hidden')).toBe('true');
            expect(wrapper.attributes('data-slot')).toBe('skeleton');
            expect(wrapper.attributes('data-shape')).toBe(shape);
        }
        expect(mount(Skeleton).attributes('data-shape')).toBe('line');
    });

    it('draws a line per line, the last shorter', () => {
        const one = mount(Skeleton);
        expect(one.findAll('[data-slot="skeleton-line"]')).toHaveLength(1);
        expect(one.find('[data-slot="skeleton-line"]').attributes('style')).toBeUndefined();

        const three = mount(Skeleton, { props: { lines: 3 } });
        const lines = three.findAll('[data-slot="skeleton-line"]');
        expect(lines).toHaveLength(3);
        expect(lines[0]!.attributes('style')).toBeUndefined();
        expect(lines[1]!.attributes('style')).toBeUndefined();
        expect(lines[2]!.attributes('style')).toContain('width: 60%');
        expect(three.classes()).toContain('block');
    });

    it('keeps a line one line box tall', () => {
        const wrapper = mount(Skeleton);
        const line = wrapper.find('[data-slot="skeleton-line"]');
        expect(line.classes()).toEqual(expect.arrayContaining(['flex', 'h-[1lh]', 'items-center']));
        const bar = line.find('span');
        expect(bar.classes()).toEqual(
            expect.arrayContaining(['block', 'h-2.5', 'w-full', 'rounded-[5px]', 'bg-muted']),
        );
    });

    it('draws the block and the circle', () => {
        const block = mount(Skeleton, { props: { shape: 'block' } });
        expect(block.classes()).toEqual(
            expect.arrayContaining(['block', 'h-16', 'rounded-lg', 'bg-muted']),
        );
        expect(block.find('[data-slot="skeleton-line"]').exists()).toBe(false);
        const circle = mount(Skeleton, { props: { shape: 'circle' } });
        expect(circle.classes()).toEqual(
            expect.arrayContaining(['block', 'size-8', 'rounded-full', 'bg-muted']),
        );
        // the caller's size wins
        const sized = mount(Skeleton, { props: { shape: 'block' }, attrs: { class: 'h-24' } });
        expect(sized.classes()).toContain('h-24');
        expect(sized.classes()).not.toContain('h-16');
    });

    it('clamps the number of lines to a sane range', () => {
        const drawn = (lines: number) =>
            mount(Skeleton, { props: { lines } }).findAll('[data-slot="skeleton-line"]').length;
        expect(drawn(Number.NaN)).toBe(1);
        expect(drawn(Infinity)).toBe(1);
        expect(drawn(-Infinity)).toBe(1);
        expect(drawn(-3)).toBe(1);
        expect(drawn(0)).toBe(1);
        expect(drawn(2.9)).toBe(2);
        expect(drawn(1e9)).toBe(20);
    });

    it('takes a width', () => {
        for (const shape of ['line', 'block', 'circle'] as const) {
            const wrapper = mount(Skeleton, { props: { shape, width: '70%' } });
            expect(wrapper.attributes('style')).toContain('width: 70%');
        }
        expect(mount(Skeleton).attributes('style')).toBeUndefined();
    });

    it('pulses only when motion is allowed', () => {
        const all = [
            mount(Skeleton, { props: { lines: 2 } }),
            mount(Skeleton, { props: { shape: 'block' } }),
            mount(Skeleton, { props: { shape: 'circle' } }),
        ];
        let seen = 0;
        for (const wrapper of all) {
            const tokens = [wrapper.element, ...wrapper.element.querySelectorAll('*')].flatMap(
                (el) => [...el.classList],
            );
            for (const token of tokens) {
                if (token.includes('animate-pulse')) {
                    seen += 1;
                    expect(token).toBe('motion-safe:animate-pulse');
                }
            }
        }
        expect(seen).toBe(2 + 1 + 1);
    });
});

describe('SkeletonGroup', () => {
    const status = (w: ReturnType<typeof mount>) => w.find('[role="status"]');

    it('announces once, politely', async () => {
        const wrapper = mount(SkeletonGroup, {
            slots: { default: () => [h(Skeleton, { lines: 2 }), h(Skeleton), h(Skeleton)] },
        });
        expect(wrapper.attributes('data-slot')).toBe('skeleton-group');
        const statuses = wrapper.findAll('[role="status"]');
        expect(statuses).toHaveLength(1);
        const line = statuses[0]!;
        expect(line.attributes('data-slot')).toBe('skeleton-group-status');
        expect(line.classes()).toContain('sr-only');
        // the region exists empty first
        expect(line.text()).toBe('');
        vi.runAllTimers();
        await wrapper.vm.$nextTick();
        expect(line.text()).toBe('Loading…');
        expect(wrapper.findAll('[data-slot="skeleton"]')).toHaveLength(3);
    });

    it('keeps the status line outside the busy region', () => {
        const wrapper = mount(SkeletonGroup, { slots: { default: () => h(Skeleton) } });
        const busy = wrapper.find('[data-slot="skeleton-group-busy"]');
        expect(busy.attributes('aria-busy')).toBe('true');
        // the root is not busy, and the line is neither inside the busy element nor under one
        expect(wrapper.attributes('aria-busy')).toBeUndefined();
        expect(busy.find('[role="status"]').exists()).toBe(false);
        expect(status(wrapper).element.closest('[aria-busy="true"]')).toBeNull();
        expect(busy.findAll('[data-slot="skeleton"]')).toHaveLength(1);
        expect([...wrapper.element.children].map((el) => el.getAttribute('data-slot'))).toEqual([
            'skeleton-group-status',
            'skeleton-group-busy',
        ]);
    });

    it('puts the layout on the busy element and the rest on the root', () => {
        const wrapper = mount(SkeletonGroup, {
            attrs: { class: 'grid gap-2', style: 'width: 10px', 'data-testid': 'mine', id: 'g' },
            slots: { default: () => h(Skeleton) },
        });
        const busy = wrapper.find('[data-slot="skeleton-group-busy"]');
        expect(busy.classes()).toEqual(['grid', 'gap-2']);
        expect(busy.attributes('style')).toContain('width: 10px');
        // The root draws no box (`display: contents`), so the busy element is the box the page
        // lays out and the caller's class places the group as well (`flex-1`, a grid area).
        expect(wrapper.classes()).toEqual(['contents']);
        expect(wrapper.attributes('data-testid')).toBe('mine');
        expect(wrapper.attributes('id')).toBe('g');
    });

    it('cannot be told not to be busy, nor made busy at the root', () => {
        const wrapper = mount(SkeletonGroup, { attrs: { 'aria-busy': 'false' } });
        expect(wrapper.find('[data-slot="skeleton-group-busy"]').attributes('aria-busy')).toBe(
            'true',
        );
        expect(wrapper.attributes('aria-busy')).toBeUndefined();
    });

    it('names the announcement from the label contract', async () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ skeletonLoading: 'Wird geladen…' });
                return () => [
                    h(SkeletonGroup, { class: 'a' }),
                    h(SkeletonGroup, { label: 'Loading jobs', 'data-n': 'b' }),
                    h(SkeletonGroup, { label: '  ', 'data-n': 'c' }),
                ];
            },
        });
        const wrapper = mount(Host);
        vi.runAllTimers();
        await wrapper.vm.$nextTick();
        const texts = wrapper.findAll('[role="status"]').map((el) => el.text());
        expect(texts).toEqual(['Wird geladen…', 'Loading jobs', 'Wird geladen…']);
    });

    it('draws no look of its own', () => {
        const wrapper = mount(SkeletonGroup);
        // `contents` only: the root draws no box at all, and nothing else.
        expect(wrapper.classes()).toEqual(['contents']);
        expect(wrapper.find('[data-slot="skeleton-group-busy"]').classes()).toEqual([]);
    });

    it('stops its timer when it goes away before the tick', () => {
        const wrapper = mount(SkeletonGroup);
        expect(vi.getTimerCount()).toBe(1);
        wrapper.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('does not write the line again when it renders again', async () => {
        const words = ref('One');
        const Host = defineComponent({
            render: () =>
                h(SkeletonGroup, null, { default: () => h('span', { 'data-w': words.value }) }),
        });
        const wrapper = mount(Host, { attachTo: document.body });
        vi.runAllTimers();
        await nextTick();
        const line = status(wrapper).element;
        expect(line.textContent).toBe('Loading…');
        const watcher = new MutationObserver(() => {});
        watcher.observe(line, { childList: true, characterData: true, subtree: true });
        words.value = 'Two';
        await nextTick();
        vi.runAllTimers();
        await nextTick();
        expect(watcher.takeRecords()).toHaveLength(0);
        expect(line.textContent).toBe('Loading…');
        watcher.disconnect();
        wrapper.unmount();
    });
});
