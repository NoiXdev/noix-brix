import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, watchEffect, type ComputedRef } from 'vue';
import FormField from './FormField.vue';
import { injectFormField } from './formFieldContext';
import type { FormFieldSlotProps } from './types';
import { provideUiLabels } from '../../labels';
import { ChoiceCards, RadioGroup } from '../radio-group';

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

    it('packs its rows at the top when a parent grid stretches it (content-start)', () => {
        // A field beside a taller neighbour in a grid row is stretched to the row's height; with
        // `align-content: normal` the extra height would go to its own rows and push the label
        // down beside the neighbour.
        const wrapper = mount(FormField, { props: { id: 'bike', label: 'Bike' } });
        expect(wrapper.classes()).toEqual([
            'grid',
            'grid-cols-[minmax(0,1fr)]',
            'content-start',
            'gap-1.5',
        ]);
    });

    it('keeps its one column within the space it is given (minmax(0,1fr))', () => {
        // The implicit track is `auto`, which grows to the min-content width of a wide control
        // (a date field at the touch size, a select with a long chosen label) and pushes every
        // field of a stacked form past its container. A shrinkable track holds the column to
        // the field's width, and the control, the label, the hint and the error shrink or wrap
        // inside it.
        const wrapper = mount(FormField, {
            props: { id: 'bike', label: 'Bike', hint: 'The frame number', error: 'Required' },
            slots: { default: ({ id }: { id: string }) => h('input', { id }) },
        });
        expect(wrapper.classes()).toContain('grid-cols-[minmax(0,1fr)]');
        // Nothing in the field asks for a second column: every part is a direct child of the
        // root, one to a row, and none is kept from wrapping.
        for (const part of wrapper.element.children) {
            expect(part.className).not.toMatch(/col-span|col-start|whitespace-nowrap|truncate/);
        }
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
    describe('required, invalid, hint, a hidden label and disabled', () => {
        type Captured = { current?: FormFieldSlotProps };
        const capture = (into: Captured) => (props: FormFieldSlotProps) => {
            into.current = props;
            return h('input', props.attrs);
        };
        const frame = { id: 'f', label: 'Frame size' };

        it("keeps today's slot props without the new props", () => {
            const into: Captured = {};
            mount(FormField, { props: frame, slots: { default: capture(into) } });
            expect(into.current).toMatchObject({
                id: 'f',
                describedBy: undefined,
                required: false,
                invalid: false,
                disabled: false,
            });
        });

        it("keeps today's label and error without the new props", () => {
            const page = mount(FormField, {
                props: { ...frame, error: 'Enter a frame size' },
                slots: { default: '<input id="f" />' },
            });
            expect(page.get('label').text()).toBe('Frame size');
            expect(page.find('[data-slot="form-field-required"]').exists()).toBe(false);
            expect(page.find('[data-slot="form-field-hint"]').exists()).toBe(false);
            expect(page.get('label').classes()).not.toContain('sr-only');
        });

        it('leaves attrs keys out when they do not apply', () => {
            const into: Captured = {};
            mount(FormField, { props: { id: 'f' }, slots: { default: capture(into) } });
            expect(Object.keys(into.current!.attrs)).toEqual(['id']);
        });

        it('binds whole through attrs', () => {
            const into: Captured = {};
            const page = mount(FormField, {
                props: { ...frame, required: true, error: 'Enter a frame size' },
                slots: { default: capture(into) },
            });
            const input = page.get('input').element;
            expect(input.id).toBe('f');
            expect(input.getAttribute('aria-required')).toBe('true');
            expect(input.hasAttribute('required')).toBe(false);
            expect(input.getAttribute('aria-invalid')).toBe('true');
            expect(input.getAttribute('aria-describedby')).toBe('f-error');
            expect(input.getAttribute('aria-labelledby')).toBe('f-label');
            expect(page.get('label').attributes('id')).toBe('f-label');
            expect(into.current).toMatchObject({ required: true, invalid: true });
        });

        it("names a control by the label through attrs, over the control's own aria-label", () => {
            const page = mount(FormField, {
                props: frame,
                slots: {
                    default: (props: FormFieldSlotProps) =>
                        h('input', { 'aria-label': 'Frame size in centimetres', ...props.attrs }),
                },
            });
            const input = page.get('input').element;
            // `aria-labelledby` outranks `aria-label` in the name, so the label's text names it.
            const named = input.getAttribute('aria-labelledby')!;
            expect(page.get(`#${named}`).text()).toBe('Frame size');
            expect(input.getAttribute('aria-label')).toBe('Frame size in centimetres');
        });

        it('keeps the hint beside the error', () => {
            const into: Captured = {};
            const page = mount(FormField, {
                props: { ...frame, hint: 'As printed on the frame', error: 'Enter a frame size' },
                slots: { default: capture(into), note: '<small>Measured seat tube</small>' },
            });
            const hint = page.get('[data-slot="form-field-hint"]');
            expect(hint.text()).toBe('As printed on the frame');
            expect(hint.attributes('role')).toBeUndefined();
            expect(page.get('[role="alert"]').text()).toBe('Enter a frame size');
            expect(page.get('input').attributes('aria-describedby')).toBe('f-hint f-note f-error');
            expect(into.current!.describedBy).toBe('f-hint f-note f-error');
            const order = [...page.element.children].map((el) => el.id || el.tagName);
            expect(order).toEqual(['f-label', 'f', 'f-hint', 'f-note', 'f-error']);
        });

        it('hands the hint and the error to a control that reads the context', () => {
            const seen: { current?: ComputedRef<FormFieldSlotProps> | null } = {};
            const Probe = defineComponent({
                setup() {
                    seen.current = injectFormField();
                    return () => h('span');
                },
            });
            mount(FormField, {
                props: { ...frame, hint: 'As printed on the frame', error: 'Enter a frame size' },
                slots: { default: () => h(Probe) },
            });
            expect(seen.current?.value.describedBy).toBe('f-hint f-error');
            expect(seen.current?.value.attrs['aria-describedby']).toBe('f-hint f-error');
            expect(seen.current?.value.invalid).toBe(true);
        });

        it('names the hint, the note and the error in that order without the error', () => {
            const page = mount(FormField, {
                props: { ...frame, hint: 'As printed on the frame' },
                slots: { default: capture({}), note: '<small>Measured seat tube</small>' },
            });
            expect(page.get('input').attributes('aria-describedby')).toBe('f-hint f-note');
            const hint = page.get('[data-slot="form-field-hint"]');
            expect(hint.attributes('id')).toBe('f-hint');
            expect(hint.classes()).toEqual(['text-muted-foreground', 'text-xs']);
            const order = [...page.element.children].map((el) => el.tagName);
            expect(order).toEqual(['LABEL', 'INPUT', 'P', 'DIV']);
        });

        it("draws the marker in the label's ink, hidden from assistive technology", () => {
            const page = mount(FormField, {
                props: { ...frame, required: true },
                slots: { default: capture({}) },
                attachTo: document.body,
            });
            const star = page.get('[data-slot="form-field-required"]');
            expect(star.text()).toBe('*');
            expect(star.attributes('aria-hidden')).toBe('true');
            expect(star.classes()).toEqual(['font-semibold']);
            expect(star.classes()).not.toContain('text-destructive');
            // The name is the label's text without the hidden asterisk.
            const label = page.get('label').element;
            const named = [...label.childNodes]
                .filter((n) => !(n instanceof HTMLElement && n.getAttribute('aria-hidden')))
                .map((n) => n.textContent)
                .join('');
            expect(named).toBe('Frame size');
            page.unmount();
        });

        it('draws no label without one', () => {
            const into: Captured = {};
            const page = mount(FormField, {
                props: { id: 'f' },
                slots: { default: capture(into) },
            });
            expect(page.find('label').exists()).toBe(false);
            expect(into.current!.attrs['aria-labelledby']).toBeUndefined();
        });

        it('keeps a hidden label for the control', () => {
            const page = mount(FormField, {
                props: { ...frame, labelHidden: true },
                slots: { default: capture({}) },
            });
            const label = page.get('label');
            expect(label.classes()).toContain('sr-only');
            expect(label.attributes('for')).toBe('f');
            expect(label.text()).toBe('Frame size');
        });

        it('hands disabled to the control and fades the label', () => {
            const into: Captured = {};
            const page = mount(FormField, {
                props: { ...frame, disabled: true },
                slots: { default: capture(into) },
            });
            expect(into.current!.disabled).toBe(true);
            expect(into.current!.attrs.disabled).toBe(true);
            expect(page.get('input').element.disabled).toBe(true);
            expect(page.get('label').classes()).toContain('opacity-50');
        });
    });
    describe('around a group', () => {
        const options = [
            { value: 'pickup', label: 'Collect from the workshop' },
            { value: 'delivery', label: 'Deliver to the customer' },
        ];

        for (const [name, group] of [
            ['RadioGroup', RadioGroup],
            ['ChoiceCards', ChoiceCards],
        ] as const) {
            it(`names a ${name} by the field's label through attrs`, () => {
                const page = mount(FormField, {
                    props: {
                        id: 'handover',
                        label: 'Handover',
                        required: true,
                        error: 'Choose one',
                    },
                    slots: {
                        default: ({ attrs }: FormFieldSlotProps) =>
                            h(group, { ...attrs, groupLabel: 'Handover', options }),
                    },
                    attachTo: document.body,
                });
                const radiogroup = page.get('[role="radiogroup"]');
                const labelledBy = radiogroup.attributes('aria-labelledby')!;
                expect(document.getElementById(labelledBy)?.tagName).toBe('LABEL');
                expect(document.getElementById(labelledBy)?.textContent).toBe('Handover*');
                expect(radiogroup.attributes('id')).toBe('handover');
                expect(radiogroup.attributes('aria-describedby')).toBe('handover-error');
                expect(radiogroup.attributes('aria-invalid')).toBe('true');
                expect(radiogroup.attributes('aria-required')).toBe('true');
                page.unmount();
            });
        }
    });

    describe('optional, the marker, a faded label and the context', () => {
        const frame = { id: 'f', label: 'Frame number' };
        const input = (props: FormFieldSlotProps) => h('input', props.attrs);

        it("keeps today's field without optional", () => {
            // Pinned from the base revision: without `optional`, `required` and `disabled` the
            // field renders byte for byte what it rendered before this change.
            const page = mount(FormField, {
                props: { ...frame, hint: 'On the seat tube' },
                slots: { default: input },
            });
            expect(page.element.outerHTML).toBe(BASE_HINT);
            const errored = mount(FormField, {
                props: { ...frame, error: 'Enter a frame number', labelVariant: 'caps' },
                slots: { default: input },
            });
            expect(errored.element.outerHTML).toBe(BASE_ERROR);
        });

        it('says optional', () => {
            const page = mount(FormField, {
                props: { ...frame, optional: true },
                slots: { default: input },
                attachTo: document.body,
            });
            const optional = page.get('[data-slot="form-field-optional"]');
            expect(optional.text()).toBe('(optional)');
            expect(optional.classes()).toEqual(['font-normal', 'text-muted-foreground']);
            expect(optional.attributes('aria-hidden')).toBeUndefined();
            // Part of the label's text, so of the control's name.
            expect(page.get('label').text()).toBe('Frame number (optional)');
            expect(page.get('label').element.textContent).toBe('Frame number (optional)');
            page.unmount();
        });

        it('takes the optional word from the label contract', () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ formFieldOptional: '(freiwillig)' });
                    return () => h(FormField, { ...frame, optional: true }, { default: input });
                },
            });
            const page = mount(Host);
            expect(page.get('[data-slot="form-field-optional"]').text()).toBe('(freiwillig)');
        });

        it('lets required win over optional', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const page = mount(FormField, {
                props: { ...frame, optional: true, required: true },
                slots: { default: input },
            });
            expect(page.find('[data-slot="form-field-optional"]').exists()).toBe(false);
            expect(page.find('[data-slot="form-field-required"]').exists()).toBe(true);
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('exclusive');
            warn.mockRestore();
        });

        it("draws the marker in the label's ink", () => {
            const page = mount(FormField, {
                props: { ...frame, required: true, labelVariant: 'caps' },
                slots: { default: input },
            });
            const star = page.get('[data-slot="form-field-required"]');
            expect(star.classes()).toEqual(['font-semibold']);
            expect(star.attributes('aria-hidden')).toBe('true');
        });

        it('fades the label of a disabled field and not its hint', () => {
            const page = mount(FormField, {
                props: { ...frame, disabled: true, hint: 'Given by the till' },
                slots: { default: input, note: '<small>Printed on the receipt</small>' },
            });
            expect(page.get('label').classes()).toContain('opacity-50');
            const hint = page.get('[data-slot="form-field-hint"]');
            expect(hint.classes()).not.toContain('opacity-50');
            expect(page.get('#f-note').classes()).not.toContain('opacity-50');
        });

        it('provides its wiring to a descendant', () => {
            const seen: { current?: ComputedRef<FormFieldSlotProps> | null } = {};
            const Probe = defineComponent({
                setup() {
                    seen.current = injectFormField();
                    return () => h('span');
                },
            });
            mount(FormField, {
                props: { ...frame, required: true, error: 'Enter a frame number' },
                slots: { default: () => h(Probe) },
            });
            expect(seen.current?.value).toMatchObject({
                id: 'f',
                required: true,
                invalid: true,
                attrs: { id: 'f', 'aria-invalid': 'true', 'aria-labelledby': 'f-label' },
            });
        });

        it('provides nothing outside a field', () => {
            const seen: { current?: unknown } = {};
            const Probe = defineComponent({
                setup() {
                    seen.current = injectFormField();
                    return () => h('span');
                },
            });
            mount(Probe);
            expect(seen.current).toBeNull();
        });
    });

    describe('the end of the label line', () => {
        const input = (props: FormFieldSlotProps) => h('input', props.attrs);

        it('draws the label-end slot beside the label, in a line of its own', () => {
            const wrapper = mount(FormField, {
                props: { id: 'f', label: 'Keep finished jobs for' },
                slots: { default: input, 'label-end': () => '18 months' },
            });
            const line = wrapper.get('[data-slot="form-field-label-line"]');
            expect(line.element.parentElement).toBe(wrapper.element);
            expect(line.classes()).toEqual([
                'flex',
                'min-w-0',
                'items-baseline',
                'justify-between',
                'gap-3',
            ]);
            const [first, end] = [...line.element.children];
            expect(first?.getAttribute('data-slot')).toBe('label');
            expect(end?.getAttribute('data-slot')).toBe('form-field-label-end');
            expect(end?.textContent).toBe('18 months');
            expect(end?.className).toBe(
                'ms-auto flex-none text-sm leading-none font-semibold text-foreground tabular-nums',
            );
            // Beside the label, not inside it: not part of the control's name.
            expect(wrapper.get('label').text()).toBe('Keep finished jobs for');
            expect(wrapper.get('label').attributes('for')).toBe('f');
            expect(wrapper.get('input').attributes('aria-labelledby')).toBe('f-label');
        });

        it('fades the end with the label while the field is disabled', () => {
            const wrapper = mount(FormField, {
                props: { id: 'f', label: 'Photo size limit', disabled: true },
                slots: { 'label-end': () => '20 MB' },
            });
            expect(wrapper.get('label').classes()).toContain('opacity-50');
            expect(wrapper.get('[data-slot="form-field-label-end"]').classes()).toContain(
                'opacity-50',
            );
        });

        it('draws the end without a label', () => {
            const wrapper = mount(FormField, { slots: { 'label-end': () => '30 days' } });
            expect(wrapper.find('label').exists()).toBe(false);
            expect(wrapper.get('[data-slot="form-field-label-end"]').text()).toBe('30 days');
        });

        it('lets a control inside the field fill the place, and take it away again', async () => {
            const Probe = defineComponent({
                props: { text: { type: String, default: undefined } },
                setup(props) {
                    const field = injectFormField();
                    watchEffect(() => field?.value.setLabelEnd(props.text));
                    return () => h('span');
                },
            });
            const Host = defineComponent({
                props: { text: { type: String, default: undefined } },
                setup: (props) => () =>
                    h(
                        FormField,
                        { id: 'f', label: 'Spare tubes' },
                        { default: () => h(Probe, { text: props.text }) },
                    ),
            });
            const wrapper = mount(Host, { props: { text: '25' } });
            await nextTick();
            const line = wrapper.get('[data-slot="form-field-label-line"]');
            expect(line.get('label').text()).toBe('Spare tubes');
            expect(line.get('[data-slot="form-field-label-end"]').text()).toBe('25');
            await wrapper.setProps({ text: undefined });
            expect(wrapper.find('[data-slot="form-field-label-line"]').exists()).toBe(false);
            expect(wrapper.find(':scope > [data-slot="label"]').exists()).toBe(true);
        });

        it('keeps the slot over a value a control inside asks for', async () => {
            const Probe = defineComponent({
                setup() {
                    injectFormField()?.value.setLabelEnd('25');
                    return () => h('span');
                },
            });
            const wrapper = mount(FormField, {
                props: { id: 'f', label: 'Spare tubes' },
                slots: { default: () => h(Probe), 'label-end': () => 'Caller' },
            });
            await nextTick();
            expect(wrapper.get('[data-slot="form-field-label-end"]').text()).toBe('Caller');
        });
    });

    describe("a control's own error", () => {
        const Probe = defineComponent({
            props: { text: { type: String, default: undefined } },
            setup(props) {
                const field = injectFormField();
                watchEffect(() => field?.value.setControlError(props.text));
                return () => h('input', { ...field?.value.attrs });
            },
        });
        const host = (text: string | undefined, error?: string) =>
            mount(
                defineComponent({
                    props: { text: { type: String, default: undefined } },
                    setup: (props) => () =>
                        h(
                            FormField,
                            { id: 'f', label: 'Tyre pressure', hint: 'In bar', error },
                            { default: () => h(Probe, { text: props.text }) },
                        ),
                }),
                { props: { text } },
            );

        it('is drawn and named as the error, and leaves the field valid', async () => {
            const wrapper = host('Enter a number from 2 to 8.');
            await nextTick();
            expect(wrapper.get('#f-error').text()).toBe('Enter a number from 2 to 8.');
            expect(wrapper.get('#f-error').attributes('role')).toBe('alert');
            const input = wrapper.get('input');
            expect(input.attributes('aria-describedby')).toBe('f-hint f-error');
            expect(input.attributes('aria-invalid')).toBeUndefined();
            await wrapper.setProps({ text: undefined });
            expect(wrapper.find('#f-error').exists()).toBe(false);
            expect(wrapper.get('input').attributes('aria-describedby')).toBe('f-hint');
        });

        it("gives way to the caller's own error", async () => {
            const wrapper = host('Enter a number from 2 to 8.', 'Set a pressure.');
            await nextTick();
            expect(wrapper.get('#f-error').text()).toBe('Set a pressure.');
            expect(wrapper.get('input').attributes('aria-invalid')).toBe('true');
        });
    });
});

/** The base revision's markup (outerHTML, dev build), recorded before this change. */
const BASE_HINT =
    '<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><label data-slot="label" for="f" id="f-label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Frame number<!--v-if--></label><input id="f" aria-labelledby="f-label" aria-describedby="f-hint"><p id="f-hint" data-slot="form-field-hint" class="text-muted-foreground text-xs">On the seat tube</p><!-- The wrapper exists to carry the id `describedBy` names; the slot\'s content stays\n             whatever the caller wrote. --><!--v-if--><!--v-if--></div>';
const BASE_ERROR =
    '<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><label data-slot="label" for="f" id="f-label" class="gap-2 leading-none group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed text-[10.5px] font-extrabold tracking-[0.1em] text-muted-foreground uppercase">Frame number<!--v-if--></label><input id="f" aria-labelledby="f-label" aria-describedby="f-error" aria-invalid="true"><!--v-if--><!-- The wrapper exists to carry the id `describedBy` names; the slot\'s content stays\n             whatever the caller wrote. --><!--v-if--><p id="f-error" role="alert" class="text-destructive text-sm">Enter a frame number</p></div>';
