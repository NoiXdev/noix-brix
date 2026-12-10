import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { provideUiLabels } from '../../labels';
import ResultCount from './ResultCount.vue';

enableAutoUnmount(afterEach);

describe('ResultCount', () => {
    it('mounts the status before it has text', async () => {
        const wrapper = mount(ResultCount, {
            props: { shown: 12, total: 137, noun: 'jobs' },
            attachTo: document.body,
        });
        const status = wrapper.get('[data-slot="result-count"]');
        expect(status.attributes('role')).toBe('status');
        // The first render is the empty region; the words arrive once it is in the document.
        await flushPromises();
        expect(status.text()).toBe('12 of 137 jobs');
        expect(status.classes()).toEqual(
            expect.arrayContaining([
                'text-muted-foreground',
                'ms-auto',
                'text-[12.5px]',
                'tabular-nums',
            ]),
        );
        const shown = status.get('[data-slot="result-count-shown"]');
        expect(shown.text()).toBe('12');
        expect(shown.classes()).toEqual(['text-foreground', 'font-semibold']);
    });

    it('starts empty in its first render', () => {
        const wrapper = mount(ResultCount, { props: { shown: 12, total: 137 } });
        expect(wrapper.attributes('role')).toBe('status');
        expect(wrapper.text()).toBe('');
    });

    it('drops the noun when there is none', async () => {
        const wrapper = mount(ResultCount, { props: { shown: 3, total: 9 } });
        await flushPromises();
        expect(wrapper.text()).toBe('3 of 9');
    });

    it('takes a label in place of the sentence', async () => {
        const wrapper = mount(ResultCount, {
            props: { shown: 1, total: 137, label: 'One job matches' },
        });
        await flushPromises();
        expect(wrapper.text()).toBe('One job matches');
        expect(wrapper.find('[data-slot="result-count-shown"]').exists()).toBe(false);
    });

    it('takes its wording from the label contract', async () => {
        const wrapper = mount(
            defineComponent({
                setup() {
                    provideUiLabels({ resultCount: '{shown} von {total} {noun}' });
                    return () => h(ResultCount, { shown: 12, total: 137, noun: 'Aufträgen' });
                },
            }),
        );
        await flushPromises();
        expect(wrapper.text()).toBe('12 von 137 Aufträgen');
    });

    it('announces only a changed count', async () => {
        const Host = defineComponent({
            props: { shown: { type: Number, required: true }, tick: { type: Number, default: 0 } },
            setup: (props) => () =>
                h('div', { 'data-tick': props.tick }, [
                    h(ResultCount, { shown: props.shown, total: 137, noun: 'jobs' }),
                ]),
        });
        const wrapper = mount(Host, { props: { shown: 12, tick: 0 }, attachTo: document.body });
        await flushPromises();
        const status = wrapper.get('[data-slot="result-count"]').element;
        let changes = 0;
        const observer = new MutationObserver((records) => (changes += records.length));
        observer.observe(status, { childList: true, characterData: true, subtree: true });

        // A re-render with the same numbers, as typing does while the answer has not moved.
        await wrapper.setProps({ tick: 1 });
        await wrapper.setProps({ tick: 2 });
        await nextTick();
        await Promise.resolve();
        expect(changes).toBe(0);

        await wrapper.setProps({ shown: 11 });
        await nextTick();
        await Promise.resolve();
        expect(changes).toBeGreaterThan(0);
        expect(status.textContent).toBe('11 of 137 jobs');
        observer.disconnect();
    });
});
