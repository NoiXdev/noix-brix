import { TOAST_SUCCESS_MS, toast } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
// The package barrel, not `./ToastHost.vue`: the slot tests below have to mount what a consumer
// mounts, and the dialog case needs the attribute the dialog family exports.
import { Dialog, TOAST_HOST_ATTRIBUTE, ToastHost } from '../../index';

/** Stands in for the app-wide RouterLink: an anchor that keeps its target for assertions. */
const RouterLinkStub = defineComponent({
    props: { to: { type: [String, Object], required: true } },
    setup(props, { slots }) {
        return () => h('a', { href: String(props.to) }, slots.default?.());
    },
});

const mounted: VueWrapper[] = [];

/**
 * Every host is unmounted afterwards: a left-over one would keep dismissing by id. The teleport
 * is stubbed unless a test is about the teleport itself, so the wrapper finds toasts in place.
 */
function mountHost(
    options: {
        teleport?: boolean;
        props?: Record<string, unknown>;
        slots?: Record<string, string>;
        attrs?: Record<string, unknown>;
    } = {},
) {
    const wrapper = mount(ToastHost, {
        attachTo: document.body,
        props: options.props,
        slots: options.slots,
        attrs: options.attrs,
        global: {
            components: { RouterLink: RouterLinkStub },
            stubs: options.teleport === true ? {} : { teleport: true },
        },
    });
    mounted.push(wrapper);

    return wrapper;
}

const titles = (wrapper: VueWrapper): string[] =>
    wrapper.findAll('[data-testid="toast-title"]').map((el) => el.text());

/** The stacking level a class list asks for: `z-50` or `z-[55]`. */
function zOf(classes: string[]): number {
    const found = classes.map((c) => /^z-(?:\[(\d+)\]|(\d+))$/.exec(c)).find((m) => m !== null);
    return Number(found?.[1] ?? found?.[2] ?? Number.NaN);
}

describe('ToastHost', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        toast.clear();
        vi.restoreAllMocks();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    // The viewport is the fixed container the host draws, found by what it is: its test id.
    const viewport = (wrapper: VueWrapper) => wrapper.get('[data-testid="toast-host"]');

    it('takes a position from its consumer', async () => {
        // A passthrough that merely appends leaves both `top-4` and `top-14` on the element, and
        // the stylesheet decides which wins. So the default has to be GONE, not just outranked.
        const wrapper = mountHost({ attrs: { class: 'top-14' } });
        toast.success('Placed');
        await nextTick();

        const classes = viewport(wrapper).classes();
        expect(classes).toContain('top-14');
        expect(classes).not.toContain('top-4');
        // Only the position the caller named moves; the rest of the corner is the host's own.
        expect(classes).toContain('right-4');
    });

    /**
     * The trap the docblock's POSITION paragraph warns about, pinned where it fails if the
     * behaviour changes. `top-*` and `bottom-*` are different `tailwind-merge` groups, so a
     * cross-axis move does NOT clear the default: a consumer writing `bottom-4` gets a fixed
     * column pinned at both edges — full viewport height, toasts still at the top. The
     * assertion is deliberately the trap and not the cure, because the cure is what a reader
     * would write from the docblock's same-axis examples and would therefore prove nothing.
     */
    it('leaves the default edge in place when only the opposite edge is given', async () => {
        const trapped = mountHost({ attrs: { class: 'bottom-4' } });
        toast.success('Placed');
        await nextTick();

        const both = viewport(trapped).classes();
        expect(both).toContain('bottom-4');
        expect(both).toContain('top-4');

        // And the form the docblock gives, which does clear it.
        const cleared = mountHost({ attrs: { class: 'top-auto bottom-4' } });
        toast.success('Placed too');
        await nextTick();

        const classes = viewport(cleared).classes();
        expect(classes).toContain('bottom-4');
        expect(classes).not.toContain('top-4');
    });

    it('keeps its own marker and test id when a consumer passes those names', async () => {
        // The spread sits above the component's own attributes, so `mergeProps` cannot let a
        // consumer's value win: `data-toast-host` is what `Dialog` reads to tell a press on a
        // toast from a press outside itself.
        const wrapper = mountHost({
            attrs: { 'data-testid': 'mine', [TOAST_HOST_ATTRIBUTE]: 'mine' },
        });
        toast.success('Placed');
        await nextTick();

        const host = viewport(wrapper);
        expect(host.attributes('data-testid')).toBe('toast-host');
        expect(host.attributes(TOAST_HOST_ATTRIBUTE)).toBe('');
    });

    it('keeps its corner when nothing is passed', async () => {
        const wrapper = mountHost();
        toast.success('Placed');
        await nextTick();

        expect(viewport(wrapper).classes()).toEqual(expect.arrayContaining(['top-4', 'right-4']));
    });

    it('puts the consumer’s class on the viewport in the body, and nowhere else', async () => {
        // Teleport left real: the viewport lands in `body`. It is found by the attribute `Dialog`
        // looks for, never by its place among the body's children, which other mounts decide.
        // A first host with no class: its only job is to be another viewport in the body.
        mountHost({ teleport: true });
        const hosted = mount(ToastHost, {
            attachTo: document.body,
            attrs: { class: 'top-14', 'data-extra': 'yes' },
        });
        mounted.push(hosted);
        toast.success('Placed');
        await nextTick();

        const hosts = document.body.querySelectorAll(`[${TOAST_HOST_ATTRIBUTE}]`);
        // Both mounted hosts draw one; the one carrying the class is the second.
        const placed = [...hosts].filter((el) => el.classList.contains('top-14'));
        expect(placed).toHaveLength(1);
        expect(placed[0]?.getAttribute('data-extra')).toBe('yes');
        expect(placed[0]?.classList.contains('top-4')).toBe(false);
        // Nothing else in the body took the class: not the placeholder, not a toast inside.
        expect(document.body.querySelectorAll('.top-14')).toHaveLength(1);
        // The component's own root is the teleport's placeholder, which holds no attribute.
        expect(hosted.element.nodeType).not.toBe(Node.ELEMENT_NODE);
    });

    it('renders nothing while there are no toasts', () => {
        const wrapper = mountHost();

        expect(wrapper.find('[data-testid="toast-host"]').exists()).toBe(false);
    });

    it('shows a success as a status region and closes it after the success time', async () => {
        const wrapper = mountHost();
        toast.success('Job saved');
        await nextTick();

        const item = wrapper.find('[data-testid="toast-success"]');
        expect(item.attributes('role')).toBe('status');
        expect(item.attributes('aria-live')).toBe('polite');
        expect(item.text()).toContain('Job saved');

        vi.advanceTimersByTime(TOAST_SUCCESS_MS - 1);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-success"]').exists()).toBe(true);

        vi.advanceTimersByTime(1);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-success"]').exists()).toBe(false);
    });

    // The viewport is teleported to `body`, so a toast's link and close button are the last tab
    // stops on the page and nothing moves focus there. Six seconds is not enough to tab the
    // length of a page, so a link that expires is not an offer; pausing on focus is right but
    // only helps once focus has arrived. A success with a link therefore stays until it is
    // closed, which is what an error already does. The second toast in this case is the control:
    // without it an `arm` that never ran at all would pass.
    it('never arms a success that carries a link, and still arms one beside it that does not', async () => {
        const wrapper = mountHost();
        toast.success('Job saved', { to: '/jobs/7' });
        toast.success('Note saved');
        await nextTick();
        expect(titles(wrapper)).toEqual(['Note saved', 'Job saved']);

        vi.advanceTimersByTime(TOAST_SUCCESS_MS * 10);
        await nextTick();
        expect(titles(wrapper)).toEqual(['Job saved']);

        // And it is still closable by hand, which is the only way out it has.
        await wrapper.get('[data-testid="toast-close"]').trigger('click');
        await nextTick();
        expect(titles(wrapper)).toEqual([]);
    });

    it('pauses while hovered and gets its full time back afterwards', async () => {
        const wrapper = mountHost();
        toast.success('Job saved');
        await nextTick();

        const item = wrapper.find('[data-testid="toast-success"]');
        vi.advanceTimersByTime(TOAST_SUCCESS_MS - 1_000);
        await item.trigger('mouseenter');

        vi.advanceTimersByTime(TOAST_SUCCESS_MS * 3);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-success"]').exists()).toBe(true);

        await item.trigger('mouseleave');
        vi.advanceTimersByTime(TOAST_SUCCESS_MS - 1);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-success"]').exists()).toBe(true);

        vi.advanceTimersByTime(1);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-success"]').exists()).toBe(false);
    });

    it('keeps a hovered toast paused when the list changes under the pointer', async () => {
        const wrapper = mountHost();
        toast.success('A');
        await nextTick();
        const hovered = wrapper.find('[data-testid="toast-success"]');
        await hovered.trigger('mouseenter');

        // A newer toast arrives and a sibling goes away: neither may restart A's timer.
        toast.error('B');
        await nextTick();
        toast.success('C');
        await nextTick();
        await wrapper.findAll('[data-testid="toast-close"]')[0]!.trigger('click');

        vi.advanceTimersByTime(TOAST_SUCCESS_MS * 2);
        await nextTick();
        expect(titles(wrapper)).toContain('A');

        // Leaving gives A its full time back.
        await hovered.trigger('mouseleave');
        vi.advanceTimersByTime(TOAST_SUCCESS_MS);
        await nextTick();
        expect(titles(wrapper)).not.toContain('A');
    });

    describe('focus pauses the clock like the pointer', () => {
        // A success with **no** link, because a success that carries one is never armed at all
        // (the case below). Its close button is the only focusable thing in it, and it is the
        // last tab stop on the page, which is the whole reason the pause exists.
        it('keeps a success up while focus is inside it, and gives the full time back after', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            const close = wrapper.get<HTMLElement>('[data-testid="toast-close"]');
            close.element.focus();
            await nextTick();
            expect(document.activeElement).toBe(close.element);

            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 3);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);

            close.element.blur();
            await nextTick();
            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 1);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);
            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        // There is no case here for `focusOut`'s "focus moved between my own controls" guard,
        // and that is a finding rather than a gap. The guard cannot be observed through the
        // clock: `ToastHost.vue`'s comment on it carries the measured event sequence and the
        // reason. A case driving a lone `focusout` would go red if the guard were deleted, but
        // it would pin a sequence no browser produces, under a title about behaviour it does
        // not establish — which is the shape this slice spent a round removing. If you add one,
        // title it after the handler, not after the user.

        it('stays paused when the pointer leaves a toast that still holds focus', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            const item = wrapper.get('[data-testid="toast-success"]');
            await item.trigger('mouseenter');
            wrapper.get<HTMLElement>('[data-testid="toast-close"]').element.focus();
            await item.trigger('mouseleave');

            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 2);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);
        });
    });

    it('keeps an error as an alert until it is closed', async () => {
        const wrapper = mountHost();
        toast.error('Saving failed', 'The job is closed.');
        await nextTick();

        const item = wrapper.find('[data-testid="toast-error"]');
        expect(item.attributes('role')).toBe('alert');
        expect(item.attributes('aria-live')).toBe('assertive');
        expect(item.text()).toContain('Saving failed');
        expect(item.text()).toContain('The job is closed.');

        vi.advanceTimersByTime(60_000);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-error"]').exists()).toBe(true);

        await wrapper.find('[data-testid="toast-close"]').trigger('click');
        expect(wrapper.find('[data-testid="toast-error"]').exists()).toBe(false);
    });

    it('words an error that has no message from the label contract', async () => {
        const wrapper = mountHost();
        toast.error('Saving failed');
        await nextTick();

        expect(wrapper.get('[data-testid="toast-message"]').text()).toBe(
            'Something went wrong. Please try again.',
        );
    });

    it('takes that fallback, the dismiss name and the link word from the application', async () => {
        const Provided = defineComponent({
            setup() {
                provideUiLabels({
                    writeError: 'Es ist ein Fehler aufgetreten.',
                    dismiss: 'Hinweis schließen',
                    toastOpen: 'Öffnen →',
                });
                return () => h(ToastHost);
            },
        });
        const wrapper = mount(Provided, {
            attachTo: document.body,
            global: { components: { RouterLink: RouterLinkStub }, stubs: { teleport: true } },
        });
        mounted.push(wrapper);
        toast.error('Saving failed');
        toast.success('Job saved', { to: '/jobs/7' });
        await nextTick();

        expect(wrapper.get('[data-testid="toast-message"]').text()).toBe(
            'Es ist ein Fehler aufgetreten.',
        );
        expect(wrapper.get('[data-testid="toast-close"]').attributes('aria-label')).toBe(
            'Hinweis schließen',
        );
        expect(wrapper.get('[data-testid="toast-link"]').text()).toBe('Öffnen →');
    });

    it('closes with the labelled close control', async () => {
        const wrapper = mountHost();
        toast.success('Job saved');
        await nextTick();

        const close = wrapper.find('[data-testid="toast-close"]');
        expect(close.attributes('aria-label')).toBe('Dismiss notice');

        await close.trigger('click');
        expect(wrapper.find('[data-testid="toast-success"]').exists()).toBe(false);
    });

    it('renders the link through the global RouterLink and dismisses when followed', async () => {
        const wrapper = mountHost();
        toast.success('Job opened', { to: '/jobs/7', label: 'To the job →' });
        toast.success('No label', { to: '/x' });
        await nextTick();

        const links = wrapper.findAll('a[data-testid="toast-link"]');
        expect(links.map((link) => link.text())).toEqual(['Open →', 'To the job →']);
        expect(links[1]?.attributes('href')).toBe('/jobs/7');

        await links[1]!.trigger('click');
        expect(wrapper.text()).not.toContain('Job opened');
        expect(wrapper.text()).toContain('No label');
    });

    it('stacks the newest on top', async () => {
        const wrapper = mountHost();
        toast.success('First');
        toast.error('Second');
        await nextTick();

        expect(titles(wrapper)).toEqual(['Second', 'First']);
    });

    describe('the auto-dismiss duration', () => {
        it('takes another duration as a prop', async () => {
            const wrapper = mountHost({ props: { duration: 1_000 } });
            toast.success('Quick');
            await nextTick();

            vi.advanceTimersByTime(999);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Quick']);

            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        it('never dismisses a success when it is null', async () => {
            const wrapper = mountHost({ props: { duration: null } });
            toast.success('Stays');
            await nextTick();

            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 10);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Stays']);
            expect(vi.getTimerCount()).toBe(0);
        });

        it('stops the clock of toasts already up when it becomes null, and restarts it after', async () => {
            const wrapper = mountHost();
            toast.success('Up');
            await nextTick();
            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 1);

            await wrapper.setProps({ duration: null });
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 5);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Up']);

            await wrapper.setProps({ duration: 500 });
            vi.advanceTimersByTime(500);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });
    });

    // Two entries and two clocks. An entry can leave by three doors (its timer, its close
    // control, a newer toast pushing it past the limit) and the clock must not outlive any.
    describe('a queue whose entries outlive their own timers', () => {
        it('does not fire a timer against an entry dismissed by hand', async () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();

            await wrapper.get('[data-testid="toast-close"]').trigger('click');
            expect(dismiss).toHaveBeenCalledTimes(1);

            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 2);
            await nextTick();

            // The hand's call is the only one: the timer that was armed for the entry went with it.
            expect(dismiss).toHaveBeenCalledTimes(1);
            expect(vi.getTimerCount()).toBe(0);
        });

        it('arms no clock for the first toast after it was closed by hand, and the second runs its own', async () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            const wrapper = mountHost();
            toast.success('First');
            await nextTick();
            const first = useId(wrapper, 'First');

            // One millisecond before the first one's own clock runs out it is closed by hand,
            // and a second toast arrives in the same tick, before the host has seen the first go.
            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 1);
            await wrapper.get('[data-testid="toast-close"]').trigger('click');
            toast.success('Second');
            await nextTick();
            const second = useId(wrapper, 'Second');
            // State, not a call: exactly one clock is running, and it is the second's.
            expect(vi.getTimerCount()).toBe(1);

            // The first one's clock would have fired here.
            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Second']);
            expect(dismiss.mock.calls.map(([id]) => id)).toEqual([first]);

            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 2);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Second']);

            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
            expect(dismiss.mock.calls.map(([id]) => id)).toEqual([first, second]);
        });

        it('drops the clock of an entry a newer toast pushed past the limit', async () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            const wrapper = mountHost();
            toast.success('a');
            await nextTick();
            toast.success('b');
            toast.success('c');
            toast.success('d');
            await nextTick();
            expect(titles(wrapper)).toEqual(['d', 'c', 'b']);

            vi.advanceTimersByTime(TOAST_SUCCESS_MS);
            await nextTick();

            // Three clocks fired, for the three that were there. `a` had none left to fire.
            expect(dismiss).toHaveBeenCalledTimes(3);
            expect(titles(wrapper)).toEqual([]);
        });

        it('does not arm a clock for an entry that left while it was hovered', async () => {
            const dismiss = vi.spyOn(toast, 'dismiss');
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            const item = wrapper.get('[data-testid="toast-success"]');
            await item.trigger('mouseenter');

            // It is dismissed from elsewhere while the pointer is on it; the pointer then
            // leaves the element that is already gone.
            toast.dismiss(Number(item.attributes('data-toast-id')));
            await nextTick();
            dismiss.mockClear();
            await item.trigger('mouseleave');

            expect(vi.getTimerCount()).toBe(0);
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 2);
            expect(dismiss).not.toHaveBeenCalled();
        });

        it('leaves no clock behind when the host unmounts', async () => {
            const wrapper = mountHost();
            toast.success('a');
            await nextTick();
            expect(vi.getTimerCount()).toBe(1);

            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);
            expect(vi.getTimerCount()).toBe(0);
        });
    });

    describe('the icon slots', () => {
        it('draws a check for a success and a bang for an error by default', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            toast.error('Saving failed');
            await nextTick();

            expect(wrapper.find('[data-testid="toast-success"] svg path').exists()).toBe(true);
            expect(wrapper.get('[data-testid="toast-error"]').text()).toContain('!');
            expect(wrapper.get('[data-testid="toast-close"] svg').attributes('aria-hidden')).toBe(
                'true',
            );
        });

        it('takes its own glyphs through success-icon, error-icon and close-icon', async () => {
            const wrapper = mountHost({
                slots: {
                    'success-icon': '<i data-testid="mine-ok">ok</i>',
                    'error-icon': '<i data-testid="mine-bad">no</i>',
                    'close-icon': '<i data-testid="mine-close">x</i>',
                },
            });
            toast.success('Job saved');
            toast.error('Saving failed');
            await nextTick();

            expect(
                wrapper.find('[data-testid="toast-success"] [data-testid="mine-ok"]').exists(),
            ).toBe(true);
            expect(
                wrapper.find('[data-testid="toast-error"] [data-testid="mine-bad"]').exists(),
            ).toBe(true);
            expect(wrapper.findAll('[data-testid="mine-close"]')).toHaveLength(2);
            expect(wrapper.find('[data-testid="toast-success"] svg').exists()).toBe(false);
            expect(wrapper.get('[data-testid="toast-error"]').text()).not.toContain('!');
        });
    });

    describe('colour', () => {
        // The whole family names roles. A fixed palette utility or a `dark:` variant here is
        // either a hue that no theme can recolour or a role restated by hand (CLAUDE.md, §3 and §5a).
        it('names roles only, with no fixed palette and no dark variant', async () => {
            const wrapper = mountHost();
            toast.success('Job saved', { to: '/jobs/7' });
            toast.error('Saving failed');
            await nextTick();

            const html = wrapper.html();
            expect(html).not.toMatch(/dark:/);
            expect(html).not.toMatch(
                /\b(?:bg|text|border|ring|border-l)-(?:white|black|gray|red|emerald|teal)\b/,
            );
            expect(html).toContain('bg-popover');
            expect(html).toContain('border-l-success');
            expect(html).toContain('border-l-destructive');
            expect(html).toContain('text-success-on-wash');
            expect(html).toContain('text-destructive-on-wash');
        });

        it('draws the focus ring of the control-state recipe on both controls', async () => {
            const wrapper = mountHost();
            toast.success('Job saved', { to: '/jobs/7' });
            await nextTick();

            for (const selector of ['[data-testid="toast-close"]', '[data-testid="toast-link"]']) {
                const classes = wrapper.get(selector).classes();
                for (const cls of [
                    'outline-none',
                    'focus-visible:ring-2',
                    'focus-visible:ring-ring',
                    'focus-visible:ring-offset-2',
                    'focus-visible:ring-offset-background',
                ]) {
                    expect(classes, `${selector} ${cls}`).toContain(cls);
                }
            }
        });
    });

    describe('beside a Dialog', () => {
        it('stacks above the dialog panel, which is at z-50', async () => {
            toast.success('Job saved');
            const dialog = mount(Dialog, {
                props: { open: true, title: 'Edit' },
                attachTo: document.body,
            });
            mounted.push(dialog);
            const wrapper = mountHost();
            await flushPromises();

            const panel = document.querySelector('[role="dialog"]');
            const toastZ = zOf(wrapper.get('[data-testid="toast-host"]').classes());
            const panelZ = zOf([...(panel?.classList ?? [])]);
            // The scrim is what a toast actually has to clear; it has its own class list — and
            // its half of this case has had its own red run: lowering **only** the overlay's
            // `z-50` to `z-40` in `Dialog.vue` fails this and nothing else. Earlier it had only
            // been watched failing through a mutation that moved the panel and the scrim together.
            const overlayZ = zOf([
                ...(document.querySelector('[data-testid="dialog-overlay"]')?.classList ?? []),
            ]);
            expect(panelZ).toBe(50);
            expect(overlayZ).toBe(50);
            expect(toastZ).toBeGreaterThan(panelZ);
            expect(toastZ).toBeGreaterThan(overlayZ);
        });

        it('renders into body, outside the app root, with the attribute the dialog looks for', async () => {
            const root = document.createElement('div');
            document.body.appendChild(root);
            const wrapper = mount(ToastHost, {
                attachTo: root,
                global: { components: { RouterLink: RouterLinkStub } },
            });
            mounted.push(wrapper);
            toast.success('Job saved');
            await nextTick();

            const host = document.querySelector('[data-testid="toast-host"]');
            expect(host?.parentElement).toBe(document.body);
            expect(host?.hasAttribute(TOAST_HOST_ATTRIBUTE)).toBe(true);
            expect(root.contains(host)).toBe(false);
        });

        it('stays out of the aria-hidden set of an open Dialog, so errors are still announced', async () => {
            const root = document.createElement('div');
            document.body.appendChild(root);
            toast.error('Saving failed');
            const host = mount(ToastHost, { attachTo: root });
            mounted.push(host);
            const dialog = mount(Dialog, {
                props: { open: true, title: 'Open' },
                slots: { default: '<p>Body</p>' },
                attachTo: root,
            });
            mounted.push(dialog);
            await flushPromises();
            // A toast that arrives while the dialog is open lands in the same host.
            toast.error('Another one');
            await flushPromises();

            const element = document.querySelector('[data-testid="toast-host"]');
            expect(root.getAttribute('aria-hidden')).toBe('true');
            expect(element?.closest('[aria-hidden="true"]')).toBeNull();
            expect(document.querySelectorAll('[role="alert"]')).toHaveLength(2);
        });

        // Until this case the dialog side was exercised against a hand-made element. This one
        // mounts both components and presses the toast's own close control.
        it('carries the toast-host attribute, so a press inside it leaves an open Dialog open', async () => {
            const root = document.createElement('div');
            document.body.appendChild(root);
            const dialog = mount(Dialog, {
                props: { open: true, title: 'Edit the note' },
                slots: { default: '<p>Typed so far</p>' },
                attachTo: root,
            });
            mounted.push(dialog);
            const host = mount(ToastHost, { attachTo: root });
            mounted.push(host);
            toast.error('Saving failed');
            await flushPromises();

            const close = document.querySelector<HTMLElement>('[data-testid="toast-close"]');
            expect(close).not.toBeNull();
            expect(close?.closest(`[${TOAST_HOST_ATTRIBUTE}]`)).not.toBeNull();

            // Reka reads the original event's target; jsdom has no PointerEvent.
            close!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
            await flushPromises();
            close!.click();
            await flushPromises();

            expect(dialog.emitted('update:open')).toBeUndefined();
            expect(document.body.textContent).toContain('Typed so far');
            // The press did its own job: the toast is gone.
            expect(document.querySelector('[data-testid="toast-error"]')).toBeNull();
        });
    });
});

/** The id of the toast showing `title`, read off the element so a test cannot guess it. */
function useId(wrapper: VueWrapper, title: string): number {
    const item = wrapper
        .findAll('[data-toast-id]')
        .find((el) => el.find('[data-testid="toast-title"]').text() === title);
    return Number(item?.attributes('data-toast-id'));
}
