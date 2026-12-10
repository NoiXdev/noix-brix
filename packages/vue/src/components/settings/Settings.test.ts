import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';
import Switch from '../switch/Switch.vue';
import SettingsCard from './SettingsCard.vue';
import SettingsRow from './SettingsRow.vue';
import type { SettingsRowSlotProps } from './types';

enableAutoUnmount(afterEach);

function row(
    props: { label: string } & Record<string, unknown>,
    control = (field: SettingsRowSlotProps) => h('input', field.attrs),
) {
    return mount(SettingsRow, { props, slots: { default: control } });
}

describe('SettingsRow', () => {
    it('wires the label, the hint and the error', () => {
        const wrapper = row({
            label: 'Closing time',
            hint: 'The last booking slot ends here.',
            error: 'Enter a time between 00:00 and 23:59.',
            id: 'closing',
        });
        const input = wrapper.get('input');
        const label = wrapper.get('label');
        expect(label.attributes('for')).toBe(input.attributes('id'));
        expect(input.attributes('id')).toBe('closing');
        const hint = wrapper.get('p:not([role])');
        const error = wrapper.get('[role="alert"]');
        expect(hint.attributes('id')).toBe('closing-hint');
        expect(hint.classes()).toEqual(['text-muted-foreground', 'mt-0.5', 'text-xs']);
        expect(input.attributes('aria-describedby')).toBe(
            `${hint.attributes('id')} ${error.attributes('id')}`,
        );
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(input.attributes('aria-labelledby')).toBe(label.attributes('id'));
        expect(error.text()).toBe('Enter a time between 00:00 and 23:59.');
        expect(error.classes()).toEqual(['text-destructive', 'mt-1', 'text-xs']);
    });

    it('hands a switch its label id', () => {
        const wrapper = row({ label: 'Open on Saturdays', align: 'end' }, (field) =>
            h(Switch, { 'aria-labelledby': field.labelId, id: field.id }),
        );
        const control = wrapper.get('[role="switch"]');
        expect(control.attributes('aria-labelledby')).toBe(wrapper.get('label').attributes('id'));
        expect(control.element.parentElement?.className).toContain('justify-end');
    });

    it('names a switch it binds whole', () => {
        const wrapper = row(
            { label: 'Open on Saturdays', hint: 'Bookings on Saturday mornings.', align: 'end' },
            (field) => h(Switch, field.attrs),
        );
        const control = wrapper.get('[role="switch"]');
        expect(control.attributes('aria-labelledby')).toBe(wrapper.get('label').attributes('id'));
        expect(control.attributes('aria-describedby')).toBe(wrapper.get('p').attributes('id'));
    });

    it('stacks below sm', () => {
        const wrapper = row({ label: 'Workshop name' });
        expect(wrapper.attributes('data-slot')).toBe('settings-row');
        expect(wrapper.classes()).toContain('grid-cols-1');
        expect(wrapper.classes().some((name) => name.startsWith('sm:grid-cols-['))).toBe(true);
    });

    it("keeps today's nothing without hint or error", () => {
        let seen: SettingsRowSlotProps | undefined;
        const wrapper = row({ label: 'Workshop name' }, (field) => {
            seen = field;
            return h('input', field.attrs);
        });
        expect(seen?.describedBy).toBeUndefined();
        expect(seen?.invalid).toBe(false);
        expect(Object.keys(seen!.attrs)).toEqual(['id', 'aria-labelledby']);
        expect(wrapper.find('p').exists()).toBe(false);
        expect(wrapper.get('input').attributes('aria-describedby')).toBeUndefined();
    });

    it('generates an id when given none', () => {
        const wrapper = row({ label: 'Workshop name' });
        const id = wrapper.get('input').attributes('id');
        expect(id).toBeTruthy();
        expect(wrapper.get('label').attributes('for')).toBe(id);
    });
});

describe('SettingsCard', () => {
    it('draws its heading, description, rows and footer on an unclipped card', () => {
        const wrapper = mount(SettingsCard, {
            props: { title: 'Opening hours', description: 'Shown on receipts.' },
            slots: {
                default: () => h(SettingsRow, { label: 'Workshop name' }, () => h('input')),
                footer: () => h('div', { 'data-testid': 'footer' }),
            },
        });
        expect(wrapper.attributes('data-slot')).toBe('card');
        expect(wrapper.classes()).toEqual(
            expect.arrayContaining(['gap-0', 'py-0', 'overflow-visible']),
        );
        expect(wrapper.classes()).not.toContain('overflow-hidden');
        expect(wrapper.get('h2').text()).toBe('Opening hours');
        expect(wrapper.get('p').text()).toBe('Shown on receipts.');
        const children = [...wrapper.element.children];
        expect(children.at(-1)?.getAttribute('data-testid')).toBe('footer');
        expect(wrapper.find('[data-slot="settings-row"]').exists()).toBe(true);
    });

    it('takes another heading level', () => {
        const wrapper = mount(SettingsCard, { props: { title: 'Opening hours', titleAs: 'h3' } });
        expect(wrapper.find('h2').exists()).toBe(false);
        expect(wrapper.get('h3').text()).toBe('Opening hours');
    });
});
