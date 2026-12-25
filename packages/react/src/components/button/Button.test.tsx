import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cn } from '../../lib/cn';
import { installDomShims } from '../../test/dom';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from '../menu';
import { PopoverPanel } from '../popover-panel';
import { Button } from './Button';
import { buttonVariants } from './index';

installDomShims();

const button = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-slot="button"]') as HTMLElement;

const classesOf = (container: HTMLElement): string[] => Array.from(button(container).classList);

describe('Button', () => {
    it('renders its children and takes a click', () => {
        const onClick = vi.fn();
        const { container } = render(<Button onClick={onClick}>Save</Button>);
        expect(container.textContent).toContain('Save');
        expect(button(container).tagName).toBe('BUTTON');
        fireEvent.click(button(container));
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    describe('type', () => {
        it('writes type="button" on a native button that names none', () => {
            const { container, unmount } = render(<Button>Fit tyre</Button>);
            expect(button(container).getAttribute('type')).toBe('button');
            unmount();
            const named = render(<Button as="button">Fit tyre</Button>);
            expect(button(named.container).getAttribute('type')).toBe('button');
            named.unmount();
        });

        it('keeps the type a consumer gives', () => {
            for (const type of ['submit', 'reset', 'button'] as const) {
                const { container, unmount } = render(<Button type={type} />);
                expect(button(container).getAttribute('type')).toBe(type);
                unmount();
            }
        });

        it('submits its form only when it says so', () => {
            const onSubmit = vi.fn((event: { preventDefault: () => void }) =>
                event.preventDefault(),
            );
            const { container, unmount } = render(
                <form onSubmit={onSubmit}>
                    <Button>Add a spoke</Button>
                    <Button type="submit">Save</Button>
                </form>,
            );
            const [plain, save] = Array.from(container.querySelectorAll('button'));
            plain!.click();
            expect(onSubmit).not.toHaveBeenCalled();
            save!.click();
            expect(onSubmit).toHaveBeenCalledTimes(1);
            unmount();
        });

        it('writes no type on an element that is not a button, nor on a child it dresses', () => {
            const { container, unmount } = render(
                <Button as="a" href="/jobs">
                    Jobs
                </Button>,
            );
            expect(button(container).hasAttribute('type')).toBe(false);
            unmount();
            const child = render(
                <Button asChild>
                    <a href="/jobs">Jobs</a>
                </Button>,
            );
            expect(button(child.container).hasAttribute('type')).toBe(false);
            child.unmount();
        });
    });

    it('keeps the invalid edge at full strength in dark, outline variant included', () => {
        // Halved, the edge measured 2.65-2.98:1 against the page, under the 3:1 an edge needs.
        // The outline variant's `dark:border-input` outranks a bare `aria-invalid:` utility in
        // dark (1.48-1.82:1 when measured), so the dark variant stays, at full strength.
        for (const variant of ['default', 'outline'] as const) {
            const { container, unmount } = render(<Button variant={variant} />);
            const classes = classesOf(container);
            expect(classes).toContain('dark:aria-invalid:border-destructive');
            expect(classes).not.toContain('dark:aria-invalid:border-destructive/');
            unmount();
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
            const { container, unmount } = render(<Button variant={variant} />);
            const classes = classesOf(container);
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
            unmount();
        }
    });

    // The destructive variant's resting state, measured over both grounds a button sits on (the
    // page, and a dialog's panel, which in dark is the lighter of the two). The ink is the
    // contract's own `--destructive-on-wash`: it differs from `--destructive` in exactly one
    // place, kingfisher light, where it takes 4.11 to 4.63. The dark wash is 10%: at 20% a
    // button on a panel measured 4.29 in graphite dark, at 10% it is 5.09. Its hover is pinned
    // below.
    it('inks the destructive variant with the gated wash ink on a 10% wash in both modes', () => {
        const { container } = render(<Button variant="destructive" />);
        const classes = classesOf(container);
        expect(classes).toContain('text-destructive-on-wash');
        expect(classes).not.toContain('text-destructive');
        expect(classes).toContain('bg-destructive/10');
        expect(classes).toContain('dark:bg-destructive/10');
        expect(classes).not.toContain('dark:bg-destructive/20');
    });

    // Stage 18, F3-5 option A: under the pointer the wash variant turns into the solid variant's
    // rest, `--destructive-foreground` on a solid `--destructive` (4.90 at worst, kingfisher
    // light), where the deeper wash it replaces read 3.83 there and 3.58 in graphite dark on a
    // panel. The fill is restated under `dark:`, because `dark:bg-destructive/10` would outrank a
    // bare hover in dark (`buttonCascade.test` resolves it).
    it('turns the destructive variant into the solid rest under the pointer', () => {
        const variant = 'destructive' as const;
        const classes: string[] = classesOf(render(<Button variant={variant} />).container);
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
        const classes: string[] = classesOf(render(<Button variant={variant} />).container);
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

    // The warning variant is the destructive recipe in the warning role (stage 14, `contract.json`):
    // rest is the badge's and the callout's own entries. Its hover follows the destructive one
    // (stage 18, F3-6): a solid `--warning` under `--warning-foreground`, the contract's pair
    // (5.02 in every light mode), restated under `dark:`. Pinning the classes keeps the entries
    // true to what is drawn.
    it('draws the warning variant as a 10% warning wash under the gated wash ink', () => {
        const classes = classesOf(render(<Button variant="warning" />).container);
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

    it('respects the disabled attribute', () => {
        const onClick = vi.fn();
        const { container } = render(
            <Button disabled onClick={onClick}>
                X
            </Button>,
        );
        expect(button(container).hasAttribute('disabled')).toBe(true);
        fireEvent.click(button(container));
        expect(onClick).not.toHaveBeenCalled();
    });

    // Fill and ink together, not the fill alone: the ink was pinned by nothing, so a
    // default button could have been given `text-white` — unreadable on the light
    // `--primary` every theme binds in dark mode — with this suite still green. This is
    // the most-used variant, and `--primary-foreground` on `--primary` is the pair
    // `contract.json` gates, which is what makes the two safe together.
    it('fills and inks the default variant from the gated primary pair', () => {
        const { container } = render(<Button>X</Button>);
        const classes = classesOf(container);
        expect(classes).toContain('bg-primary');
        expect(classes).toContain('text-primary-foreground');
        expect(classes).not.toContain('text-white');
    });

    // `variant` and `size` take their default from the `cva` `defaultVariants`, so a button
    // that never asked for either carries neither attribute.
    it('writes data-variant and data-size only when asked', () => {
        const plain = render(<Button>X</Button>);
        expect(button(plain.container).hasAttribute('data-variant')).toBe(false);
        expect(button(plain.container).hasAttribute('data-size')).toBe(false);
        plain.unmount();

        const asked = render(
            <Button variant="outline" size="sm">
                X
            </Button>,
        );
        expect(button(asked.container).getAttribute('data-variant')).toBe('outline');
        expect(button(asked.container).getAttribute('data-size')).toBe('sm');
    });

    it('lands DOM props on the button and lets a consumer className win', () => {
        const { container } = render(
            <Button aria-label="More" id="more" className="h-12 extra">
                X
            </Button>,
        );
        const el = button(container);
        expect(el.getAttribute('aria-label')).toBe('More');
        expect(el.id).toBe('more');
        expect(el.classList.contains('extra')).toBe(true);
        expect(el.classList.contains('h-12')).toBe(true);
        expect(el.classList.contains('h-8')).toBe(false);
    });

    it('hands its ref to the button', () => {
        let node: HTMLButtonElement | null = null;
        render(
            <Button
                ref={(el) => {
                    node = el as HTMLButtonElement | null;
                }}
            >
                X
            </Button>,
        );
        expect(node).toBeInstanceOf(HTMLButtonElement);
    });

    describe('as', () => {
        it('renders another element with the same look', () => {
            const { container } = render(
                <Button as="a" href="#/" variant="outline">
                    An anchor
                </Button>,
            );
            const el = button(container);
            expect(el.tagName).toBe('A');
            expect(el.getAttribute('href')).toBe('#/');
            expect(el.classList.contains('border-border')).toBe(true);
            expect(container.querySelector('button')).toBeNull();
        });
    });

    describe('asChild', () => {
        it('draws the child element with the button classes and no nested button', () => {
            const { container } = render(
                <Button asChild variant="outline" size="sm" className="extra">
                    <a href="#/jobs" className="own">
                        Jobs
                    </a>
                </Button>,
            );
            const el = button(container);
            expect(el.tagName).toBe('A');
            expect(el.getAttribute('href')).toBe('#/jobs');
            expect(el.textContent).toBe('Jobs');
            expect(el.getAttribute('data-variant')).toBe('outline');
            expect(el.getAttribute('data-size')).toBe('sm');
            for (const cls of ['own', 'extra', 'border-border', 'h-7', 'focus-visible:ring-2']) {
                expect(el.classList.contains(cls), cls).toBe(true);
            }
            expect(container.querySelector('button')).toBeNull();
            expect(container.children).toHaveLength(1);
        });

        it('chains the handler of the child with the one on the button', () => {
            const order: string[] = [];
            const { container } = render(
                <Button asChild onClick={() => order.push('button')}>
                    <a href="#/" onClick={() => order.push('child')}>
                        Go
                    </a>
                </Button>,
            );
            fireEvent.click(button(container));
            expect(order).toEqual(['child', 'button']);
        });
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
            const { container } = render(<Button variant="brand">Sign in</Button>);
            expect(classesOf(container)).toEqual(
                expect.arrayContaining([
                    gradient,
                    darkGradient,
                    'text-primary-foreground',
                    'shadow-[0_8px_18px_-8px_color-mix(in_srgb,var(--primary)_55%,transparent)]',
                ]),
            );
            expect(button(container).getAttribute('data-variant')).toBe('brand');
        });

        // Fill and ink come from the pair `contract.json` gates, so a theme cannot put
        // unreadable ink on this button without `pnpm theme:check` failing. White ink on
        // a mid-brand hue is exactly what that gate exists to stop: it measured 3.28 in
        // one of the three shipped themes.
        it('fills and inks from the gated primary pair, never from a brand rung', () => {
            const { container } = render(<Button variant="brand" />);
            const classes = classesOf(container);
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
            const { container } = render(
                <Button variant="brand" disabled>
                    Sign in
                </Button>,
            );
            expect(classesOf(container)).toContain('disabled:shadow-none');
        });

        // Dropping the shadow is this variant's own disabled treatment; the fade is the
        // recipe's shared `opacity-50`. It used to fade further, at `opacity-40`, which made
        // one variant read as a different kind of unavailable from every other control.
        it('fades at the shared disabled opacity, like every other control', () => {
            const { container } = render(<Button variant="brand" />);
            const classes = classesOf(container);
            expect(classes).toContain('disabled:opacity-50');
            expect(classes.filter((c) => c.startsWith('disabled:opacity-'))).toEqual([
                'disabled:opacity-50',
            ]);
        });

        it('grows the shadow on hover', () => {
            const { container } = render(<Button variant="brand" />);
            expect(classesOf(container)).toContain(
                'hover:shadow-[0_10px_22px_-8px_color-mix(in_srgb,var(--primary)_65%,transparent)]',
            );
        });

        // The shadow is elevation under this button's own fill, so it tints from the same
        // role the fill does. `--brand` would be a different hue wherever a theme binds
        // `--primary` to another rung — under one of the three shipped themes the glow
        // would be a brighter cyan than the button casting it. A literal colour would be
        // worse again: one palette's hue in every theme.
        it('tints the shadow from the same role as the fill', () => {
            const { container } = render(<Button variant="brand" />);
            const shadows = classesOf(container).filter((cls) => cls.includes('shadow-['));
            // Collected first and counted: a loop over an empty list proves nothing, and
            // this variant's shadows are the two the rule is about.
            expect(shadows).toHaveLength(2);
            for (const cls of shadows) {
                expect(cls, cls).toContain('var(--primary)');
            }
        });

        it('leaves the default variant solid, shadowless and at the shared disabled opacity', () => {
            const { container } = render(<Button>X</Button>);
            const classes = classesOf(container);
            expect(classes).toContain('bg-primary');
            expect(classes).toContain('disabled:opacity-50');
            expect(classes).not.toContain(gradient);
            expect(classes).not.toContain('disabled:shadow-none');
            expect(classes.some((c) => c.startsWith('shadow-'))).toBe(false);
        });
    });

    describe('size="xl"', () => {
        it('renders the tall, bold entry-surface geometry', () => {
            const { container } = render(<Button size="xl">X</Button>);
            expect(classesOf(container)).toEqual(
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
            expect(button(container).getAttribute('data-size')).toBe('xl');
        });

        it('replaces the compact geometry instead of fighting it', () => {
            const { container } = render(<Button size="xl" />);
            const classes = classesOf(container);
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
            const { container } = render(<Button>X</Button>);
            const classes = classesOf(container);
            expect(classes).toEqual(
                expect.arrayContaining(['h-8', 'px-2.5', 'rounded-lg', 'text-sm', 'font-medium']),
            );
            expect(classes).not.toContain('h-13');
            expect(classes).not.toContain('font-bold');
        });

        it('combines with the outline variant', () => {
            const { container } = render(<Button variant="outline" size="xl" />);
            expect(classesOf(container)).toEqual(
                expect.arrayContaining(['border-border', 'bg-background', 'h-13', 'rounded-xl']),
            );
        });

        it('lets a caller class override the xl height', () => {
            const { container } = render(<Button size="xl" className="h-12 text-sm" />);
            const classes = classesOf(container);
            expect(classes).toContain('h-12');
            expect(classes).not.toContain('h-13');
            expect(classes).toContain('text-sm');
            expect(classes).not.toContain('text-[15px]');
        });
    });

    describe('loading', () => {
        afterEach(cleanup);

        const LOADING_CLASSES = [
            'aria-busy:cursor-progress',
            'aria-busy:[&>[data-icon=inline-start]:not([data-slot=spinner])]:hidden',
        ];

        it("keeps today's button without loading", () => {
            const { container } = render(<Button>Save job</Button>);
            const el = button(container);
            // The exact class string of today: the recipe and nothing the loading state adds.
            expect(el.className).toBe(buttonVariants({}));
            for (const name of ['aria-busy', 'aria-disabled', 'data-loading', 'disabled']) {
                expect(el.hasAttribute(name), name).toBe(false);
            }
            expect(container.querySelector('[data-slot="spinner"]')).toBeNull();
            expect(el.innerHTML).toBe('Save job');
            const html = container.innerHTML;
            cleanup();
            const off = render(<Button loading={false}>Save job</Button>);
            expect(off.container.innerHTML).toBe(html);
        });

        it('marks a busy button', () => {
            const { container } = render(<Button loading>Save job</Button>);
            const el = button(container);
            expect(el.getAttribute('aria-busy')).toBe('true');
            expect(el.getAttribute('aria-disabled')).toBe('true');
            expect(el.hasAttribute('data-loading')).toBe(true);
            // The name is unchanged: the spinner says nothing.
            expect(el.textContent).toBe('Save job');
            const spinner = el.firstElementChild!;
            expect(spinner.getAttribute('data-slot')).toBe('spinner');
            expect(spinner.getAttribute('aria-hidden')).toBe('true');
            expect(spinner.getAttribute('data-icon')).toBe('inline-start');
            expect(spinner.getAttribute('class')).toContain('size-4');
            for (const cls of LOADING_CLASSES) expect(el.classList.contains(cls), cls).toBe(true);
            // Busy is not unavailable: no native disabled, and the button stays a tab stop.
            expect(el.hasAttribute('disabled')).toBe(false);
            expect(el.getAttribute('tabindex')).toBeNull();
        });

        it('ignores a press while loading', () => {
            const onClick = vi.fn();
            const onSubmit = vi.fn((event: { preventDefault: () => void }) =>
                event.preventDefault(),
            );
            const { container } = render(
                <form onSubmit={onSubmit}>
                    <Button type="submit" loading onClick={onClick}>
                        Save job
                    </Button>
                </form>,
            );
            const el = button(container) as HTMLButtonElement;
            el.focus();
            // A press, and the click a browser makes of Enter and of Space on a native button.
            el.click();
            fireEvent.keyDown(el, { key: 'Enter' });
            fireEvent.click(el);
            fireEvent.keyUp(el, { key: ' ' });
            fireEvent.click(el);
            expect(onClick).not.toHaveBeenCalled();
            expect(onSubmit).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(el);
            // Drawn at full strength: nothing but the recipe's `disabled:` branch fades it.
            expect(Array.from(el.classList)).not.toContain('opacity-50');
            expect(el.matches(':disabled')).toBe(false);
        });

        it('takes presses again once it is no longer busy', () => {
            const onClick = vi.fn();
            const { container, rerender } = render(
                <Button loading onClick={onClick}>
                    Save job
                </Button>,
            );
            button(container).click();
            expect(onClick).not.toHaveBeenCalled();
            rerender(
                <Button loading={false} onClick={onClick}>
                    Save job
                </Button>,
            );
            button(container).click();
            expect(onClick).toHaveBeenCalledTimes(1);
            expect(container.querySelector('[data-slot="spinner"]')).toBeNull();
            expect(button(container).hasAttribute('aria-busy')).toBe(false);
        });

        it("puts the spinner in the leading icon's place", () => {
            const { container } = render(
                <Button loading variant="outline">
                    <svg data-icon="inline-start" data-testid="icon" />
                    Send quote
                </Button>,
            );
            const el = button(container);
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
            const { container } = render(<Button loading>Save job</Button>);
            const el = button(container);
            expect(el.firstElementChild!.getAttribute('data-slot')).toBe('spinner');
            expect(el.lastChild!.textContent).toBe('Save job');
        });

        it('lets disabled win', () => {
            const { container } = render(
                <Button loading disabled>
                    Delete job
                </Button>,
            );
            const el = button(container) as HTMLButtonElement;
            expect(el.disabled).toBe(true);
            expect(el.getAttribute('aria-busy')).toBe('true');
            expect(container.querySelector('[data-slot="spinner"]')).not.toBeNull();
        });

        it('stays busy as a link', () => {
            const onClick = vi.fn();
            const { container } = render(
                <Button as="a" href="#/jobs/1042" loading onClick={onClick}>
                    Open job
                </Button>,
            );
            const el = button(container);
            expect(el.tagName).toBe('A');
            expect(el.getAttribute('aria-disabled')).toBe('true');
            expect(el.getAttribute('aria-busy')).toBe('true');
            const click = new MouseEvent('click', { bubbles: true, cancelable: true });
            el.dispatchEvent(click);
            expect(click.defaultPrevented).toBe(true);
            expect(onClick).not.toHaveBeenCalled();
        });

        it('busies the element drawn with asChild, and draws no spinner into it', () => {
            const onClick = vi.fn();
            const { container } = render(
                <Button asChild loading>
                    <a href="#/jobs" onClick={onClick}>
                        Jobs
                    </a>
                </Button>,
            );
            const el = button(container);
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
        const sizesOf = (el: Element) =>
            (el.getAttribute('class') ?? '').split(' ').filter((c) => c.startsWith('size-'));

        it('gives the spinner the box of the glyph it stands for, at every text size', () => {
            for (const size of ['default', 'xs', 'sm', 'lg', 'xl'] as const) {
                const { container, unmount } = render(
                    <Button loading size={size}>
                        <svg data-icon="inline-start" data-testid="icon" />
                        Send quote
                    </Button>,
                );
                const el = button(container);
                const spinner = el.firstElementChild!;
                // Same box as the hidden glyph, and the same mark, so the padding rule that the
                // glyph met still holds: the button keeps its exact width.
                expect(spinner.getAttribute('data-slot'), size).toBe('spinner');
                expect(spinner.getAttribute('data-icon'), size).toBe('inline-start');
                expect(sizesOf(spinner), size).toEqual([GLYPH_SIZE[size]]);
                expect(el.classList.contains(LOADING_CLASSES[1]!), size).toBe(true);
                expect(el.classList.contains(SQUARE_BUSY), size).toBe(false);
                unmount();
            }
        });

        it('replaces the glyph of an icon button with the spinner, and keeps the square', () => {
            for (const size of ICON_SIZES) {
                const { container, unmount } = render(
                    <Button loading size={size} aria-label="Refresh the bench">
                        <svg data-testid="glyph" />
                    </Button>,
                );
                const el = button(container);
                const children = Array.from(el.children);
                // The glyph stays in the DOM (it may carry the name) and is drawn as nothing.
                expect(
                    children.map(
                        (c) => c.getAttribute('data-slot') ?? c.getAttribute('data-testid'),
                    ),
                    size,
                ).toEqual(['spinner', 'glyph']);
                expect(sizesOf(children[0]!), size).toEqual([GLYPH_SIZE[size]]);
                // The square's own classes are the recipe's, untouched: only the busy rules join.
                const own = Array.from(el.classList).filter(
                    (c) => c !== SQUARE_BUSY && c !== LOADING_CLASSES[0],
                );
                expect(own.join(' '), size).toBe(cn(buttonVariants({ size })));
                expect(el.classList.contains(SQUARE_BUSY), size).toBe(true);
                expect(el.classList.contains(LOADING_CLASSES[0]!), size).toBe(true);
                expect(el.getAttribute('aria-label'), size).toBe('Refresh the bench');
                unmount();
            }
        });

        it('draws the arc 1px inside the glyph box, so a default button draws it at 14px', () => {
            for (const size of Object.keys(GLYPH_SIZE) as (keyof typeof GLYPH_SIZE)[]) {
                const { container, unmount } = render(
                    <Button loading size={size}>
                        Save job
                    </Button>,
                );
                const spinner = button(container).firstElementChild!;
                // The box stays the glyph's; the padding is what the arc is drawn inside of.
                expect(spinner.classList.contains('p-px'), size).toBe(true);
                unmount();
            }
        });

        it('hides nothing of the element drawn with asChild, at any size', () => {
            for (const size of Object.keys(GLYPH_SIZE) as (keyof typeof GLYPH_SIZE)[]) {
                const { container, unmount } = render(
                    <Button asChild loading size={size}>
                        <a href="#/jobs">
                            <svg data-icon="inline-start" data-testid="glyph" />
                        </a>
                    </Button>,
                );
                const el = button(container);
                // No spinner is drawn into the child, so no rule may take its glyph away.
                expect(el.querySelector('[data-slot="spinner"]'), size).toBeNull();
                expect(el.classList.contains(SQUARE_BUSY), size).toBe(false);
                expect(el.classList.contains(LOADING_CLASSES[1]!), size).toBe(false);
                expect(el.classList.contains(LOADING_CLASSES[0]!), size).toBe(true);
                unmount();
            }
        });

        it('hides a bare text child of a busy icon button as it hides an element', () => {
            for (const size of ICON_SIZES) {
                const { container, rerender, unmount } = render(
                    <Button loading size={size} aria-label="Close the job">
                        ×
                    </Button>,
                );
                const el = button(container);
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
                // Not busy, the button is again exactly its children.
                rerender(
                    <Button size={size} aria-label="Close the job">
                        ×
                    </Button>,
                );
                expect(button(container).innerHTML, size).toBe('×');
                unmount();
            }
        });

        it('keeps an element child mounted beside wrapped text when a square flips', () => {
            const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
            const at = (loading: boolean) => (
                <Button loading={loading} size="icon" aria-label="Jobs waiting">
                    <svg data-testid="glyph" />3
                </Button>
            );
            const { container, rerender } = render(at(false));
            const before = container.querySelector('[data-testid="glyph"]');
            rerender(at(true));
            expect(container.querySelector('[data-slot="spinner"]')).not.toBeNull();
            expect(container.querySelector('[data-testid="glyph"]')).toBe(before);
            rerender(at(false));
            expect(container.querySelector('[data-testid="glyph"]')).toBe(before);
            // No key warning from the wrapping.
            expect(errors).not.toHaveBeenCalled();
            errors.mockRestore();
        });

        it('opens no menu and no popover while busy, by pointer or by key', () => {
            const keys = ['Enter', ' ', 'ArrowDown', 'ArrowUp'];
            const press = (el: HTMLElement) => {
                fireEvent.pointerDown(el, { button: 0, ctrlKey: false, pointerType: 'mouse' });
                fireEvent.pointerUp(el, { button: 0, pointerType: 'mouse' });
                fireEvent.click(el);
            };
            for (const loading of [true, false]) {
                for (const how of ['pointer', ...keys]) {
                    const onOpenChange = vi.fn();
                    const { getByTestId, unmount } = render(
                        <MenuRoot modal={false} onOpenChange={onOpenChange}>
                            <MenuTrigger asChild>
                                <Button loading={loading} data-testid="menu">
                                    Actions
                                </Button>
                            </MenuTrigger>
                            <MenuContent>
                                <MenuItem>Archive job</MenuItem>
                            </MenuContent>
                        </MenuRoot>,
                    );
                    const el = getByTestId('menu');
                    if (how === 'pointer') press(el);
                    else fireEvent.keyDown(el, { key: how });
                    // The control: the same trigger opens when it is not busy. ArrowUp opens
                    // nothing either way, so it only says the busy button refuses it quietly.
                    const expected = !loading && how !== 'ArrowUp';
                    expect(
                        onOpenChange.mock.calls.some(([open]) => open === true),
                        `menu, ${how}, loading ${loading}`,
                    ).toBe(expected);
                    unmount();
                }
                const onOpenChange = vi.fn();
                const { getByTestId, unmount } = render(
                    <PopoverPanel
                        onOpenChange={onOpenChange}
                        trigger={
                            <Button loading={loading} data-testid="pop">
                                Filter
                            </Button>
                        }
                        panel={<div>Bench filters</div>}
                    />,
                );
                const el = getByTestId('pop');
                for (const key of keys) fireEvent.keyDown(el, { key });
                expect(onOpenChange, `popover by key, loading ${loading}`).not.toHaveBeenCalled();
                press(el);
                expect(
                    onOpenChange.mock.calls.some(([open]) => open === true),
                    `popover by pointer, loading ${loading}`,
                ).toBe(!loading);
                unmount();
            }
        });

        it("refuses a press's keys and pointer down before a consumer's handler", () => {
            const seen: string[] = [];
            const log = (name: string) => (event: { key?: string; type: string }) =>
                seen.push(`${name} ${event.key ?? event.type}`);
            const { container } = render(
                <Button
                    loading
                    onKeyDown={log('keydown')}
                    onKeyDownCapture={log('capture')}
                    onPointerDown={log('pointerdown')}
                    onPointerDownCapture={log('pointer capture')}
                >
                    Save job
                </Button>,
            );
            const el = button(container);
            const fired: Record<string, boolean> = {};
            for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Tab', 'Escape']) {
                // fireEvent returns false when the default was prevented.
                fired[key] = !fireEvent.keyDown(el, { key });
            }
            const downKept = fireEvent.pointerDown(el, { button: 0, pointerType: 'mouse' });
            // Only Tab and Escape reach the consumer, capture handler and bubble handler alike.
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
            expect(downKept).toBe(true);
        });

        it('opens no link on a middle or a modified click while busy', () => {
            const onAuxClick = vi.fn();
            const { container } = render(
                <Button as="a" href="#/jobs/1042" loading onAuxClick={onAuxClick}>
                    Open job
                </Button>,
            );
            const el = button(container);
            const middle = new MouseEvent('auxclick', {
                bubbles: true,
                cancelable: true,
                button: 1,
            });
            el.dispatchEvent(middle);
            expect(middle.defaultPrevented).toBe(true);
            expect(onAuxClick).not.toHaveBeenCalled();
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
    afterEach(cleanup);

    /** The accessible name: `aria-labelledby`, else `aria-label`, else the text. */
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

    const icon = <svg aria-hidden="true" />;
    const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

    // Pinned before the tooltip: an icon-only button that does not ask for one draws exactly this.
    it('draws what it drew without `tooltip`', () => {
        const { container } = render(
            <Button size="icon" variant="ghost" aria-label="Delete job">
                {icon}
            </Button>,
        );
        expect(container.innerHTML).toMatchInlineSnapshot(
            `"<button type="button" aria-label="Delete job" data-slot="button" data-variant="ghost" data-size="icon" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-8"><svg aria-hidden="true"></svg></button>"`,
        );
    });

    // Fails if: the tooltip names the button a second time, or describes it with its own name.
    it('names the button once, from its own accessible name, and does not describe it', async () => {
        const { container } = render(
            <Button size="icon" variant="ghost" aria-label="Delete job" tooltip>
                {icon}
            </Button>,
        );
        const el = button(container);
        expect(el.hasAttribute('aria-label')).toBe(false);
        expect(nameOf(el)).toBe('Delete job');
        act(() => el.focus());
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(
            'Delete job',
        );
        expect(el.hasAttribute('aria-describedby')).toBe(false);
        expect(nameOf(el)).toBe('Delete job');
    });

    // Fails if: a consumer attribute or handler stops reaching the button under the tooltip.
    it('keeps every other attribute and handler on the button', () => {
        const onClick = vi.fn();
        const { container } = render(
            <Button size="icon" aria-label="Delete job" tooltip id="del" onClick={onClick}>
                {icon}
            </Button>,
        );
        const el = button(container);
        expect(el.id).toBe('del');
        expect(el.getAttribute('type')).toBe('button');
        fireEvent.click(el);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    // Fails if: `tooltip` with no name to show draws a tooltip, or changes the markup.
    it('draws no tooltip when the button has no `aria-label` to show', () => {
        const plain = render(<Button size="icon">×</Button>).container.innerHTML;
        cleanup();
        const asked = render(
            <Button size="icon" tooltip>
                ×
            </Button>,
        ).container.innerHTML;
        expect(asked).toBe(plain);
    });
});

describe('Button: disabled with a reason', () => {
    afterEach(cleanup);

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

    const drawn = (): HTMLElement => document.querySelector('[data-slot="button"]') as HTMLElement;
    const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

    // Fails if: the prop, absent or empty, changes the markup of a button.
    it('draws what it drew without a reason, and an empty or blank string is no reason', () => {
        for (const variant of VARIANTS) {
            const plain = render(<Button variant={variant}>Save</Button>).container.innerHTML;
            cleanup();
            for (const disabledReason of [undefined, '', '  ']) {
                const given = render(
                    <Button variant={variant} disabledReason={disabledReason}>
                        Save
                    </Button>,
                ).container.innerHTML;
                cleanup();
                expect(given, `${variant} ${String(disabledReason)}`).toBe(plain);
            }
        }
    });

    // Fails if: the button is natively disabled, leaves the tab order or is marked busy.
    it('is aria-disabled, focusable and not busy, and wins over a native disabled', () => {
        render(
            <Button disabledReason={REASON} disabled>
                Delete job
            </Button>,
        );
        const el = drawn();
        expect(el.getAttribute('aria-disabled')).toBe('true');
        expect(el.hasAttribute('data-disabled-reason')).toBe(true);
        expect(el.hasAttribute('disabled')).toBe(false);
        expect(el.hasAttribute('aria-busy')).toBe(false);
        expect(el.hasAttribute('data-loading')).toBe(false);
        act(() => el.focus());
        expect(document.activeElement).toBe(el);
    });

    // Fails if: a variant fades the element (which halves its ring) or loses the recipe's ring.
    it('fades every variant by halving it, never with opacity-50, and keeps the whole ring', () => {
        for (const variant of VARIANTS) {
            render(
                <Button variant={variant} disabledReason={REASON}>
                    Save
                </Button>,
            );
            const classes = Array.from(drawn().classList);
            cleanup();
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
        const classesOf = (variant: (typeof VARIANTS)[number]) => {
            render(<Button variant={variant} disabledReason={REASON} />);
            const classes = Array.from(drawn().classList);
            cleanup();
            return classes;
        };
        const outline = classesOf('outline');
        expect(outline).not.toContain('hover:bg-muted');
        expect(outline).not.toContain('dark:hover:bg-input/50');
        const destructive = classesOf('destructive');
        expect(destructive).not.toContain('hover:bg-destructive');
        expect(destructive).not.toContain('dark:hover:bg-destructive');
        expect(destructive).not.toContain('hover:text-destructive-foreground');
        expect(destructive).toContain('hover:text-destructive-on-wash/50');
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
        const brand = classesOf('brand');
        expect(brand).toContain('shadow-none');
        expect(brand).toContain('hover:shadow-none');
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
    it('calls no consumer handler on a click, Enter, Space or a middle click', () => {
        const onClick = vi.fn();
        const onKeyDown = vi.fn();
        const onAuxClick = vi.fn();
        const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
        render(
            <form onSubmit={onSubmit}>
                <Button
                    type="submit"
                    disabledReason={REASON}
                    onClick={onClick}
                    onKeyDown={onKeyDown}
                    onAuxClick={onAuxClick}
                >
                    Delete job
                </Button>
            </form>,
        );
        const el = drawn();
        act(() => el.focus());
        act(() => el.click());
        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        act(() => void el.dispatchEvent(enter));
        const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
        act(() => void el.dispatchEvent(space));
        const middle = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
        act(() => void el.dispatchEvent(middle));
        expect(onClick).not.toHaveBeenCalled();
        expect(onKeyDown).not.toHaveBeenCalled();
        expect(onAuxClick).not.toHaveBeenCalled();
        expect(onSubmit).not.toHaveBeenCalled();
        expect(enter.defaultPrevented).toBe(true);
        expect(space.defaultPrevented).toBe(true);
        expect(middle.defaultPrevented).toBe(true);
        // Tab passes.
        fireEvent.keyDown(el, { key: 'Tab' });
        expect(onKeyDown).toHaveBeenCalledTimes(1);
    });

    // Fails if: with `asChild`, the reason's copy is page text a screen reader reads in browse
    // mode.
    it("hides the reason's copy after an `asChild` child", async () => {
        render(
            <Button asChild disabledReason={REASON}>
                <a href="/jobs/1042">Open job</a>
            </Button>,
        );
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

    // Fails if: the reason is not a description, comes before the consumer's ids, or is read twice
    // while its tooltip is open.
    it("describes the button by the consumer's ids, then the reason's", async () => {
        render(
            <Button disabledReason={REASON} aria-describedby="job-note">
                Delete job
            </Button>,
        );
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
        act(() => el.focus());
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(REASON);
        expect(el.getAttribute('aria-describedby')).toBe(ids.join(' '));
    });

    // Fails if: `tooltip` beside a reason renames the button or shows the name instead.
    it('shows the reason, not the name, in the tooltip when `tooltip` is given too', async () => {
        render(
            <Button size="icon" aria-label="Delete job" tooltip disabledReason={REASON}>
                <svg aria-hidden="true" />
            </Button>,
        );
        const el = drawn();
        expect(el.getAttribute('aria-label')).toBe('Delete job');
        expect(el.hasAttribute('aria-labelledby')).toBe(false);
        act(() => el.focus());
        await settle();
        const tip = document.querySelector('[data-slot="tooltip"]')!;
        expect(tip.textContent).toContain(REASON);
        expect(tip.textContent).not.toContain('Delete job');
    });

    // Fails if: a link with a reason is followed.
    it('does not follow a link', () => {
        const onClick = vi.fn();
        render(
            <Button as="a" href="/jobs/1042" disabledReason={REASON} onClick={onClick}>
                Open job
            </Button>,
        );
        const el = drawn();
        expect(el.tagName).toBe('A');
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        act(() => void el.dispatchEvent(click));
        expect(click.defaultPrevented).toBe(true);
        expect(onClick).not.toHaveBeenCalled();
    });

    // Fails if: `loading` beside a reason is busy or unfaded.
    it('lets the reason win over loading', () => {
        render(
            <Button loading disabledReason={REASON}>
                Save
            </Button>,
        );
        const el = drawn();
        expect(el.hasAttribute('aria-busy')).toBe(false);
        expect(el.hasAttribute('data-loading')).toBe(false);
        expect(el.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(el.getAttribute('aria-disabled')).toBe('true');
        expect(el.classList.contains('bg-primary/50')).toBe(true);
    });

    // Fails if: `loading` alone fades the button (the fade is keyed on the reason).
    it('does not fade a button that is only loading', () => {
        render(<Button loading>Save</Button>);
        const el = drawn();
        expect(el.hasAttribute('data-disabled-reason')).toBe(false);
        expect(el.classList.contains('bg-primary')).toBe(true);
        expect(el.classList.contains('cursor-not-allowed')).toBe(false);
    });

    // Fails if: a menu trigger with a reason opens its menu.
    it('opens no menu, by pointer or by key', async () => {
        render(
            <MenuRoot>
                <MenuTrigger asChild>
                    <Button disabledReason={REASON}>Act</Button>
                </MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        const el = drawn();
        fireEvent.pointerDown(el, { button: 0, pointerType: 'mouse' });
        fireEvent.keyDown(el, { key: 'Enter' });
        fireEvent.keyDown(el, { key: 'ArrowDown' });
        await settle();
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });

    // Fails if: a reason arriving, changing or leaving mounts the button or its children again.
    it('keeps the button and its children mounted while a reason arrives, changes and leaves', async () => {
        function Counter() {
            const [count, setCount] = useState(0);
            return (
                <span data-testid="count" onClick={() => setCount((n) => n + 1)}>
                    {count}
                </span>
            );
        }
        const at = (disabledReason?: string) => (
            <Button disabledReason={disabledReason} data-testid="act">
                <Counter />
            </Button>
        );
        const { rerender } = render(at());
        const el = drawn();
        const count = () => document.querySelector<HTMLElement>('[data-testid="count"]')!;
        const child = count();
        fireEvent.click(child);
        fireEvent.click(child);
        expect(child.textContent).toBe('2');
        act(() => el.focus());
        for (const next of [REASON, 'The bench is booked.', undefined]) {
            rerender(at(next));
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
        const { rerender } = render(<Button disabledReason={REASON}>Delete job</Button>);
        rerender(<Button disabledReason="The bench is booked.">Delete job</Button>);
        await settle();
        const ids = drawn().getAttribute('aria-describedby')!.split(' ');
        expect(ids).toHaveLength(1);
        expect(document.getElementById(ids[0]!)?.textContent).toBe('The bench is booked.');
    });

    // Fails if: under `tooltip`, a reason arriving or leaving mounts the button again.
    it('keeps a button with `tooltip` mounted while a reason arrives and leaves', async () => {
        const at = (disabledReason?: string) => (
            <Button tooltip size="icon" aria-label="Delete job" disabledReason={disabledReason} />
        );
        const { rerender } = render(at());
        const el = drawn();
        act(() => el.focus());
        for (const next of [REASON, undefined]) {
            rerender(at(next));
            await settle();
            expect(drawn()).toBe(el);
            expect(document.activeElement).toBe(el);
        }
    });
});
