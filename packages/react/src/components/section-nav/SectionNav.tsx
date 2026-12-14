import {
    followSection,
    formatLabel,
    SECTION_NAV_LABELS,
    sectionInView,
    type BreakpointName,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type MouseEvent,
    type Ref,
} from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useComposedRef } from '../../lib/Slot';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Badge } from '../badge';
import { FileTextIcon } from '../icon';
import { MenuContent, MenuRadioGroup, MenuRadioItem, MenuRoot, MenuTrigger } from '../menu';
import {
    followsHere,
    SECTION_NAV_NARROW,
    scrollerElement,
    sectionLine,
    type SectionNavEntry,
    type SectionNavScroller,
} from './sectionScroll';

export type SectionNavProps = Omit<ComponentProps<'nav'>, 'children'> & {
    /** The sections, in page order. */
    sections: SectionNavEntry[];
    /** The `nav`'s accessible name and its visible heading. Defaults to the label contract's `sectionNavLabel`. */
    label?: string;
    /**
     * The observer line, and where a followed section's top lands: pixels below the top of the
     * viewport (or of `scroller`), or the name of a custom property read on the `nav` as pixels.
     * Defaults to the frame bar's height plus 8 on the window, and 8 in a scroller.
     */
    offset?: number | string;
    /** The element the sections scroll in, or a function that returns it. Defaults to the window. */
    scroller?: SectionNavScroller;
    /** Below this breakpoint the nav is one button that opens a menu. */
    narrowBelow?: BreakpointName;
    /** The section shown as current. Without it the nav shows what it computes. */
    current?: string;
    /** The section shown before the nav has computed one. */
    defaultCurrent?: string;
    /** The section the nav computed as the one in view, each time it changes. */
    onCurrentChange?: (id: string) => void;
};

const ROOT = 'text-[13px]';
const HEADING = 'text-muted-foreground mb-1.5 text-[11px] font-bold tracking-[0.08em] uppercase';
const LIST = 'border-border m-0 list-none border-s-2 p-0';
const LINK =
    'text-muted-foreground hover:text-foreground aria-[current=location]:border-primary aria-[current=location]:text-foreground -ms-0.5 flex items-center gap-2 rounded-e-[5px] border-s-2 border-transparent px-2.5 py-[5px] no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-[current=location]:font-semibold';
const BADGE = 'ms-auto';
/**
 * A menu row's badge sits on the panel's own ground, in the badge's shape, so its wash is read
 * over `--popover` (the gated pairs) and never over the highlighted row's `--accent`.
 */
const BADGE_ON_ROW = 'bg-popover ms-auto flex rounded-full';
const BUTTON =
    'bg-background border-border text-foreground flex h-9 w-full items-center gap-2 rounded-lg border px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const BUTTON_GLYPH = 'text-muted-foreground size-4 shrink-0';
const BUTTON_PREFIX = 'text-muted-foreground';
const BUTTON_SECTION = 'truncate font-semibold';
const BUTTON_CARET = 'text-muted-foreground ms-auto size-4 shrink-0';

/**
 * Links to the sections of one long page, marking the section in view with
 * `aria-current="location"`. A `nav` named by `label` ("On this page"), with that label as its
 * visible heading and a list of ordinary links to `#<id>` hanging off a 2px `--border` rule; the
 * current entry takes a 2px `--primary` bar on the rule, `--foreground` and weight 600. It draws
 * no layer and does not stick: `sticky` is the job of the column it sits in (`DetailLayout`'s nav
 * column does it).
 *
 * **The sections are data**: `sections` lists `{ id, label, badge? }`, and the nav watches the
 * elements with those ids. An id with no element is skipped. A `badge` is the shipped `Badge` in
 * its semantic tone at the row's end; its text is hidden from assistive technology and its
 * `label` (else its text) is read as part of the link's name, after a comma.
 *
 * **The section in view** is the last listed section whose element's top edge is at or above the
 * observer line (or up to 4px under it), `offset` pixels below the top of the viewport, or of
 * `scroller`; when that scroller can scroll and is scrolled to its end (within 2px) it is the last
 * section; when none has reached the line, the first (core's `currentSection` and
 * `sectionInView`). A page that does not scroll is never at its end, so it marks by the line
 * alone. An element that draws no box (`hidden`, `display: none`) is skipped like a missing one.
 * The nav reads it through an `IntersectionObserver` on the listed elements, re-created when
 * `sections` or the scroller change, on each scroll (at most every 100ms) and on `scrollend`.
 * Where `IntersectionObserver` does not exist (jsdom, the server) the first section is current.
 * Nothing is announced while scrolling.
 *
 * **One number for the line and the landing.** `offset` is a number of pixels, or the name of a
 * custom property (`'--app-bar'`) the nav reads on itself as pixels. It defaults to the frame
 * bar's height (`--brix-frame-bar-height`, which the frame writes on its root) plus 8 on the
 * window, and to 8 inside a `scroller`. A followed section is scrolled so that its top lands on
 * that line, and so it is always the one marked. Under a sticky header of your own, make `offset`
 * the header's height plus a gap, and give each section the same number as its
 * `scroll-margin-top`, which is what the browser uses when it jumps to `#<id>` itself (a link
 * opened from elsewhere, a reload).
 *
 * **`current`.** Without it the nav shows what it computed (`defaultCurrent` until then); given
 * it, it shows what it is given and still calls `onCurrentChange` with each section it computes.
 *
 * **Following a link** (a primary press without modifier keys, or Enter) scrolls the section's
 * element to the line (smoothly, or at once under reduced motion, also under a page's own
 * `scroll-behavior: smooth`), focuses its first heading
 * (else the element), which takes `tabindex="-1"` if it has none, and replaces the hash with
 * `history.replaceState`, keeping the entry's `history.state`, so Back leaves the page and a router
 * keeps what it stored. An application routed by the hash cannot use this: its route is the hash.
 * A modified press, one already prevented, or a press on a link whose id has no element, or
 * whose element draws no box, is the browser's.
 *
 * **Below `narrowBelow`** (`lg` by default; `DetailLayout`'s `stackBelow` should be the same) the
 * nav is one button in the flow, a note glyph and "On this page: {section}", which opens a menu of
 * the sections with the current one checked and highlighted, whether a key or a press opened it;
 * choosing one follows it and leaves the focus on the heading it moved to. A row's badge sits on
 * the panel's own ground, so it reads the same on a highlighted row as on a resting one. One form
 * is rendered, never both.
 *
 * The other props and `className` land on the `nav`.
 */
export function SectionNav({
    sections,
    label,
    offset,
    scroller,
    narrowBelow = SECTION_NAV_NARROW,
    current,
    defaultCurrent,
    onCurrentChange,
    className,
    ref,
    ...rest
}: SectionNavProps) {
    const labels = useFamilyLabels(SECTION_NAV_LABELS);
    const wide = useBreakpoint(narrowBelow);
    const root = useRef<HTMLElement | null>(null);
    const rootRef = useComposedRef(root, ref as Ref<HTMLElement> | undefined);
    const [computedId, setComputedId] = useState<string | null>(null);
    const last = useRef<string | null>(null);
    const chosen = useRef<string | null>(null);
    const latest = useRef({ sections, offset, scroller, onCurrentChange });
    // The observer's callback reads the props of the last render, not of the one it was made in.
    useLayoutEffect(() => {
        latest.current = { sections, offset, scroller, onCurrentChange };
    });
    const line = () =>
        sectionLine(root.current, latest.current.offset, scrollerElement(latest.current.scroller));
    const follow = (id: string) =>
        followSection(id, line(), scrollerElement(latest.current.scroller));
    const scrollIn = scrollerElement(scroller);

    const name = label ?? labels.sectionNavLabel;
    const shown = current ?? computedId ?? defaultCurrent ?? sections[0]?.id ?? null;
    const shownEntry = sections.find((section) => section.id === shown) ?? sections[0];
    const currentName = formatLabel(labels.sectionNavCurrent, {
        section: shownEntry?.label ?? '',
    });
    const [before = '', after = ''] = labels.sectionNavCurrent.split('{section}');
    const key = sections.map((section) => section.id).join('\u0000');

    useEffect(() => {
        const element = scrollerElement(latest.current.scroller);
        const check = () => {
            const { sections: listed, onCurrentChange: report } = latest.current;
            const id = sectionInView(
                listed.map((section) => section.id),
                line(),
                element,
            );
            if (id === null || id === last.current) return;
            last.current = id;
            setComputedId(id);
            report?.(id);
        };
        let observer: IntersectionObserver | undefined;
        if (typeof IntersectionObserver !== 'undefined') {
            observer = new IntersectionObserver(check, {
                root: element,
                rootMargin: `-${line()}px 0px 0px 0px`,
                threshold: [0, 1],
            });
            for (const section of latest.current.sections) {
                const target = document.getElementById(section.id);
                if (target) observer.observe(target);
            }
        }
        check();

        // A tall section's top passing the line is reported by no threshold, so a scroll is
        // checked as well (at most every 100ms), and `scrollend`, where there is one, gives the
        // last answer.
        let throttle: ReturnType<typeof setTimeout> | undefined;
        const onScroll = () => {
            if (throttle !== undefined) return;
            throttle = setTimeout(() => {
                throttle = undefined;
                check();
            }, 100);
        };
        const target: HTMLElement | Window = element ?? window;
        target.addEventListener('scroll', onScroll, { passive: true });
        target.addEventListener('scrollend', check);
        return () => {
            observer?.disconnect();
            if (throttle !== undefined) clearTimeout(throttle);
            target.removeEventListener('scrollend', check);
            target.removeEventListener('scroll', onScroll);
        };
    }, [key, scrollIn]);

    // The menu opens on the current section's row, highlighted, whether a key or a press opened
    // it. Radix's menu panel takes `onOpenAutoFocus` (its focus scope's mount focus) and passes it
    // through, but leaves it out of the dropdown's public type; the suite pins that it holds.
    const openOnCurrent = {
        onOpenAutoFocus: (event: Event) => {
            const panel = event.target instanceof Element ? event.target : null;
            const row = panel?.querySelector<HTMLElement>(
                '[role="menuitemradio"][aria-checked="true"]',
            );
            if (!row) return;
            event.preventDefault();
            row.focus({ preventScroll: true });
        },
    } as Record<string, unknown>;

    const onLink = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
        if (!followsHere(event)) return;
        if (follow(id)) event.preventDefault();
    };

    return (
        <nav
            {...rest}
            ref={rootRef}
            data-slot="section-nav"
            aria-label={name}
            className={cn(ROOT, className)}
        >
            {wide ? (
                <>
                    <p data-slot="section-nav-heading" className={HEADING}>
                        {name}
                    </p>
                    <ul data-slot="section-nav-list" className={LIST}>
                        {sections.map((section) => (
                            <li key={section.id}>
                                <a
                                    data-slot="section-nav-link"
                                    href={`#${section.id}`}
                                    aria-current={section.id === shown ? 'location' : undefined}
                                    className={LINK}
                                    onClick={(event) => onLink(event, section.id)}
                                >
                                    {section.label}
                                    {section.badge && (
                                        <>
                                            <span className={BADGE} aria-hidden="true">
                                                <Badge tone={section.badge.tone ?? 'neutral'}>
                                                    {section.badge.text}
                                                </Badge>
                                            </span>
                                            <span className="sr-only">
                                                {`, ${section.badge.label ?? section.badge.text}`}
                                            </span>
                                        </>
                                    )}
                                </a>
                            </li>
                        ))}
                    </ul>
                </>
            ) : (
                <MenuRoot>
                    <MenuTrigger asChild>
                        <button
                            type="button"
                            data-slot="section-nav-button"
                            aria-label={currentName}
                            className={BUTTON}
                        >
                            <FileTextIcon className={BUTTON_GLYPH} />
                            <span className={BUTTON_PREFIX}>{before}</span>
                            <span className={BUTTON_SECTION}>{shownEntry?.label}</span>
                            {after}
                            <CaretGlyph direction="down" className={BUTTON_CARET} />
                        </button>
                    </MenuTrigger>
                    <MenuContent
                        align="start"
                        {...openOnCurrent}
                        onCloseAutoFocus={(event) => {
                            if (chosen.current === null) return;
                            const id = chosen.current;
                            chosen.current = null;
                            event.preventDefault();
                            follow(id);
                        }}
                    >
                        <MenuRadioGroup value={shown ?? undefined}>
                            {sections.map((section) => (
                                <MenuRadioItem
                                    key={section.id}
                                    value={section.id}
                                    onSelect={() => {
                                        chosen.current = section.id;
                                    }}
                                >
                                    {section.label}
                                    {section.badge && (
                                        <>
                                            <span className={BADGE_ON_ROW} aria-hidden="true">
                                                <Badge tone={section.badge.tone ?? 'neutral'}>
                                                    {section.badge.text}
                                                </Badge>
                                            </span>
                                            <span className="sr-only">
                                                {`, ${section.badge.label ?? section.badge.text}`}
                                            </span>
                                        </>
                                    )}
                                </MenuRadioItem>
                            ))}
                        </MenuRadioGroup>
                    </MenuContent>
                </MenuRoot>
            )}
        </nav>
    );
}
