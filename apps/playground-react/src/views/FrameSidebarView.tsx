import { useState } from 'react';
import { applyContentWidth, readContentWidth } from '@noix-dev/brix-core';
import { Badge, FrameSidebar, NavSidebar, SegmentedChoice, Switch } from '@noix-dev/brix-react';
import type { NavNode } from '@noix-dev/brix-react';
import { basedNodes, followRow, hrefFor } from '../lib/navigation';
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
 * THE LINKS. The package imports no router, so the navigation arrives through the prop, and the
 * column hands each press to this application's own navigation through `onNavigate`. The rows go
 * to the pages of this playground, which is what lets a reader leave the demonstration. Where the
 * page is not ported to this application yet, the shell sends the reader to its start page. A
 * row's `to` is its `href` verbatim, so `to` and `current` carry the base path the application is
 * served under (`basedNodes`, `hrefFor`) and `followRow` takes it off again: without it, a middle
 * press on a row under `/react/` would leave this playground.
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
 * DOCUMENT SCROLL hands the scroll to the page around the frame: the bar sticks to the top and
 * the column under it, at the height the frame measures off the bar. CONTENT WIDTH boxes the job
 * list at 1024px (`page`) or 1152px (`boxed`) inside the region, whose scrollbar stays at its edge.
 * `preference` follows the reader's preference, which the second control writes to the document
 * root as core's content-width axis (`?width=boxed` in the address sets it as well).
 *
 * BAR OVER CONTENT is the second arrangement (`barOver="content"`): the column runs from the top of
 * the frame to its bottom and draws the brand at its head (`columnBrand`), at the bar's measured
 * height, so the two rules meet; the bar and the footer sit over and under the content column only.
 *
 * THE TEST IDS `frame-bar-content`, `job-row`, `part-row` and `last-line` are not referenced by
 * any test. They are the selectors the browser readings in `docs/design/README.md` were taken
 * on; keep them, and take a later re-measurement on the same ones.
 */

const items: NavNode[] = basedNodes([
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
]);

/** More rows than any window shows, so the content region has something to scroll. */
type ContentWidth = 'full' | 'page' | 'boxed' | 'preference';
const widths = [
    { value: 'full', label: 'full' },
    { value: 'page', label: 'page' },
    { value: 'boxed', label: 'boxed' },
    { value: 'preference', label: 'preference' },
];
const readerWidths = [
    { value: 'full', label: 'full' },
    { value: 'boxed', label: 'boxed' },
];

const rows = repairJobs.map((job) => ({
    job,
    customer: customerOf(job)?.name ?? 'Unknown customer',
}));

export function FrameSidebarView() {
    const [showBar, setShowBar] = useState(true);
    const [showNav, setShowNav] = useState(true);
    const [showFooter, setShowFooter] = useState(true);
    const [documentScroll, setDocumentScroll] = useState(false);
    const [barOverContent, setBarOverContent] = useState(false);
    const [contentWidth, setContentWidth] = useState<ContentWidth>('full');
    const [readerWidth, setReaderWidth] = useState(readContentWidth);
    const chooseReaderWidth = (value: string) => {
        const next = value === 'boxed' ? 'boxed' : 'full';
        setReaderWidth(next);
        applyContentWidth(next, 'brix.contentWidth');
    };

    return (
        <div className="min-h-0 flex-1" data-testid="frame-host">
            <FrameSidebar
                scroll={documentScroll ? 'document' : 'region'}
                contentWidth={contentWidth}
                barOver={barOverContent ? 'content' : 'frame'}
                bar={
                    showBar ? (
                        <div
                            className="bg-card border-border text-foreground flex h-[46px] items-center gap-3 border-b px-3.5 text-sm font-semibold"
                            data-testid="frame-bar-content"
                        >
                            {barOverContent ? null : 'Spoke & Chain workshop'}
                            <span className="text-muted-foreground text-xs font-normal">
                                {repairJobs.length} jobs on the bench
                            </span>
                        </div>
                    ) : null
                }
                nav={
                    showNav ? (
                        <NavSidebar
                            aria-label="Frame demonstration"
                            items={items}
                            current={hrefFor('/frame-sidebar')}
                            onNavigate={followRow}
                            columnBrand={barOverContent}
                            brand={
                                <span className="font-heading text-sm font-extrabold tracking-tight">
                                    Spoke &amp; Chain
                                </span>
                            }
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
                        <Switch
                            id="show-bar"
                            value={showBar}
                            onValueChange={setShowBar}
                            size="sm"
                        />
                        Top bar
                    </label>
                    <label className="flex items-center gap-2">
                        <Switch
                            id="show-nav"
                            value={showNav}
                            onValueChange={setShowNav}
                            size="sm"
                        />
                        Navigation column
                    </label>
                    <label className="flex items-center gap-2">
                        <Switch
                            id="show-footer"
                            value={showFooter}
                            onValueChange={setShowFooter}
                            size="sm"
                        />
                        Footer
                    </label>
                    <label className="flex items-center gap-2">
                        <Switch
                            id="bar-over-content"
                            value={barOverContent}
                            onValueChange={setBarOverContent}
                            size="sm"
                        />
                        Bar over content
                    </label>
                    <label className="flex items-center gap-2">
                        <Switch
                            id="document-scroll"
                            value={documentScroll}
                            onValueChange={setDocumentScroll}
                            size="sm"
                        />
                        Document scroll
                    </label>
                    <SegmentedChoice
                        value={contentWidth}
                        options={widths}
                        groupLabel="Content width"
                        onValueChange={(value) => setContentWidth(value as ContentWidth)}
                    />
                    <SegmentedChoice
                        value={readerWidth}
                        options={readerWidths}
                        groupLabel="Reader's width"
                        onValueChange={chooseReaderWidth}
                    />
                    <span className="text-muted-foreground text-xs">
                        {documentScroll
                            ? 'The page scrolls. The bar and the column stick; the footer follows the content.'
                            : 'Only this region scrolls. The bar, column and footer stay put.'}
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
                            <Badge hue={stageTones[job.stage]}>{stageLabels[job.stage]}</Badge>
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
