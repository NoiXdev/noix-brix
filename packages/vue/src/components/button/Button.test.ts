import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, onMounted, ref } from 'vue';
import MenuContent from '../menu/MenuContent.vue';
import MenuItem from '../menu/MenuItem.vue';
import MenuRoot from '../menu/MenuRoot.vue';
import MenuTrigger from '../menu/MenuTrigger.vue';
import PopoverPanel from '../popover-panel/PopoverPanel.vue';
import { cn } from '../../lib/cn';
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
            'destructive-solid',
            'warning',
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
    // button on a panel measured 4.29 in graphite dark, at 10% it is 5.09. Its hover is pinned
    // below.
    it('inks the destructive variant with the gated wash ink on a 10% wash in both modes', () => {
        const classes = mount(Button, { props: { variant: 'destructive' } }).classes();
        expect(classes).toContain('text-destructive-on-wash');
        expect(classes).not.toContain('text-destructive');
        expect(classes).toContain('bg-destructive/10');
        expect(classes).toContain('dark:bg-destructive/10');
        expect(classes).not.toContain('dark:bg-destructive/20');
    });

    // The warning variant is the destructive recipe in the warning role (stage 14, `contract.json`):
    // rest is the badge's and the callout's own entries. Its hover follows the destructive one
    // (stage 18, F3-6): a solid `--warning` under `--warning-foreground`, the contract's pair
    // (5.02 in every light mode), restated under `dark:`. Pinning the classes keeps the entries
    // true to what is drawn.
    it('draws the warning variant as a 10% warning wash under the gated wash ink', () => {
        const classes = mount(Button, { props: { variant: 'warning' } }).classes();
        expect(classes).toContain('bg-warning/10');
        expect(classes).toContain('dark:bg-warning/10');
        expect(classes).toContain('text-warning-on-wash');
        expect(classes).not.toContain('text-warning');
        expect(classes.filter((c) => c.includes('hover:')).sort()).toEqual([
            'dark:hover:bg-warning',
            'hover:bg-warning',
            'hover:text-warning-foreground',
        ]);
    });

    // Stage 18, F3-5 option A: under the pointer the wash variant turns into the solid variant's
    // rest, `--destructive-foreground` on a solid `--destructive` (4.90 at worst, kingfisher
    // light), where the deeper wash it replaces read 3.83 there and 3.58 in graphite dark on a
    // panel. The fill is restated under `dark:`, because `dark:bg-destructive/10` would outrank a
    // bare hover in dark (`buttonCascade.test` resolves it).
    it('turns the destructive variant into the solid rest under the pointer', () => {
        const variant = 'destructive' as const;
        const classes: string[] = mount(Button, { props: { variant } }).classes();
        expect(classes.filter((c) => c.includes('hover:')).sort()).toEqual([
            'dark:hover:bg-destructive',
            'hover:bg-destructive',
            'hover:text-destructive-foreground',
        ]);
    });

    // Stage 18, F3-1 to F3-3: the solid variant, `--destructive-foreground` on a solid
    // `--destructive` (the urgent count's pair, 4.90 at worst), and its hover mixed 10% toward
    // `--foreground` in sRGB (5.81 at worst, the contract's entry), which raises the label under
    // the pointer. The base recipe's ring, invalid edge and fade are untouched.
    it('draws the solid destructive variant as a full fill whose hover raises the label', () => {
        const variant = 'destructive-solid' as const;
        const classes: string[] = mount(Button, { props: { variant } }).classes();
        expect(classes).toContain('bg-destructive');
        expect(classes).toContain('text-destructive-foreground');
        expect(classes).not.toContain('text-background');
        expect(classes.filter((c) => c.includes('hover:')).sort()).toEqual([
            'hover:bg-[color-mix(in_srgb,var(--destructive)_90%,var(--foreground))]',
        ]);
        expect(classes.filter((c) => c.startsWith('dark:') && !c.includes('aria-invalid'))).toEqual(
            [],
        );
        expect(classes).not.toContain('bg-destructive/90');
    });

    describe('type', () => {
        it('writes type="button" on a native button that names none', () => {
            expect(mount(Button, { slots: { default: 'Fit tyre' } }).attributes('type')).toBe(
                'button',
            );
            expect(mount(Button, { props: { as: 'button' } }).attributes('type')).toBe('button');
        });

        it('keeps the type a consumer gives', () => {
            for (const type of ['submit', 'reset', 'button']) {
                expect(mount(Button, { attrs: { type } }).attributes('type')).toBe(type);
            }
        });

        it('submits its form only when it says so', async () => {
            const onSubmit = vi.fn((event: Event) => event.preventDefault());
            const wrapper = mount(
                defineComponent({
                    setup: () => () =>
                        h('form', { onSubmit }, [
                            h(Button, { 'data-testid': 'plain' }, () => 'Add a spoke'),
                            h(Button, { 'data-testid': 'save', type: 'submit' }, () => 'Save'),
                        ]),
                }),
                { attachTo: document.body },
            );
            (wrapper.get('[data-testid="plain"]').element as HTMLButtonElement).click();
            expect(onSubmit).not.toHaveBeenCalled();
            (wrapper.get('[data-testid="save"]').element as HTMLButtonElement).click();
            expect(onSubmit).toHaveBeenCalledTimes(1);
            wrapper.unmount();
        });

        it('writes no type on an element that is not a button, nor on a child it dresses', () => {
            expect(
                mount(Button, { props: { as: 'a' }, attrs: { href: '/jobs' } }).attributes(),
            ).not.toHaveProperty('type');
            const child = mount(Button, {
                props: { asChild: true },
                slots: { default: () => h('a', { href: '/jobs' }, 'Jobs') },
            });
            expect(child.attributes()).not.toHaveProperty('type');
        });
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
            expect(spinner.classList.contains('size-4')).toBe(true);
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
        // The size a button draws an unsized glyph at, which its busy spinner takes (the recipe's
        // `[&_svg:not([class*=size-])]` rule per size, `size-4` from the base where a size has none).
        const GLYPH_SIZE = {
            default: 'size-4',
            xs: 'size-3',
            sm: 'size-3.5',
            lg: 'size-4',
            xl: 'size-[18px]',
            icon: 'size-4',
            'icon-xs': 'size-3',
            'icon-sm': 'size-4',
            'icon-lg': 'size-4',
        } as const;
        const ICON_SIZES = ['icon', 'icon-xs', 'icon-sm', 'icon-lg'] as const;
        const SQUARE_BUSY = 'aria-busy:[&>:not([data-slot=spinner])]:sr-only';

        it('gives the spinner the box of the glyph it stands for, at every text size', () => {
            for (const size of ['default', 'xs', 'sm', 'lg', 'xl'] as const) {
                const wrapper = mount(Button, {
                    props: { loading: true, size },
                    slots: {
                        default: () => [
                            h('svg', { 'data-icon': 'inline-start', 'data-testid': 'icon' }),
                            'Send quote',
                        ],
                    },
                });
                const el = wrapper.element as HTMLElement;
                const spinner = el.firstElementChild!;
                // Same box as the hidden glyph, and the same mark, so the padding rule that the
                // glyph met still holds: the button keeps its exact width.
                expect(spinner.getAttribute('data-slot'), size).toBe('spinner');
                expect(spinner.getAttribute('data-icon'), size).toBe('inline-start');
                const sizes = Array.from(spinner.classList).filter((c) => c.startsWith('size-'));
                expect(sizes, size).toEqual([GLYPH_SIZE[size]]);
                expect(el.classList.contains(LOADING_CLASSES[1]!), size).toBe(true);
                expect(el.classList.contains(SQUARE_BUSY), size).toBe(false);
                wrapper.unmount();
            }
        });

        it('replaces the glyph of an icon button with the spinner, and keeps the square', () => {
            for (const size of ICON_SIZES) {
                const wrapper = mount(Button, {
                    props: { loading: true, size },
                    attrs: { 'aria-label': 'Refresh the bench' },
                    slots: { default: () => h('svg', { 'data-testid': 'glyph' }) },
                });
                const el = wrapper.element as HTMLElement;
                const children = Array.from(el.children);
                // The glyph stays in the DOM (it may carry the name) and is drawn as nothing.
                expect(
                    children.map(
                        (c) => c.getAttribute('data-slot') ?? c.getAttribute('data-testid'),
                    ),
                    size,
                ).toEqual(['spinner', 'glyph']);
                const sizes = Array.from(children[0]!.classList).filter((c) =>
                    c.startsWith('size-'),
                );
                expect(sizes, size).toEqual([GLYPH_SIZE[size]]);
                // The square's own classes are the recipe's, untouched: only the busy rules join.
                const own = Array.from(el.classList).filter(
                    (c) => c !== SQUARE_BUSY && c !== LOADING_CLASSES[0],
                );
                expect(own.join(' '), size).toBe(cn(buttonVariants({ size })));
                expect(el.classList.contains(SQUARE_BUSY), size).toBe(true);
                expect(el.classList.contains(LOADING_CLASSES[0]!), size).toBe(true);
                expect(el.getAttribute('aria-label'), size).toBe('Refresh the bench');
                wrapper.unmount();
            }
        });

        it('draws the arc 1px inside the glyph box, so a default button draws it at 14px', () => {
            for (const size of Object.keys(GLYPH_SIZE) as (keyof typeof GLYPH_SIZE)[]) {
                const wrapper = mount(Button, {
                    props: { loading: true, size },
                    slots: { default: 'Save job' },
                });
                const spinner = (wrapper.element as HTMLElement).firstElementChild!;
                // The box stays the glyph's; the padding is what the arc is drawn inside of.
                expect(spinner.classList.contains('p-px'), size).toBe(true);
                wrapper.unmount();
            }
        });

        it('hides nothing of the element drawn with asChild, at any size', () => {
            for (const size of Object.keys(GLYPH_SIZE) as (keyof typeof GLYPH_SIZE)[]) {
                const wrapper = mount(Button, {
                    props: { loading: true, asChild: true, size },
                    slots: {
                        default: () =>
                            h('a', { href: '#/jobs' }, [
                                h('svg', { 'data-icon': 'inline-start', 'data-testid': 'glyph' }),
                            ]),
                    },
                });
                const el = wrapper.element as HTMLElement;
                // No spinner is drawn into the child, so no rule may take its glyph away.
                expect(el.querySelector('[data-slot="spinner"]'), size).toBeNull();
                expect(el.classList.contains(SQUARE_BUSY), size).toBe(false);
                expect(el.classList.contains(LOADING_CLASSES[1]!), size).toBe(false);
                expect(el.classList.contains(LOADING_CLASSES[0]!), size).toBe(true);
                wrapper.unmount();
            }
        });

        it('hides a bare text child of a busy icon button as it hides an element', async () => {
            for (const size of ICON_SIZES) {
                const wrapper = mount(Button, {
                    props: { loading: true, size },
                    attrs: { 'aria-label': 'Close the job' },
                    slots: { default: '×' },
                });
                const el = wrapper.element as HTMLElement;
                // Every text the square draws sits in an element child, which the square rule
                // reaches; a bare text node would stay painted beside the spinner.
                const bare = Array.from(el.childNodes).filter(
                    (node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== '',
                );
                expect(bare, size).toEqual([]);
                const children = Array.from(el.children);
                expect(children[0]!.getAttribute('data-slot'), size).toBe('spinner');
                expect(
                    children.slice(1).map((c) => c.textContent),
                    size,
                ).toEqual(['×']);
                expect(el.textContent, size).toBe('×');
                // Not busy, the button is again exactly its slot.
                await wrapper.setProps({ loading: false });
                expect(el.innerHTML, size).toBe('×');
                wrapper.unmount();
            }
        });

        it('keeps an element child mounted beside wrapped text when a square flips', async () => {
            let mounts = 0;
            const Counted = defineComponent({
                setup() {
                    onMounted(() => (mounts += 1));
                    return () => h('svg', { 'data-testid': 'glyph' });
                },
            });
            const wrapper = mount(Button, {
                props: { size: 'icon' },
                attrs: { 'aria-label': 'Jobs waiting' },
                slots: { default: () => [h(Counted), '3'] },
            });
            const before = wrapper.get('[data-testid="glyph"]').element;
            await wrapper.setProps({ loading: true });
            expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(true);
            await wrapper.setProps({ loading: false });
            expect(mounts).toBe(1);
            expect(wrapper.get('[data-testid="glyph"]').element).toBe(before);
        });

        it('keeps the slot content mounted when loading flips', async () => {
            let mounts = 0;
            const Counted = defineComponent({
                setup() {
                    onMounted(() => (mounts += 1));
                    return () => h('span', { 'data-testid': 'label' }, 'Save job');
                },
            });
            const wrapper = mount(Button, { slots: { default: () => h(Counted) } });
            const before = wrapper.get('[data-testid="label"]').element;
            await wrapper.setProps({ loading: true });
            expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(true);
            await wrapper.setProps({ loading: false });
            expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(false);
            expect(mounts).toBe(1);
            expect(wrapper.get('[data-testid="label"]').element).toBe(before);
        });

        it('opens no menu and no popover while busy, by pointer or by key', async () => {
            const keys = ['Enter', ' ', 'ArrowDown', 'ArrowUp'];
            const fireAll = (el: HTMLElement) => {
                el.dispatchEvent(
                    new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
                );
                el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            };
            for (const loading of [true, false]) {
                for (const how of ['pointer', ...keys]) {
                    const open = ref(false);
                    const host = mount(
                        defineComponent({
                            render: () => [
                                h(
                                    MenuRoot,
                                    {
                                        open: open.value,
                                        modal: false,
                                        'onUpdate:open': (v: boolean) => (open.value = v),
                                    },
                                    () => [
                                        h(MenuTrigger, { asChild: true }, () =>
                                            h(
                                                Button,
                                                { loading, 'data-testid': 'menu' },
                                                () => 'Actions',
                                            ),
                                        ),
                                        h(MenuContent, null, () =>
                                            h(MenuItem, null, () => 'Archive job'),
                                        ),
                                    ],
                                ),
                            ],
                        }),
                        { attachTo: document.body },
                    );
                    attached.push(host);
                    await new Promise((resolve) => setTimeout(resolve, 10));
                    const el = host.get('[data-testid="menu"]').element as HTMLElement;
                    if (how === 'pointer') fireAll(el);
                    else
                        el.dispatchEvent(
                            new KeyboardEvent('keydown', {
                                key: how,
                                bubbles: true,
                                cancelable: true,
                            }),
                        );
                    await new Promise((resolve) => setTimeout(resolve, 10));
                    // The control: the same trigger opens when it is not busy. ArrowUp opens
                    // nothing either way, so it only says the busy button refuses it quietly.
                    const expected = !loading && how !== 'ArrowUp';
                    expect(open.value, `menu, ${how}, loading ${loading}`).toBe(expected);
                    host.unmount();
                    attached.splice(attached.indexOf(host), 1);
                }
                const popover = ref(false);
                const host = mount(
                    defineComponent({
                        render: () =>
                            h(
                                PopoverPanel,
                                {
                                    open: popover.value,
                                    'onUpdate:open': (v: boolean) => (popover.value = v),
                                },
                                {
                                    trigger: () =>
                                        h(
                                            Button,
                                            { loading, 'data-testid': 'pop' },
                                            () => 'Filter',
                                        ),
                                    panel: () => h('div', 'Bench filters'),
                                },
                            ),
                    }),
                    { attachTo: document.body },
                );
                attached.push(host);
                await new Promise((resolve) => setTimeout(resolve, 10));
                const el = host.get('[data-testid="pop"]').element as HTMLElement;
                for (const key of keys) {
                    el.dispatchEvent(
                        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
                    );
                }
                expect(popover.value, `popover by key, loading ${loading}`).toBe(false);
                fireAll(el);
                await new Promise((resolve) => setTimeout(resolve, 10));
                expect(popover.value, `popover by pointer, loading ${loading}`).toBe(!loading);
                host.unmount();
                attached.splice(attached.indexOf(host), 1);
            }
        });

        it("refuses a press's keys and pointer down before a consumer's listener", async () => {
            const seen: string[] = [];
            const log = (name: string) => (event: Event) =>
                seen.push(`${name} ${(event as KeyboardEvent).key ?? event.type}`);
            const wrapper = mount(Button, {
                props: {
                    loading: true,
                    onKeydown: log('keydown'),
                    onKeydownCapture: log('capture'),
                    onPointerdown: log('pointerdown'),
                    onPointerdownCapture: log('pointer capture'),
                },
                slots: { default: 'Save job' },
                attachTo: document.body,
            });
            attached.push(wrapper);
            await new Promise((resolve) => setTimeout(resolve, 10));
            const el = wrapper.element as HTMLElement;
            const fired: Record<string, boolean> = {};
            for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Tab', 'Escape']) {
                const event = new KeyboardEvent('keydown', {
                    key,
                    bubbles: true,
                    cancelable: true,
                });
                el.dispatchEvent(event);
                fired[key] = event.defaultPrevented;
            }
            const down = new PointerEvent('pointerdown', { bubbles: true, cancelable: true });
            el.dispatchEvent(down);
            // Only Tab and Escape reach the consumer, capture listener and bubble listener alike.
            expect(seen).toEqual([
                'capture Tab',
                'keydown Tab',
                'capture Escape',
                'keydown Escape',
            ]);
            // Enter and Space lose their default (the click they would make); the arrows and the
            // pointer down keep theirs, so a press still moves the focus onto the button.
            expect(fired).toEqual({
                Enter: true,
                ' ': true,
                ArrowDown: false,
                ArrowUp: false,
                Tab: false,
                Escape: false,
            });
            expect(down.defaultPrevented).toBe(false);
        });

        it('opens no link on a middle or a modified click while busy', async () => {
            const onAuxclick = vi.fn();
            const wrapper = mount(Button, {
                props: { loading: true, as: 'a', onAuxclick },
                attrs: { href: '#/jobs/1042' },
                slots: { default: 'Open job' },
                attachTo: document.body,
            });
            attached.push(wrapper);
            await new Promise((resolve) => setTimeout(resolve, 10));
            const el = wrapper.element as HTMLAnchorElement;
            const middle = new MouseEvent('auxclick', {
                bubbles: true,
                cancelable: true,
                button: 1,
            });
            el.dispatchEvent(middle);
            expect(middle.defaultPrevented).toBe(true);
            expect(onAuxclick).not.toHaveBeenCalled();
            const modified = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                ctrlKey: true,
                metaKey: true,
                shiftKey: true,
            });
            el.dispatchEvent(modified);
            expect(modified.defaultPrevented).toBe(true);
        });
    });
});

describe('Button: its own tooltip', () => {
    class Observer {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    }
    const wrappers: { unmount: () => void }[] = [];
    afterEach(() => {
        wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
        document.body.innerHTML = '';
        vi.unstubAllGlobals();
    });

    /** The accessible name: `aria-labelledby`, else `aria-label`, else the text, hidden parts skipped. */
    function nameOf(el: Element): string {
        const ids = el.getAttribute('aria-labelledby');
        if (ids) {
            return ids
                .split(/\s+/)
                .map((id) => document.getElementById(id)?.textContent ?? '')
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();
        }
        return el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
    }

    function mountIcon(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
        vi.stubGlobal('ResizeObserver', Observer);
        const wrapper = mount(Button, {
            props: { size: 'icon', variant: 'ghost', ...props },
            attrs: { 'aria-label': 'Delete job', 'data-testid': 'delete', ...attrs },
            slots: { default: '<svg aria-hidden="true"></svg>' },
            attachTo: document.body,
        });
        wrappers.push(wrapper);
        return wrapper;
    }
    const button = () => document.querySelector<HTMLButtonElement>('[data-testid="delete"]')!;
    const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

    // Pinned before the tooltip: an icon-only button that does not ask for one draws exactly this.
    it('draws what it drew without `tooltip`', () => {
        expect(mountIcon().html()).toMatchInlineSnapshot(
            `"<button data-slot="button" data-variant="ghost" data-size="icon" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-8" type="button" aria-label="Delete job" data-testid="delete"><svg aria-hidden="true"></svg></button>"`,
        );
    });

    // Fails if: the tooltip names the button a second time, or describes it with its own name.
    it('names the button once, from its own accessible name, and does not describe it', async () => {
        mountIcon({ tooltip: true });
        const el = button();
        expect(el.hasAttribute('aria-label')).toBe(false);
        expect(nameOf(el)).toBe('Delete job');
        el.focus();
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(
            'Delete job',
        );
        expect(el.hasAttribute('aria-describedby')).toBe(false);
        expect(nameOf(el)).toBe('Delete job');
    });

    // Fails if: a consumer attribute or listener stops reaching the button under the tooltip.
    it('keeps every other attribute and listener on the button', async () => {
        const onClick = vi.fn();
        mountIcon({ tooltip: true }, { id: 'del', onClick });
        const el = button();
        expect(el.id).toBe('del');
        expect(el.getAttribute('type')).toBe('button');
        expect(el.getAttribute('data-slot')).toBe('button');
        el.click();
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    // Fails if: `tooltip` with no name to show draws a tooltip, or changes the markup.
    it('draws no tooltip when the button has no `aria-label` to show', () => {
        vi.stubGlobal('ResizeObserver', Observer);
        const plain = mount(Button, { props: { size: 'icon' }, slots: { default: '×' } });
        const asked = mount(Button, {
            props: { size: 'icon', tooltip: true },
            slots: { default: '×' },
        });
        wrappers.push(plain, asked);
        expect(asked.html()).toBe(plain.html());
    });
});

describe('Button: disabled with a reason', () => {
    const REASON = 'An invoice is open for this job.';
    const VARIANTS = [
        'default',
        'outline',
        'secondary',
        'ghost',
        'destructive',
        'destructive-solid',
        'warning',
        'link',
        'brand',
    ] as const;

    /** The halved fill or ink each variant draws in place of its own, and the class it replaces. */
    const HALVED: Record<(typeof VARIANTS)[number], [string, string]> = {
        default: ['bg-primary/50', 'bg-primary'],
        outline: ['bg-background/50', 'bg-background'],
        secondary: ['bg-secondary/50', 'bg-secondary'],
        ghost: ['text-foreground/50', 'hover:bg-muted'],
        destructive: ['bg-destructive/5', 'bg-destructive/10'],
        'destructive-solid': ['bg-destructive/50', 'bg-destructive'],
        warning: ['bg-warning/5', 'bg-warning/10'],
        link: ['text-primary/50', 'text-primary'],
        brand: ['text-primary-foreground/50', 'text-primary-foreground'],
    };

    class Observer {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    }

    const wrappers: { unmount: () => void }[] = [];
    // The tooltip a reason draws places itself with an observer, which jsdom does not have.
    beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
    afterEach(() => {
        wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
        document.body.innerHTML = '';
        vi.unstubAllGlobals();
    });

    function mountReason(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
        const wrapper = mount(Button, {
            props: { disabledReason: REASON, ...props },
            attrs: { 'data-testid': 'act', ...attrs },
            slots: { default: 'Delete job' },
            attachTo: document.body,
        });
        wrappers.push(wrapper);
        return wrapper;
    }
    const drawn = () => document.querySelector<HTMLElement>('[data-testid="act"]')!;
    const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

    // Fails if: the prop, absent or empty, changes the markup of a button.
    it('draws what it drew without a reason, and an empty or blank string is no reason', () => {
        for (const variant of VARIANTS) {
            const plain = mount(Button, { props: { variant }, slots: { default: 'Save' } });
            for (const disabledReason of [undefined, '', '  ']) {
                const given = mount(Button, {
                    props: { variant, disabledReason },
                    slots: { default: 'Save' },
                });
                expect(given.html(), `${variant} ${String(disabledReason)}`).toBe(plain.html());
            }
        }
    });

    // Fails if: the button is natively disabled, leaves the tab order or is marked busy.
    it('is aria-disabled, focusable and not busy, and wins over a native disabled', async () => {
        mountReason({}, { disabled: true });
        await settle();
        const el = drawn();
        expect(el.getAttribute('aria-disabled')).toBe('true');
        expect(el.hasAttribute('data-disabled-reason')).toBe(true);
        expect(el.hasAttribute('disabled')).toBe(false);
        expect(el.hasAttribute('aria-busy')).toBe(false);
        expect(el.hasAttribute('data-loading')).toBe(false);
        el.focus();
        expect(document.activeElement).toBe(el);
    });

    // Fails if: a variant fades the element (which halves its ring) or loses the recipe's ring.
    it('fades every variant by halving it, never with opacity-50, and keeps the whole ring', () => {
        for (const variant of VARIANTS) {
            const classes = mount(Button, {
                props: { variant, disabledReason: REASON },
                slots: { default: 'Save' },
            })
                .get('[data-slot="button"]')
                .classes();
            const where = `variant="${variant}"`;
            expect(classes, where).not.toContain('opacity-50');
            expect(
                classes.filter((c) => /(^|:)opacity-/.test(c) && !c.startsWith('disabled:')),
                where,
            ).toEqual([]);
            for (const ring of [
                'focus-visible:ring-ring',
                'focus-visible:ring-2',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ]) {
                expect(classes, `${where} ${ring}`).toContain(ring);
            }
            expect(classes, where).toContain('cursor-not-allowed');
            const [halved, own] = HALVED[variant];
            expect(classes, where).toContain(halved);
            expect(classes, where).not.toContain(own);
        }
    });

    // Fails if: a hover fill or a hover ink survives the fade.
    it('draws no hover fill', () => {
        const outline = mount(Button, {
            props: { variant: 'outline', disabledReason: REASON },
        })
            .get('[data-slot="button"]')
            .classes();
        expect(outline).not.toContain('hover:bg-muted');
        expect(outline).not.toContain('dark:hover:bg-input/50');
        const destructive = mount(Button, {
            props: { variant: 'destructive', disabledReason: REASON },
        })
            .get('[data-slot="button"]')
            .classes();
        expect(destructive).not.toContain('hover:bg-destructive');
        expect(destructive).not.toContain('dark:hover:bg-destructive');
        expect(destructive).not.toContain('hover:text-destructive-foreground');
        expect(destructive).toContain('hover:text-destructive-on-wash/50');
        const brand = mount(Button, {
            props: { variant: 'brand', disabledReason: REASON },
        }).get('[data-slot="button"]');
        expect(brand.classes()).toContain('shadow-none');
        expect(brand.classes()).toContain('hover:shadow-none');
        const classesOf = (variant: (typeof VARIANTS)[number]) =>
            mount(Button, { props: { variant, disabledReason: REASON } })
                .get('[data-slot="button"]')
                .classes();
        const warning = classesOf('warning');
        expect(warning).not.toContain('hover:bg-warning');
        expect(warning).not.toContain('dark:hover:bg-warning');
        expect(warning).not.toContain('hover:text-warning-foreground');
        expect(warning).toContain('hover:bg-warning/5');
        expect(warning).toContain('hover:text-warning-on-wash/50');
        const solid = classesOf('destructive-solid');
        expect(solid).not.toContain(
            'hover:bg-[color-mix(in_srgb,var(--destructive)_90%,var(--foreground))]',
        );
        expect(solid).toContain('hover:bg-destructive/50');
        expect(solid).toContain('text-destructive-foreground/50');
        const secondary = classesOf('secondary');
        expect(secondary).not.toContain('hover:bg-secondary/80');
        expect(secondary).toContain('hover:bg-secondary/50');
        const ghost = classesOf('ghost');
        expect(ghost).not.toContain('hover:bg-muted');
        expect(ghost).not.toContain('dark:hover:bg-muted/50');
        expect(ghost).toContain('hover:bg-transparent');
        const fallback = classesOf('default');
        expect(fallback).not.toContain('[a]:hover:bg-primary/80');
        expect(fallback).toContain('[a]:hover:bg-primary/50');
    });

    // Fails if: a press or a key that starts one reaches the consumer.
    it('calls no consumer handler on a click, Enter, Space or a middle click', async () => {
        const onClick = vi.fn();
        const onKeydown = vi.fn();
        const onAuxclick = vi.fn();
        const onSubmit = vi.fn((event: Event) => event.preventDefault());
        const host = mount(
            defineComponent({
                render: () =>
                    h('form', { onSubmit }, [
                        h(
                            Button,
                            {
                                type: 'submit',
                                disabledReason: REASON,
                                onClick,
                                onKeydown,
                                onAuxclick,
                            },
                            () => 'Delete job',
                        ),
                    ]),
            }),
            { attachTo: document.body },
        );
        wrappers.push(host);
        await settle();
        const el = host.get('button').element as HTMLButtonElement;
        el.focus();
        el.click();
        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        el.dispatchEvent(enter);
        const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
        el.dispatchEvent(space);
        const middle = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
        el.dispatchEvent(middle);
        expect(onClick).not.toHaveBeenCalled();
        expect(onKeydown).not.toHaveBeenCalled();
        expect(onAuxclick).not.toHaveBeenCalled();
        expect(onSubmit).not.toHaveBeenCalled();
        expect(enter.defaultPrevented).toBe(true);
        expect(space.defaultPrevented).toBe(true);
        expect(middle.defaultPrevented).toBe(true);
        // Tab passes.
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        el.dispatchEvent(tab);
        expect(onKeydown).toHaveBeenCalledTimes(1);
    });

    // Fails if: the reason is not a description, comes before the consumer's ids, or is read twice
    // while its tooltip is open.
    it("describes the button by the consumer's ids, then the reason's", async () => {
        mountReason({}, { 'aria-describedby': 'job-note' });
        // The reason's id is taken by its own element, so it reaches the button a tick later.
        await settle();
        const el = drawn();
        const ids = el.getAttribute('aria-describedby')!.split(' ');
        expect(ids[0]).toBe('job-note');
        expect(ids).toHaveLength(2);
        const note = document.getElementById(ids[1]!)!;
        expect(note.textContent).toBe(REASON);
        expect(note.hidden).toBe(true);
        expect(note.getAttribute('data-slot')).toBe('button-reason');
        // The reason's element is inside the button, hidden, so it is no part of the name.
        expect(note.parentElement).toBe(el);
        expect(el.hasAttribute('aria-labelledby')).toBe(false);
        const shown = el.cloneNode(true) as HTMLElement;
        shown.querySelectorAll('[hidden]').forEach((node) => node.remove());
        expect(shown.textContent).toBe('Delete job');
        el.focus();
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(REASON);
        expect(el.getAttribute('aria-describedby')).toBe(ids.join(' '));
    });

    // Fails if: with `asChild`, the reason's copy is page text a screen reader reads in browse
    // mode.
    it("hides the reason's copy after an `asChild` child", async () => {
        const wrapper = mount(Button, {
            props: { disabledReason: REASON, asChild: true },
            slots: { default: '<a href="/jobs/1042" data-testid="act">Open job</a>' },
            attachTo: document.body,
        });
        wrappers.push(wrapper);
        await settle();
        const el = drawn();
        const ids = el.getAttribute('aria-describedby')!.split(' ');
        const note = document.getElementById(ids[ids.length - 1]!)!;
        expect(note.textContent).toBe(REASON);
        expect(note.getAttribute('data-slot')).toBe('button-reason');
        expect(note.hidden).toBe(true);
        expect(note.classList.contains('sr-only')).toBe(false);
        expect(el.contains(note)).toBe(false);
    });

    // Fails if: `tooltip` beside a reason renames the button or shows the name instead.
    it('shows the reason, not the name, in the tooltip when `tooltip` is given too', async () => {
        mountReason({ tooltip: true, size: 'icon' }, { 'aria-label': 'Delete job' });
        const el = drawn();
        expect(el.getAttribute('aria-label')).toBe('Delete job');
        expect(el.hasAttribute('aria-labelledby')).toBe(false);
        el.focus();
        await settle();
        const tip = document.querySelector('[data-slot="tooltip"]')!;
        expect(tip.textContent).toContain(REASON);
        expect(tip.textContent).not.toContain('Delete job');
    });

    // Fails if: a link with a reason is followed.
    it('does not follow a link', async () => {
        const onClick = vi.fn();
        mountReason({ as: 'a' }, { href: '/jobs/1042', onClick });
        await settle();
        const el = drawn();
        expect(el.tagName).toBe('A');
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        el.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
        expect(onClick).not.toHaveBeenCalled();
    });

    // Fails if: `loading` beside a reason is busy or unfaded.
    it('lets the reason win over loading', () => {
        mountReason({ loading: true });
        const el = drawn();
        expect(el.hasAttribute('aria-busy')).toBe(false);
        expect(el.hasAttribute('data-loading')).toBe(false);
        expect(el.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(el.getAttribute('aria-disabled')).toBe('true');
        expect(el.classList.contains('bg-primary/50')).toBe(true);
    });

    // Fails if: `loading` alone fades the button (the fade is keyed on the reason).
    it('does not fade a button that is only loading', () => {
        const busy = mount(Button, { props: { loading: true }, slots: { default: 'Save' } });
        expect(busy.attributes('data-disabled-reason')).toBeUndefined();
        expect(busy.classes()).toContain('bg-primary');
        expect(busy.classes()).not.toContain('cursor-not-allowed');
    });

    // Fails if: a menu trigger with a reason opens its menu.
    it('opens no menu, by pointer or by key', async () => {
        const host = mount(
            defineComponent({
                render: () =>
                    h(MenuRoot, null, () => [
                        h(MenuTrigger, { asChild: true }, () =>
                            h(
                                Button,
                                { disabledReason: REASON, 'data-testid': 'act' },
                                () => 'Act',
                            ),
                        ),
                        h(MenuContent, null, () => h(MenuItem, null, () => 'Row')),
                    ]),
            }),
            { attachTo: document.body },
        );
        wrappers.push(host);
        await settle();
        const el = drawn();
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        await settle();
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });

    // Fails if: a reason arriving, changing or leaving mounts the button or its content again.
    it('keeps the button and its content mounted while a reason arrives, changes and leaves', async () => {
        const Counter = defineComponent({
            setup() {
                const count = ref(0);
                return () =>
                    h(
                        'span',
                        { 'data-testid': 'count', onClick: () => count.value++ },
                        String(count.value),
                    );
            },
        });
        const reason = ref<string | undefined>(undefined);
        const host = mount(
            defineComponent({
                render: () =>
                    h(Button, { disabledReason: reason.value, 'data-testid': 'act' }, () => [
                        h(Counter),
                    ]),
            }),
            { attachTo: document.body },
        );
        wrappers.push(host);
        await settle();
        const el = drawn();
        const count = () => document.querySelector<HTMLElement>('[data-testid="count"]')!;
        const child = count();
        child.click();
        child.click();
        await settle();
        expect(child.textContent).toBe('2');
        el.focus();
        for (const next of [REASON, 'The bench is booked.', undefined]) {
            reason.value = next;
            await settle();
            expect(drawn(), String(next)).toBe(el);
            expect(document.activeElement, String(next)).toBe(el);
            expect(count(), String(next)).toBe(child);
            expect(child.textContent).toBe('2');
            expect(el.hasAttribute('data-disabled-reason')).toBe(next !== undefined);
        }
        expect(el.hasAttribute('aria-describedby')).toBe(false);
        expect(el.querySelector('[data-slot="button-reason"]')).toBeNull();
    });

    // Fails if: the reason's description is not updated when the reason changes.
    it('describes the button by the new reason when it changes', async () => {
        const wrapper = mountReason();
        await settle();
        await wrapper.setProps({ disabledReason: 'The bench is booked.' });
        await settle();
        const ids = drawn().getAttribute('aria-describedby')!.split(' ');
        expect(document.getElementById(ids[0]!)?.textContent).toBe('The bench is booked.');
    });

    // Fails if: under `tooltip`, a reason arriving or leaving mounts the button again.
    it('keeps a button with `tooltip` mounted while a reason arrives and leaves', async () => {
        const wrapper = mountReason(
            { tooltip: true, size: 'icon', disabledReason: undefined },
            { 'aria-label': 'Delete job' },
        );
        await settle();
        const el = drawn();
        el.focus();
        for (const next of [REASON, undefined]) {
            await wrapper.setProps({ disabledReason: next });
            await settle();
            expect(drawn()).toBe(el);
            expect(document.activeElement).toBe(el);
        }
    });
});
