import { mount } from '@vue/test-utils';
import { h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, expectTypeOf, it } from 'vitest';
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

    it("emits text under a consumer's type, which a textarea has no use for", async () => {
        const wrapper = mount(Textarea, { props: { modelValue: '' }, attrs: { type: 'number' } });
        await wrapper.get('textarea').setValue('12');
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['12']);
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

    describe('what the model does with the typing', () => {
        // Pinned before the field stopped using the DOM `v-model` directive: the directive's
        // behaviour is what a consumer's form relies on, and the replacement has to keep it.
        const typed = async (
            wrapper: ReturnType<typeof mountField>,
            text: string,
            event: 'input' | 'change' = 'input',
        ) => {
            const el = wrapper.get('textarea').element as HTMLTextAreaElement;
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
            return mount(Textarea, { props: { modelValue: '', ...props }, attrs });
        }

        it('updates the model on input', async () => {
            const wrapper = mountField();
            await typed(wrapper, 'Chain');
            expect(emitted(wrapper)).toEqual(['Chain']);
        });

        it('writes the model into the field', async () => {
            const wrapper = mountField({ modelValue: 'Chain' });
            expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Chain');
            await wrapper.setProps({ modelValue: 'Cassette' });
            expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Cassette');
        });

        it('starts from defaultValue when no model is bound', () => {
            const wrapper = mount(Textarea, { props: { defaultValue: 'Spoke' } });
            expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Spoke');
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
            const el = wrapper.get('textarea').element as HTMLTextAreaElement;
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
            const el = wrapper.get('textarea').element as HTMLTextAreaElement;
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

        it('never writes the model into the markup: no value attribute after typing', async () => {
            // The directive wrote the DOM property only; a textarea has no value attribute at all.
            const wrapper = mount(Textarea, {
                props: {
                    modelValue: '',
                    'onUpdate:modelValue': (v: unknown) =>
                        wrapper.setProps({ modelValue: v as string }),
                },
            });
            const el = wrapper.get('textarea').element as HTMLTextAreaElement;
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
                    components: { Textarea },
                    data: () => ({ text: 'Chain' }),
                    template: '<form><Textarea v-model="text" /></form>',
                },
                { attachTo: document.body },
            );
            const el = wrapper.get('textarea').element as HTMLTextAreaElement;
            el.value = 'Cassette';
            el.dispatchEvent(new Event('input', { bubbles: true }));
            await nextTick();
            expect(el.value).toBe('Cassette');
            (wrapper.get('form').element as HTMLFormElement).reset();
            expect(el.value).toBe('');
            wrapper.unmount();
        });

        it("keeps a consumer's value attribute in the markup, and the model in the field", () => {
            const wrapper = mount(Textarea, {
                props: { defaultValue: 'Default' },
                attrs: { value: 'Attribute' },
            });
            const el = wrapper.get('textarea').element as HTMLTextAreaElement;
            expect(el.getAttribute('value')).toBe('Attribute');
            expect(el.value).toBe('Default');
        });
    });

    it('draws the model into the markup of a server render', async () => {
        const html = await renderToString(h(Textarea, { modelValue: 'Chain' }));

        expect(html).toContain('>Chain</textarea>');
    });

    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('emits text only, so a listener of a number does not fit', () => {
        type Listener = NonNullable<InstanceType<typeof Textarea>['$props']['onUpdate:modelValue']>;
        expectTypeOf<Parameters<Listener>[0]>().toEqualTypeOf<string>();
        const spokes = ref(32);
        const write: Listener = (value) => {
            // @ts-expect-error — the field emits text, which a `number` model cannot hold
            spokes.value = value;
        };

        expect(write).toBeTruthy();
    });
});
