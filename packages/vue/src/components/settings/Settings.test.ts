import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { createCommentVNode, h } from 'vue';
import Badge from '../badge/Badge.vue';
import Switch from '../switch/Switch.vue';
import SettingsCard from './SettingsCard.vue';
import SettingsBlock from './SettingsBlock.vue';
import SettingsFigure from './SettingsFigure.vue';
import SettingsList from './SettingsList.vue';
import SettingsListItem from './SettingsListItem.vue';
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

describe('SettingsRow, a label aside and a hint node', () => {
    const plainProps = {
        label: 'Recovery codes',
        hint: 'Each code works once.',
        id: 'codes',
    };

    it("draws exactly today's markup with no aside and a string hint", () => {
        expect(row(plainProps).html()).toMatchInlineSnapshot(`
          "<div data-slot="settings-row" class="border-border grid grid-cols-1 items-start gap-x-8 gap-y-2 border-t px-[18px] py-3.5 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div><label data-slot="label" for="codes" id="codes-label" class="gap-2 leading-none group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed text-[13.5px] font-medium">Recovery codes</label>
              <p id="codes-hint" class="text-muted-foreground mt-0.5 text-xs">Each code works once.</p>
            </div>
            <div class="min-w-0">
              <div class="flex min-w-0 items-center gap-2"><input id="codes" aria-labelledby="codes-label" aria-describedby="codes-hint"></div>
              <!--v-if-->
            </div>
          </div>"
        `);
    });

    it('draws the same markup for an aside slot that renders nothing', () => {
        const plain = row(plainProps).html();
        const empty = mount(SettingsRow, {
            props: plainProps,
            slots: {
                default: (field: SettingsRowSlotProps) => h('input', field.attrs),
                'label-aside': () => [createCommentVNode('v-if', true)],
            },
        }).html();
        expect(empty).toBe(plain);
        expect(empty).not.toContain('settings-row-label-line');
    });

    it('puts the aside beside the label, outside it', () => {
        const wrapper = mount(SettingsRow, {
            props: { label: 'Two-step sign-in', id: 'two-step' },
            slots: {
                default: (field: SettingsRowSlotProps) => h('input', field.attrs),
                'label-aside': () => h(Badge, { tone: 'neutral' }, () => 'Required'),
            },
        });
        const line = wrapper.get('[data-slot="settings-row-label-line"]');
        expect(line.classes()).toEqual(['flex', 'flex-wrap', 'items-center', 'gap-x-2', 'gap-y-1']);
        const label = line.get('label');
        const aside = line.get('[data-slot="settings-row-aside"]');
        expect(label.classes()).toContain('min-w-0');
        expect(label.element.nextElementSibling).toBe(aside.element);
        expect(aside.classes()).toEqual(['shrink-0']);
        expect(label.element.contains(aside.element)).toBe(false);
        expect(aside.text()).toBe('Required');
        const input = wrapper.get('input');
        const names = input
            .attributes('aria-labelledby')!
            .split(' ')
            .map((id) => wrapper.element.querySelector(`[id="${id}"]`)?.textContent);
        expect(names).toEqual(['Two-step sign-in']);
    });

    it('draws a hint given as a slot, which wins over the prop', () => {
        const wrapper = mount(SettingsRow, {
            props: {
                label: 'Recovery codes',
                hint: 'Not drawn.',
                error: 'Make new codes first.',
                id: 'codes',
            },
            slots: {
                default: (field: SettingsRowSlotProps) => h('input', field.attrs),
                hint: () => [
                    h(SettingsFigure, () => '3'),
                    ' of ',
                    h(SettingsFigure, () => '10'),
                    ' left.',
                ],
            },
        });
        const hint = wrapper.get('#codes-hint');
        expect(hint.text()).toBe('3 of 10 left.');
        expect(hint.findAll('[data-slot="settings-figure"]')).toHaveLength(2);
        expect(wrapper.get('input').attributes('aria-describedby')).toBe('codes-hint codes-error');
    });

    it('draws a hint slot without the prop', () => {
        const wrapper = mount(SettingsRow, {
            props: { label: 'Recovery codes', id: 'codes' },
            slots: {
                default: (field: SettingsRowSlotProps) => h('input', field.attrs),
                hint: () => 'Each code works once.',
            },
        });
        expect(wrapper.get('#codes-hint').text()).toBe('Each code works once.');
        expect(wrapper.get('input').attributes('aria-describedby')).toBe('codes-hint');
    });
});

describe('SettingsRow, a group control', () => {
    function groupRow(props: Record<string, unknown>, aside = false) {
        let seen: SettingsRowSlotProps | undefined;
        const wrapper = mount(SettingsRow, {
            props: {
                label: 'Wheel sizes',
                hint: 'The sizes the bench takes.',
                id: 'wheels',
                ...props,
            },
            slots: {
                default: (field: SettingsRowSlotProps) => {
                    seen = field;
                    return h('div', {
                        role: 'group',
                        'aria-labelledby': field.attrs['aria-labelledby'],
                        'aria-describedby': field.attrs['aria-describedby'],
                    });
                },
                ...(aside
                    ? { 'label-aside': () => h(Badge, { tone: 'neutral' }, () => 'New') }
                    : {}),
            },
        });
        return { wrapper, slot: () => seen! };
    }

    it.each([false, true])('draws the label without for, aside %s', (aside) => {
        const { wrapper, slot } = groupRow({ group: true }, aside);
        const label = wrapper.get('label');
        expect(label.attributes()).not.toHaveProperty('for');
        expect(label.attributes('id')).toBe('wheels-label');
        expect(slot().attrs).toEqual({
            id: 'wheels',
            'aria-labelledby': 'wheels-label',
            'aria-describedby': 'wheels-hint',
        });
        expect(wrapper.get('[role="group"]').attributes('aria-labelledby')).toBe('wheels-label');
    });

    it.each([false, true])("keeps for on the slot's id by default, aside %s", (aside) => {
        const { wrapper, slot } = groupRow({}, aside);
        expect(wrapper.get('label').attributes('for')).toBe(slot().attrs.id);
        expect(slot().attrs.id).toBe('wheels');
    });

    it('keeps the label working without for', async () => {
        const { wrapper } = groupRow({ group: true });
        const label = wrapper.get('label');
        await label.trigger('click');
        const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 });
        label.element.dispatchEvent(press);
        expect(press.defaultPrevented).toBe(true);
    });
});

describe('SettingsRow, a control that names itself', () => {
    function selfRow(props: Record<string, unknown>, aside = false) {
        let seen: SettingsRowSlotProps | undefined;
        const wrapper = mount(SettingsRow, {
            props: {
                label: 'Recovery codes',
                hint: 'Each code works once.',
                id: 'codes',
                align: 'end',
                ...props,
            },
            slots: {
                default: (field: SettingsRowSlotProps) => {
                    seen = field;
                    return h('button', { type: 'button', ...field.attrs }, 'Make new codes');
                },
                ...(aside
                    ? { 'label-aside': () => h(Badge, { tone: 'neutral' }, () => 'New') }
                    : {}),
            },
        });
        return { wrapper, slot: () => seen! };
    }

    it.each([false, true])('draws the label without for, aside %s', (aside) => {
        const { wrapper, slot } = selfRow({ namesItself: true }, aside);
        const label = wrapper.get('label');
        expect(label.attributes()).not.toHaveProperty('for');
        expect(label.attributes('id')).toBe('codes-label');
        expect(slot().labelId).toBe('codes-label');
        expect(slot().attrs).toEqual({ id: 'codes', 'aria-describedby': 'codes-hint' });
        expect(slot().attrs).not.toHaveProperty('aria-labelledby');
    });

    it('leaves the button its own name and keeps the hint describing it', () => {
        const { wrapper, slot } = selfRow({ namesItself: true, error: 'Try again.' });
        const button = wrapper.get('button');
        expect(button.attributes()).not.toHaveProperty('aria-labelledby');
        expect(button.text()).toBe('Make new codes');
        expect(slot().describedBy).toBe('codes-hint codes-error');
        expect(button.attributes('aria-describedby')).toBe('codes-hint codes-error');
        expect(button.attributes('aria-invalid')).toBe('true');
    });

    it.each([
        [true, 0],
        [false, 1],
    ])('presses the button from the label only without it, namesItself %s', async (on, count) => {
        let presses = 0;
        const wrapper = mount(SettingsRow, {
            props: { label: 'Recovery codes', namesItself: on },
            slots: {
                default: (field: SettingsRowSlotProps) =>
                    h('button', { ...field.attrs, onClick: () => presses++ }, 'Make new codes'),
            },
            attachTo: document.body,
        });
        await wrapper.get('label').trigger('click');
        expect(presses).toBe(count);
    });

    it.each([false, true])('wins over group, aside %s', (aside) => {
        const { wrapper, slot } = selfRow({ namesItself: true, group: true }, aside);
        expect(wrapper.get('label').attributes()).not.toHaveProperty('for');
        expect(slot().attrs).toEqual({ id: 'codes', 'aria-describedby': 'codes-hint' });
    });

    it.each([false, true])('changes nothing without it, aside %s', (aside) => {
        const { wrapper, slot } = selfRow({}, aside);
        expect(wrapper.get('label').attributes('for')).toBe('codes');
        expect(slot().attrs).toEqual({
            id: 'codes',
            'aria-labelledby': 'codes-label',
            'aria-describedby': 'codes-hint',
        });
    });
});

describe('SettingsFigure', () => {
    it('draws its class string and its children, and merges a class', () => {
        const wrapper = mount(SettingsFigure, {
            attrs: { class: 'ms-1', title: 'Codes left' },
            slots: { default: () => '3' },
        });
        expect(wrapper.element.tagName).toBe('SPAN');
        expect(wrapper.attributes('data-slot')).toBe('settings-figure');
        expect(wrapper.attributes('title')).toBe('Codes left');
        expect(wrapper.classes()).toEqual([
            'font-mono',
            'text-[11.5px]',
            'font-semibold',
            'tabular-nums',
            'text-foreground',
            'ms-1',
        ]);
        expect(wrapper.text()).toBe('3');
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

    // Fails if: `to` or `href` reaches the card, which then takes a link's hover ground and ring
    // with no title to draw the link in.
    it("keeps a link's attributes off its card and passes the others on", () => {
        const wrapper = mount(SettingsCard, {
            props: { title: 'Opening hours' },
            attrs: { to: '/hours', href: '/hours', id: 'hours', 'data-testid': 'hours-card' },
        });
        expect(wrapper.attributes('data-slot')).toBe('card');
        expect(wrapper.attributes('id')).toBe('hours');
        expect(wrapper.attributes('data-testid')).toBe('hours-card');
        expect(wrapper.attributes('to')).toBeUndefined();
        expect(wrapper.attributes('href')).toBeUndefined();
        expect(wrapper.classes()).not.toContain('relative');
        expect(wrapper.find('[data-slot="card-link"]').exists()).toBe(false);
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
          "<div data-slot="card" data-size="default" class="ring-foreground/10 bg-card text-card-foreground rounded-xl text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[&gt;img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl data-flush:gap-0 data-flush:py-0 data-[size=sm]:data-flush:gap-0 data-[size=sm]:data-flush:py-0 group/card flex flex-col gap-0 py-0 overflow-visible">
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

    describe('with an action', () => {
        const badge = () => h(Badge, { tone: 'neutral' }, () => '3 of 5 seats');
        const action = () => h('button', { type: 'button' }, 'Add member');

        it('draws the action at the end of the title line, outside the heading', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Workshop staff' },
                slots: { action },
            });
            const line = wrapper.get('[data-slot="settings-card-title-line"]');
            const heading = line.get('h2');
            const part = line.get('[data-slot="settings-card-action"]');
            expect(heading.text()).toBe('Workshop staff');
            expect(heading.find('button').exists()).toBe(false);
            expect(heading.element.nextElementSibling).toBe(part.element);
            expect(line.element.lastElementChild).toBe(part.element);
            expect(part.get('button').text()).toBe('Add member');
            expect(line.classes()).toEqual(TITLE_LINE_ACTION);
            expect(heading.classes()).toEqual(TITLE_BESIDE);
            expect(heading.attributes('data-slot')).toBe('settings-card-title');
            expect(part.classes()).toEqual(ACTION_PART);
        });

        it('draws the action after the badge', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Workshop staff' },
                slots: { badge, action },
            });
            const line = wrapper.get('[data-slot="settings-card-title-line"]');
            const heading = line.get('h2');
            const span = line.get('[data-slot="settings-card-badge"]');
            const part = line.get('[data-slot="settings-card-action"]');
            expect(heading.text()).toBe('Workshop staff');
            expect(heading.element.nextElementSibling).toBe(span.element);
            expect(span.element.nextElementSibling).toBe(part.element);
            expect(line.classes()).toEqual(TITLE_LINE_ACTION);
            expect(span.classes()).toEqual(['shrink-0']);
        });

        it('keeps the description under the line, at full width', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Workshop staff', description: 'Everyone who can book jobs.' },
                slots: { badge, action },
            });
            const line = wrapper.get('[data-slot="settings-card-title-line"]');
            expect(line.element.nextElementSibling?.tagName).toBe('P');
            expect(line.element.nextElementSibling?.textContent).toBe(
                'Everyone who can book jobs.',
            );
            expect(line.find('p').exists()).toBe(false);
        });

        it('puts the flowing title and its badge first in the inline layout', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Reminders for repair jobs', badgeLayout: 'inline' },
                slots: { badge, action },
            });
            const line = wrapper.get('[data-slot="settings-card-title-line"]');
            expect(line.classes()).toEqual(TITLE_LINE_ACTION);
            const [flow, part] = [...line.element.children];
            expect(part?.getAttribute('data-slot')).toBe('settings-card-action');
            expect([...(flow?.classList ?? [])]).toEqual(['min-w-0', 'flex-[1_1_12ch]']);
            const heading = line.get('h2');
            expect(heading.element.parentElement).toBe(flow);
            expect(heading.text()).toBe('Reminders for repair jobs');
            expect(heading.classes()).toEqual([
                'inline',
                'text-[15px]',
                'font-semibold',
                '[overflow-wrap:anywhere]',
            ]);
            const span = line.get('[data-slot="settings-card-badge"]');
            expect(span.element.parentElement).toBe(flow);
            expect(span.classes()).toEqual(['ms-2', 'align-[2px]']);
            expect(part?.className).toBe(ACTION_PART.join(' '));
        });

        it('draws the inline layout with an action and no badge as the beside one', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Reminders for repair jobs', badgeLayout: 'inline' },
                slots: { action },
            });
            const line = wrapper.get('[data-slot="settings-card-title-line"]');
            expect(line.classes()).toEqual(TITLE_LINE_ACTION);
            const [heading, part] = [...line.element.children];
            expect(heading?.tagName).toBe('H2');
            expect([...(heading?.classList ?? [])]).toEqual(TITLE_BESIDE);
            expect(part?.getAttribute('data-slot')).toBe('settings-card-action');
            expect(part?.className).toBe(ACTION_PART.join(' '));
            expect(line.element.children).toHaveLength(2);
            expect(line.find('[data-slot="settings-card-badge"]').exists()).toBe(false);
        });

        it('keeps the heading level', () => {
            const wrapper = mount(SettingsCard, {
                props: { title: 'Workshop staff', titleAs: 'h3' },
                slots: { action },
            });
            expect(wrapper.find('h2').exists()).toBe(false);
            expect(wrapper.get('[data-slot="settings-card-title-line"] h3').text()).toBe(
                'Workshop staff',
            );
        });

        it("draws today's markup for an action slot that renders nothing", () => {
            const props = { title: 'Opening hours', description: 'Shown on receipts.' };
            const plain = mount(SettingsCard, { props }).html();
            const empty = mount(SettingsCard, {
                props,
                slots: { action: () => [createCommentVNode('v-if', true)] },
            }).html();
            expect(empty).toBe(plain);
            expect(empty).not.toContain('settings-card-action');

            const withBadge = mount(SettingsCard, { props, slots: { badge } }).html();
            const withBadgeEmpty = mount(SettingsCard, {
                props,
                slots: { badge, action: () => [createCommentVNode('v-if', true)] },
            }).html();
            expect(withBadgeEmpty).toBe(withBadge);
        });
    });
});

const TITLE_LINE_ACTION = [
    'flex',
    'flex-wrap',
    'items-center',
    'gap-x-2',
    'gap-y-1',
    'px-[18px]',
    'pt-3.5',
    '@container/settings-card-title',
];
const TITLE_BESIDE = ['min-w-0', 'text-[15px]', 'font-semibold', '[overflow-wrap:anywhere]'];
const ACTION_PART = [
    'flex',
    'flex-none',
    'items-center',
    'gap-1.5',
    'ms-auto',
    '@max-2xs/settings-card-title:ms-0',
    '@max-2xs/settings-card-title:basis-full',
];

const ROWS_LIST = ['list-none', 'm-0', 'p-0', '[&:first-child>li:first-child]:border-t-0'];
const TRAY_LIST = ['list-none', 'mx-[18px]', '-mt-1', 'mb-3.5', 'rounded-lg', 'bg-muted/40', 'p-1'];
const ROWS_ITEM = [
    'border-border',
    'flex',
    'flex-wrap',
    'items-center',
    'gap-x-3',
    'gap-y-2',
    'border-t',
    'px-[18px]',
    'py-2.5',
    'sm:flex-nowrap',
];
const TRAY_ITEM = [
    'flex',
    'flex-wrap',
    'items-center',
    'gap-x-2.5',
    'gap-y-1.5',
    'px-2',
    'py-1.5',
    'sm:flex-nowrap',
];
const ACTIONS = ['flex', 'shrink-0', 'items-center', 'gap-1.5', 'max-sm:basis-full'];

function list(variant: 'rows' | 'tray' | undefined, items: () => unknown) {
    return mount(SettingsList, {
        props: variant ? { variant } : {},
        attrs: { 'aria-label': 'Your passkeys', class: 'text-sm' },
        slots: { default: items },
    });
}

describe('SettingsList', () => {
    it('draws a named list of rows by default', () => {
        const wrapper = list(undefined, () => h(SettingsListItem, { title: 'Workshop laptop' }));
        expect(wrapper.element.tagName).toBe('UL');
        expect(wrapper.attributes('data-slot')).toBe('settings-list');
        expect(wrapper.attributes('data-variant')).toBe('rows');
        expect(wrapper.attributes('role')).toBe('list');
        expect(wrapper.attributes('aria-label')).toBe('Your passkeys');
        expect(wrapper.classes()).toEqual([...ROWS_LIST, 'text-sm']);
        const item = wrapper.get('li');
        expect(item.attributes('data-slot')).toBe('settings-list-item');
        expect(item.classes()).toEqual(ROWS_ITEM);
    });

    it('draws a tray and tells its items', () => {
        const wrapper = list('tray', () =>
            h(SettingsListItem, { title: 'Workshop laptop' }, { icon: () => h('svg') }),
        );
        expect(wrapper.attributes('data-variant')).toBe('tray');
        expect(wrapper.attributes('role')).toBe('list');
        expect(wrapper.classes()).toEqual([...TRAY_LIST, 'text-sm']);
        expect(wrapper.get('li').classes()).toEqual(TRAY_ITEM);
        expect(wrapper.get('[data-slot="settings-list-item-icon"]').classes()).toEqual([
            'grid',
            'shrink-0',
            'place-items-center',
            'text-muted-foreground',
            '[&_svg]:size-4',
        ]);
    });
});

// The rule above a list's first item is taken off by one variant on the list,
// `[&:first-child>li:first-child]:border-t-0`, which the browser reads as
// `ul:first-child > li:first-child`. jsdom draws no CSS, so these hold the class and the DOM
// positions the selector depends on.
describe("SettingsList's first-item rule", () => {
    const RULE_OFF = '[&:first-child>li:first-child]:border-t-0';
    const items = () => [
        h(SettingsListItem, { title: 'Workshop laptop' }),
        h(SettingsListItem, { title: 'Front desk tablet' }),
    ];
    const listOf = () => h(SettingsList, { 'aria-label': 'Your passkeys' }, items);
    const card = (body: () => unknown) =>
        mount(SettingsCard, { props: { title: 'Passkeys' }, slots: { default: body } });

    it("draws no rule above the first item of a list that is the card body's first child", () => {
        const wrapper = card(() => [listOf()]);
        const list = wrapper.get('[data-slot="settings-list"]').element;
        expect(list.classList).toContain(RULE_OFF);
        expect(list.matches(':first-child')).toBe(true);
        expect(list.parentElement!.querySelector(':scope > ul:first-child > li:first-child')).toBe(
            list.firstElementChild,
        );
    });

    it('keeps the rule above the first item of a list after a settings row', () => {
        const wrapper = card(() => [
            h(SettingsRow, { label: 'Allow passkeys' }, { default: () => h('input') }),
            listOf(),
        ]);
        const list = wrapper.get('[data-slot="settings-list"]').element;
        expect(list.classList).toContain(RULE_OFF);
        expect(list.matches(':first-child')).toBe(false);
        expect(list.parentElement!.querySelector(':scope > ul:first-child > li:first-child')).toBe(
            null,
        );
        expect(list.firstElementChild!.classList).toContain('border-t');
    });
});

describe('SettingsListItem', () => {
    it('draws rows outside a list', () => {
        const wrapper = mount(SettingsListItem, { props: { title: 'Workshop laptop' } });
        expect(wrapper.element.tagName).toBe('LI');
        expect(wrapper.classes()).toEqual(ROWS_ITEM);
    });

    it('draws its title and meta from props', () => {
        const wrapper = mount(SettingsListItem, {
            props: { title: 'Workshop laptop', meta: 'Added 12 March' },
        });
        const title = wrapper.get('[data-slot="settings-list-item-title"]');
        const meta = wrapper.get('[data-slot="settings-list-item-meta"]');
        expect(title.text()).toBe('Workshop laptop');
        expect(title.classes()).toEqual([
            'text-[13.5px]',
            'leading-[1.35]',
            'font-medium',
            '[overflow-wrap:anywhere]',
        ]);
        expect(meta.text()).toBe('Added 12 March');
        expect(meta.classes()).toEqual(['mt-px', 'text-xs', 'text-muted-foreground']);
        expect(title.element.parentElement?.className).toBe('min-w-0 flex-1');
    });

    it('takes the title and the meta from slots, which win', () => {
        const wrapper = mount(SettingsListItem, {
            props: { title: 'Not drawn', meta: 'Not drawn either' },
            slots: { title: () => h('b', 'Front desk tablet'), meta: () => 'Never used' },
        });
        expect(wrapper.get('[data-slot="settings-list-item-title"]').html()).toContain(
            '<b>Front desk tablet</b>',
        );
        expect(wrapper.get('[data-slot="settings-list-item-meta"]').text()).toBe('Never used');
    });

    it('draws no meta, icon, actions or menu that is not given', () => {
        const wrapper = mount(SettingsListItem, { props: { title: 'Workshop laptop' } });
        for (const part of ['meta', 'icon', 'actions', 'menu']) {
            expect(wrapper.find(`[data-slot="settings-list-item-${part}"]`).exists()).toBe(false);
        }
    });

    it('puts icon, text, actions and menu in that order', () => {
        const wrapper = mount(SettingsListItem, {
            props: { title: 'Front desk tablet' },
            slots: {
                icon: () => h('svg'),
                actions: () => h('button', 'Remove'),
                menu: () => h('button', { 'aria-label': 'More for Front desk tablet' }),
            },
        });
        const parts = [...wrapper.element.children].map(
            (child) => child.getAttribute('data-slot') ?? child.className,
        );
        expect(parts).toEqual([
            'settings-list-item-icon',
            'min-w-0 flex-1',
            'settings-list-item-actions',
            'settings-list-item-menu',
        ]);
        const icon = wrapper.get('[data-slot="settings-list-item-icon"]');
        expect(icon.attributes('aria-hidden')).toBe('true');
        expect(icon.classes()).toEqual([
            'grid',
            'size-8',
            'shrink-0',
            'place-items-center',
            'rounded-lg',
            'bg-muted',
            'text-muted-foreground',
            '[&_svg]:size-4',
        ]);
        expect(wrapper.get('[data-slot="settings-list-item-actions"]').classes()).toEqual([
            ...ACTIONS,
            'max-sm:ps-11',
            'max-sm:order-last',
        ]);
        expect(wrapper.get('[data-slot="settings-list-item-menu"]').classes()).toEqual([
            'shrink-0',
        ]);
    });

    it('indents the actions to the text', () => {
        const actions = { actions: () => h('button', 'Remove') };
        const bare = mount(SettingsListItem, {
            props: { title: 'Workshop laptop' },
            slots: actions,
        });
        expect(bare.get('[data-slot="settings-list-item-actions"]').classes()).toEqual(ACTIONS);
        const tray = list('tray', () =>
            h(SettingsListItem, { title: 'Workshop laptop' }, { icon: () => h('svg'), ...actions }),
        );
        expect(tray.get('[data-slot="settings-list-item-actions"]').classes()).toEqual([
            ...ACTIONS,
            'max-sm:ps-[26px]',
        ]);
    });

    it('has no tab stop and no listener of its own', () => {
        const wrapper = list('rows', () =>
            h(
                SettingsListItem,
                { title: 'Workshop laptop', meta: 'Added 12 March' },
                { icon: () => h('svg'), actions: () => 'x', menu: () => 'y' },
            ),
        );
        expect(wrapper.find('[tabindex]').exists()).toBe(false);
        expect(wrapper.html()).not.toMatch(/\son[a-z]+=/);
    });
});

describe('SettingsBlock', () => {
    it('draws its class string and its children', () => {
        const wrapper = mount(SettingsBlock, {
            attrs: { class: 'text-xs' },
            slots: { default: () => h('p', 'Making new codes ends the old ones.') },
        });
        expect(wrapper.element.tagName).toBe('DIV');
        expect(wrapper.attributes('data-slot')).toBe('settings-block');
        expect(wrapper.classes()).toEqual([
            'border-border',
            'border-t',
            'px-[18px]',
            'py-3.5',
            'first:border-t-0',
            'text-xs',
        ]);
        expect(wrapper.text()).toBe('Making new codes ends the old ones.');
    });
});
