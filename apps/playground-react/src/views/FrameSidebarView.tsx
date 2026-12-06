import { useState } from 'react';
import { Badge, FrameSidebar, cn } from '@noix-dev/brix-react';
import { SwitchStandIn } from '../components/SwitchStandIn';
import { Link } from '../lib/navigation';
import {
    customerOf,
    repairJobs,
    spareParts,
    stageLabels,
    stageTones,
} from '../../../playground/src/fixtures/workshop';
import { formatDate, formatMoney } from '../../../playground/src/lib/format';

/**
 * `FrameSidebar` on a full-bleed route (`bleed` on the route), because a frame cannot be shown
 * inside a family page: the page's bordered column is the one thing a frame must not sit in.
 *
 * THE HOST. The frame takes the height it is given and decides nothing about how tall the page
 * is. On a bleed route the shell makes `main` a flex column of `100dvh` less the 48px header (the
 * figure the catalogue aside beside it uses), so this host is `min-h-0 flex-1`: whatever the shell
 * keeps above the page, such as the catalogue disclosure below 900px, is subtracted by flex and
 * not by a constant written here. The content region is the only thing that scrolls; the bar and
 * the column hold still.
 *
 * THE LINKS. The package imports no router, so the navigation arrives through the prop. The
 * rows go to the pages of this playground, which is what lets a reader leave the demonstration.
 * Where the page is not ported to this application yet, the shell sends the reader to its start
 * page.
 *
 * THE THREE SWITCHES draw the frame with a region left out, because "renders nothing" is the
 * behaviour a reader most needs to see: with the bar off, the body takes the whole height; with
 * the column off, the content takes the whole width; with the footer off, the body runs to the
 * bottom edge. The switches live in the content region so they are still there when the region
 * they control is gone.
 *
 * THE FOOTER stays where it is while the content region scrolls: it is a row of the frame, not of
 * the content, so the one thing that moves under it is the list.
 *
 * THE TEST IDS `frame-bar-content`, `job-row`, `part-row` and `last-line` are not referenced by
 * any test. They are the selectors the browser readings in `docs/design/README.md` were taken
 * on; keep them, and take a later re-measurement on the same ones.
 */

interface NavItemNode {
    label: string;
    to: string;
}

interface NavSectionNode {
    section: string;
    children: NavItemNode[];
}

const items: NavSectionNode[] = [
    {
        section: 'Workshop',
        children: [
            { label: 'Jobs table', to: '/jobs' },
            { label: 'Job record', to: '/jobs/w-1042' },
        ],
    },
    {
        section: 'Frames',
        children: [
            { label: 'Frames', to: '/frames' },
            { label: 'Frame sidebar', to: '/frame-sidebar' },
            { label: 'Frame centred', to: '/frame-centred' },
            { label: 'Navigation', to: '/nav' },
        ],
    },
];

// `NavSidebar`, which is not ported yet, as plain markup carrying the Vue family's exact class
// strings (`packages/vue/src/components/nav/navClasses.ts`), drawn the way its object door draws
// two sections of links at depth 0: the column, a band per section, a row per link. It swaps for
// the family when `NavSidebar` lands.
const NAV_SIDEBAR_CLASS =
    'flex w-54 shrink-0 flex-col gap-px overflow-y-auto border-e border-sidebar-border bg-sidebar px-2 pt-2 pb-3';
const NAV_SECTION_CLASS = 'grid shrink-0 gap-px';
const NAV_SECTION_HEAD_CLASS = 'flex items-center gap-1.5 px-2 pt-[11px] pb-1';
const NAV_SECTION_TITLE_CLASS =
    'min-w-0 truncate text-[9.5px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase';
const NAV_ROW_CLASS =
    'relative flex w-full min-w-0 cursor-default items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
const NAV_ROW_INTERACTIVE_CLASS = 'cursor-pointer';
const NAV_ROW_CURRENT_CLASS =
    'bg-sidebar-accent text-primary-on-wash font-[650] before:absolute before:-start-2 before:inset-y-1.5 before:w-[3px] before:rounded-e-[3px] before:bg-accent-base before:content-[""]';
const NAV_ROW_DEPTH_0_CLASS = 'h-[31px] text-[13px]';
const NAV_LABEL_CLASS = 'min-w-0 flex-1 truncate text-start';

function NavSidebarStandIn({
    nodes,
    current,
    ...rest
}: {
    nodes: NavSectionNode[];
    current: string;
    'aria-label': string;
}) {
    return (
        <nav {...rest} data-slot="nav-sidebar" className={cn(NAV_SIDEBAR_CLASS)}>
            {nodes.map((node) => (
                <div key={node.section} data-slot="nav-section" className={NAV_SECTION_CLASS}>
                    <div data-slot="nav-section-header" className={NAV_SECTION_HEAD_CLASS}>
                        <span data-slot="nav-section-title" className={NAV_SECTION_TITLE_CLASS}>
                            {node.section}
                        </span>
                    </div>
                    {node.children.map((child) => (
                        <Link
                            key={child.to}
                            to={child.to}
                            className={cn(
                                NAV_ROW_CLASS,
                                NAV_ROW_DEPTH_0_CLASS,
                                NAV_ROW_INTERACTIVE_CLASS,
                                child.to === current && NAV_ROW_CURRENT_CLASS,
                            )}
                        >
                            <span className={NAV_LABEL_CLASS}>{child.label}</span>
                        </Link>
                    ))}
                </div>
            ))}
        </nav>
    );
}

/** More rows than any window shows, so the content region has something to scroll. */
const rows = repairJobs.map((job) => ({
    job,
    customer: customerOf(job)?.name ?? 'Unknown customer',
}));

export function FrameSidebarView() {
    const [showBar, setShowBar] = useState(true);
    const [showNav, setShowNav] = useState(true);
    const [showFooter, setShowFooter] = useState(true);

    return (
        <div className="min-h-0 flex-1" data-testid="frame-host">
            <FrameSidebar
                bar={
                    showBar ? (
                        <div
                            className="bg-card border-border text-foreground flex h-[46px] items-center gap-3 border-b px-3.5 text-sm font-semibold"
                            data-testid="frame-bar-content"
                        >
                            Spoke &amp; Chain workshop
                            <span className="text-muted-foreground text-xs font-normal">
                                {repairJobs.length} jobs on the bench
                            </span>
                        </div>
                    ) : null
                }
                nav={
                    showNav ? (
                        <NavSidebarStandIn
                            aria-label="Frame demonstration"
                            nodes={items}
                            current="/frame-sidebar"
                        />
                    ) : null
                }
                footer={
                    showFooter ? (
                        <>
                            <span>Spoke &amp; Chain</span>
                            <span>Open Tuesday to Saturday</span>
                        </>
                    ) : null
                }
            >
                <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <label className="flex items-center gap-2">
                        <SwitchStandIn
                            id="show-bar"
                            checked={showBar}
                            onCheckedChange={setShowBar}
                            size="sm"
                        />
                        Top bar
                    </label>
                    <label className="flex items-center gap-2">
                        <SwitchStandIn
                            id="show-nav"
                            checked={showNav}
                            onCheckedChange={setShowNav}
                            size="sm"
                        />
                        Navigation column
                    </label>
                    <label className="flex items-center gap-2">
                        <SwitchStandIn
                            id="show-footer"
                            checked={showFooter}
                            onCheckedChange={setShowFooter}
                            size="sm"
                        />
                        Footer
                    </label>
                    <span className="text-muted-foreground text-xs">
                        Only this region scrolls. The bar, column and footer stay put.
                    </span>
                </div>

                <h1 className="font-heading mb-3 text-[22px] font-extrabold tracking-tight">
                    Jobs
                </h1>
                <ul className="divide-border border-border bg-card divide-y rounded-lg border">
                    {rows.map(({ job, customer }) => (
                        <li
                            key={job.id}
                            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3.5 py-3 text-sm"
                            data-testid="job-row"
                        >
                            <span className="font-mono text-xs">{job.id}</span>
                            <span className="font-semibold">{job.bike}</span>
                            <span className="text-muted-foreground">{customer}</span>
                            <Badge tone={stageTones[job.stage]}>{stageLabels[job.stage]}</Badge>
                            <span className="text-muted-foreground ml-auto text-xs">
                                due {formatDate(job.dueOn)}
                            </span>
                            <span className="w-full text-xs">
                                {job.service}. {job.note}
                            </span>
                            <span className="text-muted-foreground w-full text-xs">
                                {formatMoney(job.totalCents)}
                            </span>
                        </li>
                    ))}
                </ul>

                <h2 className="font-heading mt-6 mb-3 text-base font-bold">On the shelf</h2>
                <ul className="divide-border border-border bg-card divide-y rounded-lg border">
                    {spareParts.map((part) => (
                        <li
                            key={part.sku}
                            className="flex items-center gap-4 px-3.5 py-3 text-sm"
                            data-testid="part-row"
                        >
                            <span className="font-mono text-xs">{part.sku}</span>
                            <span className="font-semibold">{part.name}</span>
                            <span className="text-muted-foreground">{part.group}</span>
                            <span className="ml-auto text-xs">{part.inStock} in stock</span>
                        </li>
                    ))}
                </ul>
                <p data-testid="last-line" className="text-muted-foreground mt-4 text-xs">
                    End of the content region.
                </p>
            </FrameSidebar>
        </div>
    );
}
