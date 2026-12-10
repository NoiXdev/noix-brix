import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { stateToneClasses } from '../badge';
import BlockingScreen from './BlockingScreen.vue';

enableAutoUnmount(afterEach);

const ROOT = '[data-slot="blocking-screen"]';
const ANNOUNCE = '[data-slot="blocking-screen-announce"]';
/** One path each glyph draws and the others do not. */
const WIFI_OFF = 'M8.5 16.429';
const INFO = 'M12 16v-4';

const page = (props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) =>
    mount(BlockingScreen, {
        props: { title: 'Back shortly', ...props },
        slots,
        attachTo: document.body,
    });

const at = (selector: string) => document.querySelector<HTMLElement>(selector);

afterEach(() => {
    document.body.innerHTML = '';
});

describe('BlockingScreen, the page form', () => {
    it('renders a main with an h1', () => {
        const wrapper = page({
            message: 'The booking system is being serviced.',
            status: 'Expected back at 14:00',
        });
        const root = wrapper.get(ROOT);
        expect(root.element.tagName).toBe('MAIN');
        expect(root.attributes('data-mode')).toBe('page');
        expect(root.attributes('role')).toBeUndefined();
        expect(root.classes()).toEqual(
            'bg-background grid min-h-svh place-items-center content-center p-6 text-center'.split(
                ' ',
            ),
        );
        expect(wrapper.get('[data-slot="blocking-screen-content"]').classes()).toEqual(
            'grid max-w-[44ch] justify-items-center gap-2'.split(' '),
        );
        const title = wrapper.get('[data-slot="blocking-screen-title"]');
        expect(title.element.tagName).toBe('H1');
        expect(title.text()).toBe('Back shortly');
        expect(title.classes()).toEqual('text-foreground text-[22px] font-bold'.split(' '));
        expect(wrapper.get('[data-slot="blocking-screen-message"]').classes()).toEqual(
            'text-muted-foreground mt-1.5 text-sm'.split(' '),
        );
        const status = wrapper.get('[data-slot="blocking-screen-status"]');
        expect(status.text()).toBe('Expected back at 14:00');
        expect(status.classes()).toEqual(
            'text-muted-foreground mt-3.5 text-[12.5px] tabular-nums'.split(' '),
        );
        // The countdown line is never live.
        expect(status.attributes('role')).toBeUndefined();
        expect(status.attributes('aria-live')).toBeUndefined();
    });

    it('takes another element and another heading level', () => {
        const wrapper = page({ as: 'div', titleAs: 'h2' });
        expect(wrapper.get(ROOT).element.tagName).toBe('DIV');
        expect(wrapper.get('[data-slot="blocking-screen-title"]').element.tagName).toBe('H2');
    });

    it('draws no message, status or action it is not given', () => {
        const wrapper = page();
        for (const part of ['message', 'status', 'action', 'logo']) {
            expect(wrapper.find(`[data-slot="blocking-screen-${part}"]`).exists()).toBe(false);
        }
    });

    it('draws the tile in its tone, info by default', () => {
        const tile = (tone?: string) => {
            const wrapper = page(tone ? { tone } : {});
            const element = wrapper.get('[data-slot="blocking-screen-tile"]');
            const found = { classes: element.classes(), html: element.html() };
            wrapper.unmount();
            return found;
        };
        const base = 'mb-1 grid size-11 place-items-center rounded-xl [&_svg]:size-5'.split(' ');

        const info = tile();
        expect(info.classes).toEqual([...base, ...stateToneClasses.info.split(' ')]);
        expect(info.html).toContain(INFO);
        const warning = tile('warning');
        expect(warning.classes).toEqual([...base, ...stateToneClasses.warning.split(' ')]);
        expect(warning.html).toContain(WIFI_OFF);
        const neutral = tile('neutral');
        expect(neutral.classes).toEqual([...base, ...stateToneClasses.neutral.split(' ')]);
        // The loader glyph stands still: it is a tile, not a spinner.
        expect(neutral.html).not.toContain('animate-');
    });

    it('draws the logo instead of the tile', () => {
        const wrapper = page(
            {},
            { logo: () => h('img', { src: '/logo.svg', alt: 'Spoke & Chain' }) },
        );
        expect(wrapper.find('[data-slot="blocking-screen-tile"]').exists()).toBe(false);
        const logo = wrapper.get('[data-slot="blocking-screen-logo"]');
        expect(logo.classes()).toEqual(
            'text-foreground font-heading mb-3.5 flex items-center gap-2 text-[17px] font-extrabold [&_img]:max-h-10'.split(
                ' ',
            ),
        );
        expect(logo.find('img').exists()).toBe(true);
        expect(logo.element.nextElementSibling?.getAttribute('data-slot')).toBe(
            'blocking-screen-title',
        );
    });

    it('replaces the action with the spinner while busy', async () => {
        const wrapper = page({}, { action: () => h('button', { type: 'button' }, 'Try now') });
        const action = () => wrapper.get('[data-slot="blocking-screen-action"]');
        expect(action().classes()).toEqual('mt-2.5 flex gap-2'.split(' '));
        expect(action().find('button').text()).toBe('Try now');
        expect(action().find('[data-slot="spinner"]').exists()).toBe(false);

        await wrapper.setProps({ busy: true });
        expect(action().find('button').exists()).toBe(false);
        const spinner = action().get('[data-slot="spinner"]');
        expect(spinner.classes()).toContain('size-7');
        expect(spinner.classes()).toContain('text-primary');
        expect(spinner.classes()).not.toContain('size-4');
        expect(spinner.attributes('aria-hidden')).toBe('true');
    });

    it('draws the spinner while busy without an action', () => {
        const wrapper = page({ busy: true });
        expect(
            wrapper.get('[data-slot="blocking-screen-action"] [data-slot="spinner"]'),
        ).toBeTruthy();
    });

    it('announces through a status that exists first', async () => {
        const wrapper = page();
        const region = () => wrapper.get(ANNOUNCE);
        expect(region().attributes('role')).toBe('status');
        expect(region().attributes('aria-live')).toBe('polite');
        expect(region().classes()).toEqual(['sr-only']);
        expect(region().text()).toBe('');
        expect(wrapper.get(ROOT).element.previousElementSibling).toBe(region().element);

        await wrapper.setProps({ announce: 'Reconnecting…' });
        expect(region().text()).toBe('Reconnecting…');
    });

    it('keeps a consumer class and attributes on the root', () => {
        const wrapper = mount(BlockingScreen, {
            props: { title: 'Back shortly' },
            attrs: { class: 'min-h-0', id: 'maintenance' },
        });
        const root = wrapper.get(ROOT);
        expect(root.attributes('id')).toBe('maintenance');
        expect(root.classes()).toContain('min-h-0');
        expect(root.classes()).not.toContain('min-h-svh');
    });

    it('takes no hold on the page', () => {
        document.body.innerHTML = '<div id="app"></div>';
        page();
        expect(at('#app')!.hasAttribute('inert')).toBe(false);
    });
});

describe('BlockingScreen, the overlay form', () => {
    const overlay = (props: Record<string, unknown> = {}, withAction = true) => {
        const app = document.createElement('div');
        app.id = 'app';
        app.innerHTML = '<button id="opener" type="button">Save job</button>';
        document.body.append(app);
        at('#opener')!.focus();
        const host = document.createElement('div');
        app.append(host);
        return mount(BlockingScreen, {
            props: {
                mode: 'overlay',
                title: 'Connection lost',
                message: 'The workshop server cannot be reached.',
                ...props,
            },
            slots: withAction ? { action: () => h('button', { type: 'button' }, 'Try now') } : {},
            attachTo: host,
        });
    };

    it('covers the page on layer 70 as an alertdialog', () => {
        overlay({ status: 'Trying again in 12 s' });
        const root = at(ROOT)!;
        expect(root.parentElement).toBe(document.body);
        expect(root.dataset.mode).toBe('overlay');
        expect([...root.classList]).toEqual(
            'fixed inset-0 z-70 grid place-items-center p-5'.split(' '),
        );
        expect([...at('[data-slot="blocking-screen-scrim"]')!.classList]).toEqual(
            'absolute inset-0 bg-black/55 backdrop-blur-[3px]'.split(' '),
        );
        const panel = at('[data-slot="blocking-screen-content"]')!;
        expect(panel.getAttribute('role')).toBe('alertdialog');
        expect(panel.getAttribute('aria-modal')).toBe('true');
        expect(panel.getAttribute('tabindex')).toBe('-1');
        expect([...panel.classList]).toEqual(
            'bg-popover text-popover-foreground ring-foreground/10 relative grid w-[380px] max-w-full justify-items-center gap-2 rounded-2xl px-6 pt-7 pb-6 text-center shadow-xl ring-1 focus:outline-none'.split(
                ' ',
            ),
        );
        const title = at('[data-slot="blocking-screen-title"]')!;
        expect(title.tagName).toBe('H2');
        expect([...title.classList]).toEqual(['text-[17px]', 'font-bold']);
        expect(panel.getAttribute('aria-labelledby')).toBe(title.id);
        const message = at('[data-slot="blocking-screen-message"]')!;
        expect(panel.getAttribute('aria-describedby')).toBe(message.id);
        expect([...message.classList]).toEqual(
            'text-muted-foreground max-w-[36ch] text-[13.5px]'.split(' '),
        );
        expect([...at('[data-slot="blocking-screen-status"]')!.classList]).toEqual(
            'text-muted-foreground text-[12.5px] tabular-nums'.split(' '),
        );
    });

    it('holds the page inert and the focus inside, and gives both back', async () => {
        const wrapper = overlay();
        await nextTick();
        expect(at('#app')!.hasAttribute('inert')).toBe(true);
        expect(at(ANNOUNCE)!.closest('[inert]')).toBeNull();
        expect(document.activeElement?.textContent).toBe('Try now');

        wrapper.unmount();
        expect(at('#app')!.hasAttribute('inert')).toBe(false);
        expect(document.activeElement?.id).toBe('opener');
    });

    it('focuses the panel when there is no action', async () => {
        overlay({}, false);
        await nextTick();
        expect(document.activeElement).toBe(at('[data-slot="blocking-screen-content"]'));
    });

    it('takes Escape from a dialog under it', async () => {
        const underneath = vi.fn();
        document.addEventListener('keydown', underneath, { capture: true });
        overlay();
        await nextTick();
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        expect(underneath).not.toHaveBeenCalled();
        document.removeEventListener('keydown', underneath, { capture: true });
    });

    it('moves the focus to the panel while busy, and back to the action after', async () => {
        const wrapper = overlay();
        await nextTick();
        await wrapper.setProps({ busy: true });
        await nextTick();
        expect(document.activeElement).toBe(at('[data-slot="blocking-screen-content"]'));
        await wrapper.setProps({ busy: false });
        await nextTick();
        expect(document.activeElement?.textContent).toBe('Try now');
    });

    it('keeps the status after it lifts', async () => {
        const wrapper = overlay({ announce: 'Reconnecting…' });
        await nextTick();
        const region = at(ANNOUNCE)!;
        expect(region.parentElement).toBe(document.body);

        await wrapper.setProps({ open: false, announce: 'Connected' });
        await nextTick();
        expect(at(ROOT)).toBeNull();
        expect(at(ANNOUNCE)).toBe(region);
        expect(region.textContent).toBe('Connected');
        expect(at('#app')!.hasAttribute('inert')).toBe(false);
        expect(document.activeElement?.id).toBe('opener');
    });
});
