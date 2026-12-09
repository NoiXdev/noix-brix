import { formatLabel, type BreakpointName } from '@noix-dev/brix-core';
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type MouseEvent,
} from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useUiLabels } from '../../labels';
import { Badge } from '../badge';
import { MenuContent, MenuRadioGroup, MenuRadioItem, MenuRoot, MenuTrigger } from '../menu';
import {
    followSection,
    followsHere,
    frameBarHeight,
    SECTION_NAV_GAP,
    SECTION_NAV_NARROW,
    sectionInView,
    type SectionNavEntry,
} from './sectionScroll';

export type SectionNavProps = Omit<ComponentProps<'nav'>, 'children'> & {
    /** The sections, in page order. */
    sections: SectionNavEntry[];
    /** The `nav`'s accessible name and its visible heading. Defaults to the label contract's `sectionNavLabel`. */
    label?: string;
    /** The observer line, in pixels below the viewport's top. Defaults to the frame bar's height plus 8, else 8. */
    offset?: number;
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
const BUTTON =
    'bg-background border-border text-foreground flex h-9 w-full items-center gap-2 rounded-lg border px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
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
 * `label` (else its text) is read as part of the link's name.
 *
 * **The section in view** is the last listed section whose element's top edge is at or above the
 * observer line, `offset` pixels below the viewport's top; when the page is scrolled to its end
 * (within 2px) it is the last section; when none has reached the line, the first (core's
 * `currentSection`). `offset` defaults to the frame bar's height (`--brix-frame-bar-height`, which
 * the frame writes on its root) plus 8, else 8. The nav reads it through an
 * `IntersectionObserver` on the listed elements, re-created when `sections` changes, and on
 * `scrollend` (a scroll checked at most every 100ms where `scrollend` is missing) for the page
 * end. Where `IntersectionObserver` does not exist (jsdom, the server) the first section is
 * current. Nothing is announced while scrolling.
 *
 * **`current`.** Without it the nav shows what it computed (`defaultCurrent` until then); given
 * it, it shows what it is given and still calls `onCurrentChange` with each section it computes.
 *
 * **Following a link** (a primary press without modifier keys, or Enter) prevents the default,
 * scrolls the section's element into view (smoothly, or at once under reduced motion; its
 * `scroll-margin-top` is the caller's), focuses its first heading (else the element), which takes
 * `tabindex="-1"` if it has none, and replaces the hash with `history.replaceState`, so Back
 * leaves the page. A modified press, or one already prevented, is the browser's.
 *
 * **Below `narrowBelow`** (`lg` by default; `DetailLayout`'s `stackBelow` should be the same) the
 * nav is one button in the flow, named "On this page: {section}", which opens a menu of the
 * sections with the current one checked; choosing one follows it and leaves the focus on the
 * heading it moved to. One form is rendered, never both.
 *
 * The other props and `className` land on the `nav`.
 */
export function SectionNav({
    sections,
    label,
    offset,
    narrowBelow = SECTION_NAV_NARROW,
    current,
    defaultCurrent,
    onCurrentChange,
    className,
    ...rest
}: SectionNavProps) {
    const labels = useUiLabels();
    const wide = useBreakpoint(narrowBelow);
    const root = useRef<HTMLElement | null>(null);
    const [computedId, setComputedId] = useState<string | null>(null);
    const last = useRef<string | null>(null);
    const chosen = useRef<string | null>(null);
    const latest = useRef({ sections, offset, onCurrentChange });
    // The observer's callback reads the props of the last render, not of the one it was made in.
    useLayoutEffect(() => {
        latest.current = { sections, offset, onCurrentChange };
    });

    const name = label ?? labels.sectionNavLabel;
    const shown = current ?? computedId ?? defaultCurrent ?? sections[0]?.id ?? null;
    const shownEntry = sections.find((section) => section.id === shown) ?? sections[0];
    const currentName = formatLabel(labels.sectionNavCurrent, {
        section: shownEntry?.label ?? '',
    });
    const [before = '', after = ''] = labels.sectionNavCurrent.split('{section}');
    const key = sections.map((section) => section.id).join('\u0000');

    useEffect(() => {
        const line = () => {
            const { offset: given } = latest.current;
            if (given !== undefined) return given;
            return (root.current ? frameBarHeight(root.current) : 0) + SECTION_NAV_GAP;
        };
        const check = () => {
            const { sections: listed, onCurrentChange: report } = latest.current;
            if (typeof IntersectionObserver === 'undefined') {
                const first = listed.find((section) => document.getElementById(section.id));
                if (!first) return;
            }
            const id = sectionInView(listed, line());
            if (id === null || id === last.current) return;
            last.current = id;
            setComputedId(id);
            report?.(id);
        };
        let observer: IntersectionObserver | undefined;
        if (typeof IntersectionObserver !== 'undefined') {
            observer = new IntersectionObserver(check, {
                rootMargin: `-${line()}px 0px 0px 0px`,
                threshold: [0, 1],
            });
            for (const section of latest.current.sections) {
                const element = document.getElementById(section.id);
                if (element) observer.observe(element);
            }
        }
        check();

        let throttle: ReturnType<typeof setTimeout> | undefined;
        const onScroll = () => {
            if (throttle !== undefined) return;
            throttle = setTimeout(() => {
                throttle = undefined;
                check();
            }, 100);
        };
        const hasScrollEnd = 'onscrollend' in window;
        if (hasScrollEnd) window.addEventListener('scrollend', check);
        else window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            observer?.disconnect();
            if (throttle !== undefined) clearTimeout(throttle);
            window.removeEventListener('scrollend', check);
            window.removeEventListener('scroll', onScroll);
        };
    }, [key]);

    const onLink = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
        if (!followsHere(event)) return;
        event.preventDefault();
        followSection(id);
    };

    return (
        <nav
            {...rest}
            ref={root}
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
                                                {section.badge.label ?? section.badge.text}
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
                            <span className={BUTTON_PREFIX}>{before}</span>
                            <span className={BUTTON_SECTION}>{shownEntry?.label}</span>
                            {after}
                            <CaretGlyph direction="down" className={BUTTON_CARET} />
                        </button>
                    </MenuTrigger>
                    <MenuContent
                        align="start"
                        onCloseAutoFocus={(event) => {
                            if (chosen.current === null) return;
                            const id = chosen.current;
                            chosen.current = null;
                            event.preventDefault();
                            followSection(id);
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
                                            <span className={BADGE} aria-hidden="true">
                                                <Badge tone={section.badge.tone ?? 'neutral'}>
                                                    {section.badge.text}
                                                </Badge>
                                            </span>
                                            <span className="sr-only">
                                                {section.badge.label ?? section.badge.text}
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
