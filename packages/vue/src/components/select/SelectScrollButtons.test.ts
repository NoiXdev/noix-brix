import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import Select from './Select.vue';
import SelectContent from './SelectContent.vue';
import SelectItem from './SelectItem.vue';
import SelectScrollDownButton from './SelectScrollDownButton.vue';
import SelectScrollUpButton from './SelectScrollUpButton.vue';

// The scroll buttons only render once the list overflows, and an overflow needs layout,
// which jsdom does not have. reka's own button is replaced by a pass-through so the glyph
// each one draws can be checked on its own.
vi.mock('reka-ui', async (importOriginal) => ({
    ...(await importOriginal<typeof import('reka-ui')>()),
    SelectScrollDownButton: { template: '<div><slot /></div>' },
    SelectScrollUpButton: { template: '<div><slot /></div>' },
}));

describe.each([
    ['SelectScrollDownButton', SelectScrollDownButton],
    ['SelectScrollUpButton', SelectScrollUpButton],
])('%s', (_name, Button) => {
    it('draws the package chevron by default', async () => {
        const wrapper = mount(Button);
        expect(wrapper.findAll('svg')).toHaveLength(1);
        expect(wrapper.find('svg path').exists()).toBe(true);
    });

    it('lets a consumer replace the glyph it draws', async () => {
        const wrapper = mount(Button, { slots: { icon: '<svg data-testid="mine" />' } });
        expect(wrapper.find('[data-testid="mine"]').exists()).toBe(true);
        expect(wrapper.findAll('svg')).toHaveLength(1);
        expect(wrapper.find('svg path').exists()).toBe(false);
    });
});

describe('the two chevrons', () => {
    it('point opposite ways', async () => {
        const down = mount(SelectScrollDownButton).get('path').attributes('d');
        const up = mount(SelectScrollUpButton).get('path').attributes('d');
        expect(down).not.toBe(up);
    });
});

// The buttons are only ever mounted by `SelectContent`, so that is where the slots have to be
// reachable. Mounting the bare button above proves the button; this proves the way in.
describe('SelectContent scroll glyphs', () => {
    const open = async (content: string) => {
        const wrapper = mount(
            {
                components: { Select, SelectContent, SelectItem },
                template: `<Select open><SelectContent>${content}<SelectItem value="a">A</SelectItem></SelectContent></Select>`,
            },
            { attachTo: document.body },
        );
        await wrapper.vm.$nextTick();
        return wrapper;
    };
    const button = (which: 'up' | 'down') =>
        document.body.querySelector(`[data-slot="select-scroll-${which}-button"]`)!;

    it('draws one package chevron on each button by default', async () => {
        const wrapper = await open('');
        for (const which of ['up', 'down'] as const) {
            expect(button(which).querySelectorAll('svg')).toHaveLength(1);
            expect(button(which).querySelector('svg path')).not.toBeNull();
        }
        wrapper.unmount();
    });

    it('replaces each chevron with the caller glyph, and only that one', async () => {
        const wrapper = await open(
            `<template #scroll-up-icon><svg data-testid="mine-up" /></template>
             <template #scroll-down-icon><svg data-testid="mine-down" /></template>`,
        );
        for (const which of ['up', 'down'] as const) {
            expect(button(which).querySelector(`[data-testid="mine-${which}"]`)).not.toBeNull();
            expect(button(which).querySelectorAll('svg')).toHaveLength(1);
            expect(button(which).querySelector('svg path')).toBeNull();
        }
        wrapper.unmount();
    });

    it('replaces one chevron and leaves the other alone', async () => {
        const wrapper = await open(
            `<template #scroll-up-icon><svg data-testid="mine-up" /></template>`,
        );
        expect(button('up').querySelector('[data-testid="mine-up"]')).not.toBeNull();
        expect(button('down').querySelector('svg path')).not.toBeNull();
        wrapper.unmount();
    });
});
