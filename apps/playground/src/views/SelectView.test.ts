import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import SelectView from './SelectView.vue';

// Hooks run last-registered first: the page unmounts, then the body is emptied.
afterEach(() => {
    document.body.innerHTML = '';
});
enableAutoUnmount(afterEach);

describe('the select page', () => {
    it('draws the one-tag fields at full width, named by their form fields', () => {
        const page = mount(SelectView, { attachTo: document.body });
        expect(page.text()).toContain('One tag');
        for (const name of ['Frame size', 'Frame size, checked']) {
            const label = page.findAll('label').find((l) => l.text() === name)!;
            const trigger = document.getElementById(label.attributes('for')!)!;
            expect(trigger.getAttribute('role')).toBe('combobox');
            expect(trigger.className.split(/\s+/)).toContain('w-full');
        }
        const checked = page.findAll('label').find((l) => l.text() === 'Frame size, checked')!;
        expect(
            document.getElementById(checked.attributes('for')!)?.getAttribute('aria-invalid'),
        ).toBe('true');
    });
});
