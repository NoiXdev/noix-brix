import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Keycap from './Keycap.vue';

const separators = (wrapper: VueWrapper) => wrapper.findAll('[data-slot="keycap-separator"]');

describe('Keycap', () => {
    it('draws one <kbd> per key, in the order given, each carrying its own name', () => {
        const wrapper = mount(Keycap, { props: { keys: ['Ctrl', 'Shift', 'K'] } });
        const caps = wrapper.findAll('kbd');
        expect(caps.map((cap) => cap.text())).toEqual(['Ctrl', 'Shift', 'K']);
    });

    it('puts a separator between keys and none after the last', () => {
        const wrapper = mount(Keycap, { props: { keys: ['Ctrl', 'Shift', 'K'] } });
        expect(separators(wrapper)).toHaveLength(2);
        // Between, not trailing: the last child of the row is a key, and so is the first.
        const children = Array.from(wrapper.element.children as HTMLCollection).map(
            (child) => child.tagName,
        );
        expect(children).toEqual(['KBD', 'SPAN', 'KBD', 'SPAN', 'KBD']);
    });

    it('draws no separator for a single key', () => {
        const wrapper = mount(Keycap, { props: { keys: ['Esc'] } });
        expect(wrapper.findAll('kbd')).toHaveLength(1);
        expect(separators(wrapper)).toHaveLength(0);
    });

    it('draws nothing for an empty list', () => {
        const wrapper = mount(Keycap, { props: { keys: [] } });
        expect(wrapper.findAll('kbd')).toHaveLength(0);
        expect(separators(wrapper)).toHaveLength(0);
    });

    it('keeps a repeated key name as two caps', () => {
        const wrapper = mount(Keycap, { props: { keys: ['Tab', 'Tab'] } });
        expect(wrapper.findAll('kbd')).toHaveLength(2);
    });

    it('merges a caller class onto the row and passes attributes through', () => {
        const wrapper = mount(Keycap, {
            props: { keys: ['K'], class: 'ml-auto' },
            attrs: { 'data-testid': 'hint' },
        });
        expect(wrapper.classes()).toContain('ml-auto');
        expect(wrapper.attributes('data-testid')).toBe('hint');
    });

    it('colours the key face from role tokens and the separator from the surrounding ink', () => {
        const wrapper = mount(Keycap, { props: { keys: ['Ctrl', 'K'] } });
        const fixed = /\b(?:bg|text|border)-(?:gray|slate|zinc|neutral|white|black)\b/;
        const face = wrapper.find('kbd').classes().join(' ');
        const separator = separators(wrapper)[0]!.classes().join(' ');
        // No fixed-palette utility on either: a grey here would carry no dark mode.
        expect(face).not.toMatch(fixed);
        expect(separator).not.toMatch(fixed);
        expect(face).toContain('bg-muted');
        expect(face).toContain('text-foreground');
        // The separator names no ink, so it inherits the surface's: on a primary button a
        // named role would sit straight on `--primary`. The one `text-` class it may carry is
        // its size, so any role nobody has thought of reddens this too.
        const textClasses = separators(wrapper)[0]!
            .classes()
            .filter((cls) => cls.startsWith('text-'));
        expect(textClasses).toEqual(['text-[10.5px]']);
    });
});
