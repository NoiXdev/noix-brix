import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { useListened } from './listened';

const Probe = defineComponent({
    emits: ['press'],
    setup() {
        const listened = useListened();
        return () => h('span', listened('onPress') ? 'listened' : 'alone');
    },
});

describe('useListened', () => {
    // Fails if: a component cannot tell that nobody listens.
    it('is false without a listener', () => {
        expect(mount(Probe).text()).toBe('alone');
    });

    // Fails if: a given listener is not seen.
    it('is true for a listener', () => {
        expect(mount(Probe, { props: { onPress: () => {} } }).text()).toBe('listened');
    });

    // Fails if: the `.once` form of the listener is not seen.
    it('is true for a once listener', () => {
        expect(mount(Probe, { props: { onPressOnce: () => {} } }).text()).toBe('listened');
    });

    // Fails if: a listener for another event counts.
    it('is false for a listener of another event', () => {
        expect(mount(Probe, { props: { onRetry: () => {} } }).text()).toBe('alone');
    });

    // Fails if: called outside setup, it throws rather than saying nobody listens.
    it('is false outside a component', () => {
        expect(useListened()('onPress')).toBe(false);
    });
});
