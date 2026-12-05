import { useId } from 'react';
import { Button, type ButtonVariants } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

type Variant = NonNullable<ButtonVariants['variant']>;
type Size = NonNullable<ButtonVariants['size']>;

const variants: Variant[] = [
    'default',
    'outline',
    'secondary',
    'ghost',
    'destructive',
    'link',
    'brand',
];

const textSizes: Size[] = ['xs', 'sm', 'default', 'lg', 'xl'];
const iconSizes: Size[] = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'];

/** A 24×24 stroke glyph, as the `d` of each path — a spanner, for a workshop. */
const SPANNER = [
    'M14.7 6.3a4 4 0 1 0 3 6.9l4.3 4.3-2.8 2.8-4.3-4.3a4 4 0 1 1-6.9-3',
    'M9.5 14.5 3 21',
];
const PLUS = ['M12 5v14', 'M5 12h14'];
const KEBAB = ['M12 5h.01', 'M12 12h.01', 'M12 19h.01'];

// The same arrangement as the Vue page, with the families that are not ported yet as plain markup
// carrying the Vue families' own class strings. Swap in `FormField` and `Input` as each lands.
const INPUT =
    'dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50';
const LABEL =
    'gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed';

export function ButtonView() {
    const fieldId = useId();

    return (
        <FamilyPage
            family="button"
            crumb="Display · Button"
            title="Button"
            lead="Seven variants and nine sizes on the role tokens, so every one of them follows the
              theme and the colour mode. Only the `brand` variant carries a gradient, and it is
              built from the gated primary pair rather than from a palette value."
            variants={
                <>
                    <DemoBlock
                        title="Every variant"
                        note="Each variant, plain and with a glyph. `link` has no fill by design;
                      `destructive` is a tinted wash, not a solid red."
                    >
                        <div className="grid gap-3">
                            {variants.map((variant) => (
                                <div
                                    key={variant}
                                    className="grid items-center gap-2 sm:grid-cols-[7rem_minmax(0,1fr)]"
                                >
                                    <code className="text-muted-foreground text-xs">{variant}</code>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button variant={variant}>Book the bench</Button>
                                        <Button variant={variant}>
                                            <svg
                                                data-icon="inline-start"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden="true"
                                            >
                                                {SPANNER.map((d) => (
                                                    <path key={d} d={d} />
                                                ))}
                                            </svg>
                                            With a glyph
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Sizes"
                        note="`xs` through `lg` are the dense-screen sizes; `xl` pairs with the `brand` variant
                      on a full-width entry surface and nowhere else."
                    >
                        <div className="flex flex-wrap items-end gap-2">
                            {textSizes.map((size) => (
                                <div key={size} className="grid justify-items-center gap-1">
                                    <Button size={size}>Collect</Button>
                                    <code className="text-muted-foreground text-[11px]">
                                        {size}
                                    </code>
                                </div>
                            ))}
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Icon sizes"
                        note="A square button with one glyph and no text, so it needs an accessible name of its
                      own."
                    >
                        <div className="flex flex-wrap items-end gap-2">
                            {iconSizes.map((size) => (
                                <div key={size} className="grid justify-items-center gap-1">
                                    <Button size={size} variant="outline" aria-label="Add a part">
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            aria-hidden="true"
                                        >
                                            {PLUS.map((d) => (
                                                <path key={d} d={d} />
                                            ))}
                                        </svg>
                                    </Button>
                                    <code className="text-muted-foreground text-[11px]">
                                        {size}
                                    </code>
                                </div>
                            ))}
                            <div className="grid justify-items-center gap-1">
                                <Button size="icon-sm" variant="ghost" aria-label="More actions">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.5"
                                        strokeLinecap="round"
                                        aria-hidden="true"
                                    >
                                        {KEBAB.map((d) => (
                                            <path key={d} d={d} />
                                        ))}
                                    </svg>
                                </Button>
                                <code className="text-muted-foreground text-[11px]">
                                    ghost kebab
                                </code>
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Disabled and invalid"
                        note="Every variant disabled, and flagged invalid. Hover and focus are yours to try."
                    >
                        <div className="grid gap-3">
                            {variants.map((variant) => (
                                <div
                                    key={variant}
                                    className="grid items-center gap-2 sm:grid-cols-[7rem_minmax(0,1fr)]"
                                >
                                    <code className="text-muted-foreground text-xs">{variant}</code>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button variant={variant} disabled>
                                            Disabled
                                        </Button>
                                        <Button variant={variant} aria-invalid="true">
                                            Invalid
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The entry surface"
                        note="`brand` at size `xl`, full width: the one marketing-weight pairing. Its gradient
                      and both of its shadows are mixed from the theme's own primary, so it is a
                      different colour in each theme and keeps its contrast in both modes."
                    >
                        <div className="grid max-w-sm gap-3">
                            <Button variant="brand" size="xl" className="w-full">
                                Sign in to the workshop
                            </Button>
                            <Button variant="brand" size="xl" className="w-full" disabled>
                                Waiting for the form
                            </Button>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a field, a checkbox and a pair of buttons"
                    note="The button where it really stands: the default action next to its
                      alternative, under the fields it submits."
                >
                    <div className="grid max-w-md gap-3">
                        <div data-slot="form-field" className="grid gap-1.5">
                            <label data-slot="label" htmlFor={fieldId} className={LABEL}>
                                Bike
                            </label>
                            <input
                                id={fieldId}
                                data-slot="input"
                                defaultValue="Gravel 700c, frame 54"
                                className={INPUT}
                            />
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" defaultChecked />
                            Tell the customer when it is done
                        </label>
                        <div className="flex items-center gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Cancel</Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock
                        title="Rendered as something else"
                        note="`as` changes the element without changing the look: a link that reads as a button,
                      and a button that reads as a link."
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            <Button as="a" href="#/" variant="default">
                                An anchor
                            </Button>
                            <Button as="a" href="#/" variant="outline">
                                An outlined anchor
                            </Button>
                            <Button variant="link">A button that looks like a link</Button>
                        </div>
                    </DemoBlock>
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{'<Button variant="outline" size="sm">Cancel</Button>'}</code>
                    </pre>
                </>
            }
        />
    );
}
