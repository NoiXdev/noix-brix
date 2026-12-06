import { useState } from 'react';
import { Badge, FrameCentred, SegmentedChoice } from '@noix-dev/brix-react';
import { SwitchStandIn } from '../components/SwitchStandIn';
import { repairJobs, stageLabels, stageTones } from '../../../playground/src/fixtures/workshop';

/**
 * `FrameCentred` on a full-bleed route (`bleed` on the route), for the same reason as its
 * sibling: a frame cannot be shown inside a family page.
 *
 * NO HOST. This frame has no height, clips nothing and owns no scroll container, so the page
 * around it scrolls: the bar sticks to the top of the window while the column passes under it,
 * and the footer sits at the end of the document rather than pinned in sight. That is the one
 * thing this page is for, so the column is made longer than a window.
 *
 * THE TWO SWITCHES draw the frame with a region left out, and THE WIDTH CHOICE moves the column
 * between the three approved steps. All three controls live in the column, which is always drawn,
 * so they are still there when the region they control is gone.
 *
 * THE STEPS ARE NAMED, NOT NUMBERED, in the choice. The pixel figure of each one lives in
 * `FrameCentred` and in the record it was approved from; repeating it in a label here would put
 * the same figure in a third place with nothing holding the three together. To see what the
 * browser actually draws, read `max-width` off `[data-slot="frame-content"]`.
 *
 * THE TEST IDS `frame-bar-content` AND `last-line` are not referenced by any test. They are the
 * selectors the browser readings in `docs/design/README.md` were taken on; keep them, and take a
 * later re-measurement on the same ones.
 */
const widthOptions = [
    { value: 'narrow', label: 'narrow' },
    { value: 'default', label: 'default' },
    { value: 'wide', label: 'wide' },
];

export function FrameCentredView() {
    const [showBar, setShowBar] = useState(true);
    const [showFooter, setShowFooter] = useState(true);
    const [width, setWidth] = useState<'narrow' | 'default' | 'wide'>('default');

    /** `SegmentedChoice` emits a bare string; narrowed rather than cast, so an unknown one is ignored. */
    function chooseWidth(value: string): void {
        if (value === 'narrow' || value === 'default' || value === 'wide') {
            setWidth(value);
        }
    }

    return (
        <FrameCentred
            width={width}
            bar={
                showBar ? (
                    <div
                        className="bg-card border-border text-foreground flex h-[46px] items-center border-b px-3.5 text-sm font-semibold"
                        data-testid="frame-bar-content"
                    >
                        Spoke &amp; Chain workshop
                    </div>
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
                        id="show-footer"
                        checked={showFooter}
                        onCheckedChange={setShowFooter}
                        size="sm"
                    />
                    Footer
                </label>
                <SegmentedChoice
                    value={width}
                    options={widthOptions}
                    groupLabel="Column width"
                    testidPrefix="column-width"
                    onValueChange={chooseWidth}
                />
            </div>

            <h1 className="font-heading mb-2 text-[22px] font-extrabold tracking-tight">
                Where is my bike?
            </h1>
            <p className="text-muted-foreground mb-4 text-sm">
                One column, centred, capped at the step chosen above. The document scrolls and the
                bar follows it. <code>narrow</code> and <code>default</code> hold a comfortable
                reading line; <code>wide</code> is past it, for a form or a table rather than prose.
            </p>

            <ul className="space-y-3">
                {repairJobs.map((job) => (
                    <li
                        key={job.id}
                        className="border-border bg-card rounded-lg border p-3.5 text-sm"
                    >
                        <div className="mb-1 flex items-center gap-2">
                            <span className="font-semibold">{job.bike}</span>
                            <Badge tone={stageTones[job.stage]}>{stageLabels[job.stage]}</Badge>
                        </div>
                        <p className="text-muted-foreground text-xs">
                            {job.service}. {job.note}
                        </p>
                    </li>
                ))}
            </ul>
            <p data-testid="last-line" className="text-muted-foreground mt-4 text-xs">
                End of the column.
            </p>
        </FrameCentred>
    );
}
