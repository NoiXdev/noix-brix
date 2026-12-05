import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import Input from './Input.vue';

describe('Input', () => {
    it('supports v-model', async () => {
        const wrapper = mount(Input, {
            props: {
                modelValue: '',
                'onUpdate:modelValue': (v: unknown) =>
                    wrapper.setProps({ modelValue: v as string }),
            },
        });
        await wrapper.get('input').setValue('Wheel truing');
        expect(wrapper.props('modelValue')).toBe('Wheel truing');
    });

    it('passes native attributes through', () => {
        const wrapper = mount(Input, { attrs: { type: 'email', placeholder: 'Email' } });
        expect(wrapper.get('input').attributes('type')).toBe('email');
        expect(wrapper.get('input').attributes('placeholder')).toBe('Email');
    });

    it('draws a resting edge that can be seen, and an invalid edge that is not halved in dark', () => {
        // --input measured 1.26-1.82:1 against the page; a dark invalid edge at half alpha
        // measured 2.65-2.98:1. Both are under what an edge needs, so neither comes back.
        const classes = mount(Input).get('input').classes();
        expect(classes).toContain('border-muted-foreground');
        expect(classes).not.toContain('border-input');
        expect(classes).toContain('aria-invalid:border-destructive');
        expect(classes).not.toContain('dark:aria-invalid:border-destructive/50');
    });

    /**
     * CLAUDE.md's control-state recipe. This field used to focus with `ring-ring/50` and no
     * gap: the halo measured 1.79-3.92 against the page, under the 3:1 a non-text indicator
     * needs, and a ring without the `--background` gap is invisible against a `--primary`
     * surface, `--ring` being the same value as `--primary` in five of the six theme/mode
     * pairs. Matching on the exact token rules the halved form out — `toContain` on
     * `focus-visible:ring-ring` would accept `focus-visible:ring-ring/50` as a substring.
     */
    it('focuses with a full-strength ring on a background gap', () => {
        const classes = mount(Input).get('input').classes();

        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes.filter((c) => c.startsWith('focus-visible:ring-ring/'))).toEqual([]);
        expect(classes).not.toContain('focus-visible:ring-3');
    });

    describe('size', () => {
        // The compact geometry is the default, and the dense screens of an application
        // are full of callers that rely on it.
        const compact = [
            'h-8',
            'px-2.5',
            'rounded-lg',
            'bg-transparent',
            'text-base',
            'md:text-sm',
        ];

        it('keeps the compact geometry when no size is given', () => {
            const classes = mount(Input).get('input').classes();
            for (const compactClass of compact) {
                expect(classes).toContain(compactClass);
            }
            expect(classes).not.toContain('h-12');
            expect(classes).not.toContain('rounded-xl');
        });

        it('renders the same markup for size="default" as for no size', () => {
            expect(mount(Input, { props: { size: 'default' } }).html()).toBe(mount(Input).html());
        });

        it('renders the taller entry-surface geometry for size="lg"', () => {
            const classes = mount(Input, { props: { size: 'lg' } })
                .get('input')
                .classes();
            expect(classes).toEqual(
                expect.arrayContaining([
                    'h-12',
                    'px-4',
                    'text-[15px]',
                    'rounded-xl',
                    'bg-background',
                    'shadow-[0_1px_2px_color-mix(in_srgb,var(--brand)_4%,transparent)]',
                ]),
            );
        });

        it('lets the lg geometry replace the compact one instead of fighting it', () => {
            const classes = mount(Input, { props: { size: 'lg' } })
                .get('input')
                .classes();
            for (const compactClass of compact) {
                expect(classes).not.toContain(compactClass);
            }
        });

        it('keeps 15px text from the md breakpoint up, where the compact size drops to 14px', () => {
            const classes = mount(Input, { props: { size: 'lg' } })
                .get('input')
                .classes();
            expect(classes).toContain('md:text-[15px]');
        });

        it('keeps the focus, invalid and disabled treatment at size="lg"', () => {
            const classes = mount(Input, { props: { size: 'lg' } })
                .get('input')
                .classes();
            expect(classes).toEqual(
                expect.arrayContaining([
                    'focus-visible:border-ring',
                    'focus-visible:ring-ring',
                    'focus-visible:ring-2',
                    'focus-visible:ring-offset-2',
                    'focus-visible:ring-offset-background',
                    'aria-invalid:border-destructive',
                    'aria-invalid:ring-3',
                    'disabled:opacity-50',
                ]),
            );
        });

        it('still lets a caller class win over the lg geometry', () => {
            const classes = mount(Input, { props: { size: 'lg', class: 'h-14 text-center' } })
                .get('input')
                .classes();
            expect(classes).toContain('h-14');
            expect(classes).not.toContain('h-12');
            expect(classes).toContain('text-center');
        });

        it('consumes size instead of handing it to the native <input size> attribute', () => {
            // Left as a fallthrough attr, Vue tries `input.size = 'lg'` and warns that it is invalid.
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const input = mount(Input, { props: { size: 'lg' } }).get('input');
            expect(warn).not.toHaveBeenCalled();
            expect(input.attributes('size')).toBeUndefined();
            warn.mockRestore();
        });
    });
});
