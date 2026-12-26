/** A button for an action, in one of several variants and sizes. */
import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

export { default as Button } from './Button.vue';
export type { ButtonProps } from './props';

// The focus and invalid treatments are CLAUDE.md's control-state recipe, and the figures
// behind both are there. Two things in this string are easy to "simplify" back into defects:
//
// `dark:aria-invalid:border-destructive` looks redundant beside
// `aria-invalid:border-destructive`, and is on every variant except `outline`: there
// `dark:border-input` outranks the bare utility in dark, so without it an invalid outline
// button's edge is `--input` at 1.48-1.82:1 against the page. With it: 6.32-7.50:1. Do not
// remove it, and do not give it an alpha (/50 measured 2.34-2.72:1).
//
// The focus ring is full strength and sits on a `--background` gap. It has no
// `focus-visible:border-ring` to help it, because this button's edge is transparent: a ring
// colour drawn on it measures 1.00 against the button's own `bg-primary` fill, `--ring` being
// the same value as `--primary` in five of the six theme/mode pairs. That border was the
// whole indication here, with a `ring-ring/50` halo at 1.79-3.92 behind it.
/**
 * The class recipe of `Button`: call it with a `variant` (default, outline, secondary, ghost,
 * destructive, destructive-solid, warning, link or brand) and a `size` (default, xs, sm, lg, xl or one of the four icon
 * sizes), both `default` when left out, to give another element a button's look.
 */
export const buttonVariants = cva(
    'focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
    {
        variants: {
            variant: {
                default: 'bg-primary text-primary-foreground [a]:hover:bg-primary/80',
                outline:
                    'border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground',
                secondary:
                    'bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground',
                ghost: 'hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground',
                // Role ink on a wash of itself: the shape `--destructive-on-wash` exists for, and
                // the variant names it. That ink differs from `--destructive` in three places
                // since the owner's palette decision of 2026-12-25: kingfisher light (`#c00012`
                // against `#e30117`), graphite dark (`#f58b7f` against `#f27163`) and noix
                // light (`#ad2619` against `#c22d1f`); the other three alias it. Kingfisher
                // light's is the one that read 4.11 as the solid (5.42 now).
                //
                // The wash is 10% in both modes. At 20% in dark, a button on a dialog's panel
                // (`--popover`, lighter than the page in dark) measured 4.29 in graphite dark
                // against 4.72 on a page; a component cannot know its host, so it clears the
                // worse one. At 10% it is 6.17 (5.09 before that ink moved). Resting figures, ink on wash over the page / over a
                // panel, light then dark, graphite / noix / kingfisher: light 5.58 / 5.86 / 5.42
                // on both; dark 6.17 / 5.88 / 5.49 over a panel.
                //
                // Under the pointer the wash turns into the solid variant's rest (stage 18, F3-5
                // option A): `--destructive-foreground` on a solid `--destructive`, the urgent
                // count's pair, 4.90 at worst (kingfisher light). The deeper wash it replaces kept
                // the ink and read 3.83 there and 3.58 on a panel in graphite dark, the parked
                // hover. The hover is restated under `dark:` because `dark:bg-destructive/10` ties
                // with a bare `hover:` fill and is emitted after it, so in dark the hover would
                // lose (`buttonCascade.test.ts` resolves both modes). A hovered wash button and a
                // resting solid one look alike, which is the cost the owner took.
                // The focus ring is the base recipe's, not a tint of this variant's own hue:
                // `ring-destructive/20` measured 1.38-1.44 against the page and the dark
                // `/40` 1.95-2.15, so a variant that recoloured its own focus ring would be
                // a variant with no visible focus. The fill and the ink carry the variant.
                destructive:
                    'bg-destructive/10 hover:bg-destructive dark:bg-destructive/10 text-destructive-on-wash dark:hover:bg-destructive hover:text-destructive-foreground',
                // The final action of a confirmation: `--destructive-foreground` on a solid
                // `--destructive`, the pair the urgent navigation count holds (4.90 at worst,
                // kingfisher light). The ink is an optional role that reads as `--background` where
                // a theme leaves it unbound, which every shipped theme does (stage 22, D-1 A). Its
                // hover mixes 10% of `--foreground` into the fill, which darkens it in light and
                // lightens it in dark, away from the ink in both, so the label reads higher under
                // the pointer (5.81 at worst, kingfisher light, where `bg-destructive/90` read 4.61
                // and lowered it). The mix is in sRGB on purpose: a share of two opaque colours
                // mixed in sRGB is the gate's own wash, so the entry in `contract.json`
                // (`--destructive-foreground` on 10% `--foreground` over `--destructive`) is the
                // colour drawn. It is written `--destructive` first (90%), the same colour, because
                // Tailwind's fallback for a browser without `color-mix()` is the first colour,
                // which is then the solid rest. The focus ring, the invalid edge and the fade are
                // the base recipe's; the ring sits on its gap and is never read against the red
                // fill.
                'destructive-solid':
                    'bg-destructive text-destructive-foreground hover:bg-[color-mix(in_srgb,var(--destructive)_90%,var(--foreground))]',
                // The destructive variant's recipe in the warning role: a 10% wash of `--warning`
                // under `--warning-on-wash`, the ink and the wash the warning badge and the callout
                // already draw, for an action that goes ahead despite a warning ("Save anyway").
                // Rest is held by the warning tone's entries (6.94 at worst over the page and a
                // panel, kingfisher light). Its hover follows the destructive variant's (stage 18,
                // F3-6): a solid `--warning` under `--warning-foreground`, the pair the contract
                // holds (5.02 in every light mode), restated under `dark:` for the destructive
                // variant's reason. The deeper wash it replaces cleared 4.5 (5.08 at worst) but
                // lowered the label under the pointer, as the destructive one did. The focus ring
                // is the base recipe's, for the destructive variant's reason, and a reason's fade
                // is in `busy.ts`.
                warning:
                    'bg-warning/10 hover:bg-warning dark:bg-warning/10 text-warning-on-wash dark:hover:bg-warning hover:text-warning-foreground',
                link: 'text-primary underline-offset-4 hover:underline',
                // The one marketing-weight variant: full-width entry surfaces, sign-in
                // above all.
                //
                // Fill and ink are the primary role pair, not a brand rung, because that
                // pair is the one a theme guarantees is readable together — white on a
                // mid-brand hue is not. `contract.json` gates it in every theme and both
                // modes, so this variant cannot go below AA without `pnpm theme:check`
                // saying so.
                //
                // The second gradient stop has no role of its own, so it is computed
                // from the first: 84% of `--primary` mixed away from the ink's end of the
                // scale — toward black under a light mode's light ink, toward white under
                // a dark mode's dark ink. Moving away from the ink is monotone in
                // contrast, so if the gated pair clears AA the far corner clears it too.
                // 84% was chosen by measurement, as the mix that reproduces the palette
                // this variant was first drawn for (#0d4f4f -> #083d3d, two 8-bit steps
                // from its old #0a3d3d).
                //
                // A raw CSS value names the role token (`var(--primary)`) and not the
                // Tailwind colour name (`--color-primary`): `inline` in the token wiring
                // is documented as not emitting the alias, so a value that leant on it
                // would be leaning on an implementation detail that has already moved
                // inside Tailwind 4.x, and a role token reads here exactly as it reads in
                // every theme file.
                //
                // The two shadows are elevation under this button's own fill, so they tint
                // from the same role: `color-mix(in srgb, <hue> 55%, transparent)` is the
                // same colour as that hue at `alpha: 0.55`. `--brand` would be a
                // different hue wherever a theme binds `--primary` to another rung, and a
                // literal `rgba()` would be one palette's hue in every theme. (The large
                // input's shadow still names `--brand`: a brand tint on a neutral field
                // is not elevation under a fill.)
                //
                // `disabled:shadow-none` is what makes an empty form read as "waiting"
                // rather than "broken": a faded gradient that still casts a lifted
                // shadow looks like a rendering glitch. Dropping the shadow is this
                // variant's own disabled treatment; the fade is the recipe's `opacity-50`
                // from the base, the same as every other control.
                brand: 'bg-[linear-gradient(135deg,var(--primary)_0%,color-mix(in_oklab,var(--primary)_84%,black)_100%)] dark:bg-[linear-gradient(135deg,var(--primary)_0%,color-mix(in_oklab,var(--primary)_84%,white)_100%)] text-primary-foreground shadow-[0_8px_18px_-8px_color-mix(in_srgb,var(--primary)_55%,transparent)] hover:shadow-[0_10px_22px_-8px_color-mix(in_srgb,var(--primary)_65%,transparent)] disabled:shadow-none',
            },
            size: {
                default:
                    'h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2',
                xs: 'h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*=size-])]:size-3',
                sm: 'h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*=size-])]:size-3.5',
                lg: 'h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2',
                icon: 'size-8',
                'icon-xs':
                    'size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*=size-])]:size-3',
                'icon-sm':
                    'size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg',
                'icon-lg': 'size-9',
                // Pairs with the `brand` variant on full-width entry surfaces; dense
                // screens stay on the compact sizes above.
                xl: 'h-13 gap-2.5 rounded-xl px-5 text-[15px] font-bold [&_svg:not([class*=size-])]:size-[18px]',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    },
);
export type ButtonVariants = VariantProps<typeof buttonVariants>;
/** A `Button` variant: `default`, `outline`, `secondary`, `ghost`, `destructive`, `destructive-solid`, `warning`, `link` or `brand`. */
export type ButtonVariant = NonNullable<ButtonVariants['variant']>;
/** A `Button` size: `default`, `xs`, `sm`, `lg`, `xl` or one of the four `icon` sizes. */
export type ButtonSize = NonNullable<ButtonVariants['size']>;
