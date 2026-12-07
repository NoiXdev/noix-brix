import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Badge } from '../badge';
import type { TabItem } from './tabItem';

export type TabsProps = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children' | 'role' | 'dir'
> & {
    /** The tabs, in order: each a `value`, a `label`, and optionally a count or a short tag. */
    items: TabItem[];
    /** The active tab. Give it and the caller owns it; leave it out and the bar keeps its own. */
    value?: string;
    /** The tab the bar starts on while it keeps its own value. Defaults to the first item. */
    defaultValue?: string;
    /** Called with the `value` of the tab a person chose. */
    onValueChange?: (value: string) => void;
    /**
     * The tab list's accessible name. Required: a page with two of them must not
     * have two unnamed lists.
     */
    listLabel: string;
    /**
     * The panel of each tab, by the item's `value`. A tab with no entry has an empty panel. This
     * is the Vue family's slot per item, named after its value: those slots take no props, so
     * the translation is a map of nodes and not a render function.
     */
    panels?: Record<string, ReactNode>;
    /**
     * Keep every panel mounted and hide the inactive ones, instead of mounting
     * a panel when its tab is chosen.
     *
     * For a page whose panels fetch on mount, the default costs a request and a
     * loading flash on every switch back. Set this where the page has already
     * loaded what the panels show; leave it alone where a panel is expensive and
     * most readers never open it.
     */
    forceMount?: boolean;
    /**
     * `underline` is the page's own tab bar. `pill` is for a second set nested
     * inside a panel — two underlined bars on one screen read as one bar that
     * has lost its place, so the inner set has to look different in kind.
     */
    variant?: 'underline' | 'pill';
};

/**
 * The control-state recipe's focus ring, whole: full strength, 2px, and a 2px gap of
 * `--background`. `--ring` and `--primary` are one colour in five of six theme/mode pairs,
 * so on an active pill (a `--primary` edge) a ring without the gap measures 1.00 against it.
 */
const FOCUS_RING =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * A tab bar with one panel per item, found in `panels` by the item's `value`.
 *
 * Controlled when `value` is given, like the rest of this package's stateful components: the
 * caller owns the value. A page that keeps it in the URL lands on the tab that was meant after
 * a reload, or when someone follows a link.
 *
 * Keyboard, as the ARIA tabs pattern: the left and right arrows move to the previous or next
 * tab and select it, **wrapping at the ends** (a tab bar is the radio-group shape in
 * CLAUDE.md's "Keyboard ends", not the listbox one), and Home and End jump to the first and
 * last. The suite drives each of these.
 *
 * Focus is the recipe ring, full strength with a gap of `--background`. The underline
 * bar scrolls sideways, and a scrolling axis clips the other one too, so the scroller
 * (the tab list) extends 4px past the triggers — exactly the ring's 2px gap plus its 2px
 * width — with `py-1 -my-1`: padding for the ring, an equal negative margin so the
 * triggers do not move. The 1px rule is the border of a non-scrolling parent, because a
 * border on the scroller would sit outside its clip; the active underline, drawn on the
 * trigger, then meets the rule instead of floating above it.
 *
 * The scroller takes `no-scrollbar`, and that is load-bearing: a space-taking horizontal
 * scrollbar sits in the band below the triggers and floats the underline off the rule by its
 * height (15px measured) whenever the list overflows. The cost is that an overflowing bar
 * shows no scrollbar, only clipped text at the edge. Recorded, with two cues that could be
 * added later (an edge fade, arrow buttons), in `docs/design/README.md`, together with two
 * more residuals: the scroller's 4px band above the triggers takes pointer events meant for
 * whatever precedes the bar, and a caller's `overflow-hidden` flush against the top of a
 * Tabs clips the ring's 4px.
 *
 * Wraps the Radix tabs rather than being a row of buttons: that is what makes the arrow keys,
 * the roving tabindex and the trigger/panel wiring correct. The wiring in particular is the
 * library's to do — it gives every instance its own id prefix and points each trigger's
 * aria-controls at its panel. Setting our own ids here would point the triggers at elements
 * that do not exist, so none of that is overridden.
 *
 * Every panel is handed to the library as force-mounted, and this component hides the
 * inactive ones and renders their content only while they are selected (or `forceMount`):
 * that keeps the DOM the Vue family has, where an inactive panel is a hidden element and every
 * trigger's `aria-controls` names something that exists. Left to itself the library removes
 * an inactive panel altogether.
 */
export function Tabs({
    items,
    value,
    defaultValue,
    onValueChange,
    listLabel,
    panels,
    forceMount,
    variant,
    className,
    ...consumer
}: TabsProps) {
    // The library spreads a consumer's props over its own state attributes, so these never
    // reach it.
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of ['data-state', 'data-orientation', 'dir']) delete rest[name];

    const [current, setCurrent] = useControllableState<string>({
        value,
        defaultValue: defaultValue ?? items[0]?.value ?? '',
        onChange: onValueChange,
    });

    const pill = variant === 'pill';
    const listClass = pill
        ? 'flex flex-wrap gap-1'
        : 'no-scrollbar flex gap-0.5 -my-1 overflow-x-auto px-2.5 py-1';
    const triggerClass = cn(
        FOCUS_RING,
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        pill
            ? 'border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold'
            : 'text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold',
    );
    /** On a pill the wash is the selected state, so the count needs its own ground. */
    const countClass = pill
        ? 'bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold'
        : 'bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold';

    return (
        <TabsPrimitive.Root
            {...rest}
            value={current}
            onValueChange={setCurrent}
            className={cn('flex flex-col', className)}
        >
            <div className={pill ? undefined : 'border-border border-b'}>
                <TabsPrimitive.List
                    data-slot="tabs-list"
                    data-variant={pill ? 'pill' : 'underline'}
                    aria-label={listLabel}
                    className={listClass}
                >
                    {items.map((item) => (
                        <TabsPrimitive.Trigger
                            key={item.value}
                            value={item.value}
                            data-slot="tabs-trigger"
                            data-testid={`tab-${item.value}`}
                            className={triggerClass}
                        >
                            {item.tag ? (
                                <Badge
                                    data-testid={`tab-tag-${item.value}`}
                                    tone="teal"
                                    className="rounded px-1 py-0 text-[9px]"
                                >
                                    {item.tag}
                                </Badge>
                            ) : null}
                            <span>{item.label}</span>
                            {(item.count ?? 0) > 0 ? (
                                <span
                                    data-testid={`tab-count-${item.value}`}
                                    className={countClass}
                                >
                                    {item.count}
                                </span>
                            ) : null}
                        </TabsPrimitive.Trigger>
                    ))}
                </TabsPrimitive.List>
            </div>

            {items.map((item) => {
                const selected = item.value === current;
                return (
                    <TabsPrimitive.Content
                        key={item.value}
                        value={item.value}
                        data-testid={`tabpanel-${item.value}`}
                        forceMount
                        hidden={selected ? undefined : true}
                        className={FOCUS_RING}
                    >
                        {selected || forceMount ? panels?.[item.value] : null}
                    </TabsPrimitive.Content>
                );
            })}
        </TabsPrimitive.Root>
    );
}
