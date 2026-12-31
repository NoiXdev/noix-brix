import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import SelectionCount from './SelectionCount.vue';

it('draws the count and Clear under the slots it is given, and keeps the button as it shrinks', async () => {
    const wrapper = mount(SelectionCount, {
        props: {
            slotName: 'parts',
            words: 'Selected: 3',
            clearLabel: 'Clear selection',
            compact: false,
        },
        attachTo: document.body,
    });
    expect(wrapper.get('[data-slot="parts-count"]').text()).toBe('Selected: 3');
    const button = wrapper.get<HTMLButtonElement>('button').element;
    button.focus();
    await wrapper.setProps({ compact: true });
    expect(document.activeElement).toBe(button);
    expect(button.textContent).toBe('');
    expect(document.getElementById(button.getAttribute('aria-labelledby')!)!.textContent).toBe(
        'Clear selection',
    );
    button.click();
    expect(wrapper.emitted('clear')).toHaveLength(1);
    wrapper.unmount();
});
