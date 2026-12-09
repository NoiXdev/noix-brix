import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { useLinkDoor } from './routerLink';

function probe() {
    let door!: ReturnType<typeof useLinkDoor>;
    const Probe = defineComponent({
        setup() {
            door = useLinkDoor();
            return () => h('div');
        },
    });
    return { Probe, get: () => door };
}

describe('useLinkDoor', () => {
    // Fails if: the helper stops falling back to a plain anchor handed `href`.
    it('gives a plain anchor handed href where no RouterLink is registered', () => {
        const { Probe, get } = probe();
        mount(Probe);
        expect(get()('/jobs')).toEqual({ is: 'a', bind: { href: '/jobs' } });
    });

    // Fails if: the helper stops preferring the application's RouterLink, or hands it href.
    it('gives the registered RouterLink handed to', () => {
        const RouterLink = defineComponent({
            props: { to: { type: String, default: '' } },
            template: '<a><slot /></a>',
        });
        const { Probe, get } = probe();
        mount(Probe, { global: { components: { RouterLink } } });
        const door = get()('/jobs');
        expect(door.is).toBe(RouterLink);
        expect(door.bind).toEqual({ to: '/jobs' });
    });

    // Fails if: the lookup warns, which would print once per row in an application with no router.
    it('does not warn when no RouterLink is registered', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { Probe } = probe();
        mount(Probe);
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
