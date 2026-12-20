import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Checkbox from './Checkbox.vue';

describe('Checkbox', () => {
    it('emits update:modelValue when toggled and reflects the checked prop', async () => {
        const wrapper = mount(Checkbox, { props: { modelValue: false } });
        await wrapper.get('[role="checkbox"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([true]);
    });

    it('renders a checked model value with the check glyph', () => {
        const wrapper = mount(Checkbox, { props: { modelValue: true } });
        const box = wrapper.get('[role="checkbox"]');
        expect(box.attributes('aria-checked')).toBe('true');
        expect(box.attributes('data-state')).toBe('checked');
        expect(box.find('svg path').exists()).toBe(true);
        expect(box.find('svg').attributes('stroke-width')).toBe('3');
    });

    it('renders an indeterminate model value as mixed and still emits a boolean', async () => {
        const wrapper = mount(Checkbox, { props: { modelValue: 'indeterminate' } });
        const box = wrapper.get('[role="checkbox"]');
        expect(box.attributes('aria-checked')).toBe('mixed');
        expect(box.attributes('data-state')).toBe('indeterminate');
        expect(box.find('svg path').exists()).toBe(true);
        expect(box.find('svg').attributes('stroke-width')).toBe('3');

        await box.trigger('click');
        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([true]);
    });

    it('does not emit when disabled', async () => {
        const wrapper = mount(Checkbox, { props: { modelValue: false, disabled: true } });
        await wrapper.get('[role="checkbox"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('names a role once rather than a rung per mode', () => {
        const classes = mount(Checkbox, { props: { modelValue: true } }).html();
        expect(classes).toContain('bg-primary');
        expect(classes).not.toMatch(/dark:(bg|ring|border)-/);
        expect(classes).not.toMatch(/dark:data-\[state=checked\]/);
    });

    it('draws its tick and its edge from roles, not from fixed colours', () => {
        const html = mount(Checkbox, { props: { modelValue: true } }).html();
        expect(html).toContain('text-primary-foreground');
        expect(html).toContain('border-muted-foreground');
        expect(html).not.toMatch(/(text|border|bg)-(white|gray-\d+)/);
    });

    // Matched as class tokens, not as substrings of the markup: `toContain` over `html()`
    // accepts `focus-visible:ring-ring/50` as a hit for `focus-visible:ring-ring`, and a
    // halved ring is the defect this is meant to rule out — it measures 1.79-3.92 against the
    // page, under the 3:1 a non-text indicator needs.
    it('keeps its focus ring apart from its own fill, at full strength', () => {
        const classes = mount(Checkbox, { props: { modelValue: true } })
            .get('[role="checkbox"]')
            .classes();
        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes.filter((c) => c.includes('ring-ring/'))).toEqual([]);
    });

    it('lets a caller replace the check glyph through the check slot', () => {
        const wrapper = mount(Checkbox, {
            props: { modelValue: true },
            slots: { check: '<i data-testid="own-check" />' },
        });
        expect(wrapper.find('[data-testid="own-check"]').exists()).toBe(true);
        expect(wrapper.find('path').exists()).toBe(false);
    });

    it('lets a caller replace the indeterminate glyph through the indeterminate slot', () => {
        const wrapper = mount(Checkbox, {
            props: { modelValue: 'indeterminate' },
            slots: { indeterminate: '<i data-testid="own-dash" />' },
        });
        expect(wrapper.find('[data-testid="own-dash"]').exists()).toBe(true);
        expect(wrapper.find('path').exists()).toBe(false);
    });

    it('puts id and a caller class on the box', () => {
        const wrapper = mount(Checkbox, {
            props: { modelValue: false, id: 'notify', class: 'size-6' },
        });
        const box = wrapper.get('[role="checkbox"]');
        expect(box.attributes('id')).toBe('notify');
        expect(box.classes()).toContain('size-6');
    });
});

describe('Checkbox link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof Checkbox>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});

describe('Checkbox types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no role or type, which the engine writes over a consumer value', () => {
        const written: Partial<InstanceType<typeof Checkbox>['$props']>[] = [
            { name: 'done' },
            // @ts-expect-error — the engine writes `role="checkbox"` on the button
            { role: 'switch' },
            // @ts-expect-error — the engine writes `type="button"` on the button
            { type: 'submit' },
        ];
        expect(written).toHaveLength(3);
    });
});
