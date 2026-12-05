import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import FormField from './FormField.vue';

describe('FormField', () => {
    it('renders the label linked to the field id and the slot content', () => {
        const wrapper = mount(FormField, {
            props: { id: 'tag', label: 'Tag number' },
            slots: { default: '<input id="tag" />' },
        });
        const label = wrapper.get('label');
        expect(label.text()).toBe('Tag number');
        expect(label.attributes('for')).toBe('tag');
        expect(wrapper.find('input').exists()).toBe(true);
    });

    it('marks its root and its label so the page-density styles can find them', () => {
        const wrapper = mount(FormField, { props: { id: 'bike', label: 'Bike' } });
        expect(wrapper.attributes('data-slot')).toBe('form-field');
        expect(wrapper.get('label').attributes('data-slot')).toBe('label');
        expect(wrapper.find(':scope > [data-slot="label"]').exists()).toBe(true);
    });

    it('generates an id and hands it to the control when none is given', () => {
        const wrapper = mount(FormField, {
            props: { label: 'Bike' },
            slots: { default: ({ id }: { id: string }) => h('input', { id }) },
        });
        const target = wrapper.get('label').attributes('for');
        expect(target).toBeTruthy();
        expect(wrapper.get('input').attributes('id')).toBe(target);
    });

    it('gives two fields in one page two different ids, each bound by its control', () => {
        const bound = ({ id }: { id: string }) => h('input', { id });
        const page = mount({
            components: { FormField },
            render: () =>
                h('div', [
                    h(FormField, { label: 'Tag number' }, { default: bound }),
                    h(FormField, { label: 'Customer name' }, { default: bound }),
                ]),
        });
        const [first, second] = page.findAll('label').map((label) => label.attributes('for'));
        expect(first).toBeTruthy();
        expect(first).not.toBe(second);
        for (const target of [first, second]) {
            expect(page.find(`[id="${target}"]`).exists()).toBe(true);
        }
    });

    it('leaves the label pointing at nothing when the control does not bind the id', () => {
        // The documented trap: the `id` prop only fixes the value the slot receives. A control
        // that ignores the slot's id leaves the label dangling, and a check can see it.
        const page = mount(FormField, {
            props: { id: 'tag', label: 'Tag number' },
            slots: { default: '<input />' },
        });
        const target = page.get('label').attributes('for');
        expect(page.find(`[id="${target}"]`).exists()).toBe(false);
    });

    it('hands a caller-supplied id to the control as well', () => {
        const wrapper = mount(FormField, {
            props: { id: 'tag', label: 'Tag number' },
            slots: { default: ({ id }: { id: string }) => h('input', { id }) },
        });
        expect(wrapper.get('input').attributes('id')).toBe('tag');
    });

    it('renders the note slot between the control and the error', () => {
        const wrapper = mount(FormField, {
            props: { id: 'tag', label: 'Tag number', error: 'Required' },
            slots: { default: '<input id="tag" />', note: '<small>On the handlebar tag</small>' },
        });
        const order = wrapper.element.children;
        expect(order[1]?.tagName).toBe('INPUT');
        // The note is wrapped, so that the wrapper can carry the id `describedBy` names; the
        // caller's own content is inside it, unchanged.
        expect(order[2]?.firstElementChild?.tagName).toBe('SMALL');
        expect(order[3]?.getAttribute('role')).toBe('alert');
    });

    it('shows the error message and marks it as an alert in the destructive colour', () => {
        const wrapper = mount(FormField, {
            props: { id: 'mail', label: 'Customer e-mail', error: 'Required' },
        });
        const error = wrapper.get('[role="alert"]');
        expect(error.text()).toBe('Required');
        expect(error.classes()).toContain('text-destructive');
    });

    describe('describedBy', () => {
        const control = ({ id, describedBy }: { id: string; describedBy?: string }) =>
            h('input', { id, 'aria-describedby': describedBy });

        it('ties a control bound to describedBy to the error message', () => {
            const page = mount(FormField, {
                props: { label: 'Customer e-mail', error: 'Not an e-mail address' },
                slots: { default: control },
            });
            const describedBy = page.get('input').attributes('aria-describedby');
            expect(describedBy).toBeTruthy();
            expect(page.get(`[id="${describedBy}"]`).text()).toBe('Not an e-mail address');
            expect(page.get(`[id="${describedBy}"]`).attributes('role')).toBe('alert');
        });

        it('derives the error id from the field id', () => {
            const page = mount(FormField, {
                props: { id: 'mail', label: 'Customer e-mail', error: 'Required' },
                slots: { default: control },
            });
            expect(page.get('[role="alert"]').attributes('id')).toBe('mail-error');
            expect(page.get('input').attributes('aria-describedby')).toBe('mail-error');
        });

        it('hands the control no describedBy while there is no error and no note', () => {
            const page = mount(FormField, {
                props: { label: 'Customer e-mail' },
                slots: { default: control },
            });
            expect(page.get('input').attributes('aria-describedby')).toBeUndefined();
        });

        /**
         * A visible hint that is never announced is a hint only sighted users get. The note
         * was rendered and described nothing, in the most-composed component of the slice.
         */
        it('names the note as well, so a hint is announced with the control', () => {
            const page = mount(FormField, {
                props: { id: 'tag', label: 'Tag number' },
                slots: { default: control, note: '<small>On the handlebar tag</small>' },
            });

            expect(page.get('input').attributes('aria-describedby')).toBe('tag-note');
            expect(page.get('[id="tag-note"]').text()).toBe('On the handlebar tag');
        });

        it('names the note before the error, which is reading order', () => {
            const page = mount(FormField, {
                props: { id: 'tag', label: 'Tag number', error: 'Required' },
                slots: { default: control, note: '<small>On the handlebar tag</small>' },
            });

            expect(page.get('input').attributes('aria-describedby')).toBe('tag-note tag-error');
        });

        // Every id in `describedBy` has to resolve: a dangling IDREF describes nothing and is
        // invalid ARIA, which is exactly what a note id would be with no note rendered.
        it('names only ids that are in the document', () => {
            for (const slots of [
                { default: control },
                { default: control, note: '<small>Hint</small>' },
            ]) {
                const page = mount(FormField, {
                    props: { id: 'tag', label: 'Tag number', error: 'Required' },
                    slots,
                });
                const named = page.get('input').attributes('aria-describedby')!.split(' ');
                for (const id of named) {
                    expect(page.find(`[id="${id}"]`).exists(), id).toBe(true);
                }
            }
        });
    });

    it('renders no alert without an error', () => {
        const wrapper = mount(FormField, { props: { id: 'bike', label: 'Bike' } });
        expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    });

    describe('labelVariant', () => {
        const capsClasses = [
            'text-[10.5px]',
            'font-extrabold',
            'tracking-[0.1em]',
            'uppercase',
            'text-muted-foreground',
        ];

        it('keeps the sentence-case label by default', () => {
            const label = mount(FormField, { props: { id: 'e', label: 'Bike' } }).get('label');
            expect(label.classes()).toEqual(expect.arrayContaining(['text-sm', 'font-medium']));
            for (const capsClass of capsClasses) {
                expect(label.classes()).not.toContain(capsClass);
            }
        });

        it('renders the same markup for labelVariant="default" as for none', () => {
            const props = { id: 'e', label: 'Bike' };
            expect(mount(FormField, { props: { ...props, labelVariant: 'default' } }).html()).toBe(
                mount(FormField, { props }).html(),
            );
        });

        it('uppercases and widens the label for labelVariant="caps"', () => {
            const label = mount(FormField, {
                props: { id: 'e', label: 'Customer name', labelVariant: 'caps' },
            }).get('label');
            expect(label.classes()).toEqual(expect.arrayContaining(capsClasses));
        });

        it('colours the caps label with the role and keeps no dark-mode twin of it', () => {
            const label = mount(FormField, {
                props: { id: 'e', label: 'Customer name', labelVariant: 'caps' },
            }).get('label');
            expect(label.classes()).toContain('text-muted-foreground');
            expect(label.classes().filter((name) => name.startsWith('dark:'))).toEqual([]);
        });

        it('swaps the default label size and weight instead of stacking both', () => {
            const label = mount(FormField, {
                props: { id: 'e', label: 'Customer name', labelVariant: 'caps' },
            }).get('label');
            expect(label.classes()).not.toContain('text-sm');
            expect(label.classes()).not.toContain('font-medium');
        });

        it('keeps the label text as written and linked to the field', () => {
            // `uppercase` is CSS only: the DOM text and the accessible name stay in sentence case.
            const label = mount(FormField, {
                props: { id: 'e', label: 'Customer name', labelVariant: 'caps' },
            }).get('label');
            expect(label.text()).toBe('Customer name');
            expect(label.attributes('for')).toBe('e');
        });

        it('does not leak labelVariant onto the wrapper element', () => {
            const wrapper = mount(FormField, {
                props: { id: 'e', label: 'Bike', labelVariant: 'caps' },
            });
            expect(wrapper.attributes('labelvariant')).toBeUndefined();
            expect(wrapper.attributes('label-variant')).toBeUndefined();
        });
    });
});
