import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import Spinner from './Spinner.vue';

describe('Spinner', () => {
    it('draws a hidden spinner', () => {
        const wrapper = mount(Spinner);
        const svg = wrapper.get('[data-slot="spinner"]');
        expect(svg.element.tagName.toLowerCase()).toBe('svg');
        expect(svg.attributes('aria-hidden')).toBe('true');
        expect(svg.attributes('role')).toBeUndefined();
        expect(svg.classes()).toContain('size-4');
        // Alone it is the outermost element: no status region, no words.
        expect(wrapper.element).toBe(svg.element);
        expect(wrapper.find('[role="status"]').exists()).toBe(false);
    });

    it('draws the small size', () => {
        const svg = mount(Spinner, { props: { size: 'sm' } }).get('[data-slot="spinner"]');
        expect(svg.classes()).toContain('size-3.5');
        expect(svg.classes()).not.toContain('size-4');
    });

    it('turns only with motion allowed', () => {
        const svg = mount(Spinner).get('[data-slot="spinner"]');
        expect(svg.classes()).toContain('animate-[spin_0.8s_linear_infinite]');
        expect(svg.classes()).toContain('motion-reduce:animate-none');
        // The arc is drawn whatever the motion setting: a track and an arc, both circles.
        const circles = svg.findAll('circle');
        expect(circles).toHaveLength(2);
        expect(circles[0]!.classes()).toContain('opacity-25');
        expect(circles[1]!.classes()).toContain('[stroke-dasharray:15_100]');
        expect(circles[1]!.attributes('stroke-linecap')).toBe('round');
        for (const circle of circles) {
            expect(circle.attributes('r')).toBe('6');
            expect(circle.attributes('stroke-width')).toBe('2.5');
        }
    });

    it('says its words in a status region', () => {
        const wrapper = mount(Spinner, { slots: { default: () => 'Saving…' } });
        const status = wrapper.get('[role="status"]');
        expect(status.attributes('data-slot')).toBe('spinner-status');
        expect(status.text()).toBe('Saving…');
        expect(status.get('[data-slot="spinner"]').attributes('aria-hidden')).toBe('true');
        expect(status.classes()).toEqual(
            expect.arrayContaining([
                'inline-flex',
                'gap-1.5',
                'text-[12.5px]',
                'text-muted-foreground',
            ]),
        );
        expect(wrapper.element).toBe(status.element);
    });

    it('takes the surrounding ink', () => {
        const svg = mount(Spinner).get('[data-slot="spinner"]');
        expect(svg.attributes('fill')).toBe('none');
        for (const circle of svg.findAll('circle')) {
            expect(circle.attributes('stroke')).toBe('currentColor');
        }
    });

    it('puts a class and attributes on the outermost element', () => {
        const alone = mount(Spinner, {
            props: { class: 'text-primary' },
            attrs: { 'data-icon': 'inline-start' },
        });
        expect(alone.get('[data-slot="spinner"]').classes()).toContain('text-primary');
        expect(alone.get('[data-slot="spinner"]').attributes('data-icon')).toBe('inline-start');
        const worded = mount(Spinner, {
            props: { class: 'mt-2' },
            slots: { default: () => 'Loading more jobs…' },
        });
        expect(worded.get('[role="status"]').classes()).toContain('mt-2');
        expect(worded.get('[data-slot="spinner"]').classes()).not.toContain('mt-2');
    });

    it('draws an empty region before its words arrive, and the same region with them', async () => {
        const saving = ref(false);
        const wrapper = mount(
            defineComponent({
                render: () => h(Spinner, null, () => (saving.value ? 'Saving…' : '')),
            }),
        );
        // No words yet: the region is on the page, with nothing in it to draw or to say.
        const region = wrapper.get('[role="status"]').element;
        expect(region.getAttribute('data-slot')).toBe('spinner-status');
        expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(false);
        expect(region.textContent).toBe('');
        saving.value = true;
        await wrapper.vm.$nextTick();
        // The words arrive inside the region that was already there, with the arc beside them.
        expect(wrapper.get('[role="status"]').element).toBe(region);
        expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(true);
        expect(region.textContent).toBe('Saving…');
    });
});
