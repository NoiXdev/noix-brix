import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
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
    it('announces once, politely', async () => {
        const wrapper = mount(SkeletonGroup, {
            slots: { default: () => [h(Skeleton, { lines: 2 }), h(Skeleton), h(Skeleton)] },
        });
        expect(wrapper.attributes('data-slot')).toBe('skeleton-group');
        expect(wrapper.attributes('aria-busy')).toBe('true');
        const statuses = wrapper.findAll('[role="status"]');
        expect(statuses).toHaveLength(1);
        const status = statuses[0]!;
        expect(status.attributes('data-slot')).toBe('skeleton-group-status');
        expect(status.classes()).toContain('sr-only');
        // the region exists empty first
        expect(status.text()).toBe('');
        vi.runAllTimers();
        await wrapper.vm.$nextTick();
        expect(status.text()).toBe('Loading…');
        expect(wrapper.findAll('[data-slot="skeleton"]')).toHaveLength(3);
        // the skeletons stay hidden, the one status is the announcement
        expect(wrapper.findAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(3);
    });

    it('names the announcement from the label contract', async () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ skeletonLoading: 'Wird geladen…' });
                return () => [
                    h(SkeletonGroup, { class: 'a' }),
                    h(SkeletonGroup, { label: 'Loading jobs', class: 'b' }),
                ];
            },
        });
        const wrapper = mount(Host);
        vi.runAllTimers();
        await wrapper.vm.$nextTick();
        expect(wrapper.find('.a [role="status"]').text()).toBe('Wird geladen…');
        expect(wrapper.find('.b [role="status"]').text()).toBe('Loading jobs');
    });

    it('takes no classes of its own', () => {
        const wrapper = mount(SkeletonGroup, { attrs: { class: 'grid gap-2' } });
        expect(wrapper.classes()).toEqual(['grid', 'gap-2']);
    });

    it('stops its timer when it goes away before the tick', () => {
        const wrapper = mount(SkeletonGroup);
        wrapper.unmount();
        expect(() => vi.runAllTimers()).not.toThrow();
    });
});
