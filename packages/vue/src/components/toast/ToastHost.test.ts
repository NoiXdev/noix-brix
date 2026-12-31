import { TOAST_SUCCESS_MS, toast } from '@noix-dev/brix-core';
import { TOAST_WARNING_MS } from '@noix-dev/brix-core';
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

/**
 * Draws the teleport's content in place, and keeps it. The stub test-utils ships for `teleport`
 * mounts its content afresh on every render of the host, so an element held across a pause (the
 * close button that has focus, the countdown bar whose animation must not restart) is detached
 * from the document by the first re-render. A real `Teleport` keeps its children (probed: the
 * toast's element survives a hover with the real one and not with that stub).
 */
const TeleportInPlace = defineComponent({
    name: 'TeleportInPlace',
    setup(_props, { slots }) {
        return () => h('div', slots.default?.());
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
            stubs: options.teleport === true ? {} : { teleport: TeleportInPlace },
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

    // The clock keeps its remainder. It used to restart from the full term on leaving, which a
    // visible countdown would draw as a jump back to full; the second assertion is the one that
    // fails if the restart comes back.
    it('pauses while hovered and runs on with the time it had left', async () => {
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
        vi.advanceTimersByTime(999);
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

        // A was hovered before any of its time ran, so leaving gives it the whole term.
        await hovered.trigger('mouseleave');
        vi.advanceTimersByTime(TOAST_SUCCESS_MS);
        await nextTick();
        expect(titles(wrapper)).not.toContain('A');
    });

    describe('focus pauses the clock like the pointer', () => {
        // A success with **no** link, because a success that carries one is never armed at all
        // (the case below). Its close button is the only focusable thing in it, and it is the
        // last tab stop on the page, which is the whole reason the pause exists.
        it('keeps a success up while focus is inside it, and runs on with what was left', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            vi.advanceTimersByTime(2_000);
            const close = wrapper.get<HTMLElement>('[data-testid="toast-close"]');
            close.element.focus();
            await nextTick();
            expect(document.activeElement).toBe(close.element);

            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 3);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);

            close.element.blur();
            await nextTick();
            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 2_000 - 1);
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

    it('draws an error given an empty message as an alert with its title alone', async () => {
        const wrapper = mountHost();
        toast.error('Session expired', '');
        toast.task('Working').error('Task failed', '   ');
        await nextTick();

        const errors = wrapper.findAll('[data-testid="toast-error"]');
        expect(errors).toHaveLength(2);
        for (const item of errors) {
            expect(item.attributes('role')).toBe('alert');
            expect(item.find('[data-testid="toast-title"]').exists()).toBe(true);
            expect(item.find('[data-testid="toast-message"]').exists()).toBe(false);
        }
    });

    it('draws a warning given an empty message with its title alone', async () => {
        const wrapper = mountHost();
        toast.warning('Careful', '');
        await nextTick();

        expect(wrapper.find('[data-testid="toast-warning"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="toast-message"]').exists()).toBe(false);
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
            toast.success('Job saved', { to: '/jobs/7' }, { duration: 6_000 });
            toast.error('Saving failed');
            toast.task('Truing 8 wheels').progress(0.5);
            await nextTick();

            const html = wrapper.html();
            expect(html).toContain('border-l-primary');
            expect(html).toContain('text-primary-on-wash');
            expect(html).toContain('animate-toast-countdown');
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

    describe('the clock rule', () => {
        it('gives an error a clock when that toast names a duration', async () => {
            const wrapper = mountHost();
            toast.error('Parts order failed', null, { duration: 3_000 });
            await nextTick();
            expect(
                wrapper.find('[data-testid="toast-error"] [data-slot="toast-progress"]').exists(),
            ).toBe(true);

            vi.advanceTimersByTime(2_999);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Parts order failed']);
            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        it('gives a success with a link a clock only when that toast names a duration', async () => {
            const wrapper = mountHost();
            toast.success('Job 4417 saved', { to: '/jobs/4417' }, { duration: 2_000 });
            toast.success('Job 4418 saved', { to: '/jobs/4418' });
            await nextTick();

            vi.advanceTimersByTime(2_000);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job 4418 saved']);
            // The one without a duration of its own has no clock and no bar.
            expect(wrapper.find('[data-slot="toast-progress"]').exists()).toBe(false);
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 10);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job 4418 saved']);
        });

        it('lets a toast keep its own duration when the host has none', async () => {
            const wrapper = mountHost({ props: { duration: null } });
            toast.success('Wheel trued', null, { duration: 1_000 });
            toast.success('Chain fitted');
            await nextTick();

            vi.advanceTimersByTime(1_000);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Chain fitted']);
        });

        it('lets a toast switch its clock off with a null duration', async () => {
            const wrapper = mountHost();
            toast.success('Wheel trued', null, { duration: null });
            await nextTick();

            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 10);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Wheel trued']);
            expect(vi.getTimerCount()).toBe(0);
        });

        it('never gives a task a clock, and starts one when it turns into a success in place', async () => {
            const wrapper = mountHost();
            const task = toast.task('Truing 8 wheels');
            await nextTick();
            const id = useId(wrapper, 'Truing 8 wheels');

            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 10);
            await nextTick();
            expect(vi.getTimerCount()).toBe(0);
            expect(wrapper.find('[data-testid="toast-task"]').exists()).toBe(true);

            task.success('Wheels trued');
            await nextTick();
            // The same entry, now a success, with a clock of the full term.
            expect(useId(wrapper, 'Wheels trued')).toBe(id);
            expect(vi.getTimerCount()).toBe(1);
            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 1);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Wheels trued']);
            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        it('holds the new clock of a task that turns into a success under the pointer', async () => {
            const wrapper = mountHost();
            const task = toast.task('Truing 8 wheels');
            await nextTick();
            await wrapper.get('[data-testid="toast-task"]').trigger('mouseenter');

            task.success('Wheels trued');
            await nextTick();
            const item = wrapper.get('[data-testid="toast-success"]');
            expect(item.attributes('data-paused')).toBe('');
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 2);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Wheels trued']);

            await item.trigger('mouseleave');
            vi.advanceTimersByTime(TOAST_SUCCESS_MS);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });
    });

    describe('the window pause', () => {
        const blurWindow = () => window.dispatchEvent(new Event('blur'));
        const focusWindow = () => window.dispatchEvent(new Event('focus'));

        it('holds a clock while the window is away and runs on with what was left', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            vi.advanceTimersByTime(2_000);

            blurWindow();
            await nextTick();
            expect(wrapper.get('[data-testid="toast-success"]').attributes('data-paused')).toBe('');
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 5);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);

            focusWindow();
            await nextTick();
            expect(
                wrapper.get('[data-testid="toast-success"]').attributes('data-paused'),
            ).toBeUndefined();
            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 2_000 - 1);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);
            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        it('holds a clock while the document is hidden', async () => {
            const visibility = vi.spyOn(document, 'visibilityState', 'get');
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();

            visibility.mockReturnValue('hidden');
            document.dispatchEvent(new Event('visibilitychange'));
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 5);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);

            visibility.mockReturnValue('visible');
            document.dispatchEvent(new Event('visibilitychange'));
            vi.advanceTimersByTime(TOAST_SUCCESS_MS);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        // Review Focus 2. Two causes hold one clock; taking either away alone is not enough, and
        // when the last goes the clock has the remainder it had when the first arrived.
        it('runs on only when both pointer and window are gone, with the remainder it had', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            const item = wrapper.get('[data-testid="toast-success"]');
            vi.advanceTimersByTime(1_000);

            await item.trigger('mouseenter');
            vi.advanceTimersByTime(1_000);
            blurWindow();
            vi.advanceTimersByTime(1_000);

            // The pointer leaves first: the window still holds it.
            await item.trigger('mouseleave');
            expect(item.attributes('data-paused')).toBe('');
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 3);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);

            // Back to the window with the pointer on it again: still held.
            await item.trigger('mouseenter');
            focusWindow();
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 3);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);

            await item.trigger('mouseleave');
            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 1_000 - 1);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);
            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        it('ignores the window when pauseOnWindowBlur is false', async () => {
            const wrapper = mountHost({ props: { pauseOnWindowBlur: false } });
            toast.success('Job saved');
            await nextTick();

            blurWindow();
            await nextTick();
            expect(
                wrapper.get('[data-testid="toast-success"]').attributes('data-paused'),
            ).toBeUndefined();
            vi.advanceTimersByTime(TOAST_SUCCESS_MS);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        it('runs a clock on when pauseOnWindowBlur turns false while the window holds it', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            vi.advanceTimersByTime(4_000);
            blurWindow();
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 3);

            await wrapper.setProps({ pauseOnWindowBlur: false });
            vi.advanceTimersByTime(1_999);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);
            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        // The rule the docblock states: at mount only `visibilityState` is read. jsdom's
        // `document.hasFocus()` is false (as is a browser pane's, or a page opened by a script),
        // and reading it would freeze every clock until a focus event that may never come.
        it('starts present when the document has never had focus, and away when it is hidden', async () => {
            vi.spyOn(document, 'hasFocus').mockReturnValue(false);
            const present = mountHost();
            toast.success('Job saved');
            await nextTick();
            expect(
                present.get('[data-testid="toast-success"]').attributes('data-paused'),
            ).toBeUndefined();
            present.unmount();
            mounted.splice(mounted.indexOf(present), 1);
            toast.clear();

            vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
            const hidden = mountHost();
            toast.success('Job saved');
            await nextTick();
            expect(hidden.get('[data-testid="toast-success"]').attributes('data-paused')).toBe('');
            vi.advanceTimersByTime(TOAST_SUCCESS_MS * 3);
            await nextTick();
            expect(titles(hidden)).toEqual(['Job saved']);
        });

        it('listens once per host and stops listening when it unmounts', async () => {
            const windowAdd = vi.spyOn(window, 'addEventListener');
            const windowRemove = vi.spyOn(window, 'removeEventListener');
            const documentAdd = vi.spyOn(document, 'addEventListener');
            const documentRemove = vi.spyOn(document, 'removeEventListener');
            const named = (spy: typeof windowAdd, names: string[]) =>
                spy.mock.calls.filter(([type]) => names.includes(type));

            const wrapper = mountHost();
            expect(named(windowAdd, ['blur', 'focus'])).toHaveLength(2);
            expect(named(documentAdd, ['visibilitychange'])).toHaveLength(1);

            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);
            expect(named(windowRemove, ['blur', 'focus']).map(([, fn]) => fn)).toEqual(
                named(windowAdd, ['blur', 'focus']).map(([, fn]) => fn),
            );
            expect(named(documentRemove, ['visibilitychange'])).toHaveLength(1);
        });
    });

    describe('the countdown bar', () => {
        const bar = (wrapper: VueWrapper) =>
            wrapper.get<HTMLElement>('[data-testid="toast-success"] [data-slot="toast-progress"]');
        const fill = (wrapper: VueWrapper) => bar(wrapper).get<HTMLElement>('span');

        /** A running fill: a fresh animation of the full length, started `elapsed` ms in. */
        const runningFrom = (el: HTMLElement, total: number, elapsed: number) => {
            expect(el.style.animationDuration).toBe(`${total}ms`);
            expect(el.style.animationDelay).toBe(`${-elapsed}ms`);
            expect(el.style.animationName).toBe('');
            expect(el.style.width).toBe('');
        };
        /** A held fill: no animation, frozen at the remainder's share of the length. */
        const heldAt = (el: HTMLElement, total: number, remaining: number) => {
            expect(el.style.animationName).toBe('none');
            expect(el.style.width).toBe(`${(remaining / total) * 100}%`);
        };

        it('is one CSS animation the length of the clock, hidden from assistive technology', async () => {
            const wrapper = mountHost({ props: { duration: 4_000 } });
            toast.success('Job saved');
            await nextTick();

            expect(bar(wrapper).attributes('aria-hidden')).toBe('true');
            expect(bar(wrapper).attributes('role')).toBeUndefined();
            expect(bar(wrapper).classes()).toContain('motion-reduce:hidden');
            expect(fill(wrapper).classes()).toEqual(
                expect.arrayContaining(['bg-success', 'animate-toast-countdown']),
            );
            runningFrom(fill(wrapper).element, 4_000, 0);
            // No timer runs per frame: the clock's one timeout is the only one.
            expect(vi.getTimerCount()).toBe(1);
        });

        it('freezes at the remainder while held, and starts a fresh animation from there after', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            const first = fill(wrapper).element;
            const item = wrapper.get('[data-testid="toast-success"]');
            vi.advanceTimersByTime(1_500);

            await item.trigger('mouseenter');
            expect(item.attributes('data-paused')).toBe('');
            heldAt(fill(wrapper).element, TOAST_SUCCESS_MS, TOAST_SUCCESS_MS - 1_500);

            vi.advanceTimersByTime(60_000);
            await item.trigger('mouseleave');
            expect(item.attributes('data-paused')).toBeUndefined();
            runningFrom(fill(wrapper).element, TOAST_SUCCESS_MS, 1_500);
            // A new element: an animation is restarted only by mounting a new one.
            expect(fill(wrapper).element).not.toBe(first);
        });

        // A cause that arrives on a clock already held changes nothing the bar draws, so it mounts
        // nothing new: the frozen fill stays the same element at the same width.
        it('keeps the same frozen fill when a second cause arrives on a held clock', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            vi.advanceTimersByTime(1_000);
            await wrapper.get('[data-testid="toast-success"]').trigger('mouseenter');
            const frozen = fill(wrapper).element;

            window.dispatchEvent(new Event('blur'));
            await nextTick();
            expect(fill(wrapper).element).toBe(frozen);
            heldAt(fill(wrapper).element, TOAST_SUCCESS_MS, TOAST_SUCCESS_MS - 1_000);
        });

        // A hidden document produces no frames, so a play-state change made while hidden need
        // never reach the animation. The position is therefore derived again on the way back.
        it('starts at remainder over length when the document comes back after five minutes', async () => {
            const visibility = vi.spyOn(document, 'visibilityState', 'get');
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            vi.advanceTimersByTime(2_000);

            visibility.mockReturnValue('hidden');
            document.dispatchEvent(new Event('visibilitychange'));
            await nextTick();
            heldAt(fill(wrapper).element, TOAST_SUCCESS_MS, TOAST_SUCCESS_MS - 2_000);
            vi.advanceTimersByTime(5 * 60_000);

            visibility.mockReturnValue('visible');
            document.dispatchEvent(new Event('visibilitychange'));
            await nextTick();
            runningFrom(fill(wrapper).element, TOAST_SUCCESS_MS, 2_000);
            vi.advanceTimersByTime(TOAST_SUCCESS_MS - 2_000);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        // Review finding M1: a host duration that changes mid-clock restarts the clock with the
        // new length, and the bar restarts with it rather than running on at the old one.
        it('restarts the bar with the clock when the host duration changes mid-clock', async () => {
            const wrapper = mountHost();
            toast.success('Job saved');
            await nextTick();
            const first = fill(wrapper).element;
            vi.advanceTimersByTime(3_000);

            await wrapper.setProps({ duration: 10_000 });
            expect(fill(wrapper).element).not.toBe(first);
            runningFrom(fill(wrapper).element, 10_000, 0);
            vi.advanceTimersByTime(9_999);
            await nextTick();
            expect(titles(wrapper)).toEqual(['Job saved']);
            vi.advanceTimersByTime(1);
            await nextTick();
            expect(titles(wrapper)).toEqual([]);
        });

        it('mounts a bar at the remainder when the mode switches from none mid-clock', async () => {
            const wrapper = mountHost({ props: { progress: 'none' } });
            toast.success('Job saved');
            await nextTick();
            vi.advanceTimersByTime(2_000);

            await wrapper.setProps({ progress: 'edge' });
            runningFrom(fill(wrapper).element, TOAST_SUCCESS_MS, 2_000);

            // And held at that moment, frozen at the remainder.
            await wrapper.get('[data-testid="toast-success"]').trigger('mouseenter');
            await wrapper.setProps({ progress: 'inline' });
            heldAt(fill(wrapper).element, TOAST_SUCCESS_MS, TOAST_SUCCESS_MS - 2_000);
        });

        it('starts a full bar when a task turns into a success in place', async () => {
            const wrapper = mountHost();
            const task = toast.task('Truing 8 wheels');
            await nextTick();
            vi.advanceTimersByTime(4_000);

            task.success('Wheels trued');
            await nextTick();
            runningFrom(fill(wrapper).element, TOAST_SUCCESS_MS, 0);
        });

        it('draws the second line a settled success was given, announced with the toast', async () => {
            const wrapper = mountHost();
            const task = toast.task('Truing 8 wheels', '7 of 8');
            await nextTick();

            task.success('Wheels trued', null, { message: '8 of 8 done' });
            await nextTick();
            const line = wrapper.get('[data-testid="toast-success"] [data-testid="toast-message"]');
            expect(line.text()).toBe('8 of 8 done');
            // Only a running task silences its line; a settled toast is read whole.
            expect(line.attributes('aria-live')).toBeUndefined();
        });

        it('takes the tone of an error that was given a duration', async () => {
            const wrapper = mountHost();
            toast.error('Parts order failed', null, { duration: 3_000 });
            await nextTick();

            const errorFill = wrapper.get<HTMLElement>(
                '[data-testid="toast-error"] [data-slot="toast-progress"] span',
            );
            expect(errorFill.classes()).toContain('bg-destructive');
            expect(errorFill.classes()).not.toContain('bg-success');
            runningFrom(errorFill.element, 3_000, 0);
        });

        it('is drawn only for a toast with a clock', async () => {
            const wrapper = mountHost();
            toast.error('Parts order failed');
            toast.success('Job 4417 saved', { to: '/jobs/4417' });
            await nextTick();

            expect(wrapper.find('[data-slot="toast-progress"]').exists()).toBe(false);
            expect(wrapper.find('[data-paused]').exists()).toBe(false);
        });

        it('sits at the lower edge by default, under the message inline, and nowhere with none', async () => {
            const edge = mountHost();
            toast.success('Job saved');
            await nextTick();
            const item = edge.get('[data-testid="toast-success"]');
            expect(item.attributes('data-progress')).toBe('edge');
            expect(item.classes()).toEqual(expect.arrayContaining(['relative', 'overflow-hidden']));
            expect(bar(edge).element.parentElement).toBe(item.element);
            expect(bar(edge).classes()).toEqual(
                expect.arrayContaining([
                    'absolute',
                    'inset-x-0',
                    'bottom-0',
                    'h-[3px]',
                    'bg-muted',
                ]),
            );
            edge.unmount();
            mounted.splice(mounted.indexOf(edge), 1);
            toast.clear();

            const inline = mountHost({ props: { progress: 'inline' } });
            toast.success('Job saved');
            await nextTick();
            expect(inline.get('[data-testid="toast-success"]').attributes('data-progress')).toBe(
                'inline',
            );
            expect(bar(inline).classes()).toEqual(
                expect.arrayContaining(['h-1', 'flex-1', 'rounded-full', 'bg-muted']),
            );
            // Its own row inside the text column, after the message, not on the toast's edge.
            const column = inline.get('[data-testid="toast-title"]').element.parentElement;
            expect(column?.contains(bar(inline).element)).toBe(true);
            inline.unmount();
            mounted.splice(mounted.indexOf(inline), 1);
            toast.clear();

            const none = mountHost({ props: { progress: 'none' } });
            toast.success('Job saved');
            await nextTick();
            expect(none.get('[data-testid="toast-success"]').attributes('data-progress')).toBe(
                'none',
            );
            expect(none.find('[data-slot="toast-progress"]').exists()).toBe(false);
            // No bar is not no clock.
            vi.advanceTimersByTime(TOAST_SUCCESS_MS);
            await nextTick();
            expect(titles(none)).toEqual([]);
        });
    });

    describe('a task', () => {
        const item = (wrapper: VueWrapper) => wrapper.get('[data-testid="toast-task"]');
        const bar = (wrapper: VueWrapper) =>
            wrapper.get<HTMLElement>('[data-testid="toast-task"] [data-slot="toast-progress"]');

        it('is a polite status in the primary tone with a spinner badge', async () => {
            const wrapper = mountHost();
            toast.task('Syncing the parts shelf', 'Counting stock');
            await nextTick();

            expect(item(wrapper).attributes('role')).toBe('status');
            expect(item(wrapper).attributes('aria-live')).toBe('polite');
            expect(item(wrapper).classes()).toContain('border-l-primary');
            expect(item(wrapper).classes()).not.toContain('border-l-success');
            const badge = item(wrapper).get('[aria-hidden="true"]');
            expect(badge.classes()).toEqual(
                expect.arrayContaining(['bg-primary/10', 'text-primary-on-wash']),
            );
            const spinner = badge.get('svg');
            expect(spinner.attributes('aria-hidden')).toBe('true');
            // It turns, and stands still under reduced motion.
            expect(spinner.classes()).toEqual(
                expect.arrayContaining(['animate-spin', 'motion-reduce:animate-none']),
            );
        });

        // A task is announced when it appears and when it turns into its outcome, not on every
        // report: what changes during the run is kept out of the polite region's reading.
        it.each(['edge', 'inline', 'none'] as const)(
            "keeps a running task's message and percentage out of the announcement (%s)",
            async (mode) => {
                const wrapper = mountHost({ props: { progress: mode } });
                const task = toast.task('Importing the parts list', '8 of 120 parts');
                task.progress(0.5);
                await nextTick();

                expect(item(wrapper).attributes('role')).toBe('status');
                expect(item(wrapper).attributes('aria-atomic')).toBe('false');
                const message = item(wrapper).get('[data-testid="toast-message"]');
                expect(message.attributes('aria-live')).toBe('off');
                const percent = item(wrapper).get('[data-testid="toast-percent"]');
                expect(percent.element.closest('[aria-live="off"]')).not.toBeNull();
                // The bar keeps its value for a user who moves to it.
                if (mode !== 'none') {
                    expect(bar(wrapper).attributes('aria-valuenow')).toBe('50');
                }
            },
        );

        it('leaves a success, an error and a task turned success announced whole', async () => {
            const wrapper = mountHost();
            toast.error('Saving failed', 'Disk full');
            const task = toast.task('Importing the parts list', '8 of 120 parts');
            task.progress(0.5);
            task.success('Parts list imported');
            toast.success('Job saved');
            await nextTick();

            const toasts = wrapper.findAll('[data-toast-id]');
            expect(toasts).toHaveLength(3);
            for (const each of toasts) {
                expect(each.attributes('aria-atomic')).toBeUndefined();
                expect(each.find('[aria-live="off"]').exists()).toBe(false);
            }
        });

        it("makes the message line's text the message, with a percentage after one space", async () => {
            const wrapper = mountHost();
            const lines = () =>
                wrapper
                    .findAll('[data-testid="toast-message"]')
                    .map((line) => line.element.textContent);
            toast.task('Reading').progress(0.5);
            toast.task('Importing', '8 of 120 parts').progress(0.5);
            toast.task('Syncing', 'Counting stock');
            await nextTick();
            expect(lines()).toEqual(['Counting stock', '8 of 120 parts 50%', '50%']);

            toast.clear();
            toast.error('Saving failed', 'Disk full');
            toast.error('Saving failed');
            await nextTick();
            expect(lines()).toEqual(['Something went wrong. Please try again.', 'Disk full']);
        });

        it('takes its own glyph through task-icon', async () => {
            const wrapper = mountHost({
                slots: { 'task-icon': '<i data-testid="mine-task">~</i>' },
            });
            toast.task('Syncing the parts shelf');
            await nextTick();

            expect(item(wrapper).find('[data-testid="mine-task"]').exists()).toBe(true);
            expect(item(wrapper).find('svg.animate-spin').exists()).toBe(false);
        });

        it('draws an indeterminate bar as a progressbar named by the title, with no value', async () => {
            const wrapper = mountHost();
            toast.task('Syncing the parts shelf');
            await nextTick();

            const title = item(wrapper).get('[data-testid="toast-title"]');
            expect(title.attributes('id')).toBeTruthy();
            expect(bar(wrapper).attributes('role')).toBe('progressbar');
            expect(bar(wrapper).attributes('aria-labelledby')).toBe(title.attributes('id'));
            expect(bar(wrapper).attributes('aria-valuemin')).toBe('0');
            expect(bar(wrapper).attributes('aria-valuemax')).toBe('100');
            expect(bar(wrapper).attributes('aria-valuenow')).toBeUndefined();
            expect(bar(wrapper).attributes('aria-hidden')).toBeUndefined();
            expect(bar(wrapper).get('span').classes()).toEqual(
                expect.arrayContaining([
                    'bg-primary',
                    'animate-table-progress',
                    'motion-reduce:animate-none',
                    // Still, in the middle of its track: a third wide, moved by its own width.
                    'w-1/3',
                    'motion-reduce:translate-x-full',
                ]),
            );
            // An indeterminate task shows no percentage anywhere.
            expect(item(wrapper).text()).not.toContain('%');
        });

        it('draws a measured bar with its value and the percentage in the message line', async () => {
            const wrapper = mountHost();
            const task = toast.task('Truing 8 wheels');
            task.progress(0.62, '5 of 8 on the stand');
            await nextTick();

            expect(bar(wrapper).attributes('aria-valuenow')).toBe('62');
            expect(bar(wrapper).get('span').element.style.width).toBe('62%');
            expect(bar(wrapper).get('span').classes()).toContain('bg-primary');
            expect(bar(wrapper).get('span').classes()).not.toContain('animate-table-progress');
            expect(item(wrapper).get('[data-testid="toast-message"]').text()).toBe(
                '5 of 8 on the stand 62%',
            );
            // The edge bar has no figure of its own beside it.
            expect(item(wrapper).findAll('[data-testid="toast-percent"]')).toHaveLength(1);
        });

        it('puts the percentage at the end of the line in the inline mode', async () => {
            const wrapper = mountHost({ props: { progress: 'inline' } });
            const task = toast.task('Truing 8 wheels', '5 of 8 on the stand');
            task.progress(0.625);
            await nextTick();

            expect(item(wrapper).get('[data-testid="toast-message"]').text()).toBe(
                '5 of 8 on the stand',
            );
            const percent = item(wrapper).get('[data-testid="toast-percent"]');
            expect(percent.text()).toBe('63%');
            expect(percent.element.previousElementSibling).toBe(bar(wrapper).element);
            expect(bar(wrapper).attributes('aria-valuenow')).toBe('63');
        });

        it('draws no bar with none, and still says the percentage in the message line', async () => {
            const wrapper = mountHost({ props: { progress: 'none' } });
            const task = toast.task('Truing 8 wheels');
            task.progress(0.5);
            await nextTick();

            expect(item(wrapper).find('[data-slot="toast-progress"]').exists()).toBe(false);
            expect(item(wrapper).find('[role="progressbar"]').exists()).toBe(false);
            expect(item(wrapper).get('[data-testid="toast-message"]').text()).toBe('50%');
        });

        it('closes with its close control and nothing else happens to the task', async () => {
            const wrapper = mountHost();
            const task = toast.task('Truing 8 wheels');
            await nextTick();

            await item(wrapper).get('[data-testid="toast-close"]').trigger('click');
            expect(wrapper.find('[data-testid="toast-task"]').exists()).toBe(false);
            // The outcome still arrives, as a new toast.
            task.success('Wheels trued');
            await nextTick();
            expect(titles(wrapper)).toEqual(['Wheels trued']);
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

describe('ToastHost: the warning and the neutral kind', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        toast.clear();
        vi.restoreAllMocks();
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('draws a warning as a polite status with its message, and closes it after ten seconds', async () => {
        const wrapper = mountHost();
        toast.warning('Two parts are running low', 'Brake pads are under their reorder level.');
        await nextTick();

        const item = wrapper.get('[data-testid="toast-warning"]');
        expect(item.attributes('role')).toBe('status');
        expect(item.attributes('aria-live')).toBe('polite');
        expect(item.attributes('aria-atomic')).toBeUndefined();
        expect(item.get('[data-testid="toast-message"]').text()).toBe(
            'Brake pads are under their reorder level.',
        );

        vi.advanceTimersByTime(TOAST_WARNING_MS - 1);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-warning"]').exists()).toBe(true);
        vi.advanceTimersByTime(1);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-warning"]').exists()).toBe(false);
    });

    it('keeps a warning given a null duration until it is closed, and draws no bar for it', async () => {
        const wrapper = mountHost();
        toast.warning('Stock count is stale', null, { duration: null });
        await nextTick();

        vi.advanceTimersByTime(TOAST_WARNING_MS * 10);
        await nextTick();
        const item = wrapper.get('[data-testid="toast-warning"]');
        expect(item.find('[data-slot="toast-progress"]').exists()).toBe(false);
        // No fallback line: a warning without words shows its title alone.
        expect(item.find('[data-testid="toast-message"]').exists()).toBe(false);

        await wrapper.get('[data-testid="toast-close"]').trigger('click');
        expect(wrapper.find('[data-testid="toast-warning"]').exists()).toBe(false);
    });

    it('draws a neutral toast as a polite status that takes the host duration', async () => {
        const wrapper = mountHost({ props: { duration: 4_000 } });
        toast.neutral('Draft kept');
        await nextTick();

        const item = wrapper.get('[data-testid="toast-neutral"]');
        expect(item.attributes('role')).toBe('status');
        expect(item.attributes('aria-live')).toBe('polite');
        expect(item.find('[data-testid="toast-message"]').exists()).toBe(false);

        vi.advanceTimersByTime(3_999);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-neutral"]').exists()).toBe(true);
        vi.advanceTimersByTime(1);
        await nextTick();
        expect(wrapper.find('[data-testid="toast-neutral"]').exists()).toBe(false);
    });

    it("draws a neutral toast's second line as the other kinds draw theirs, and none for a blank one", async () => {
        const wrapper = mountHost();
        toast.warning('Two parts are running low', 'Brake pads are under their reorder level.');
        toast.neutral('Draft kept', 'The job is still open.');
        toast.neutral('Draft kept', ' ');
        await nextTick();

        const [blank, neutral] = wrapper.findAll('[data-testid="toast-neutral"]');
        const line = neutral!.get('[data-testid="toast-message"]');
        expect(line.text()).toBe('The job is still open.');
        expect(line.attributes('class')).toBe(
            wrapper
                .get('[data-testid="toast-warning"] [data-testid="toast-message"]')
                .attributes('class'),
        );
        expect(neutral!.attributes('role')).toBe('status');
        expect(blank!.find('[data-testid="toast-message"]').exists()).toBe(false);
    });

    it('draws the warning tone: edge, badge and countdown, on the muted track', async () => {
        const wrapper = mountHost();
        toast.warning('Two parts are running low');
        await nextTick();

        const item = wrapper.get('[data-testid="toast-warning"]');
        expect(item.classes()).toContain('border-l-warning');
        const badge = item.get('span[aria-hidden="true"]');
        expect(badge.classes()).toEqual(
            expect.arrayContaining(['bg-warning/10', 'text-warning-on-wash']),
        );
        const track = item.get('[data-slot="toast-progress"]');
        expect(track.classes()).toContain('bg-muted');
        const fill = track.get<HTMLElement>('span');
        expect(fill.classes()).toContain('bg-warning');
        expect(fill.classes()).not.toContain('bg-success');
        expect(fill.element.style.animationDuration).toBe(`${TOAST_WARNING_MS}ms`);
    });

    it('draws the neutral tone: a muted-foreground edge and countdown, a muted badge', async () => {
        const wrapper = mountHost({ props: { progress: 'inline' } });
        toast.neutral('Draft kept');
        await nextTick();

        const item = wrapper.get('[data-testid="toast-neutral"]');
        expect(item.classes()).toContain('border-l-muted-foreground');
        const badge = item.get('span[aria-hidden="true"]');
        expect(badge.classes()).toEqual(expect.arrayContaining(['bg-muted', 'text-foreground']));
        const fill = item.get('[data-slot="toast-progress"] span');
        expect(fill.classes()).toContain('bg-muted-foreground');
        expect(fill.classes()).not.toContain('bg-success');
        expect(wrapper.html()).not.toMatch(/dark:/);
    });

    it('draws a triangle and a speech bubble by default, neither the bang nor the check', async () => {
        const wrapper = mountHost();
        toast.warning('Two parts are running low');
        toast.neutral('Draft kept');
        await nextTick();

        for (const kind of ['warning', 'neutral']) {
            const badge = wrapper.get(`[data-testid="toast-${kind}"] span[aria-hidden="true"]`);
            expect(badge.find('svg').exists(), kind).toBe(true);
            expect(badge.text(), kind).not.toContain('!');
        }
        const warning = wrapper.get('[data-testid="toast-warning"] span[aria-hidden="true"] svg');
        const neutral = wrapper.get('[data-testid="toast-neutral"] span[aria-hidden="true"] svg');
        expect(warning.html()).not.toBe(neutral.html());
        // Not the success's check: a different drawing from the success badge.
        toast.success('Job saved');
        await nextTick();
        const check = wrapper.get('[data-testid="toast-success"] span[aria-hidden="true"] svg');
        expect(check.html()).not.toBe(warning.html());
        expect(check.html()).not.toBe(neutral.html());
    });

    it('takes its own glyphs through warning-icon and neutral-icon', async () => {
        const wrapper = mountHost({
            slots: {
                'warning-icon': '<i data-testid="mine-warn">w</i>',
                'neutral-icon': '<i data-testid="mine-note">n</i>',
            },
        });
        toast.warning('Two parts are running low');
        toast.neutral('Draft kept');
        await nextTick();

        expect(
            wrapper.find('[data-testid="toast-warning"] [data-testid="mine-warn"]').exists(),
        ).toBe(true);
        expect(
            wrapper.find('[data-testid="toast-neutral"] [data-testid="mine-note"]').exists(),
        ).toBe(true);
        expect(wrapper.find('[data-testid="toast-warning"] span[aria-hidden] svg').exists()).toBe(
            false,
        );
    });

    it('turns a task into a warning in place, with the warning clock', async () => {
        const wrapper = mountHost();
        const task = toast.task('Counting stock');
        await nextTick();
        task.warn('Stock counted with gaps', 'Three shelves were skipped.');
        await nextTick();

        const item = wrapper.get('[data-testid="toast-warning"]');
        expect(Number(item.attributes('data-toast-id'))).toBe(task.id);
        expect(item.attributes('aria-atomic')).toBeUndefined();
        expect(item.find('[role="progressbar"]').exists()).toBe(false);
        const fill = item.get<HTMLElement>('[data-slot="toast-progress"] span');
        expect(fill.classes()).toContain('bg-warning');
        expect(fill.element.style.animationDuration).toBe(`${TOAST_WARNING_MS}ms`);
    });
});
