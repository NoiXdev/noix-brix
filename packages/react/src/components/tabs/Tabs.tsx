import { useEffect, useRef } from 'react';
import type { ComponentPropsWithRef, ElementType, FocusEvent, MouseEvent, ReactNode } from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { followsInPlace } from '../../lib/linkPress';
import type { LinkNavigate } from '../../lib/linkPress';
import { useControllableState } from '../../lib/useControllableState';
import { Badge } from '../badge';
import type { TabItem, TabsChange } from './tabItem';

export type TabsProps = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children' | 'role' | 'dir'
> & {
    /** The tabs, in order: each a `value`, a `label`, and optionally a count or a short tag. */
    items: TabItem[];
    /** The active tab. Give it and the caller owns it; leave it out and the bar keeps its own. */
    value?: string;
    /**
     * The tab the bar starts on while it keeps its own value. Defaults to the first item; a bar
     * of links without it marks no link current.
     */
    defaultValue?: string;
    /** Called with the `value` of the tab a person chose, and how the change came. */
    onValueChange?: (value: string, change: TabsChange) => void;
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
    /** `tabs` is a tab bar over its panels; `links` a bar of links, one per item's `to`. */
    kind?: 'tabs' | 'links';
    /** `automatic` selects the tab the arrows move to; `manual` waits for Enter or Space. */
    activationMode?: 'automatic' | 'manual';
    /** A count above it reads `<cap>+`; the full number is read. A positive integer, or ignored. */
    countCap?: number;
    /**
     * Called for a primary press without modifier keys on a link of a link bar, and not when the
     * press was already cancelled. Cancel the event and route. Without it the anchor is followed
     * as any anchor is. React-only: the Vue link is handed to the application's registered
     * `RouterLink` instead.
     */
    onNavigate?: LinkNavigate;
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
 *
 * `activationMode="manual"` hands the library the manual mode: the arrows move focus only, and
 * Enter or Space selects. Every value change says how it came, as the second argument of
 * `onValueChange`: `{ source: 'keyboard' }` for a change that follows a key press on the list
 * (an arrow, Home, End, Enter, Space), `{ source: 'pointer' }` otherwise. A page that keeps the
 * tab in the URL replaces the history entry on a `keyboard` change, so that walking the tabs with
 * the arrows leaves one entry, and pushes one on a `pointer` change, so that Back returns to the
 * tab before.
 *
 * `kind="links"` draws the bar as links: a `nav` named by `listLabel`, one anchor per item with
 * `href={to}`. An application routes through `onNavigate`, which is called with the destination
 * and the press for a primary press without modifier keys; it cancels the event and routes. The
 * item whose `value` is the current value (`value`, else `defaultValue`) carries
 * `aria-current="page"` and `data-state="active"`, so it is drawn with the active tab's classes;
 * with neither, no link is current (a tab bar falls back to its first item, a link bar does not).
 * No tab roles and no panels are drawn, the arrow keys do nothing (each link is an ordinary tab
 * stop), and `onValueChange` is not called: the page below is the router's. An item without `to`
 * is drawn as plain text in the resting look, with a development warning.
 *
 * A count with `countLabel`, or one above `countCap`, keeps its number visible and hidden from
 * assistive technology, and an `sr-only` span holds what is read: `countLabel`, else the full
 * number. Above the cap the visible number reads `<cap>+`. A `countCap` that is not a positive
 * integer is ignored.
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
    kind,
    activationMode = 'automatic',
    countCap,
    onNavigate,
    className,
    ...consumer
}: TabsProps) {
    // The library spreads a consumer's props over its own state attributes, so these never
    // reach it.
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of ['data-state', 'data-orientation', 'dir']) delete rest[name];

    /**
     * Set by a key press on the list for the change that follows it, and cleared by that change,
     * by the next pointer or mouse press on the list (an assistive technology's simulated press
     * sends no pointer event) and when focus leaves the list, so a stale flag never names a later
     * change `keyboard`. The library moves focus on a timer after an arrow, inside the list, so
     * the flag cannot end with the task.
     */
    const keyed = useRef(false);
    const [current, setCurrent] = useControllableState<string>({
        value,
        defaultValue: defaultValue ?? items[0]?.value ?? '',
        onChange: (next) => {
            const source = keyed.current ? 'keyboard' : 'pointer';
            keyed.current = false;
            onValueChange?.(next, { source });
        },
    });
    const links = kind === 'links';

    useEffect(() => {
        if (!links || process.env.NODE_ENV === 'production') return;
        for (const item of items) {
            if (!item.to) {
                console.warn(
                    `Warning: the \`Tabs\` link item "${item.value}" has no \`to\`.\n\n` +
                        'A link bar draws an item without `to` as plain text. Give it `to`.',
                );
            }
        }
    }, [links, items]);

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

    const cap = Number.isInteger(countCap) && (countCap as number) > 0 ? countCap : undefined;
    /** Hands a press to the application, as `NavItem` does: after nothing cancelled it. */
    const press = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
        if (!onNavigate || event.defaultPrevented || !followsInPlace(event)) return;
        onNavigate(to, event);
    };

    // One tree for both kinds, so the classes are written once: a link bar swaps the library's
    // parts for a plain root, a `nav` and anchors, and draws no panels.
    const Root: ElementType = links ? 'div' : TabsPrimitive.Root;
    const List: ElementType = links ? 'nav' : TabsPrimitive.List;
    const rootProps = links ? {} : { value: current, onValueChange: setCurrent, activationMode };
    const listProps = links
        ? { 'data-kind': 'links' }
        : {
              onKeyDownCapture: () => {
                  keyed.current = true;
              },
              onPointerDownCapture: () => {
                  keyed.current = false;
              },
              onMouseDownCapture: () => {
                  keyed.current = false;
              },
              onBlur: (event: FocusEvent<HTMLElement>) => {
                  const next = event.relatedTarget;
                  if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
                      keyed.current = false;
                  }
              },
          };
    /** A trigger's value for the library, or a link's destination and state in a link bar. */
    const itemProps = (item: TabItem): Record<string, unknown> => {
        if (!links) return { value: item.value };
        if (!item.to) return { 'data-state': 'inactive' };
        // A link bar never changes its value, so it has no first-item fallback: with neither
        // `value` nor `defaultValue` no link is the current page.
        const active = item.value === (value ?? defaultValue);
        return {
            href: item.to,
            onClick: press(item.to),
            'data-state': active ? 'active' : 'inactive',
            'aria-current': active ? 'page' : undefined,
        };
    };

    return (
        <Root {...rest} {...rootProps} className={cn('flex flex-col', className)}>
            <div className={pill ? undefined : 'border-border border-b'}>
                <List
                    {...listProps}
                    data-slot="tabs-list"
                    data-variant={pill ? 'pill' : 'underline'}
                    aria-label={listLabel}
                    className={listClass}
                >
                    {items.map((item) => {
                        const Item: ElementType = links
                            ? item.to
                                ? 'a'
                                : 'span'
                            : TabsPrimitive.Trigger;
                        const count = item.count ?? 0;
                        const capped = cap !== undefined && count > cap;
                        const read = item.countLabel ?? (capped ? String(count) : undefined);
                        return (
                            <Item
                                key={item.value}
                                {...itemProps(item)}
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
                                {count > 0 ? (
                                    <>
                                        <span
                                            data-testid={`tab-count-${item.value}`}
                                            aria-hidden={read !== undefined ? 'true' : undefined}
                                            className={countClass}
                                        >
                                            {capped ? `${cap}+` : count}
                                        </span>
                                        {read !== undefined ? (
                                            <span data-slot="tabs-count-label" className="sr-only">
                                                {read}
                                            </span>
                                        ) : null}
                                    </>
                                ) : null}
                            </Item>
                        );
                    })}
                </List>
            </div>

            {links
                ? null
                : items.map((item) => {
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
        </Root>
    );
}
