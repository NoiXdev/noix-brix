import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import Chip from './Chip.vue';
import ChipGroup from './ChipGroup.vue';

afterEach(() => {
    document.body.innerHTML = '';
});

const group = (): HTMLElement => document.querySelector('[data-slot="chip-group"]')!;

describe('ChipGroup', () => {
    it('draws a named group in the chip row', () => {
        mount(ChipGroup, {
            props: { label: 'Job type' },
            slots: { default: () => h(Chip, { label: 'Repairs' }) },
            attachTo: document.body,
        });
        expect(group().getAttribute('role')).toBe('group');
        expect(group().getAttribute('aria-label')).toBe('Job type');
        expect(group().className.split(/\s+/)).toEqual(
            expect.arrayContaining(['flex', 'flex-wrap', 'items-center', 'gap-2']),
        );
        expect(group().querySelector('[data-slot="chip"]')).not.toBeNull();
    });

    it("writes no aria-label for a blank label, and keeps a consumer's aria-labelledby", () => {
        mount(ChipGroup, {
            props: { label: '  ' },
            attrs: { 'aria-labelledby': 'job-type-heading' },
            attachTo: document.body,
        });
        expect(group().hasAttribute('aria-label')).toBe(false);
        expect(group().getAttribute('aria-labelledby')).toBe('job-type-heading');
    });

    it("lets a consumer's aria-label win over label", () => {
        mount(ChipGroup, {
            props: { label: 'Job type' },
            attrs: { 'aria-label': 'Kind of job' },
            attachTo: document.body,
        });
        expect(group().getAttribute('aria-label')).toBe('Kind of job');
    });

    it('merges a class over its own', () => {
        mount(ChipGroup, { props: { class: 'gap-1' }, attachTo: document.body });
        const classes = group().className.split(/\s+/);
        expect(classes).toContain('gap-1');
        expect(classes).not.toContain('gap-2');
    });

    it('hands focus to the neighbour when a chip inside it is removed', async () => {
        const Host = defineComponent({
            setup() {
                const parts = ref(['Tyres', 'Brakes', 'Chain']);
                return () =>
                    h(ChipGroup, { label: 'Parts' }, () =>
                        parts.value.map((label) =>
                            h(Chip, {
                                key: label,
                                label,
                                kind: 'removable',
                                onRemove: () =>
                                    (parts.value = parts.value.filter((p) => p !== label)),
                            }),
                        ),
                    );
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        const removeOf = (label: string) =>
            document.querySelector<HTMLElement>(`[aria-label="Remove ${label}"]`)!;
        removeOf('Brakes').focus();
        await wrapper.get('[aria-label="Remove Brakes"]').trigger('click');
        expect(document.activeElement).toBe(removeOf('Chain'));
    });

    it("leaves a toggle chip's pressed state with its owner", async () => {
        const Host = defineComponent({
            setup() {
                const pressed = ref(false);
                return () =>
                    h(ChipGroup, { label: 'Job type' }, () =>
                        h(Chip, {
                            label: 'Repairs',
                            kind: 'toggle',
                            pressed: pressed.value,
                            'onUpdate:pressed': (next: boolean) => (pressed.value = next),
                        }),
                    );
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        const toggle = wrapper.get('button');
        expect(toggle.attributes('aria-pressed')).toBe('false');
        await toggle.trigger('click');
        expect(toggle.attributes('aria-pressed')).toBe('true');
    });
});
