import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createReachability } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { providePortalTarget } from '../../portalTarget';
import { stateToneClasses } from '../badge';
import { Button } from '../button';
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
            // No gap: the page form's joints are its parts' own margins, as the page draws them.
            'grid justify-items-center'.split(' '),
        );
        const title = wrapper.get('[data-slot="blocking-screen-title"]');
        expect(title.element.tagName).toBe('H1');
        expect(title.text()).toBe('Back shortly');
        expect(title.classes()).toEqual('text-foreground text-[22px] font-bold'.split(' '));
        // The 44ch measure is the message's, at its own 14px.
        expect(wrapper.get('[data-slot="blocking-screen-message"]').classes()).toEqual(
            'text-muted-foreground mt-1.5 max-w-[44ch] text-sm'.split(' '),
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
        // 8px under the tile in the page form, where nothing else spaces the parts.
        const base = 'grid size-11 place-items-center rounded-xl [&_svg]:size-5 mb-2'.split(' ');

        const info = tile();
        expect(info.classes).toEqual([...base, ...stateToneClasses.info.split(' ')]);
        expect(info.html).toContain(INFO);
        const warning = tile('warning');
        expect(warning.classes).toEqual([...base, ...stateToneClasses.warning.split(' ')]);
        expect(warning.html).toContain(WIFI_OFF);
        const neutral = tile('neutral');
        // The quiet state's glyph is the page's secondary ink, a graphic on --muted, not the
        // neutral tone's text ink, which would make it the loudest of the three tiles.
        expect(neutral.classes).toEqual([...base, 'bg-muted', 'text-muted-foreground']);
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

    it('keeps the action mounted while busy, for its own loading state', async () => {
        const wrapper = page({}, { action: () => h('button', { type: 'button' }, 'Try now') });
        const action = () => wrapper.get('[data-slot="blocking-screen-action"]');
        expect(action().classes()).toEqual('mt-3.5 flex gap-2'.split(' '));
        const button = action().get('button').element;

        await wrapper.setProps({ busy: true });
        // The same control, never swapped out: a focused "Try now" keeps the focus.
        expect(action().get('button').element).toBe(button);
        expect(action().find('[data-slot="spinner"]').exists()).toBe(false);
    });

    it('draws the spinner while busy without an action', () => {
        const wrapper = page({ busy: true });
        const spinner = wrapper.get('[data-slot="blocking-screen-action"] [data-slot="spinner"]');
        expect(spinner.classes()).toContain('size-7');
        expect(spinner.classes()).toContain('text-primary');
        expect(spinner.classes()).not.toContain('size-4');
        expect(spinner.attributes('aria-hidden')).toBe('true');
    });

    it('draws the small spinner before the status line when asked', () => {
        const wrapper = page({ status: 'Trying again in 12 s', statusSpinner: true });
        const status = wrapper.get('[data-slot="blocking-screen-status"]');
        expect(status.classes()).toEqual(
            'text-muted-foreground mt-3.5 text-[12.5px] tabular-nums inline-flex items-center gap-2'.split(
                ' ',
            ),
        );
        const spinner = status.get('[data-slot="spinner"]');
        expect(spinner.classes()).toContain('size-3.5');
        expect(spinner.classes()).toContain('text-primary');
        expect(status.text()).toBe('Trying again in 12 s');
        // Still not live: the arc is hidden and the line has no role.
        expect(status.attributes('role')).toBeUndefined();
        expect(spinner.attributes('aria-hidden')).toBe('true');
        expect(
            page({ status: 'Expected back at 14:00' }).find('[data-slot="spinner"]').exists(),
        ).toBe(false);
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

    it('makes the visible status the live region when asked, and draws no hidden one', async () => {
        const wrapper = page({ status: 'Trying again in 12 s', statusLive: true });
        const line = () => wrapper.get('[data-slot="blocking-screen-status"]');
        expect(line().attributes('role')).toBe('status');
        expect(line().attributes('aria-live')).toBe('polite');
        expect(wrapper.find(ANNOUNCE).exists()).toBe(false);
        expect(wrapper.get(ROOT).element.previousElementSibling).toBeNull();
        await wrapper.setProps({ status: 'Trying again in 11 s' });
        expect(line().text()).toBe('Trying again in 11 s');
        await wrapper.setProps({ announce: 'Reconnecting…' });
        // With `announce` too, both exist.
        expect(wrapper.get(ANNOUNCE).text()).toBe('Reconnecting…');
        expect(wrapper.get('[data-slot="blocking-screen-status"]').attributes('role')).toBe(
            'status',
        );
    });

    it('still says the same words again per attempt with statusLive and announce', async () => {
        vi.useFakeTimers();
        try {
            const wrapper = page({
                status: 'Trying again in 12 s',
                statusLive: true,
                announce: 'Reconnecting…',
            });
            expect(wrapper.get(ANNOUNCE).text()).toBe('Reconnecting…');
            await wrapper.setProps({ busy: true });
            expect(wrapper.get(ANNOUNCE).text()).toBe('');
            await vi.advanceTimersByTimeAsync(100);
            expect(wrapper.get(ANNOUNCE).text()).toBe('Reconnecting…');
            expect(wrapper.get('[data-slot="blocking-screen-status"]').attributes('role')).toBe(
                'status',
            );
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps the default markup: a dead status line and the hidden region', () => {
        const wrapper = page({ status: 'Trying again in 12 s' });
        const line = wrapper.get('[data-slot="blocking-screen-status"]');
        expect(line.attributes('role')).toBeUndefined();
        expect(line.attributes('aria-live')).toBeUndefined();
        expect(wrapper.find(ANNOUNCE).exists()).toBe(true);
    });

    it('announces once per attempt, with a caller that never clears', async () => {
        vi.useFakeTimers();
        try {
            const wrapper = page();
            const region = wrapper.get(ANNOUNCE).element;
            const spoken: string[] = [];
            const observer = new MutationObserver(() => {
                const text = region.textContent ?? '';
                if (text !== spoken[spoken.length - 1]) spoken.push(text);
            });
            observer.observe(region, { childList: true, characterData: true, subtree: true });
            for (let attempt = 0; attempt < 3; attempt++) {
                for (const busy of [true, false]) {
                    await wrapper.setProps({ busy, announce: 'Reconnecting…' });
                    await vi.advanceTimersByTimeAsync(1000);
                }
            }
            observer.disconnect();
            expect(spoken.filter((text) => text === 'Reconnecting…')).toHaveLength(3);
            expect(region.textContent).toBe('Reconnecting…');
        } finally {
            vi.useRealTimers();
        }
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
            'pointer-events-auto fixed inset-0 z-70 grid place-items-center p-5'.split(' '),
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

    it('can be pressed over a modal layer that took the pointer from the body', async () => {
        // reka (and Radix) write this while a modal dialog, menu or select is open, and give
        // `auto` back only to their own layers.
        document.body.style.pointerEvents = 'none';
        overlay();
        await nextTick();
        expect(at(ROOT)!.classList).toContain('pointer-events-auto');
        document.body.style.pointerEvents = '';
    });

    it('moves the focus zero times over three automatic probes', async () => {
        vi.useFakeTimers();
        const Wired = defineComponent({
            setup() {
                const store = createReachability({
                    // The server takes 400 ms to fail, so each check is drawn.
                    probe: () => new Promise((resolve) => setTimeout(() => resolve(false), 400)),
                });
                const checking = ref(false);
                const announce = ref('');
                store.subscribe(() => {
                    checking.value = store.status === 'checking';
                    // Once per attempt: set as a probe starts, cleared while waiting.
                    announce.value = checking.value ? 'Reconnecting…' : '';
                });
                onMounted(() => {
                    store.start();
                    store.lost();
                });
                onBeforeUnmount(() => store.stop());
                return () =>
                    h(
                        BlockingScreen,
                        {
                            mode: 'overlay',
                            tone: 'warning',
                            title: 'Connection lost',
                            status: 'Trying again in 12 s',
                            busy: checking.value,
                            announce: announce.value,
                        },
                        {
                            action: () => h(Button, { loading: checking.value }, () => 'Try now'),
                        },
                    );
            },
        });
        try {
            mount(Wired, { attachTo: document.body });
            await nextTick();
            const button = document.activeElement;
            expect(button?.textContent).toContain('Try now');
            const moves = vi.fn();
            document.addEventListener('focusin', moves, true);
            const region = at(ANNOUNCE)!;
            const said: string[] = [];
            const watcher = new MutationObserver(() => said.push(region.textContent ?? ''));
            watcher.observe(region, { childList: true, characterData: true, subtree: true });

            for (const wait of [3000, 400, 6000, 400, 12_000, 400]) {
                await vi.advanceTimersByTimeAsync(wait);
                await nextTick();
            }
            watcher.disconnect();
            document.removeEventListener('focusin', moves, true);
            expect(moves).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(button);
            expect(said.filter((text) => text === 'Reconnecting…')).toHaveLength(3);
            // The countdown is in no live region.
            expect(at('[data-slot="blocking-screen-status"]')!.closest('[aria-live]')).toBeNull();
        } finally {
            vi.useRealTimers();
        }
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

    it('lets the status line be live in the overlay and still describes by the message', async () => {
        const wrapper = overlay({ status: 'Trying again in 12 s', statusLive: true });
        await nextTick();
        const line = at('[data-slot="blocking-screen-status"]')!;
        expect(line.getAttribute('role')).toBe('status');
        expect(line.getAttribute('aria-live')).toBe('polite');
        // The overlay always draws the region: the hold would make a later one inert.
        expect(at(ANNOUNCE)).not.toBeNull();
        const panel = at('[data-slot="blocking-screen-content"]')!;
        expect(panel.getAttribute('aria-describedby')).toBe(
            at('[data-slot="blocking-screen-message"]')!.id,
        );
        expect(panel.contains(line)).toBe(true);
        await wrapper.setProps({ announce: 'Reconnecting…' });
        expect(at(ANNOUNCE)!.textContent).toBe('Reconnecting…');
    });

    it('hears an announce given later in an in-place overlay with statusLive', async () => {
        const app = document.createElement('div');
        app.id = 'app';
        app.innerHTML = '<button id="opener" type="button">Save job</button>';
        document.body.append(app);
        const host = document.createElement('div');
        app.append(host);
        const announce = ref<string | undefined>(undefined);
        mount(
            defineComponent({
                setup() {
                    providePortalTarget(null);
                    return () =>
                        h(BlockingScreen, {
                            mode: 'overlay',
                            title: 'Connection lost',
                            status: 'Trying again in 12 s',
                            statusLive: true,
                            announce: announce.value,
                        });
                },
            }),
            { attachTo: host },
        );
        await nextTick();
        expect(host.contains(at(ROOT))).toBe(true);
        announce.value = 'Reconnecting…';
        await nextTick();
        // The hold marks later arrivals inert from a MutationObserver: let it run.
        await new Promise((r) => setTimeout(r, 0));
        const region = at(ANNOUNCE)!;
        expect(region.textContent).toBe('Reconnecting…');
        expect(region.closest('[inert]')).toBeNull();
        expect(region.hasAttribute('hidden')).toBe(false);
    });
});
