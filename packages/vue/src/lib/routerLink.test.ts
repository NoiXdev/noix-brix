import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { guardCurrent, useAnchorDoor, useLinkDoor } from './routerLink';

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
        expect(get()('/jobs')).toMatchObject({ is: 'a', bind: { href: '/jobs' } });
    });

    // Fails if: the helper stops preferring the application's RouterLink, or hands it href.
    it('gives the registered RouterLink handed to', () => {
        const RouterLink = defineComponent({
            props: { to: { type: String, default: '' } },
            template: '<a><slot /></a>',
        });
        const { Probe, get } = probe();
        mount(Probe, { global: { components: { RouterLink } } });
        const door = get()('/jobs')!;
        expect(door.is).toBe(guardCurrent(RouterLink));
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

describe('useAnchorDoor', () => {
    const RouterLinkStub = defineComponent({
        props: { to: { type: String, default: '' } },
        template: '<a><slot /></a>',
    });

    function anchorProbe(withRouter: boolean) {
        let door!: ReturnType<typeof useAnchorDoor>;
        const Probe = defineComponent({
            setup() {
                door = useAnchorDoor();
                return () => h('div');
            },
        });
        mount(Probe, withRouter ? { global: { components: { RouterLink: RouterLinkStub } } } : {});
        return door;
    }

    // Fails if: an in-app path stops reaching the application's router.
    it('hands an in-app path to the registered RouterLink', () => {
        const door = anchorProbe(true);
        expect(door('/jobs/1042').is).toBe(guardCurrent(RouterLinkStub));
        expect(door('/jobs/1042').bind).toEqual({ to: '/jobs/1042' });
        expect(door('/jobs/1042', { target: '_self' }).is).toBe(guardCurrent(RouterLinkStub));
    });

    // Fails if: an address a router cannot route is handed to it.
    it('draws a plain anchor for an absolute or protocol-relative address', () => {
        const door = anchorProbe(true);
        expect(door('https://parts.example/1')).toMatchObject({
            is: 'a',
            bind: { href: 'https://parts.example/1' },
        });
        expect(door('//cdn.example/x').is).toBe('a');
        expect(door('jobs/1042').is).toBe('a');
    });

    // Fails if: a new-tab link loses rel, or is routed in place.
    it('draws a plain anchor with rel for a link to another browsing context', () => {
        const door = anchorProbe(true);
        expect(door('/jobs/1042', { target: '_blank' })).toMatchObject({
            is: 'a',
            bind: { href: '/jobs/1042', target: '_blank', rel: 'noopener' },
        });
        expect(door('/jobs/1042', { target: 'workshop' }).bind).toEqual({
            href: '/jobs/1042',
            target: 'workshop',
        });
    });

    // Fails if: a download is routed, or loses its attribute.
    it('never routes a download', () => {
        const door = anchorProbe(true);
        expect(door('/invoices/7.pdf', { download: true })).toMatchObject({
            is: 'a',
            bind: { href: '/invoices/7.pdf', download: '' },
        });
        expect(door('/invoices/7.pdf', { download: 'invoice-7.pdf' }).bind).toEqual({
            href: '/invoices/7.pdf',
            download: 'invoice-7.pdf',
        });
        expect(door('/invoices/7.pdf', { download: false }).is).toBe(guardCurrent(RouterLinkStub));
    });

    // Fails if: the fallback without a router stops being a plain anchor.
    it('draws a plain anchor for an in-app path where no RouterLink is registered', () => {
        const door = anchorProbe(false);
        expect(door('/jobs/1042')).toMatchObject({ is: 'a', bind: { href: '/jobs/1042' } });
    });
});
