import { useState } from 'react';
import type { FrameListSize } from '@noix-dev/brix-core';
import {
    Badge,
    Button,
    FrameListDetail,
    FrameSidebar,
    NavSidebar,
    SegmentedChoice,
    Switch,
} from '@noix-dev/brix-react';
import type { NavNode } from '@noix-dev/brix-react';
import { basedNodes, followRow, hrefFor } from '../lib/navigation';
import {
    customerOf,
    repairJobs,
    stageLabels,
    stageTones,
} from '../../../playground/src/fixtures/workshop';
import { formatDate, formatMoney } from '../../../playground/src/lib/format';

/**
 * `FrameListDetail` in `FrameSidebar` with `fill`, on a full-bleed route (`bleed` on the route):
 * the approved page of stage 10 (`docs/design/stage-10-list-detail.html`), the repair jobs beside
 * the job a reader chose. The Vue page's twin, `FrameListDetailView.vue`.
 *
 * THE HOST is the sidebar frame page's: `min-h-0 flex-1`, so the frame takes the height the shell
 * leaves. With `fill` the content region neither pads nor scrolls, and each pane scrolls its own
 * body.
 *
 * THE ROWS are this page's, not the frame's: full-width buttons with the data table's inset ring,
 * because the list body clips, `aria-current` on the open one and the chosen row's opaque
 * `--muted`, the look the contract's list rows measure.
 *
 * THE SWITCHES draw the frame's options: `resizable` with the width as a model (shown beside it,
 * so a reader sees what a caller would store), the three named sizes, a list still loading, and a
 * list with nothing in it, where the frame draws no empty detail. Narrow the window, or the
 * column, past 768px of the frame's own width to see the panes swap.
 */
const items: NavNode[] = basedNodes([
    {
        section: 'Frames',
        children: [
            { label: 'Frames', to: '/frames' },
            { label: 'Frame sidebar', to: '/frame-sidebar' },
            { label: 'Frame list and detail', to: '/frame-list-detail' },
            { label: 'Frame centred', to: '/frame-centred' },
        ],
    },
]);

const sizes = [
    { value: 'sm', label: 'sm' },
    { value: 'md', label: 'md' },
    { value: 'lg', label: 'lg' },
];

const ROW =
    'flex w-full flex-col items-start gap-1 border-b border-border px-4 py-2.5 text-start text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=true]:bg-muted';

export function FrameListDetailView() {
    const [resizable, setResizable] = useState(true);
    const [listSize, setListSize] = useState<FrameListSize>('md');
    const [listWidth, setListWidth] = useState<number | undefined>(undefined);
    const [listBusy, setListBusy] = useState(false);
    const [emptyList, setEmptyList] = useState(false);
    const [chosenId, setChosenId] = useState<string | null>(null);
    const chosen = repairJobs.find((job) => job.id === chosenId) ?? null;
    const jobs = emptyList || listBusy ? [] : repairJobs;

    return (
        <div className="min-h-0 flex-1" data-testid="frame-host">
            <FrameSidebar
                fill
                bar={
                    <div className="bg-card border-border text-foreground flex h-[46px] items-center gap-3 border-b px-3.5 text-sm font-semibold">
                        Spoke &amp; Chain workshop
                    </div>
                }
                nav={
                    <NavSidebar
                        aria-label="Frame demonstration"
                        items={items}
                        current={hrefFor('/frame-list-detail')}
                        onNavigate={followRow}
                    />
                }
            >
                <FrameListDetail
                    open={chosen !== null}
                    listLabel="Repair jobs"
                    detailLabel={chosen ? `${chosen.id}, ${chosen.service}` : undefined}
                    listSize={listSize}
                    resizable={resizable}
                    listWidth={listWidth}
                    onListWidthChange={setListWidth}
                    detailScrollKey={chosenId}
                    listBusy={listBusy}
                    emptyHidden={emptyList}
                    emptyTitle="No job chosen"
                    emptyText="Choose a repair job from the list to see it here."
                    backLabel="Repair jobs"
                    onBack={() => setChosenId(null)}
                    listHead={
                        <div className="flex min-w-0 flex-1 flex-col gap-2 py-1 text-sm">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <label className="flex items-center gap-2">
                                    <Switch
                                        id="resizable"
                                        value={resizable}
                                        onValueChange={setResizable}
                                        size="sm"
                                    />
                                    Resizable
                                </label>
                                <label className="flex items-center gap-2">
                                    <Switch
                                        id="list-busy"
                                        value={listBusy}
                                        onValueChange={setListBusy}
                                        size="sm"
                                    />
                                    Loading
                                </label>
                                <label className="flex items-center gap-2">
                                    <Switch
                                        id="empty-list"
                                        value={emptyList}
                                        onValueChange={setEmptyList}
                                        size="sm"
                                    />
                                    Empty
                                </label>
                            </div>
                            <div className="flex items-center gap-3">
                                <SegmentedChoice
                                    value={listSize}
                                    options={sizes}
                                    groupLabel="List size"
                                    onValueChange={(value: string) =>
                                        setListSize(value as FrameListSize)
                                    }
                                />
                                <span
                                    className="text-muted-foreground text-xs"
                                    data-testid="list-width"
                                >
                                    {listWidth === undefined ? 'no width stored' : `${listWidth}px`}
                                </span>
                            </div>
                        </div>
                    }
                    list={
                        listBusy ? (
                            <p className="text-muted-foreground p-4 text-sm">Loading jobs…</p>
                        ) : jobs.length === 0 ? (
                            <p className="text-muted-foreground p-4 text-sm">No repair jobs yet.</p>
                        ) : (
                            jobs.map((job) => (
                                <button
                                    key={job.id}
                                    type="button"
                                    className={ROW}
                                    aria-current={job.id === chosenId ? 'true' : undefined}
                                    data-testid="job-row"
                                    onClick={() => setChosenId(job.id)}
                                >
                                    <span className="flex w-full items-center gap-2">
                                        <span className="font-mono text-xs">{job.id}</span>
                                        <span className="truncate font-semibold">{job.bike}</span>
                                        <Badge className="ms-auto" hue={stageTones[job.stage]}>
                                            {stageLabels[job.stage]}
                                        </Badge>
                                    </span>
                                    <span className="text-muted-foreground text-xs">
                                        {customerOf(job)?.name ?? 'Unknown customer'} · due{' '}
                                        {formatDate(job.dueOn)}
                                    </span>
                                </button>
                            ))
                        )
                    }
                    listFoot={
                        <span className="text-muted-foreground text-xs">{jobs.length} jobs</span>
                    }
                    detailHead={
                        chosen ? (
                            <>
                                <h2 className="font-heading min-w-0 truncate text-sm font-bold">
                                    {chosen.id} · {chosen.service}
                                </h2>
                                <Badge hue={stageTones[chosen.stage]}>
                                    {stageLabels[chosen.stage]}
                                </Badge>
                                <Button className="ms-auto" variant="outline" size="sm">
                                    Mark ready
                                </Button>
                            </>
                        ) : null
                    }
                    detail={
                        chosen ? (
                            <dl className="grid max-w-[70ch] grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                                <dt className="text-muted-foreground">Bike</dt>
                                <dd>{chosen.bike}</dd>
                                <dt className="text-muted-foreground">Customer</dt>
                                <dd>{customerOf(chosen)?.name ?? 'Unknown customer'}</dd>
                                <dt className="text-muted-foreground">Due</dt>
                                <dd>{formatDate(chosen.dueOn)}</dd>
                                <dt className="text-muted-foreground">Total</dt>
                                <dd>{formatMoney(chosen.totalCents)}</dd>
                                <dt className="text-muted-foreground">Note</dt>
                                <dd>{chosen.note}</dd>
                            </dl>
                        ) : null
                    }
                    detailFoot={
                        <span className="text-muted-foreground text-xs">
                            Add a note for the bench…
                        </span>
                    }
                />
            </FrameSidebar>
        </div>
    );
}
