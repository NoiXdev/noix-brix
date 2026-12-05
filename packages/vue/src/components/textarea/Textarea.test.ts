import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Textarea from './Textarea.vue';

describe('Textarea', () => {
    it('two-way binds via v-model', async () => {
        const wrapper = mount(Textarea, {
            props: {
                modelValue: '',
                'onUpdate:modelValue': (v: unknown) =>
                    wrapper.setProps({ modelValue: v as string }),
            },
        });
        await wrapper.get('textarea').setValue('Replace the rear brake pads');
        expect(wrapper.props('modelValue')).toBe('Replace the rear brake pads');
    });

    it('passes native attributes through', () => {
        const wrapper = mount(Textarea, { attrs: { rows: '4', placeholder: 'What is wrong?' } });
        expect(wrapper.get('textarea').attributes('rows')).toBe('4');
        expect(wrapper.get('textarea').attributes('placeholder')).toBe('What is wrong?');
    });

    it('names the same roles as Input for its resting edge, focus ring and invalid state', () => {
        const classes = mount(Textarea).get('textarea').classes();
        expect(classes).toEqual(
            expect.arrayContaining([
                'border-muted-foreground',
                'focus-visible:border-ring',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
                'aria-invalid:border-destructive',
            ]),
        );
    });

    it("keeps an empty textarea's placeholder at the muted ink, never the muted wash", () => {
        const classes = mount(Textarea).get('textarea').classes();
        expect(classes).toContain('placeholder:text-muted-foreground');
        expect(classes).not.toContain('placeholder:text-muted');
    });

    it('carries the resting dark fill of Input, withheld once it has a limit state', () => {
        expect(mount(Textarea).get('textarea').classes()).toContain(
            'dark:not-data-[limit-state]:bg-input/30',
        );
    });
});
