import { mount } from '@vue/test-utils';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { nextTick, ref } from 'vue';
import LimitedTextarea from './LimitedTextarea.vue';

const counterOf = (wrapper: ReturnType<typeof mount>) =>
    wrapper.get('[data-testid="text-limit-counter"]');

describe('LimitedTextarea', () => {
    it('forwards attributes to the textarea', () => {
        const wrapper = mount(LimitedTextarea, {
            props: { modelValue: '', limit: 10 },
            attrs: { 'data-testid': 'job-notes', id: 'notes', rows: '4', class: 'extra' },
        });
        const textarea = wrapper.get('textarea');
        expect(textarea.attributes('data-testid')).toBe('job-notes');
        expect(textarea.attributes('id')).toBe('notes');
        expect(textarea.attributes('rows')).toBe('4');
        expect(textarea.classes()).toContain('extra');
        expect(wrapper.element.tagName).toBe('DIV');
        expect(wrapper.attributes('data-testid')).toBeUndefined();
        expect(wrapper.attributes('id')).toBeUndefined();
    });

    it('emits update:modelValue like Textarea', async () => {
        const wrapper = mount(LimitedTextarea, { props: { modelValue: '', limit: 10 } });
        await wrapper.get('textarea').setValue('True the wheel');
        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['True the wheel']);
    });

    it('makes no update during a composition, and one when it ends', async () => {
        const wrapper = mount(LimitedTextarea, { props: { modelValue: '', limit: 10 } });
        const el = wrapper.get('textarea').element as HTMLTextAreaElement;
        el.dispatchEvent(new Event('compositionstart', { bubbles: true }));
        el.value = 'é';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        await nextTick();
        await nextTick();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        el.dispatchEvent(new Event('compositionend', { bubbles: true }));
        await nextTick();
        await nextTick();
        expect(wrapper.emitted('update:modelValue')).toEqual([['é']]);
    });

    it('trims on v-model.trim, as the emit does for any component', async () => {
        const wrapper = mount(LimitedTextarea, {
            props: { modelValue: '', limit: 10, modelModifiers: { trim: true } },
        });
        await wrapper.get('textarea').setValue('  Hub  ');
        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['Hub']);
    });

    it('a long value stays whole', () => {
        const long = 'x'.repeat(30);
        const wrapper = mount(LimitedTextarea, { props: { modelValue: long, limit: 10 } });
        const textarea = wrapper.get('textarea');
        expect(textarea.attributes('maxlength')).toBeUndefined();
        expect((textarea.element as HTMLTextAreaElement).value).toBe(long);
        expect(counterOf(wrapper).attributes('data-state')).toBe('over');
    });

    it('washes the field in the warning role at the limit', () => {
        const wrapper = mount(LimitedTextarea, { props: { modelValue: 'abcde', limit: 5 } });
        expect(wrapper.get('textarea').classes()).toContain('bg-warning/10');
        expect(counterOf(wrapper).attributes('data-state')).toBe('reached');
    });

    it('takes the destructive border but keeps the wash over the limit', () => {
        const wrapper = mount(LimitedTextarea, { props: { modelValue: 'abcdef', limit: 5 } });
        const classes = wrapper.get('textarea').classes();
        expect(classes).toContain('bg-warning/10');
        expect(classes).toContain('border-destructive');
        expect(classes).not.toContain('border-warning');
    });

    it('lets the host class win over a state class', () => {
        const wrapper = mount(LimitedTextarea, {
            props: { modelValue: 'abcde', limit: 5 },
            attrs: { class: 'bg-card' },
        });
        const classes = wrapper.get('textarea').classes();
        expect(classes).toContain('bg-card');
        expect(classes).not.toContain('bg-warning/10');
    });

    it('stays plain below the limit and without a limit', () => {
        const below = mount(LimitedTextarea, { props: { modelValue: 'abc', limit: 5 } });
        expect(below.get('textarea').classes()).not.toContain('bg-warning/10');

        const none = mount(LimitedTextarea, { props: { modelValue: 'x'.repeat(50), limit: null } });
        expect(none.get('textarea').classes()).not.toContain('bg-warning/10');
        expect(none.find('[data-testid="text-limit-counter"]').exists()).toBe(false);
    });

    it('counts code points, not UTF-16 units', () => {
        const wrapper = mount(LimitedTextarea, { props: { modelValue: '😀😀', limit: 2 } });
        expect(counterOf(wrapper).attributes('data-state')).toBe('reached');
    });

    it('does not count surrounding whitespace, which the server trims', () => {
        const wrapper = mount(LimitedTextarea, {
            props: { modelValue: `  ${'a'.repeat(10)}\n`, limit: 10 },
        });
        expect(counterOf(wrapper).attributes('data-state')).toBe('reached');
        expect(wrapper.text()).toContain('10 / 10');
        expect(wrapper.get('textarea').element.value).toBe(`  ${'a'.repeat(10)}\n`);
    });

    it('lets the wrapper shrink, so that one long word cannot widen its grid parent', () => {
        const wrapper = mount(LimitedTextarea, { props: { modelValue: '', limit: 10 } });
        expect(wrapper.classes()).toContain('min-w-0');
    });

    it('keeps aria-invalid when the host sets it', () => {
        const wrapper = mount(LimitedTextarea, {
            props: { modelValue: 'x'.repeat(20), limit: 5 },
            attrs: { 'aria-invalid': 'true' },
        });
        const textarea = wrapper.get('textarea');
        expect(textarea.attributes('aria-invalid')).toBe('true');
        expect(textarea.classes()).toContain('aria-invalid:border-destructive');
    });

    it('passes counter texts through', () => {
        const wrapper = mount(LimitedTextarea, {
            props: { modelValue: 'abcdef', limit: 5, overText: (n: number) => `${n} too many` },
        });
        expect(wrapper.get('[data-testid="text-limit-message"]').text()).toBe('1 too many');
    });

    it('says a word at the limit with no labels filled', () => {
        const wrapper = mount(LimitedTextarea, { props: { modelValue: 'abcde', limit: 5 } });
        expect(wrapper.get('[data-testid="text-limit-message"]').text()).toBe('Limit reached.');
    });

    describe('the counter describes the field', () => {
        it('points aria-describedby at the counter, so the limit is read on focus', () => {
            const wrapper = mount(LimitedTextarea, { props: { modelValue: 'abc', limit: 5 } });
            const id = counterOf(wrapper).attributes('id');
            expect(id).toBeTruthy();
            expect(wrapper.get('textarea').attributes('aria-describedby')).toBe(id);
        });

        it('keeps the description a host already gave, and adds the counter after it', () => {
            const wrapper = mount(LimitedTextarea, {
                props: { modelValue: 'abc', limit: 5 },
                attrs: { 'aria-describedby': 'notes-hint' },
            });
            const id = counterOf(wrapper).attributes('id');
            expect(wrapper.get('textarea').attributes('aria-describedby')).toBe(`notes-hint ${id}`);
        });

        it('adds nothing without a limit, where there is no counter', () => {
            const wrapper = mount(LimitedTextarea, {
                props: { modelValue: 'abc', limit: null },
                attrs: { 'aria-describedby': 'notes-hint' },
            });
            expect(wrapper.get('textarea').attributes('aria-describedby')).toBe('notes-hint');
            const bare = mount(LimitedTextarea, { props: { modelValue: 'abc', limit: null } });
            expect(bare.get('textarea').attributes('aria-describedby')).toBeUndefined();
        });
    });

    describe('aria-invalid', () => {
        it('is set over the limit, where the value cannot be saved', () => {
            const wrapper = mount(LimitedTextarea, { props: { modelValue: 'abcdef', limit: 5 } });
            expect(wrapper.get('textarea').attributes('aria-invalid')).toBe('true');
        });

        it('is not set at the limit, below it or without one', () => {
            for (const [modelValue, limit] of [
                ['abcde', 5],
                ['abc', 5],
                ['x'.repeat(50), null],
            ] as const) {
                const wrapper = mount(LimitedTextarea, { props: { modelValue, limit } });
                expect(wrapper.get('textarea').attributes('aria-invalid')).toBeUndefined();
            }
        });

        it('lets the host win, an explicit false included', () => {
            const over = { modelValue: 'abcdef', limit: 5 };
            const no = mount(LimitedTextarea, { props: over, attrs: { 'aria-invalid': 'false' } });
            expect(no.get('textarea').attributes('aria-invalid')).toBe('false');
            const yes = mount(LimitedTextarea, {
                props: { modelValue: 'abc', limit: 5 },
                attrs: { 'aria-invalid': 'true' },
            });
            expect(yes.get('textarea').attributes('aria-invalid')).toBe('true');
        });
    });

    describe('the resting dark fill', () => {
        it('is left to a field with no limit state', () => {
            const wrapper = mount(LimitedTextarea, { props: { modelValue: 'abc', limit: 5 } });
            const textarea = wrapper.get('textarea');
            expect(textarea.attributes('data-limit-state')).toBeUndefined();
            expect(textarea.classes()).toContain('dark:not-data-[limit-state]:bg-input/30');
        });

        it('is withheld in a limit state, which shows the wash instead', () => {
            for (const [value, state] of [
                ['abcde', 'reached'],
                ['abcdef', 'over'],
            ] as const) {
                const textarea = mount(LimitedTextarea, {
                    props: { modelValue: value, limit: 5 },
                }).get('textarea');
                expect(textarea.attributes('data-limit-state')).toBe(state);
                expect(textarea.classes()).toContain('bg-warning/10');
            }
        });
    });

    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('emits text only, so a listener of a number does not fit', () => {
        type Listener = NonNullable<
            InstanceType<typeof LimitedTextarea>['$props']['onUpdate:modelValue']
        >;
        expectTypeOf<Parameters<Listener>[0]>().toEqualTypeOf<string>();
        const spokes = ref(32);
        const write: Listener = (value) => {
            // @ts-expect-error — the field emits text, which a `number` model cannot hold
            spokes.value = value;
        };

        expect(write).toBeTruthy();
    });
});
