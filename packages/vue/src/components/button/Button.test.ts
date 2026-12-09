import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import Button from './Button.vue';
import { buttonVariants } from '.';

describe('Button', () => {
    it('renders slot content and emits click', async () => {
        const wrapper = mount(Button, { slots: { default: 'Save' } });
        expect(wrapper.text()).toContain('Save');
        await wrapper.trigger('click');
        expect(wrapper.emitted('click')).toHaveLength(1);
    });

    it('keeps the invalid edge at full strength in dark, outline variant included', () => {
        // Halved, the edge measured 2.65-2.98:1 against the page, under the 3:1 an edge needs.
        // The outline variant's `dark:border-input` outranks a bare `aria-invalid:` utility in
        // dark (1.48-1.82:1 when measured), so the dark variant stays, at full strength.
        for (const variant of ['default', 'outline'] as const) {
            const html = mount(Button, { props: { variant } }).html();
            expect(html).toContain('dark:aria-invalid:border-destructive');
            expect(html).not.toContain('dark:aria-invalid:border-destructive/');
        }
    });

    /**
     * CLAUDE.md's control-state recipe, on the component the measurement was taken on. The
     * old string was `focus-visible:border-ring` over `border-transparent` with a
     * `ring-ring/50` halo: the border measured **1.00** against this button's own
     * `bg-primary` fill (`--ring` is the same value as `--primary` in five of the six
     * theme/mode pairs) and the halo 1.79-3.92 against the page, so there was no indication
     * left. Every variant is checked, because a variant can override any of these.
     */
    it('focuses every variant with a full-strength ring on a background gap', () => {
        for (const variant of [
            'default',
            'outline',
            'secondary',
            'ghost',
            'destructive',
            'link',
            'brand',
        ] as const) {
            const classes = mount(Button, { props: { variant } }).classes();
            const where = `variant="${variant}"`;

            expect(classes, where).toContain('focus-visible:ring-ring');
            expect(classes, where).toContain('focus-visible:ring-2');
            expect(classes, where).toContain('focus-visible:ring-offset-2');
            expect(classes, where).toContain('focus-visible:ring-offset-background');
            // An alpha on any of the four, or a tint of the variant's own hue, is the defect
            // this replaces. `ring-destructive/20` measured 1.38-1.44 against the page.
            expect(
                classes.filter((c) => c.startsWith('focus-visible:ring-') && c.includes('/')),
                where,
            ).toEqual([]);
            expect(classes, where).not.toContain('focus-visible:ring-3');
            // The edge is transparent here, so recolouring it buys nothing and hid the rest.
            expect(classes, where).not.toContain('focus-visible:border-ring');
        }
    });

    // The destructive variant's resting state, measured over both grounds a button sits on (the
    // page, and a dialog's panel, which in dark is the lighter of the two). The ink is the
    // contract's own `--destructive-on-wash`: it differs from `--destructive` in exactly one
    // place, kingfisher light, where it takes 4.11 to 4.63. The dark wash is 10%: at 20% a
    // button on a panel measured 4.29 in graphite dark, at 10% it is 5.09. Hover is not pinned
    // here because it is known to fail and is parked.
    it('inks the destructive variant with the gated wash ink on a 10% wash in both modes', () => {
        const classes = mount(Button, { props: { variant: 'destructive' } }).classes();
        expect(classes).toContain('text-destructive-on-wash');
        expect(classes).not.toContain('text-destructive');
        expect(classes).toContain('bg-destructive/10');
        expect(classes).toContain('dark:bg-destructive/10');
        expect(classes).not.toContain('dark:bg-destructive/20');
    });

    // PARKED, deliberately pinned. The destructive hover wash (20% light, 30% dark) deepens under
    // an unchanged ink and is below 4.5 in five of six pairs: 3.83 in kingfisher light and 3.58
    // in graphite dark on a panel. It needs a different hover treatment, which is a design
    // decision that belongs to the owner. This pins the classes, not the figure, so that nudging
    // an alpha in good faith cannot quietly turn one failing pairing into a differently failing
    // one. When the owner decides, this is the test that has to change.
    it('keeps the destructive hover classes exactly as they were, pending a design decision', () => {
        const classes = mount(Button, { props: { variant: 'destructive' } }).classes();
        expect(classes).toContain('hover:bg-destructive/20');
        expect(classes).toContain('dark:hover:bg-destructive/30');
        expect(
            classes.filter((c) => c.includes('hover:') && c.includes('destructive')).sort(),
        ).toEqual(['dark:hover:bg-destructive/30', 'hover:bg-destructive/20']);
    });

    it('respects the disabled attribute', async () => {
        const wrapper = mount(Button, { attrs: { disabled: '' }, slots: { default: 'X' } });
        expect(wrapper.attributes('disabled')).toBeDefined();
    });

    // Fill and ink together, not the fill alone: the ink was pinned by nothing, so a
    // default button could have been given `text-white` — unreadable on the light
    // `--primary` every theme binds in dark mode — with this suite still green. This is
    // the most-used variant, and `--primary-foreground` on `--primary` is the pair
    // `contract.json` gates, which is what makes the two safe together.
    it('fills and inks the default variant from the gated primary pair', () => {
        const classes = mount(Button, { slots: { default: 'X' } }).classes();
        expect(classes).toContain('bg-primary');
        expect(classes).toContain('text-primary-foreground');
        expect(classes).not.toContain('text-white');
    });

    describe('variant="brand"', () => {
        // Both stops name the role token (`var(--primary)`) rather than Tailwind's
        // `--color-primary` alias: `inline` is documented as not emitting the alias, so a
        // value that leant on it would depend on an implementation detail that has moved
        // inside 4.x. Pinning the exact string is how the role reference stays.
        //
        // The dark arm exists because the second stop moves away from the ink, and which
        // way that is depends on the mode: light modes ink in white and darken, dark modes
        // ink in a deep hue and lighten. Mixed the wrong way, the far corner of the
        // gradient drops below AA — measured at 4.00 and 3.84 in two of the three themes.
        const gradient =
            'bg-[linear-gradient(135deg,var(--primary)_0%,color-mix(in_oklab,var(--primary)_84%,black)_100%)]';
        const darkGradient =
            'dark:bg-[linear-gradient(135deg,var(--primary)_0%,color-mix(in_oklab,var(--primary)_84%,white)_100%)]';

        it('renders the brand gradient with the primary ink and a lifted shadow', () => {
            const wrapper = mount(Button, {
                props: { variant: 'brand' },
                slots: { default: 'Sign in' },
            });
            expect(wrapper.classes()).toEqual(
                expect.arrayContaining([
                    gradient,
                    darkGradient,
                    'text-primary-foreground',
                    'shadow-[0_8px_18px_-8px_color-mix(in_srgb,var(--primary)_55%,transparent)]',
                ]),
            );
            expect(wrapper.attributes('data-variant')).toBe('brand');
        });

        // Fill and ink come from the pair `contract.json` gates, so a theme cannot put
        // unreadable ink on this button without `pnpm theme:check` failing. White ink on
        // a mid-brand hue is exactly what that gate exists to stop: it measured 3.28 in
        // one of the three shipped themes.
        it('fills and inks from the gated primary pair, never from a brand rung', () => {
            const classes = mount(Button, { props: { variant: 'brand' } }).classes();
            expect(classes).toContain('text-primary-foreground');
            expect(classes).not.toContain('text-white');
            const fills = classes.filter((c) => c.includes('linear-gradient'));
            // Without this the loop below passes on a variant that lost its gradient.
            expect(fills).toHaveLength(2);
            for (const cls of fills) {
                expect(cls, cls).toContain('var(--primary)');
                expect(cls, cls).not.toContain('var(--brand');
            }
        });

        it('drops the shadow when disabled so the button reads as waiting, not broken', () => {
            const wrapper = mount(Button, {
                props: { variant: 'brand' },
                attrs: { disabled: '' },
                slots: { default: 'Sign in' },
            });
            expect(wrapper.classes()).toContain('disabled:shadow-none');
        });

        // Dropping the shadow is this variant's own disabled treatment; the fade is the
        // recipe's shared `opacity-50`. It used to fade further, at `opacity-40`, which made
        // one variant read as a different kind of unavailable from every other control.
        it('fades at the shared disabled opacity, like every other control', () => {
            const classes = mount(Button, { props: { variant: 'brand' } }).classes();
            expect(classes).toContain('disabled:opacity-50');
            expect(classes.filter((c) => c.startsWith('disabled:opacity-'))).toEqual([
                'disabled:opacity-50',
            ]);
        });

        it('grows the shadow on hover', () => {
            const classes = mount(Button, { props: { variant: 'brand' } }).classes();
            expect(classes).toContain(
                'hover:shadow-[0_10px_22px_-8px_color-mix(in_srgb,var(--primary)_65%,transparent)]',
            );
        });

        // The shadow is elevation under this button's own fill, so it tints from the same
        // role the fill does. `--brand` would be a different hue wherever a theme binds
        // `--primary` to another rung — under one of the three shipped themes the glow
        // would be a brighter cyan than the button casting it. A literal colour would be
        // worse again: one palette's hue in every theme.
        it('tints the shadow from the same role as the fill', () => {
            const shadows = mount(Button, { props: { variant: 'brand' } })
                .classes()
                .filter((cls) => cls.includes('shadow-['));
            // Collected first and counted: a loop over an empty list proves nothing, and
            // this variant's shadows are the two the rule is about.
            expect(shadows).toHaveLength(2);
            for (const cls of shadows) {
                expect(cls, cls).toContain('var(--primary)');
            }
        });

        it('leaves the default variant solid, shadowless and at the shared disabled opacity', () => {
            const classes = mount(Button, { slots: { default: 'X' } }).classes();
            expect(classes).toContain('bg-primary');
            expect(classes).toContain('disabled:opacity-50');
            expect(classes).not.toContain(gradient);
            expect(classes).not.toContain('disabled:shadow-none');
            expect(classes.some((c) => c.startsWith('shadow-'))).toBe(false);
        });
    });

    describe('size="xl"', () => {
        it('renders the tall, bold entry-surface geometry', () => {
            const wrapper = mount(Button, { props: { size: 'xl' }, slots: { default: 'X' } });
            expect(wrapper.classes()).toEqual(
                expect.arrayContaining([
                    'h-13',
                    'px-5',
                    'text-[15px]',
                    'font-bold',
                    'rounded-xl',
                    'gap-2.5',
                    '[&_svg:not([class*=size-])]:size-[18px]',
                ]),
            );
            expect(wrapper.attributes('data-size')).toBe('xl');
        });

        it('replaces the compact geometry instead of fighting it', () => {
            const classes = mount(Button, { props: { size: 'xl' } }).classes();
            for (const compactClass of [
                'h-8',
                'gap-1.5',
                'px-2.5',
                'rounded-lg',
                'text-sm',
                'font-medium',
                '[&_svg:not([class*=size-])]:size-4',
            ]) {
                expect(classes).not.toContain(compactClass);
            }
        });

        it('keeps the default size compact', () => {
            const classes = mount(Button, { slots: { default: 'X' } }).classes();
            expect(classes).toEqual(
                expect.arrayContaining(['h-8', 'px-2.5', 'rounded-lg', 'text-sm', 'font-medium']),
            );
            expect(classes).not.toContain('h-13');
            expect(classes).not.toContain('font-bold');
        });

        it('combines with the outline variant', () => {
            const classes = mount(Button, { props: { variant: 'outline', size: 'xl' } }).classes();
            expect(classes).toEqual(
                expect.arrayContaining(['border-border', 'bg-background', 'h-13', 'rounded-xl']),
            );
        });

        it('lets a caller class override the xl height', () => {
            const classes = mount(Button, {
                props: { size: 'xl', class: 'h-12 text-sm' },
            }).classes();
            expect(classes).toContain('h-12');
            expect(classes).not.toContain('h-13');
            expect(classes).toContain('text-sm');
            expect(classes).not.toContain('text-[15px]');
        });
    });

    describe('loading', () => {
        const attached: { unmount: () => void }[] = [];
        afterEach(() => {
            for (const wrapper of attached.splice(0)) wrapper.unmount();
        });

        const LOADING_CLASSES = [
            'aria-busy:cursor-progress',
            'aria-busy:[&>[data-icon=inline-start]:not([data-slot=spinner])]:hidden',
        ];

        it("keeps today's button without loading", () => {
            const wrapper = mount(Button, { slots: { default: 'Save job' } });
            const el = wrapper.element as HTMLElement;
            // The exact class string of today: the recipe and nothing the loading state adds.
            expect(el.className).toBe(buttonVariants({}));
            for (const name of ['aria-busy', 'aria-disabled', 'data-loading', 'disabled']) {
                expect(el.hasAttribute(name), name).toBe(false);
            }
            expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(false);
            expect(el.innerHTML).toBe('Save job');
            const off = mount(Button, {
                props: { loading: false },
                slots: { default: 'Save job' },
            });
            expect(off.html()).toBe(wrapper.html());
        });

        it('marks a busy button', () => {
            const wrapper = mount(Button, {
                props: { loading: true },
                slots: { default: 'Save job' },
            });
            const el = wrapper.element as HTMLElement;
            expect(el.getAttribute('aria-busy')).toBe('true');
            expect(el.getAttribute('aria-disabled')).toBe('true');
            expect(el.hasAttribute('data-loading')).toBe(true);
            // The name is unchanged: the spinner says nothing.
            expect(el.textContent).toBe('Save job');
            const spinner = el.firstElementChild!;
            expect(spinner.getAttribute('data-slot')).toBe('spinner');
            expect(spinner.getAttribute('aria-hidden')).toBe('true');
            expect(spinner.getAttribute('data-icon')).toBe('inline-start');
            expect(spinner.classList.contains('size-3.5')).toBe(true);
            for (const cls of LOADING_CLASSES) expect(el.classList.contains(cls), cls).toBe(true);
            // Busy is not unavailable: no native disabled, and the button stays a tab stop.
            expect(el.hasAttribute('disabled')).toBe(false);
            expect(el.getAttribute('tabindex')).toBeNull();
        });

        it('ignores a press while loading', async () => {
            const onClick = vi.fn();
            const onSubmit = vi.fn((event: Event) => event.preventDefault());
            const host = mount(
                defineComponent({
                    render: () =>
                        h('form', { onSubmit }, [
                            h(Button, { type: 'submit', loading: true, onClick }, () => 'Save job'),
                        ]),
                }),
                { attachTo: document.body },
            );
            attached.push(host);
            await new Promise((resolve) => setTimeout(resolve, 10));
            const button = host.get('button').element as HTMLButtonElement;
            button.focus();
            // A press, and the click a browser makes of Enter and of Space on a native button.
            button.click();
            button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            button.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }));
            button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            expect(onClick).not.toHaveBeenCalled();
            expect(onSubmit).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(button);
            // Drawn at full strength: nothing but the recipe's `disabled:` branch fades it.
            expect(Array.from(button.classList)).not.toContain('opacity-50');
            expect(button.matches(':disabled')).toBe(false);
        });

        it('takes presses again once it is no longer busy', async () => {
            const onClick = vi.fn();
            const wrapper = mount(Button, {
                props: { loading: true, onClick },
                slots: { default: 'Save job' },
                attachTo: document.body,
            });
            attached.push(wrapper);
            await new Promise((resolve) => setTimeout(resolve, 10));
            (wrapper.element as HTMLElement).click();
            expect(onClick).not.toHaveBeenCalled();
            await wrapper.setProps({ loading: false });
            await new Promise((resolve) => setTimeout(resolve, 10));
            (wrapper.element as HTMLElement).click();
            expect(onClick).toHaveBeenCalledTimes(1);
            expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(false);
            expect(wrapper.attributes('aria-busy')).toBeUndefined();
        });

        it("puts the spinner in the leading icon's place", () => {
            const wrapper = mount(Button, {
                props: { loading: true, variant: 'outline' },
                slots: {
                    default: () => [
                        h('svg', { 'data-icon': 'inline-start', 'data-testid': 'icon' }),
                        'Send quote',
                    ],
                },
            });
            const el = wrapper.element as HTMLElement;
            const children = Array.from(el.children);
            expect(
                children.map(
                    (child) => child.getAttribute('data-slot') ?? child.getAttribute('data-testid'),
                ),
            ).toEqual(['spinner', 'icon']);
            // The marked icon is a direct child, so the busy rule hides it and the spinner, which
            // carries the same mark, is excluded from that rule by its own slot.
            expect(el.classList.contains(LOADING_CLASSES[1]!)).toBe(true);
            expect(children[0]!.getAttribute('data-icon')).toBe('inline-start');
        });

        it('adds the spinner before an unmarked label', () => {
            const wrapper = mount(Button, {
                props: { loading: true },
                slots: { default: 'Save job' },
            });
            const el = wrapper.element as HTMLElement;
            // What is drawn, in order: the spinner, then the label (empty anchors left out).
            const drawn = Array.from(el.childNodes).filter(
                (node) => node.nodeType === Node.ELEMENT_NODE || node.textContent !== '',
            );
            expect(drawn).toHaveLength(2);
            expect((drawn[0] as Element).getAttribute('data-slot')).toBe('spinner');
            expect(drawn[1]!.textContent).toBe('Save job');
        });

        it('lets disabled win', () => {
            const wrapper = mount(Button, {
                props: { loading: true },
                attrs: { disabled: '' },
                slots: { default: 'Delete job' },
            });
            const el = wrapper.element as HTMLButtonElement;
            expect(el.disabled).toBe(true);
            expect(el.getAttribute('aria-busy')).toBe('true');
            expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(true);
        });

        it('stays busy as a link', async () => {
            const onClick = vi.fn();
            const wrapper = mount(Button, {
                props: { loading: true, as: 'a', onClick },
                attrs: { href: '#/jobs/1042' },
                slots: { default: 'Open job' },
                attachTo: document.body,
            });
            attached.push(wrapper);
            await new Promise((resolve) => setTimeout(resolve, 10));
            const el = wrapper.element as HTMLAnchorElement;
            expect(el.tagName).toBe('A');
            expect(el.getAttribute('aria-disabled')).toBe('true');
            expect(el.getAttribute('aria-busy')).toBe('true');
            const click = new MouseEvent('click', { bubbles: true, cancelable: true });
            el.dispatchEvent(click);
            expect(click.defaultPrevented).toBe(true);
            expect(onClick).not.toHaveBeenCalled();
        });

        it('busies the element drawn with asChild, and draws no spinner into it', async () => {
            const onClick = vi.fn();
            const wrapper = mount(Button, {
                props: { loading: true, asChild: true },
                slots: { default: () => h('a', { href: '#/jobs', onClick }, 'Jobs') },
                attachTo: document.body,
            });
            attached.push(wrapper);
            await new Promise((resolve) => setTimeout(resolve, 10));
            const el = wrapper.element as HTMLAnchorElement;
            expect(el.tagName).toBe('A');
            expect(el.getAttribute('aria-busy')).toBe('true');
            expect(el.getAttribute('aria-disabled')).toBe('true');
            expect(el.textContent).toBe('Jobs');
            expect(el.querySelector('[data-slot="spinner"]')).toBeNull();
            const click = new MouseEvent('click', { bubbles: true, cancelable: true });
            el.dispatchEvent(click);
            expect(click.defaultPrevented).toBe(true);
            expect(onClick).not.toHaveBeenCalled();
        });
    });
});
