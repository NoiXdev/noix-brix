import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { createCommentVNode, h } from 'vue';
import Badge from '../badge/Badge.vue';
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

    it("draws exactly today's markup without a badge", () => {
        const wrapper = mount(SettingsCard, {
            props: { title: 'Opening hours', description: 'Shown on receipts.' },
        });
        expect(wrapper.html()).toMatchInlineSnapshot(`
          "<div data-slot="card" data-size="default" class="ring-foreground/10 bg-card text-card-foreground rounded-xl text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[&gt;img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl group/card flex flex-col gap-0 py-0 overflow-visible">
            <h2 data-slot="settings-card-title" class="px-[18px] pt-3.5 text-[15px] font-semibold">Opening hours</h2>
            <p class="text-muted-foreground px-[18px] pt-0.5 text-[12.5px]">Shown on receipts.</p>
            <div class="mt-2"></div>
          </div>"
        `);
    });

    it('draws the same markup for a badge slot that renders nothing', () => {
        const props = { title: 'Opening hours', description: 'Shown on receipts.' };
        const plain = mount(SettingsCard, { props }).html();
        const empty = mount(SettingsCard, {
            props,
            slots: { badge: () => [createCommentVNode('v-if', true)] },
        }).html();
        expect(empty).toBe(plain);
        expect(empty).not.toContain('settings-card-title-line');
    });

    describe('with a badge', () => {
        const badge = () => h(Badge, { tone: 'success' }, () => 'On');

        it('puts the badge beside the heading, outside its name', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Two-step sign-in', description: 'For every account.' },
                slots: { badge },
            });
            const line = wrapper.get('[data-slot="settings-card-title-line"]');
            const heading = line.get('h2');
            const span = line.get('[data-slot="settings-card-badge"]');
            expect(heading.text()).toBe('Two-step sign-in');
            expect(heading.element.nextElementSibling).toBe(span.element);
            expect(span.get('[data-slot="badge"]').text()).toBe('On');
            expect(line.element.nextElementSibling?.tagName).toBe('P');
            expect(line.classes()).toEqual([
                'flex',
                'flex-wrap',
                'items-center',
                'gap-x-2',
                'gap-y-1',
                'px-[18px]',
                'pt-3.5',
            ]);
            expect(heading.classes()).toEqual([
                'min-w-0',
                'text-[15px]',
                'font-semibold',
                '[overflow-wrap:anywhere]',
            ]);
            expect(heading.attributes('data-slot')).toBe('settings-card-title');
            expect(span.classes()).toEqual(['shrink-0']);
        });

        it('lets the badge follow the last word inline', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Reminders for repair jobs', badgeLayout: 'inline' },
                slots: { badge },
            });
            const line = wrapper.get('[data-slot="settings-card-title-line"]');
            expect(line.classes()).toEqual(['px-[18px]', 'pt-3.5']);
            expect(line.get('h2').classes()).toEqual([
                'inline',
                'text-[15px]',
                'font-semibold',
                '[overflow-wrap:anywhere]',
            ]);
            expect(line.get('[data-slot="settings-card-badge"]').classes()).toEqual([
                'ms-2',
                'align-[2px]',
            ]);
        });

        it('keeps the heading level', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Two-step sign-in', titleAs: 'h3' },
                slots: { badge },
            });
            expect(wrapper.find('h2').exists()).toBe(false);
            expect(wrapper.get('[data-slot="settings-card-title-line"] h3').text()).toBe(
                'Two-step sign-in',
            );
        });
    });
});
