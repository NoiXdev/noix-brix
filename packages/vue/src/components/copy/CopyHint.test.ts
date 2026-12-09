import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CopyHint from './CopyHint.vue';

describe('CopyHint', () => {
    it('draws the keys as caps inside the sentence', () => {
        const wrapper = mount(CopyHint, {
            props: { template: 'Press {keys} to copy.', keys: ['Ctrl', 'C'] },
        });
        const hint = wrapper.get('[data-slot="copy-hint"]');
        expect(hint.classes()).toContain('text-muted-foreground');
        expect([...hint.element.querySelectorAll('kbd')].map((key) => key.textContent)).toEqual([
            'Ctrl',
            'C',
        ]);
        expect(hint.text()).toBe('Press Ctrl+C to copy.');
    });

    it('draws a sentence without the placeholder as written', () => {
        const wrapper = mount(CopyHint, {
            props: { template: 'Copy it by hand.', keys: ['Ctrl', 'C'] },
        });
        expect(wrapper.find('kbd').exists()).toBe(false);
        expect(wrapper.text()).toBe('Copy it by hand.');
    });
});
