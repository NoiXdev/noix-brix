import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import CheckboxField from './CheckboxField.vue';
import {
    CHECKBOX_FIELD_DESCRIPTION,
    CHECKBOX_FIELD_ERROR,
    CHECKBOX_FIELD_LABEL,
    CHECKBOX_FIELD_REASON,
    CHECKBOX_FIELD_ROW,
} from './checkboxClasses';
import {
    SWITCH_FIELD_DESCRIPTION,
    SWITCH_FIELD_LABEL,
    SWITCH_FIELD_REASON,
    SWITCH_FIELD_ROW,
} from '../switch/switchClasses';

const box = (wrapper: VueWrapper) => wrapper.get('[role="checkbox"]');

/** The text the ids in `aria-describedby` name, in order. */
function described(wrapper: VueWrapper): string[] {
    const ids = (box(wrapper).attributes('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    return ids.map((id) => document.getElementById(id)?.textContent?.trim() ?? '');
}

/**
 * The accessible name in the order a browser computes it: `aria-labelledby`, then `aria-label`,
 * then a `<label for>`.
 */
function accessibleName(wrapper: VueWrapper): string {
    const button = box(wrapper).element as HTMLButtonElement;
    const ids = button.getAttribute('aria-labelledby');
    if (ids) {
        return ids
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
            .join(' ');
    }
    const label = button.getAttribute('aria-label');
    if (label) return label;
    return document.querySelector(`label[for="${button.id}"]`)?.textContent?.trim() ?? '';
}

function mountField(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    return mount(CheckboxField, {
        props: { label: 'Notify the customer', ...props },
        attrs,
        attachTo: document.body,
    });
}

const REASON = 'The customer has no email address on file.';

describe('CheckboxField', () => {
    it("draws SwitchField's leading row with the box in the first column", () => {
        // The strings are restated in this family; they stay the switch row's, and the label and
        // the description are only as wide as their words.
        expect(CHECKBOX_FIELD_ROW).toBe(SWITCH_FIELD_ROW);
        expect(CHECKBOX_FIELD_LABEL).toBe(`justify-self-start ${SWITCH_FIELD_LABEL}`);
        expect(CHECKBOX_FIELD_DESCRIPTION.replace('justify-self-start ', '')).toBe(
            SWITCH_FIELD_DESCRIPTION,
        );
        expect(CHECKBOX_FIELD_DESCRIPTION).toContain('justify-self-start');
        expect(CHECKBOX_FIELD_REASON).toBe(SWITCH_FIELD_REASON);
        const wrapper = mountField({ description: 'Sends an email when the job is done.' });
        const row = wrapper.get('[data-slot="checkbox-field"]');
        expect(row.classes()).toEqual(CHECKBOX_FIELD_ROW.split(' '));
        expect(row.element.firstElementChild?.getAttribute('data-slot')).toBe('checkbox');
        expect(wrapper.get('label').classes()).toEqual(CHECKBOX_FIELD_LABEL.split(' '));
        expect(wrapper.get('[data-slot="checkbox-field-description"]').classes()).toEqual(
            CHECKBOX_FIELD_DESCRIPTION.split(' '),
        );
        wrapper.unmount();
    });

    it('names the box by its label and describes it with the description', () => {
        const wrapper = mountField({ description: 'Sends an email when the job is done.' });
        expect(accessibleName(wrapper)).toBe('Notify the customer');
        expect(described(wrapper)).toEqual(['Sends an email when the job is done.']);
        wrapper.unmount();
    });

    it("joins a consumer's aria-describedby first", () => {
        const wrapper = mountField(
            { description: 'Sends an email when the job is done.' },
            { 'aria-describedby': 'workshop-note' },
        );
        expect(box(wrapper).attributes('aria-describedby')!.split(' ')[0]).toBe('workshop-note');
        wrapper.unmount();
    });

    it('toggles from the label, the description and the row, once each', async () => {
        const wrapper = mountField({ description: 'Sends an email when the job is done.' });
        (wrapper.get('label').element as HTMLElement).click();
        await flushPromises();
        await wrapper.get('[data-slot="checkbox-field-description"]').trigger('click');
        await wrapper.get('[data-slot="checkbox-field"]').trigger('click');
        await box(wrapper).trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[true], [false], [true], [false]]);
        wrapper.unmount();
    });

    describe('the room beside short words', () => {
        const rect = (left: number, top: number, width: number, height: number) =>
            ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
        /** jsdom lays nothing out: a 700px row, its 20px box and a 40px label at its start. */
        const layOut = (row: Element, rtl = false) => {
            const place = (part: Element, left: number, width: number) => {
                const start = rtl ? 700 - left - width : left;
                part.getBoundingClientRect = () => rect(start, 10, width, 20);
            };
            place(row.querySelector('[role="checkbox"]')!, 0, 20);
            place(row.querySelector('label')!, 30, 40);
        };
        const press = (row: Element, clientX: number, clientY = 20) => {
            row.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
        };

        it('does nothing beside the label or below it, in either direction', () => {
            for (const rtl of [false, true]) {
                const wrapper = mountField({
                    label: 'Short',
                    description: 'Sends an email when the job is done.',
                });
                const row = wrapper.get('[data-slot="checkbox-field"]').element;
                layOut(row, rtl);
                const x = (left: number) => (rtl ? 700 - left : left);
                press(row, x(400));
                press(row, x(400), 38);
                press(row, x(50), 38);
                expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(0);
                // The gap between the box and the label is theirs.
                press(row, x(25));
                expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(1);
                wrapper.unmount();
            }
        });

        it('keeps the row over and under a label that stands alone', () => {
            const wrapper = mountField({ label: 'Short' });
            const row = wrapper.get('[data-slot="checkbox-field"]').element;
            layOut(row);
            press(row, 50, 2);
            press(row, 5, 38);
            expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(2);
            press(row, 400, 2);
            expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(2);
            wrapper.unmount();
        });

        it('does nothing below the label with an error under it', () => {
            const wrapper = mountField({ label: 'Short', error: 'Choose one.' });
            const row = wrapper.get('[data-slot="checkbox-field"]').element;
            layOut(row);
            press(row, 50, 38);
            expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(0);
            wrapper.unmount();
        });
    });

    it('does not toggle when a press ends a text selection in the description', async () => {
        const wrapper = mountField({ description: 'Sends an email when the job is done.' });
        const spy = vi
            .spyOn(window, 'getSelection')
            .mockReturnValue({ toString: () => 'email' } as Selection);
        await wrapper.get('[data-slot="checkbox-field-description"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        spy.mockRestore();
        wrapper.unmount();
    });

    it('does nothing when disabled, and fades the label', async () => {
        const wrapper = mountField({ disabled: true, description: 'Sends an email.' });
        expect(box(wrapper).attributes('disabled')).toBeDefined();
        await wrapper.get('[data-slot="checkbox-field-description"]').trigger('click');
        await wrapper.get('[data-slot="checkbox-field"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.get('label').classes()).toContain('opacity-50');
        wrapper.unmount();
    });

    it('keeps its own value when uncontrolled', async () => {
        const wrapper = mountField();
        await box(wrapper).trigger('click');
        await flushPromises();
        expect(box(wrapper).attributes('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it('lands the id on the box and a consumer class on the row', () => {
        const wrapper = mountField({ id: 'notify', class: 'mt-4' });
        expect(box(wrapper).attributes('id')).toBe('notify');
        expect(wrapper.get('label').attributes('for')).toBe('notify');
        expect(wrapper.get('[data-slot="checkbox-field"]').classes()).toContain('mt-4');
        expect(box(wrapper).classes()).not.toContain('mt-4');
        wrapper.unmount();
    });

    describe('a disabled reason', () => {
        it('stays focusable and refuses every press and key', async () => {
            const wrapper = mountField({
                disabled: true,
                disabledReason: REASON,
                description: 'Sends an email when the job is done.',
                modelValue: true,
            });
            const el = box(wrapper);
            expect(el.attributes('disabled')).toBeUndefined();
            expect(el.attributes('aria-disabled')).toBe('true');
            (el.element as HTMLButtonElement).focus();
            expect(document.activeElement).toBe(el.element);
            await el.trigger('keydown', { key: ' ' });
            await el.trigger('keyup', { key: ' ' });
            await el.trigger('click');
            await wrapper.get('label').trigger('click');
            await wrapper.get('[data-slot="checkbox-field"]').trigger('click');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(el.attributes('aria-checked')).toBe('true');
            expect(described(wrapper)).toEqual(['Sends an email when the job is done.', REASON]);
            wrapper.unmount();
        });

        it('keeps the box mounted and focused while a reason arrives and leaves', async () => {
            const wrapper = mountField({ modelValue: true });
            const el = box(wrapper).element as HTMLButtonElement;
            el.focus();
            await wrapper.setProps({ disabledReason: REASON });
            await flushPromises();
            expect(box(wrapper).element).toBe(el);
            expect(document.activeElement).toBe(el);
            expect(el.getAttribute('aria-disabled')).toBe('true');
            await wrapper.setProps({ disabledReason: undefined });
            await flushPromises();
            expect(box(wrapper).element).toBe(el);
            expect(document.activeElement).toBe(el);
            expect(el.hasAttribute('aria-disabled')).toBe(false);
            expect(el.getAttribute('type')).toBe('button');
            wrapper.unmount();
        });

        it('keeps its own value unchanged when uncontrolled', async () => {
            const wrapper = mountField({ disabledReason: REASON });
            await box(wrapper).trigger('click');
            await flushPromises();
            expect(box(wrapper).attributes('aria-checked')).toBe('false');
            wrapper.unmount();
        });

        it('fades the label and the box by its colours, never the box or the reason', () => {
            const wrapper = mountField({ disabledReason: REASON, modelValue: true });
            const classes = box(wrapper).classes();
            expect(classes).not.toContain('opacity-50');
            expect(classes).toContain('border-muted-foreground/50');
            expect(classes).not.toContain('border-muted-foreground');
            expect(classes).toContain('data-[state=checked]:bg-primary/50');
            expect(classes).not.toContain('data-[state=checked]:bg-primary');
            expect(classes).toContain('*:opacity-50');
            // The ring is the recipe's, at full strength.
            expect(classes).toContain('focus-visible:ring-ring');
            expect(wrapper.get('label').classes()).toContain('opacity-50');
            const reason = wrapper.get('[data-slot="checkbox-field-reason"]');
            expect(reason.classes()).toEqual(CHECKBOX_FIELD_REASON.split(' '));
            wrapper.unmount();
        });
    });

    describe('an error', () => {
        it('draws the error as an alert, describes the box with it last and marks it invalid', () => {
            const wrapper = mountField({
                description: 'Sends an email when the job is done.',
                disabledReason: REASON,
                error: 'Choose whether to notify the customer.',
            });
            const error = wrapper.get('[data-slot="checkbox-field-error"]');
            expect(error.attributes('role')).toBe('alert');
            expect(error.classes()).toEqual(CHECKBOX_FIELD_ERROR.split(' '));
            expect(box(wrapper).attributes('aria-invalid')).toBe('true');
            expect(described(wrapper)).toEqual([
                'Sends an email when the job is done.',
                REASON,
                'Choose whether to notify the customer.',
            ]);
            expect(box(wrapper).classes()).toContain('aria-invalid:border-destructive');
            wrapper.unmount();
        });

        it('draws nothing of it without an error', () => {
            const wrapper = mountField();
            expect(wrapper.find('[data-slot="checkbox-field-error"]').exists()).toBe(false);
            expect(box(wrapper).attributes('aria-invalid')).toBeUndefined();
            expect(box(wrapper).classes()).not.toContain('aria-invalid:border-destructive');
            wrapper.unmount();
        });

        it('does not toggle from a press on the error', async () => {
            const wrapper = mountField({ error: 'Choose whether to notify the customer.' });
            await wrapper.get('[data-slot="checkbox-field-error"]').trigger('click');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            wrapper.unmount();
        });
    });

    it('warns without a name, and when label and aria-label meet', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const unnamed = mountField({ label: undefined });
        expect(error).toHaveBeenCalledTimes(1);
        unnamed.unmount();
        const both = mountField({}, { 'aria-label': 'Notify' });
        expect(warn).toHaveBeenCalledTimes(1);
        both.unmount();
        error.mockRestore();
        warn.mockRestore();
    });
});

describe('CheckboxField name', () => {
    // jsdom draws no layout and so has no `innerText`; the box library reads it to copy the label
    // into `aria-label`. Given it here, the copy happens as it does in a browser.
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText');
    beforeAll(() => {
        Object.defineProperty(HTMLElement.prototype, 'innerText', {
            configurable: true,
            get(this: HTMLElement) {
                return this.textContent ?? '';
            },
        });
    });
    afterAll(() => {
        if (original) Object.defineProperty(HTMLElement.prototype, 'innerText', original);
        else delete (HTMLElement.prototype as { innerText?: string }).innerText;
    });

    it('is named by the label it draws now, after the label changes', async () => {
        const wrapper = mountField();
        await flushPromises();
        expect(accessibleName(wrapper)).toBe('Notify the customer');
        await wrapper.setProps({ label: 'Notify the customer when the bike is ready' });
        await flushPromises();
        expect(accessibleName(wrapper)).toBe('Notify the customer when the bike is ready');
        wrapper.unmount();
    });

    it("keeps a consumer's aria-labelledby, and treats an empty one as not given", async () => {
        const outside = document.createElement('span');
        outside.id = 'workshop-notify';
        outside.textContent = 'Notify';
        document.body.append(outside);
        const given = mountField({}, { 'aria-labelledby': 'workshop-notify' });
        await flushPromises();
        expect(accessibleName(given)).toBe('Notify');
        given.unmount();
        outside.remove();
        const empty = mountField({}, { 'aria-labelledby': '' });
        await flushPromises();
        expect(accessibleName(empty)).toBe('Notify the customer');
        empty.unmount();
    });

    it("is named by a consumer's aria-label, and draws no label without one", async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const both = mountField({}, { 'aria-label': 'Notify' });
        await flushPromises();
        expect(box(both).attributes('aria-labelledby')).toBeUndefined();
        expect(accessibleName(both)).toBe('Notify');
        both.unmount();
        warn.mockRestore();
        const bare = mountField({ label: undefined }, { 'aria-label': 'Notify the customer' });
        expect(bare.find('label').exists()).toBe(false);
        expect(accessibleName(bare)).toBe('Notify the customer');
        bare.unmount();
    });
});

describe('CheckboxField link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof CheckboxField>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
