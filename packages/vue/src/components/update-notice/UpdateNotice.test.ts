import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UpdateNotice from './UpdateNotice.vue';

const shown = () => mount(UpdateNotice, { props: { available: true } });

/** Every class on the notice and what is inside it, as one list. */
function classesOf(wrapper: ReturnType<typeof shown>): string[] {
    return [wrapper.element, ...wrapper.element.querySelectorAll('*')]
        .map((el) => el.getAttribute('class') ?? '')
        .join(' ')
        .split(/\s+/)
        .filter(Boolean);
}

describe('UpdateNotice', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('draws nothing while no newer build is known', () => {
        const wrapper = mount(UpdateNotice, { props: { available: false } });

        expect(wrapper.find('[data-testid="update-notice"]').exists()).toBe(false);
        expect(wrapper.text()).toBe('');
    });

    it('takes a position from its consumer', () => {
        // Appending would leave `bottom-4` beside `bottom-8` and let the stylesheet pick: the
        // default has to be gone for the caller's position to take effect.
        const classes = mount(UpdateNotice, {
            props: { available: true },
            attrs: { class: 'bottom-8 left-60' },
        }).classes();

        expect(classes).toEqual(expect.arrayContaining(['bottom-8', 'left-60']));
        expect(classes).not.toContain('bottom-4');
        expect(classes).not.toContain('left-4');
    });

    /**
     * The trap the docblock warns about, pinned where it fails if the behaviour changes.
     * `bottom-*` and `top-*` are different `tailwind-merge` groups, so a cross-axis move does
     * NOT clear the default: a bare `top-4` leaves the notice pinned at both edges and stretched
     * the height of the viewport. The assertion is the trap rather than the cure, because the
     * cure is what a reader would write from the same-axis example above and so proves nothing.
     */
    it('leaves the default edge in place when only the opposite edge is given', () => {
        const both = mount(UpdateNotice, {
            props: { available: true },
            attrs: { class: 'top-4' },
        }).classes();

        expect(both).toContain('top-4');
        expect(both).toContain('bottom-4');

        // And the form the docblock gives, which does clear it.
        const cleared = mount(UpdateNotice, {
            props: { available: true },
            attrs: { class: 'bottom-auto top-4' },
        }).classes();

        expect(cleared).toContain('top-4');
        expect(cleared).not.toContain('bottom-4');
    });

    it('keeps its own live region and test id when a consumer passes those names', () => {
        // The spread sits above the component's own attributes, so `mergeProps` cannot let a
        // consumer's value win: `role="status"` is the live region this family announces from.
        const wrapper = mount(UpdateNotice, {
            props: { available: true },
            attrs: { role: 'presentation', 'data-testid': 'mine' },
        });

        expect(wrapper.attributes('role')).toBe('status');
        expect(wrapper.attributes('data-testid')).toBe('update-notice');
    });

    it('passes other attributes and listeners on to its root', async () => {
        // The class is read from `attrs.class` on its own, so the position cases stay green even
        // if the rest of the attributes stop reaching the root.
        const onClick = vi.fn();
        const wrapper = mount(UpdateNotice, {
            props: { available: true },
            attrs: { id: 'notice', 'data-frame': 'shell', onClick },
        });

        expect(wrapper.attributes('id')).toBe('notice');
        expect(wrapper.attributes('data-frame')).toBe('shell');
        await wrapper.trigger('click');
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('keeps its corner when nothing is passed', () => {
        expect(shown().classes()).toEqual(expect.arrayContaining(['bottom-4', 'left-4']));
    });

    it('says what happened from the label contract', () => {
        const wrapper = shown();

        expect(wrapper.find('[role="status"]').exists()).toBe(true);
        expect(wrapper.text()).toContain('New version available');
        expect(wrapper.get('[data-testid="update-reload"]').text()).toBe('Reload');
    });

    it('emits reload rather than reloading the page itself', async () => {
        // The page may hold unsaved input, so the reload is the application's call.
        const reload = vi.fn();
        vi.stubGlobal('location', { ...window.location, reload });
        const wrapper = shown();

        await wrapper.get('[data-testid="update-reload"]').trigger('click');

        expect(wrapper.emitted('reload')).toHaveLength(1);
        expect(reload).not.toHaveBeenCalled();
    });

    it('emits dismiss', async () => {
        const wrapper = shown();

        await wrapper.get('[data-testid="update-dismiss"]').trigger('click');

        expect(wrapper.emitted('dismiss')).toHaveLength(1);
    });

    it('names its dismiss control for a screen reader', () => {
        const dismiss = shown().get('[data-testid="update-dismiss"]');

        expect(dismiss.element.tagName).toBe('BUTTON');
        expect(dismiss.attributes('aria-label')).toBeTruthy();
        expect(dismiss.text()).toBe('');
    });

    it('draws the dismiss glyph from the icon slot when one is given', () => {
        const own = mount(UpdateNotice, {
            props: { available: true },
            slots: { 'close-icon': '<i data-testid="own-glyph">x</i>' },
        });
        const drawn = shown();

        expect(own.find('[data-testid="update-dismiss"] [data-testid="own-glyph"]').exists()).toBe(
            true,
        );
        // By default it is a drawn icon, not a literal character.
        expect(drawn.find('[data-testid="update-dismiss"] svg').exists()).toBe(true);
        expect(drawn.get('[data-testid="update-dismiss"]').text()).not.toContain('✕');
    });

    it('spends the second line and the glyph at 85 % alpha, not a perceptual mix', () => {
        // The gate measures an sRGB composite (`wash()`). A `color-mix(in oklab, ...)` is another
        // colour, and in dark it can read further from the ground than the pure ink does.
        const wrapper = shown();
        const second = wrapper.get('[data-testid="update-text"]').classes();
        const dismiss = wrapper.get('[data-testid="update-dismiss"]').classes();

        expect(second).toContain('text-primary-foreground/85');
        expect(dismiss).toContain('text-primary-foreground/85');
        const all = classesOf(wrapper);
        // The only mix on the notice is the shadow, and it is in srgb. Every other class, an
        // arbitrary `[color:color-mix(...)]` one included, must carry neither mix nor oklab.
        for (const cls of all.filter((c) => !c.startsWith('shadow-'))) {
            expect(cls, cls).not.toContain('color-mix');
            expect(cls, cls).not.toContain('oklab');
        }
        for (const cls of all.filter((c) => c.startsWith('shadow-'))) {
            expect(cls, cls).not.toContain('oklab');
            expect(cls, cls).toContain('in_srgb');
        }
        // A style attribute would sidestep every class check above.
        for (const el of [wrapper.element, ...wrapper.element.querySelectorAll('*')]) {
            expect(el.hasAttribute('style'), el.tagName).toBe(false);
        }
        // And the 85 stays the measured share: no other alpha on an ink.
        expect(all.filter((c) => /^text-primary-foreground\/\d+$/.test(c))).toEqual([
            'text-primary-foreground/85',
            'text-primary-foreground/85',
        ]);
    });

    it('names a role for every colour it draws', () => {
        const wrapper = shown();
        const classes = classesOf(wrapper).join(' ');

        for (const forbidden of ['bg-white', 'text-white', 'text-gray-', 'dark:', '#', 'rgba']) {
            expect(classes, forbidden).not.toContain(forbidden);
        }
        // Invariant 3: a role, never a ramp rung (`text-teal-700`, `bg-gray-100/50`).
        const rungs = classes
            .split(/\s+/)
            .filter((c) =>
                /^(?:[\w-]+:)*(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|shadow|accent|caret)-[a-z]+-\d{2,3}(?:\/\d+)?$/.test(
                    c,
                ),
            );
        expect(rungs).toEqual([]);
        expect(classes).toContain('bg-primary');
        expect(classes).toContain('text-primary-foreground');
    });
});

describe('UpdateNotice types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof UpdateNotice>['$props']>[] = [
            // @ts-expect-error — the notice writes its own `role`, `status`
            { role: 'textbox' },
        ];
        expect(written).toHaveLength(1);
    });
});
