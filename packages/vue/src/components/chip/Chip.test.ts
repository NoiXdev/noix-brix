import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import Chip from './Chip.vue';
import { stateToneClasses, type StateTone } from '../badge';
import { provideUiLabels } from '../../labels';

const TONES: StateTone[] = ['neutral', 'info', 'success', 'warning', 'danger'];
const mounted: VueWrapper[] = [];
const mountChip = (...args: Parameters<typeof mount>) => {
    const wrapper = mount(...args);
    mounted.push(wrapper);
    return wrapper;
};
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

describe('Chip', () => {
    it('draws a static chip in each of the five tones', () => {
        for (const tone of TONES) {
            const root = mount(Chip, { props: { label: 'Open', tone } }).get('[data-slot="chip"]');
            expect(root.element.tagName).toBe('SPAN');
            expect(root.attributes('data-kind')).toBe('static');
            expect(root.attributes('data-tone')).toBe(tone);
            expect(root.classes()).toContain('border-transparent');
            for (const cls of stateToneClasses[tone].split(' '))
                expect(root.classes()).toContain(cls);
        }
    });

    it('defaults to the neutral tone', () => {
        const root = mount(Chip, { props: { label: 'Open' } }).get('[data-slot="chip"]');
        expect(root.attributes('data-tone')).toBe('neutral');
        expect(root.classes()).toContain('bg-muted');
    });

    it('draws an icon and a count', () => {
        const wrapper = mount(Chip, {
            props: { label: 'Open', count: 12 },
            slots: { icon: '<svg data-testid="glyph" />' },
        });
        expect(wrapper.get('[data-slot="chip-icon"]').find('[data-testid="glyph"]').exists()).toBe(
            true,
        );
        const count = wrapper.get('[data-slot="chip-count"]');
        expect(count.text()).toBe('12');
        expect(count.classes()).toContain('tabular-nums');
        expect(wrapper.get('[data-slot="chip-label"]').text()).toBe('Open');
    });

    it('names the remove button from the label', () => {
        const wrapper = mount(Chip, { props: { label: 'road bike', kind: 'removable' } });
        const button = wrapper.get('[data-slot="chip-remove"]');
        expect(button.element.tagName).toBe('BUTTON');
        expect(button.attributes('type')).toBe('button');
        expect(button.attributes('aria-label')).toBe('Remove road bike');
    });

    it('takes the remove wording from the label contract', () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ chipRemove: '{label} entfernen' });
                return () => h(Chip, { label: 'Rennrad', kind: 'removable' });
            },
        });
        const wrapper = mount(Host);
        expect(wrapper.get('[data-slot="chip-remove"]').attributes('aria-label')).toBe(
            'Rennrad entfernen',
        );
    });

    it('takes a whole remove name when given', () => {
        const wrapper = mount(Chip, {
            props: { label: 'tubeless', kind: 'removable', removeLabel: 'Remove tag tubeless' },
        });
        expect(wrapper.get('[data-slot="chip-remove"]').attributes('aria-label')).toBe(
            'Remove tag tubeless',
        );
    });

    it('asks to be removed on a press, on Delete and on Backspace', async () => {
        const wrapper = mount(Chip, { props: { label: 'road bike', kind: 'removable' } });
        const button = wrapper.get('[data-slot="chip-remove"]');
        await button.trigger('click');
        await button.trigger('keydown', { key: 'Delete' });
        await button.trigger('keydown', { key: 'Backspace' });
        await button.trigger('keydown', { key: 'a' });
        expect(wrapper.emitted('remove')).toHaveLength(3);
        expect(wrapper.find('[data-slot="chip"]').exists()).toBe(true);
    });

    it('does nothing when disabled', async () => {
        const wrapper = mount(Chip, {
            props: { label: 'road bike', kind: 'removable', disabled: true },
        });
        const button = wrapper.get('[data-slot="chip-remove"]');
        expect((button.element as HTMLButtonElement).disabled).toBe(true);
        await button.trigger('click');
        await button.trigger('keydown', { key: 'Delete' });
        expect(wrapper.emitted('remove')).toBeUndefined();
        const root = wrapper.get('[data-slot="chip"]');
        expect(root.classes()).toContain('opacity-50');
        expect(root.attributes('data-disabled')).toBeDefined();
    });

    it('hands focus on when it is removed while focused', async () => {
        const Host = defineComponent({
            setup() {
                const items = ref(['a', 'b', 'c']);
                return () =>
                    h(
                        'div',
                        items.value.map((label) =>
                            h(Chip, {
                                key: label,
                                label,
                                kind: 'removable',
                                onRemove: () =>
                                    (items.value = items.value.filter((i) => i !== label)),
                            }),
                        ),
                    );
            },
        });
        const wrapper = mountChip(Host, { attachTo: document.body });
        const removeOf = (label: string) =>
            wrapper.get(`[aria-label="Remove ${label}"]`).element as HTMLElement;
        removeOf('b').focus();
        expect(document.activeElement).toBe(removeOf('b'));
        await wrapper.get('[aria-label="Remove b"]').trigger('click');
        expect(document.activeElement).toBe(removeOf('c'));
        // The last one, focused: the previous one takes it.
        removeOf('c').focus();
        await wrapper.get('[aria-label="Remove c"]').trigger('click');
        expect(document.activeElement).toBe(removeOf('a'));
    });

    it('moves no focus when the chip that goes did not hold it', async () => {
        const Host = defineComponent({
            setup() {
                const items = ref(['a', 'b']);
                return () => [
                    h('input', { id: 'outside' }),
                    h(
                        'div',
                        items.value.map((label) =>
                            h(Chip, {
                                key: label,
                                label,
                                kind: 'removable',
                                onRemove: () =>
                                    (items.value = items.value.filter((i) => i !== label)),
                            }),
                        ),
                    ),
                ];
            },
        });
        const wrapper = mountChip(Host, { attachTo: document.body });
        const outside = wrapper.get('#outside').element as HTMLElement;
        outside.focus();
        await wrapper.get('[aria-label="Remove a"]').trigger('click');
        expect(document.activeElement).toBe(outside);
    });

    it('draws a locked chip with a lock and no remove button', () => {
        const wrapper = mount(Chip, {
            props: { label: 'warranty', kind: 'removable', locked: true },
        });
        expect(wrapper.find('[data-slot="chip-remove"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="chip-lock"]').exists()).toBe(true);
        expect(wrapper.get('[data-slot="chip"]').classes()).not.toContain('opacity-50');
    });

    it('says why a chip is locked', () => {
        const wrapper = mount(Chip, {
            props: { label: 'warranty', locked: true, lockedReason: 'Added automatically' },
        });
        const reason = wrapper.get('[data-slot="chip-locked-reason"]');
        expect(reason.text()).toBe('Locked: Added automatically');
        expect(reason.classes()).toContain('sr-only');
        const bare = mount(Chip, { props: { label: 'warranty', locked: true } });
        expect(bare.get('[data-slot="chip-locked-reason"]').text()).toBe('Locked');
    });

    it('is a pressed toggle with aria-pressed', () => {
        const wrapper = mount(Chip, { props: { label: 'Repairs', kind: 'toggle', pressed: true } });
        const root = wrapper.get('[data-slot="chip"]');
        expect(root.element.tagName).toBe('BUTTON');
        expect(root.attributes('type')).toBe('button');
        expect(root.attributes('aria-pressed')).toBe('true');
        for (const cls of [
            'border-primary',
            'bg-primary',
            'font-semibold',
            'text-primary-foreground',
        ])
            expect(root.classes()).toContain(cls);
        expect(root.classes()).not.toContain('border-border');
        const rest = mount(Chip, { props: { label: 'Repairs', kind: 'toggle' } }).get(
            '[data-slot="chip"]',
        );
        expect(rest.attributes('aria-pressed')).toBe('false');
        expect(rest.classes()).toContain('border-border');
    });

    it('asks for the other pressed value, controlled', async () => {
        const asked: boolean[] = [];
        const wrapper = mount(Chip, {
            props: {
                label: 'Repairs',
                kind: 'toggle',
                pressed: false,
                'onUpdate:pressed': (value: boolean) => asked.push(value),
            },
        });
        await wrapper.get('[data-slot="chip"]').trigger('click');
        expect(asked).toEqual([true]);
        // The parent refused: still as given.
        expect(wrapper.get('[data-slot="chip"]').attributes('aria-pressed')).toBe('false');
        await wrapper.setProps({ pressed: true });
        await wrapper.get('[data-slot="chip"]').trigger('click');
        expect(asked).toEqual([true, false]);
    });

    it('asks for the other pressed value, uncontrolled', async () => {
        const wrapper = mount(Chip, { props: { label: 'Repairs', kind: 'toggle' } });
        const root = () => wrapper.get('[data-slot="chip"]');
        await root().trigger('click');
        expect(root().attributes('aria-pressed')).toBe('true');
        await root().trigger('click');
        expect(root().attributes('aria-pressed')).toBe('false');
    });

    it('shows a v-model set back to undefined as not pressed', async () => {
        const pressed = ref<boolean | undefined>(undefined);
        const Host = defineComponent({
            setup: () => () =>
                h(Chip, {
                    label: 'Repairs',
                    kind: 'toggle',
                    pressed: pressed.value,
                    'onUpdate:pressed': (value: boolean) => (pressed.value = value),
                }),
        });
        const wrapper = mountChip(Host);
        const root = () => wrapper.get('[data-slot="chip"]');
        await root().trigger('click');
        expect(root().attributes('aria-pressed')).toBe('true');
        pressed.value = undefined;
        await nextTick();
        expect(root().attributes('aria-pressed')).toBe('false');
        expect(root().classes()).not.toContain('bg-primary');
    });

    it('hands focus past a disabled neighbour to a toggle chip', async () => {
        const items = ref(['a', 'b']);
        const Host = defineComponent({
            setup: () => () =>
                h('div', [
                    ...items.value.map((label) =>
                        h(Chip, {
                            key: label,
                            label,
                            kind: 'removable',
                            disabled: label === 'b',
                            onRemove: () => (items.value = items.value.filter((i) => i !== label)),
                        }),
                    ),
                    h(Chip, { key: 'toggle', label: 'Repairs', kind: 'toggle' }),
                ]),
        });
        const wrapper = mountChip(Host, { attachTo: document.body });
        const remove = wrapper.get('[aria-label="Remove a"]');
        (remove.element as HTMLElement).focus();
        await remove.trigger('click');
        expect(document.activeElement).toBe(wrapper.get('[data-kind="toggle"]').element);
    });

    it('hands focus to nothing when every neighbour is disabled', async () => {
        const items = ref(['a', 'b']);
        const Host = defineComponent({
            setup: () => () =>
                h('div', [
                    ...items.value.map((label) =>
                        h(Chip, {
                            key: label,
                            label,
                            kind: 'removable',
                            disabled: label === 'b',
                            onRemove: () => (items.value = items.value.filter((i) => i !== label)),
                        }),
                    ),
                    h(Chip, { key: 'toggle', label: 'Repairs', kind: 'toggle', disabled: true }),
                ]),
        });
        const wrapper = mountChip(Host, { attachTo: document.body });
        const remove = wrapper.get('[aria-label="Remove a"]');
        (remove.element as HTMLElement).focus();
        await remove.trigger('click');
        expect(document.activeElement).toBe(document.body);
    });

    it('does not toggle when disabled', async () => {
        const wrapper = mount(Chip, {
            props: { label: 'Returns', kind: 'toggle', disabled: true },
        });
        const root = wrapper.get('[data-slot="chip"]');
        expect((root.element as HTMLButtonElement).disabled).toBe(true);
        await root.trigger('click');
        expect(wrapper.emitted('update:pressed')).toBeUndefined();
    });

    it('keeps the focus ring and its gap on a pressed toggle', () => {
        for (const pressed of [false, true]) {
            const root = mount(Chip, { props: { label: 'x', kind: 'toggle', pressed } }).get(
                '[data-slot="chip"]',
            );
            for (const cls of [
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ])
                expect(root.classes()).toContain(cls);
        }
    });

    it('ignores the tone on a toggle', () => {
        const root = mount(Chip, { props: { label: 'x', kind: 'toggle', tone: 'danger' } }).get(
            '[data-slot="chip"]',
        );
        expect(root.attributes('data-tone')).toBeUndefined();
        expect(root.classes()).not.toContain('bg-destructive/10');
    });

    it('merges a consumer class', () => {
        const root = mount(Chip, { props: { label: 'x' }, attrs: { class: 'max-w-24 px-4' } }).get(
            '[data-slot="chip"]',
        );
        expect(root.classes()).toContain('max-w-24');
        expect(root.classes()).toContain('px-4');
        expect(root.classes()).not.toContain('max-w-full');
        expect(root.classes()).not.toContain('px-2.5');
    });

    it('keeps a busy chip at full strength, with a spinner in its focused remove button', async () => {
        const removes: number[] = [];
        const wrapper = mountChip(Chip, {
            props: {
                label: 'rush',
                kind: 'removable',
                busy: true,
                onRemove: () => removes.push(1),
            },
            attachTo: document.body,
        });
        const button = wrapper.get<HTMLButtonElement>('[data-slot="chip-remove"]');
        button.element.focus();
        expect(button.attributes('aria-disabled')).toBe('true');
        expect(button.element.disabled).toBe(false);
        const spinner = button.get('[data-slot="spinner"]');
        expect(spinner.classes()).toContain('size-[11px]');
        expect(spinner.classes()).not.toContain('size-3.5');
        expect(button.findAll('svg')).toHaveLength(1);
        await button.trigger('click');
        await button.trigger('keydown', { key: 'Delete' });
        expect(removes).toEqual([]);
        expect(wrapper.get('[data-slot="chip"]').attributes('data-disabled')).toBeUndefined();
        expect(wrapper.get('[data-slot="chip"]').classes()).not.toContain('opacity-50');
        expect(document.activeElement).toBe(button.element);
    });

    it('draws a chip that is not busy as it always has', () => {
        const a = mountChip(Chip, { props: { label: 'rush', kind: 'removable' } }).html();
        const b = mountChip(Chip, {
            props: { label: 'rush', kind: 'removable', busy: false },
        }).html();
        expect(b).toBe(a);
    });
});

describe('Chip types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const props: Partial<InstanceType<typeof Chip>['$props']> = {
            // @ts-expect-error — the chip writes its own `type`: `button` on a toggle, none on a tag
            type: 'submit',
        };
        expect(props).toBeTruthy();
    });
});

describe('Chip link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button or span its attributes land on', () => {
        const written: Partial<InstanceType<typeof Chip>['$props']>[] = [
            // @ts-expect-error — they land on a toggle's button or a tag's span, never on a link
            { href: '/parts' },
            // @ts-expect-error — they land on a toggle's button or a tag's span, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
