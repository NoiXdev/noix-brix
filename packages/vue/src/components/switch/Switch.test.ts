import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Switch from './Switch.vue';

describe('Switch', () => {
    it('emits the flipped value when clicked', async () => {
        const wrapper = mount(Switch, { props: { modelValue: false } });
        await wrapper.get('[role="switch"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([true]);
    });

    it('reports its state through aria-checked and data-state', () => {
        const on = mount(Switch, { props: { modelValue: true } }).get('[role="switch"]');
        expect(on.attributes('aria-checked')).toBe('true');
        expect(on.attributes('data-state')).toBe('checked');

        const off = mount(Switch, { props: { modelValue: false } }).get('[role="switch"]');
        expect(off.attributes('aria-checked')).toBe('false');
        expect(off.attributes('data-state')).toBe('unchecked');
    });

    it('does not emit when disabled and marks itself disabled', async () => {
        const wrapper = mount(Switch, { props: { modelValue: false, disabled: true } });
        const button = wrapper.get('[role="switch"]');
        await button.trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect((button.element as HTMLButtonElement).disabled).toBe(true);
        expect(button.attributes('data-disabled')).toBeDefined();
    });

    it('puts id and test id on the button', () => {
        const wrapper = mount(Switch, {
            props: { modelValue: false, id: 'reminder' },
            attrs: { 'data-testid': 'field-reminder' },
        });
        const button = wrapper.get('[role="switch"]');
        expect(button.attributes('id')).toBe('reminder');
        expect(button.attributes('data-testid')).toBe('field-reminder');
    });

    it('toggles when its wrapping label is clicked', async () => {
        const wrapper = mount(
            {
                components: { Switch },
                data: () => ({ on: false }),
                template: '<label>Remind the customer <Switch v-model="on" /></label>',
            },
            { attachTo: document.body },
        );
        (wrapper.get('label').element as HTMLLabelElement).click();
        await wrapper.vm.$nextTick();
        expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it('is smaller in the sm size', () => {
        const normal = mount(Switch, { props: { modelValue: false } }).get('[role="switch"]');
        const small = mount(Switch, { props: { modelValue: false, size: 'sm' } }).get(
            '[role="switch"]',
        );
        expect(normal.classes()).toContain('w-9');
        expect(small.classes()).toContain('w-7');
        expect(small.classes()).not.toContain('w-9');
    });

    it('names a role once rather than a rung per mode', () => {
        const html = mount(Switch, { props: { modelValue: true } }).html();
        expect(html).toContain('data-[state=checked]:bg-primary');
        expect(html).toContain('ring-ring');
        expect(html).not.toMatch(/dark:(bg|ring|border)-/);
        expect(html).not.toMatch(/dark:data-\[state=checked\]/);
    });

    // Matched as class tokens, not as substrings of the markup: `toContain` over `html()`
    // accepts `focus-visible:ring-ring/50` as a hit for `focus-visible:ring-ring`, and a
    // halved ring is the defect this is meant to rule out — it measures 1.79-3.92 against the
    // page, under the 3:1 a non-text indicator needs.
    it('keeps its focus ring apart from its own fill, at full strength', () => {
        const classes = mount(Switch, { props: { modelValue: true } })
            .get('[role="switch"]')
            .classes();
        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes.filter((c) => c.includes('ring-ring/'))).toEqual([]);
    });

    // The recipe's shared disabled fade. This control used to fade to `opacity-55`, its own
    // number, which made it read as a different kind of unavailable from everything beside it.
    it('fades to the shared disabled opacity', () => {
        const classes = mount(Switch, { props: { modelValue: false, disabled: true } })
            .get('[role="switch"]')
            .classes();
        expect(classes).toContain('disabled:opacity-50');
        expect(classes.filter((c) => c.startsWith('disabled:opacity-'))).toEqual([
            'disabled:opacity-50',
        ]);
    });

    it('draws its track and its thumb from roles, not from fixed colours', () => {
        const wrapper = mount(Switch, { props: { modelValue: false } });
        expect(wrapper.get('[role="switch"]').classes()).toContain('bg-muted-foreground');
        expect(wrapper.html()).toContain('bg-background');
        expect(wrapper.html()).not.toMatch(/bg-(white|gray-\d+)/);
    });

    it('keeps its own state without a model', async () => {
        const wrapper = mount(Switch);
        const button = wrapper.get('[role="switch"]');
        expect(button.attributes('aria-checked')).toBe('false');
        await button.trigger('click');
        expect(button.attributes('aria-checked')).toBe('true');
        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([true]);
    });

    it('follows the model once given', async () => {
        const wrapper = mount(Switch);
        await wrapper.setProps({ modelValue: true });
        const button = wrapper.get('[role="switch"]');
        expect(button.attributes('aria-checked')).toBe('true');
        await button.trigger('click');
        // The parent did not take the change: the switch shows what it was given.
        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false]);
        expect(button.attributes('aria-checked')).toBe('true');
    });

    it('takes an aria-label', () => {
        const wrapper = mount(Switch, { attrs: { 'aria-label': 'Notify the customer' } });
        expect(wrapper.get('[role="switch"]').attributes('aria-label')).toBe('Notify the customer');
    });
});

describe('Switch link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof Switch>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
