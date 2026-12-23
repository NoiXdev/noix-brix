import { mount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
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

        it('draws the compact sm geometry, the select trigger sm string', () => {
            const input = mount(Input, { props: { size: 'sm' } }).get('input');
            const classes = input.classes();
            expect(classes).toEqual(
                expect.arrayContaining([
                    'h-7',
                    'rounded-[min(var(--radius-md),10px)]',
                    'py-0.5',
                    'px-2.5',
                ]),
            );
            expect(classes).not.toContain('h-8');
            expect(classes).not.toContain('rounded-lg');
            expect(classes).not.toContain('py-1');
            expect(input.attributes('data-size')).toBe('sm');
        });

        it('keeps the 16px phone text and every state at size="sm"', () => {
            const classes = mount(Input, { props: { size: 'sm' } })
                .get('input')
                .classes();
            expect(classes).toEqual(
                expect.arrayContaining([
                    'text-base',
                    'md:text-sm',
                    'border-muted-foreground',
                    'focus-visible:ring-2',
                    'focus-visible:ring-offset-2',
                    'focus-visible:ring-offset-background',
                    'aria-invalid:border-destructive',
                    'aria-invalid:ring-3',
                    'disabled:opacity-50',
                ]),
            );
        });

        it('writes data-size only for a size other than the default', () => {
            expect(mount(Input).get('input').attributes('data-size')).toBeUndefined();
            const lg = mount(Input, { props: { size: 'lg' } }).get('input');
            expect(lg.attributes('data-size')).toBe('lg');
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

    describe('what the model does with the typing', () => {
        // Pinned before the field stopped using the DOM `v-model` directive: the directive's
        // behaviour is what a consumer's form relies on, and the replacement has to keep it.
        const typed = async (
            wrapper: ReturnType<typeof mountField>,
            text: string,
            event: 'input' | 'change' = 'input',
        ) => {
            const el = wrapper.get('input').element as HTMLInputElement;
            el.value = text;
            el.dispatchEvent(new Event(event, { bubbles: true }));
            await nextTick();
            await nextTick();
        };
        const emitted = (wrapper: ReturnType<typeof mountField>) =>
            (wrapper.emitted('update:modelValue') ?? []).map((args) => args[0]);

        function mountField(
            props: Record<string, unknown> = {},
            attrs: Record<string, unknown> = {},
        ) {
            return mount(Input, { props: { modelValue: '', ...props }, attrs });
        }

        it('updates the model on input', async () => {
            const wrapper = mountField();
            await typed(wrapper, 'Chain');
            expect(emitted(wrapper)).toEqual(['Chain']);
        });

        it('writes the model into the field', async () => {
            const wrapper = mountField({ modelValue: 'Chain' });
            expect((wrapper.get('input').element as HTMLInputElement).value).toBe('Chain');
            await wrapper.setProps({ modelValue: 'Cassette' });
            expect((wrapper.get('input').element as HTMLInputElement).value).toBe('Cassette');
        });

        it('starts from defaultValue when no model is bound', () => {
            const wrapper = mount(Input, { props: { defaultValue: 'Spoke' } });
            expect((wrapper.get('input').element as HTMLInputElement).value).toBe('Spoke');
        });

        it('trims on v-model.trim, as the emit does for any component', async () => {
            const wrapper = mountField({ modelModifiers: { trim: true } });
            await typed(wrapper, '  Hub  ');
            expect(emitted(wrapper)).toEqual(['Hub']);
        });

        it('casts on v-model.number', async () => {
            const wrapper = mountField({ modelModifiers: { number: true } });
            await typed(wrapper, '42');
            expect(emitted(wrapper)).toEqual([42]);
        });

        it('makes no update between compositionstart and compositionend, and one after it', async () => {
            const wrapper = mountField();
            const el = wrapper.get('input').element as HTMLInputElement;
            el.dispatchEvent(new Event('compositionstart', { bubbles: true }));
            await typed(wrapper, 'e');
            await typed(wrapper, 'é');
            expect(emitted(wrapper)).toEqual([]);
            el.dispatchEvent(new Event('compositionend', { bubbles: true }));
            await nextTick();
            await nextTick();
            expect(emitted(wrapper)).toEqual(['é']);
        });

        it('ends a composition that a change event closes, with one update', async () => {
            const wrapper = mountField();
            const el = wrapper.get('input').element as HTMLInputElement;
            el.dispatchEvent(new Event('compositionstart', { bubbles: true }));
            await typed(wrapper, 'é');
            expect(emitted(wrapper)).toEqual([]);
            await typed(wrapper, 'é', 'change');
            expect(emitted(wrapper)).toEqual(['é']);
        });

        it('makes no update on change when no composition is open', async () => {
            const wrapper = mountField();
            await typed(wrapper, 'Hub', 'change');
            expect(emitted(wrapper)).toEqual([]);
        });

        it('casts to a number for type="number", and keeps what was typed while it still reads the same', async () => {
            const wrapper = mountField({}, { type: 'number' });
            const el = wrapper.get('input').element as HTMLInputElement;
            await typed(wrapper, '1.0');
            expect(emitted(wrapper)).toEqual([1]);
            await wrapper.setProps({ modelValue: 1 });
            expect(el.value).toBe('1.0');
        });

        it('hands the held-back input event to the field alone, as the directive did: it does not bubble', async () => {
            // The directive dispatched a plain `new Event('input')` at compositionend; an ancestor
            // listening for `input` heard only what the browser itself sent.
            const wrapper = mount(Input, {
                props: { modelValue: '' },
                attachTo: document.body,
            });
            const el = wrapper.get('input').element as HTMLInputElement;
            const heard: Event[] = [];
            const onAncestor = (event: Event) => heard.push(event);
            document.body.addEventListener('input', onAncestor);
            el.dispatchEvent(new Event('compositionstart', { bubbles: true }));
            el.value = 'é';
            el.dispatchEvent(new Event('compositionend', { bubbles: true }));
            await nextTick();
            await nextTick();
            document.body.removeEventListener('input', onAncestor);
            expect(emitted(wrapper)).toEqual(['é']);
            expect(heard).toEqual([]);
            wrapper.unmount();
        });

        it('lets a consumer value attribute win after the mount, as it did beside the directive', async () => {
            // The directive wrote the model into the field as it mounted; from then on the
            // attribute was patched after the directive's own update, so it was what the field
            // showed. Kept as it was, not because it is a use anyone should rely on.
            const wrapper = mountField({ modelValue: 'Model' }, { value: 'Attribute' });
            const el = wrapper.get('input').element as HTMLInputElement;
            expect(el.value).toBe('Model');
            await wrapper.setProps({ modelValue: 'Model 2' });
            expect(el.value).toBe('Attribute');
            await wrapper.setProps({ value: 'Attribute 2' } as never);
            expect(el.value).toBe('Attribute 2');
            await typed(wrapper, 'Typed');
            expect(emitted(wrapper)).toEqual(['Typed']);
            await wrapper.setProps({ modelValue: 'Typed' });
            expect(el.value).toBe('Attribute 2');
        });

        it('never writes the model into the markup: no value attribute after typing', async () => {
            // The directive wrote the DOM property only. A content attribute would put what was
            // typed into a password field into serialised markup.
            const wrapper = mount(Input, {
                props: {
                    modelValue: '',
                    'onUpdate:modelValue': (v: unknown) =>
                        wrapper.setProps({ modelValue: v as string }),
                },
                attrs: { type: 'password' },
            });
            const el = wrapper.get('input').element as HTMLInputElement;
            expect(el.getAttribute('value')).toBeNull();
            await typed(wrapper, 'Saddle');
            expect(wrapper.props('modelValue')).toBe('Saddle');
            expect(el.value).toBe('Saddle');
            expect(el.getAttribute('value')).toBeNull();
            await wrapper.setProps({ modelValue: 'Pedal' });
            expect(el.value).toBe('Pedal');
            expect(el.getAttribute('value')).toBeNull();
        });

        it('is cleared by its form being reset, as a field the directive filled was', async () => {
            const wrapper = mount(
                {
                    components: { Input },
                    data: () => ({ text: 'Chain' }),
                    template: '<form><Input v-model="text" /></form>',
                },
                { attachTo: document.body },
            );
            const el = wrapper.get('input').element as HTMLInputElement;
            el.value = 'Cassette';
            el.dispatchEvent(new Event('input', { bubbles: true }));
            await nextTick();
            expect(el.value).toBe('Cassette');
            (wrapper.get('form').element as HTMLFormElement).reset();
            expect(el.value).toBe('');
            wrapper.unmount();
        });

        it("keeps a consumer's value attribute in the markup, and the model in the field", () => {
            const wrapper = mount(Input, {
                props: { defaultValue: 'Default' },
                attrs: { value: 'Attribute' },
            });
            const el = wrapper.get('input').element as HTMLInputElement;
            expect(el.getAttribute('value')).toBe('Attribute');
            expect(el.value).toBe('Default');
        });
    });

    it('draws the model into the markup of a server render', async () => {
        const html = await renderToString(h(Input, { modelValue: 'Chain' }));

        expect(html).toContain('value="Chain"');
    });
});
