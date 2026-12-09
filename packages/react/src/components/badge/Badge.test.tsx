import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';
import {
    resolveBadgeTone,
    stateToneClasses,
    stateToneDotClasses,
    stateToneEdgeClasses,
    toneClasses,
    type BadgeTone,
    type Tone,
} from './index';

const badge = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-slot="badge"]') as HTMLElement;

describe('Badge', () => {
    it('renders its label', () => {
        const { container } = render(<Badge>Open</Badge>);
        expect(container.textContent).toContain('Open');
    });

    it('applies the tone class', () => {
        const { container } = render(<Badge tone="orange">Urgent</Badge>);
        expect(badge(container).getAttribute('data-tone')).toBe('orange');
    });

    // A chip that carries its own size takes `toneClasses` straight, without the badge's
    // shape. If the two ever stop agreeing, a chip and a badge of the same tone would be
    // different colours — so they are built from one map, and this proves it.
    it('renders each tone from the shared toneClasses map', () => {
        for (const [tone, classes] of Object.entries(toneClasses)) {
            const { container, unmount } = render(<Badge hue={tone as Tone}>x</Badge>);
            for (const cls of classes.split(' ')) {
                expect(badge(container).classList.contains(cls)).toBe(true);
            }
            unmount();
        }
    });

    // The test above reads the same map the component does, so it cannot see a wrong
    // colour — only a `badgeVariants` that stopped being built from the map. The two
    // tones that follow the theme rather than a fixed palette are therefore pinned by
    // name here: these are the utilities the token wiring emits, and a tone spelled any
    // other way would render unthemed in some palette while every other test stayed
    // green.
    //
    // `teal` names the primary pair on purpose. The wash and its text are the one pair
    // `contract.json` gates, so this tone cannot fall below AA in any theme without
    // `pnpm theme:check` failing; on the raw brand rung it measured 2.93 in one of the
    // three shipped themes. `dark:text-primary-on-wash` repeats the base class because
    // the role is already mode-aware — it is kept so every tone in the map has the same
    // shape, not because anything changes.
    it('draws its teal tone from the gated primary pair and its orange tone from the ramp', () => {
        expect(toneClasses.teal).toBe(
            'bg-primary/10 text-primary-on-wash dark:bg-primary/15 dark:text-primary-on-wash',
        );
        expect(toneClasses.orange).toBe(
            'bg-brand-alt/10 text-brand-alt-dark dark:bg-brand-alt/15 dark:text-brand-alt-light',
        );
    });

    it('defaults to the neutral tone', () => {
        const { container } = render(<Badge>x</Badge>);
        expect(badge(container).getAttribute('data-tone')).toBe('neutral');
    });

    it('lets a consumer className win through tailwind-merge, and lands DOM props on the span', () => {
        const { container } = render(
            <Badge className="px-4" id="b" title="t">
                x
            </Badge>,
        );
        const el = badge(container);
        expect(el.tagName).toBe('SPAN');
        expect(el.classList.contains('px-4')).toBe(true);
        expect(el.classList.contains('px-2')).toBe(false);
        expect(el.id).toBe('b');
        expect(el.title).toBe('t');
    });
});

describe('Badge semantic tones', () => {
    const wrap = (props: Record<string, unknown> = {}) => {
        const { container } = render(<Badge {...props}>Ready</Badge>);
        return badge(container);
    };
    const classes = (el: HTMLElement) => Array.from(el.classList);

    it('draws each state tone from the shared map, in one share for both modes', () => {
        for (const [tone, cls] of Object.entries(stateToneClasses)) {
            const el = wrap({ tone });
            expect(el.getAttribute('data-tone')).toBe(tone);
            for (const c of cls.split(' ')) expect(classes(el)).toContain(c);
            // One share for light and dark: a `dark:` override would be a pairing the gate does not measure.
            expect(classes(el).some((c) => c.startsWith('dark:'))).toBe(false);
        }
    });

    it('pins the state tones to the gated role pairs', () => {
        expect(stateToneClasses).toEqual({
            neutral: 'bg-muted text-foreground',
            info: 'bg-primary/10 text-primary-on-wash',
            success: 'bg-success/10 text-success-on-wash',
            warning: 'bg-warning/10 text-warning-on-wash',
            danger: 'bg-destructive/10 text-destructive-on-wash',
        });
    });

    it('keeps the badge shape on a state tone', () => {
        expect(classes(wrap({ tone: 'info' }))).toEqual(
            expect.arrayContaining(['inline-flex', 'rounded-full', 'text-[10.5px]']),
        );
    });

    it('draws a decorative dot in the tone role, only with a tone', () => {
        const el = wrap({ tone: 'warning', dot: true });
        const dot = el.querySelector('[data-slot="badge-dot"]') as HTMLElement;
        expect(dot).not.toBeNull();
        expect(dot.getAttribute('aria-hidden')).toBe('true');
        expect(classes(dot)).toEqual(
            expect.arrayContaining(['size-1.5', 'rounded-full', 'bg-warning']),
        );
        expect(wrap({ tone: 'warning' }).querySelector('[data-slot="badge-dot"]')).toBeNull();
        expect(wrap({ dot: true }).querySelector('[data-slot="badge-dot"]')).toBeNull();
        expect(
            wrap({ hue: 'teal', dot: true }).querySelector('[data-slot="badge-dot"]'),
        ).toBeNull();
    });

    it('draws a consumer pair through inline custom properties and fixed classes', () => {
        const el = wrap({
            tone: { wash: '--maintenance', ink: '--maintenance-on-wash' },
            dot: true,
        });
        expect(el.style.getPropertyValue('--brix-tone-wash')).toBe('var(--maintenance)');
        expect(el.style.getPropertyValue('--brix-tone-ink')).toBe('var(--maintenance-on-wash)');
        expect(el.getAttribute('data-tone')).toBe('custom');
        expect(classes(el)).toEqual(
            expect.arrayContaining([
                'bg-(color:--brix-tone-wash)/10',
                'text-(color:--brix-tone-ink)',
            ]),
        );
        expect(classes(el.querySelector('[data-slot="badge-dot"]') as HTMLElement)).toContain(
            'bg-(color:--brix-tone-wash)',
        );
    });

    it('draws a badge with no tone exactly as before', () => {
        expect(wrap().outerHTML).toBe(
            '<span data-slot="badge" data-tone="neutral" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-muted text-muted-foreground">Ready</span>',
        );
        expect(classes(wrap({ hue: 'teal' }))).toContain('text-primary-on-wash');
    });

    it('lets tone win over hue', () => {
        const el = wrap({ tone: 'danger', hue: 'teal' });
        expect(el.getAttribute('data-tone')).toBe('danger');
        expect(classes(el)).toContain('text-destructive-on-wash');
        expect(classes(el)).not.toContain('text-primary-on-wash');
    });

    it('still takes a hue name in tone, as before hue existed', () => {
        const el = wrap({ tone: 'orange' });
        expect(el.getAttribute('data-tone')).toBe('orange');
        expect(classes(el)).toContain('text-brand-alt-dark');
    });

    it('rejects an unknown tone at the type level', () => {
        // @ts-expect-error not a tone
        const bad: BadgeTone = 'urgent';
        expect(bad).toBe('urgent');
    });

    it('pins each state tone to its dot role', () => {
        expect(stateToneDotClasses).toEqual({
            neutral: 'bg-muted-foreground',
            info: 'bg-primary',
            success: 'bg-success',
            warning: 'bg-warning',
            danger: 'bg-destructive',
        });
        for (const [tone, cls] of Object.entries(stateToneDotClasses)) {
            expect(
                classes(
                    wrap({ tone, dot: true }).querySelector(
                        '[data-slot="badge-dot"]',
                    ) as HTMLElement,
                ),
            ).toContain(cls);
        }
    });

    it('draws no dot for a hue name given to tone', () => {
        expect(
            wrap({ tone: 'teal', dot: true }).querySelector('[data-slot="badge-dot"]') !== null,
        ).toBe(false);
    });

    it('merges a consumer style with the custom tone style', () => {
        const { container } = render(
            <Badge
                tone={{ wash: '--maintenance', ink: '--maintenance-on-wash' }}
                style={{ marginTop: '4px' }}
            >
                x
            </Badge>,
        );
        const el = badge(container);
        expect(el.style.getPropertyValue('--brix-tone-wash')).toBe('var(--maintenance)');
        expect(el.style.marginTop).toBe('4px');
    });

    it.each([
        ['a name without the prefix', { wash: 'maintenance', ink: '--maintenance-on-wash' }],
        ['a value that is not a name', { wash: '--a, red', ink: '--maintenance-on-wash' }],
        ['a missing wash', { wash: undefined, ink: '--maintenance-on-wash' }],
    ])('ignores a custom tone with %s and draws the hue, with no dot', (_name, tone) => {
        const bad = tone as unknown as { wash: string; ink: string };
        const plain = wrap({});
        const el = wrap({ tone: bad, dot: true });
        expect(el.getAttribute('data-tone')).toBe('neutral');
        expect(el.className).toBe(plain.className);
        expect(el.getAttribute('style')).toBeNull();
        expect(el.querySelector('[data-slot="badge-dot"]')).toBeNull();
    });

    it.each([
        ['null', null],
        ['undefined', undefined],
    ])('treats a tone of %s as no tone, and draws the hue', (_name, tone) => {
        const plain = wrap({ hue: 'teal' });
        const el = wrap({ tone, hue: 'teal', dot: true });
        expect(el.outerHTML).toBe(plain.outerHTML);
        expect(resolveBadgeTone(tone)).toBeNull();
    });

    it.each(['bogus', 'toString', 'constructor', '__proto__'])(
        'ignores an unknown tone %s and draws the hue, with no dot',
        (tone) => {
            const plain = wrap({ hue: 'teal' });
            const el = wrap({ tone, hue: 'teal', dot: true });
            expect(el.outerHTML).toBe(plain.outerHTML);
            expect(resolveBadgeTone(tone as BadgeTone)).toBeNull();
        },
    );

    it('pins the edge of each state tone, which the badge itself does not draw', () => {
        expect(stateToneEdgeClasses).toEqual({
            neutral: 'border-border',
            info: 'border-primary/40',
            success: 'border-success/40',
            warning: 'border-warning/40',
            danger: 'border-destructive/40',
        });
        expect(Object.keys(stateToneEdgeClasses)).toEqual(Object.keys(stateToneClasses));
        for (const tone of Object.keys(stateToneClasses)) {
            expect(classes(wrap({ tone }))).not.toContain(
                stateToneEdgeClasses[tone as keyof typeof stateToneEdgeClasses],
            );
        }
    });
});
