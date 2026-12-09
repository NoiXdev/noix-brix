import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import FormFieldView from './FormFieldView.vue';

enableAutoUnmount(afterEach);

describe('the form field page', () => {
    it('renders its sections and points every label at a control', async () => {
        const page = mount(FormFieldView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('form-field');
        const text = page.text();
        for (const title of [
            'The two label styles',
            'A hint and an error',
            'Required and hint',
            'Invalid',
            'Named without a visible label',
            'Optional',
            'Disabled',
            'Around a radio group',
            'Fields among their neighbours',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="form-field"]').length).toBe(13);
        for (const label of page.findAll('[data-slot="form-field"] > label')) {
            expect(document.getElementById(label.attributes('for')!)).not.toBeNull();
        }
    });

    it('binds the new field props whole through attrs', async () => {
        const page = mount(FormFieldView, { attachTo: document.body });
        await flushPromises();

        expect(page.findAll('[data-slot="form-field-required"]').length).toBe(3);
        const invalid = page
            .findAll('input')
            .find(
                (input) =>
                    input.attributes('aria-required') === 'true' &&
                    input.attributes('aria-invalid') === 'true',
            )!;
        expect(invalid.attributes('required')).toBeUndefined();
        const describedBy = () =>
            invalid
                .attributes('aria-describedby')!
                .split(' ')
                .map((id) => document.getElementById(id)!.textContent!.trim());
        expect(describedBy()).toEqual([
            'As printed on the frame, in centimetres.',
            'Enter a frame size.',
        ]);
        await invalid.setValue('54');
        expect(describedBy()).toEqual(['As printed on the frame, in centimetres.']);

        expect(page.get('label.sr-only').text()).toBe('Search the parts shelf');
        expect(page.find('input[aria-label="Search the jobs"]').exists()).toBe(true);
        expect((page.get('input[disabled]').element as HTMLInputElement).value).toBe('W-1054');

        const group = page.get('[role="radiogroup"]');
        expect(document.getElementById(group.attributes('aria-labelledby')!)!.textContent).toBe(
            'Handover*',
        );
        expect(group.attributes('aria-required')).toBe('true');
        // Named by the field's label alone: the page gives no group label.
        expect(group.attributes('aria-label')).toBeUndefined();
    });

    it('says optional and fades a disabled label', async () => {
        const page = mount(FormFieldView, { attachTo: document.body });
        await flushPromises();

        const optional = page
            .findAll('[data-slot="form-field"] > label')
            .find((label) => label.text() === 'Frame number (optional)');
        expect(optional).toBeDefined();
        const disabled = page.get('input[disabled]');
        const label = page.get(`label[for="${disabled.attributes('id')}"]`);
        expect(label.classes()).toContain('opacity-50');
        expect(page.find('[data-slot="form-field-hint"]:not(.opacity-50)').exists()).toBe(true);
    });
});
