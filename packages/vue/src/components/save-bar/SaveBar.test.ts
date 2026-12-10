import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SaveBar from './SaveBar.vue';

enableAutoUnmount(afterEach);
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

type State = 'clean' | 'dirty' | 'saving' | 'saved' | 'error';
const bar = (
    state: State,
    props: { error?: string; saveAndClose?: boolean; savedFor?: number } = {},
) => mount(SaveBar, { props: { state, ...props } });

describe('SaveBar', () => {
    it('mounts the status before it has text', () => {
        const wrapper = bar('clean');
        expect(wrapper.find('[role="status"]').exists()).toBe(true);
        expect(wrapper.find('[role="region"]').exists()).toBe(false);
        expect(wrapper.attributes('data-slot')).toBe('save-bar');
    });

    it("keeps today's nothing while clean", () => {
        const wrapper = bar('clean');
        expect(wrapper.find('[role="region"]').exists()).toBe(false);
        expect(wrapper.get('[role="status"]').text()).toBe('');
        expect(wrapper.find('button').exists()).toBe(false);
        expect(wrapper.classes()).toEqual([]);
    });

    it('draws a named region with the unsaved status while dirty', () => {
        const wrapper = bar('dirty');
        const region = wrapper.get('[role="region"]');
        expect(region.attributes('aria-label')).toBe('Unsaved changes');
        expect(region.classes()).toEqual(
            expect.arrayContaining(['sticky', 'bottom-0', 'z-10', 'bg-card', 'rounded-b-xl']),
        );
        expect(wrapper.get('[role="status"]').text()).toBe('Unsaved changes');
        expect(wrapper.findAll('button').map((button) => button.text())).toEqual([
            'Discard',
            'Save',
        ]);
    });

    it('says which submit was pressed', () => {
        const wrapper = bar('dirty', { saveAndClose: true });
        const [discard, saveClose, save] = wrapper.findAll('button');
        expect(discard!.attributes('type')).toBe('button');
        expect(save!.attributes()).toMatchObject({ type: 'submit', name: 'intent', value: 'save' });
        expect(saveClose!.attributes()).toMatchObject({ type: 'submit', name: 'intent' });
        expect(saveClose!.attributes('value')).toBe('save-close');
        expect(saveClose!.text()).toBe('Save and close');
    });

    it('emits discard', async () => {
        const wrapper = bar('dirty');
        await wrapper.findAll('button')[0]!.trigger('click');
        expect(wrapper.emitted('discard')).toHaveLength(1);
    });

    it('disables every button while saving', () => {
        const wrapper = bar('saving', { saveAndClose: true });
        const buttons = wrapper.findAll('button');
        expect(buttons).toHaveLength(3);
        for (const button of buttons) expect(button.attributes('disabled')).toBeDefined();
        const status = wrapper.get('[role="status"]');
        expect(status.text()).toBe('Saving…');
        expect(status.find('svg').attributes('aria-hidden')).toBe('true');
        expect(status.find('[role="status"] [role="status"]').exists()).toBe(false);
    });

    it('keeps the changes on error and offers a retry', () => {
        const wrapper = bar('error', { error: 'the workshop is offline' });
        expect(wrapper.find('[role="region"]').exists()).toBe(true);
        const status = wrapper.get('[role="status"]');
        expect(status.text()).toBe('Could not save: the workshop is offline');
        expect(status.classes()).toContain('text-destructive');
        const buttons = wrapper.findAll('button');
        expect(buttons.map((button) => button.text())).toEqual(['Discard', 'Try again']);
        expect(buttons[1]!.attributes()).toMatchObject({
            type: 'submit',
            name: 'intent',
            value: 'save',
        });
    });

    it('says it could not save without a reason', () => {
        const wrapper = bar('error');
        expect(wrapper.get('[role="status"]').text()).toBe('Could not save');
    });

    it('leaves after savedFor', async () => {
        const wrapper = bar('saved');
        expect(wrapper.get('[role="status"]').text()).toBe('Saved');
        expect(wrapper.findAll('button')).toHaveLength(0);
        await vi.advanceTimersByTimeAsync(1999);
        expect(wrapper.find('[role="region"]').exists()).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        expect(wrapper.find('[role="region"]').exists()).toBe(false);
        expect(wrapper.get('[role="status"]').text()).toBe('');
    });

    it('clears the timer on any state change', async () => {
        const wrapper = bar('saved', { savedFor: 500 });
        await vi.advanceTimersByTimeAsync(400);
        await wrapper.setProps({ state: 'dirty' });
        await vi.advanceTimersByTimeAsync(200);
        expect(wrapper.find('[role="region"]').exists()).toBe(true);
        await wrapper.setProps({ state: 'saved' });
        await vi.advanceTimersByTimeAsync(499);
        expect(wrapper.find('[role="region"]').exists()).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        expect(wrapper.find('[role="region"]').exists()).toBe(false);
    });

    it('keeps one status element across the states', async () => {
        const wrapper = bar('dirty');
        const status = wrapper.get('[role="status"]').element;
        await wrapper.setProps({ state: 'saving' });
        await wrapper.setProps({ state: 'saved' });
        expect(wrapper.get('[role="status"]').element).toBe(status);
    });
});
