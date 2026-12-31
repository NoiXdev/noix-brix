import { useState } from 'react';
import {
    Card,
    FormField,
    Input,
    RelativeTime,
    Sparkline,
    StatSummary,
    StatTile,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { followRow, hrefFor } from '../lib/navigation';

// The link tiles lead to the page itself: the only route of this family.
const HERE = hrefFor('/stat-tile');

const open = [3, 5, 4, 7, 6, 9, 8, 7, 9, 10, 12, 11, 14, 15];
const waiting = [2, 3, 3, 4, 3, 5, 4, 6, 5, 6, 7, 6, 7, 7];
const bench = [30, 32, 31, 33, 30, 32, 31, 32, 31, 33, 30, 32, 31, 31];
const overdue = [5, 5, 4, 4, 4, 3, 3, 3, 3, 2, 3, 2, 2, 2];

// The form: a summary strip above the lines it adds up.
const RATE = 10;
const PADS = 12.4;
const TUBES = 6.3;

const num = (text: string) => {
    const n = Number(text);
    return Number.isFinite(n) && n > 0 ? n : 0;
};
const money = (n: number) => n.toFixed(2);

// The last reading of the stale tiles: twelve minutes before the page was opened.
const lastReading = new Date(Date.now() - 12 * 60_000).toISOString();

export function StatTileView() {
    const [retries, setRetries] = useState(0);
    const [pressed, setPressed] = useState(0);
    const [hours, setHours] = useState('3.5');
    const [pads, setPads] = useState('2');
    const [tubes, setTubes] = useState('2');

    const partsTotal = num(pads) * PADS + num(tubes) * TUBES;
    const total = num(hours) * RATE + partsTotal;
    const retry = () => setRetries((n) => n + 1);

    return (
        <FamilyPage
            family="stat-tile"
            crumb="Data · Stat tile"
            title="Stat tile"
            lead="A number that matters, with its label: the card's surface and ring, a 28px value in
              tabular figures, an optional unit, trend and state, and a node for a sparkline. Label
              and value are read as one fact."
            variants={
                <DemoBlock
                    title="A row of four"
                    note="Value, unit, label, trend and a sparkline. The trend is a badge in a tone the
                      caller chooses: up is good in the first tile and bad in the second; the
                      fourth went down and is still the danger tone, because two are overdue. The
                      arrow gives the direction, the tone gives the judgement."
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <StatTile
                            label="Open jobs"
                            value={23}
                            trend={{ direction: 'up', label: '+4', tone: 'success' }}
                            detail="since last week"
                            chart={<Sparkline decorative values={open} />}
                        />
                        <StatTile
                            label="Waiting for parts"
                            value={7}
                            trend={{ direction: 'up', label: '+3', tone: 'warning' }}
                            detail="since last week"
                            chart={<Sparkline decorative values={waiting} color="--warning" />}
                        />
                        <StatTile
                            label="Bench time this week"
                            value="31.5"
                            unit="h"
                            trend={{ direction: 'flat', label: '0' }}
                            detail="no change"
                            chart={<Sparkline decorative values={bench} />}
                        />
                        <StatTile
                            label="Overdue"
                            value={2}
                            trend={{ direction: 'down', label: '−1', tone: 'danger' }}
                            detail="since last week"
                            chart={<Sparkline decorative values={overdue} color="--destructive" />}
                        />
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="States"
                        note="A warning state and a danger state, a neutral one for unknown or stale, loading
                      as a skeleton of the tile's own shape, and an error with a retry. A null value
                      draws a dash and says no data."
                    >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <StatTile
                                label="Parts below minimum"
                                value={5}
                                state={{ label: 'Low', tone: 'warning' }}
                                detail="Brake pads, tubes and 3 more"
                            />
                            <StatTile
                                label="Card reader"
                                value={null}
                                state={{ label: 'Offline', tone: 'danger' }}
                                detail="Last seen 3 h ago"
                            />
                            <StatTile
                                label="Workshop printer"
                                value={null}
                                state={{ label: 'Unknown', tone: 'neutral' }}
                                detail="Not checked yet"
                            />
                            <StatTile label="Takings today" loading />
                            <StatTile
                                label="Takings today"
                                error="Could not be loaded"
                                onRetry={retry}
                            />
                        </div>
                        <p
                            className="text-muted-foreground mt-3 text-xs"
                            data-testid="stat-tile-retries"
                        >
                            Retried {retries} times
                        </p>
                    </DemoBlock>

                    <DemoBlock
                        title="The tile as a link, and as a button"
                        note="The whole tile is the hit area. A link or a button draws spans instead of a
                      definition list, and an error in one draws no second control: pressing the
                      tile is the caller's own action."
                    >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <StatTile
                                label="Open jobs"
                                value={23}
                                detail="See all open jobs"
                                to={HERE}
                                onNavigate={followRow}
                            />
                            <StatTile
                                label="Ready for pick-up"
                                value={6}
                                detail="See what is ready"
                                to={HERE}
                                onNavigate={followRow}
                            />
                            <StatTile
                                label="Pressed"
                                value={pressed}
                                detail="Press the tile to count"
                                onPress={() => setPressed((n) => n + 1)}
                            />
                            <StatTile
                                label="Takings today"
                                error="Could not be loaded"
                                to={HERE}
                                onNavigate={followRow}
                                onRetry={retry}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The summary size"
                        note="No card of its own: a strip of label and value cells divided by hairlines,
                      16px values, for the head of a record or the foot of a table."
                    >
                        <StatSummary>
                            <StatTile size="summary" label="Labour" value="3.5" unit="h" />
                            <StatTile size="summary" label="Parts" value="61.40" />
                            <StatTile size="summary" label="Total" value="96.50" />
                        </StatSummary>
                    </DemoBlock>

                    <DemoBlock
                        title="No reading yet"
                        note="`noValueLabel` says what the dash is read as; the visible reason is the
                      detail line."
                    >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <StatTile
                                data-demo="no-reading"
                                label="Bench time"
                                value={null}
                                noValueLabel="Not reported yet"
                                detail="Waiting for the first reading"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A stale value"
                        note="`detail` takes the value's age as a `RelativeTime`. The stale tile is
                      neutral; the warning tile's line takes `--warning`. Inside the link the age is
                      not focusable, and the tile names itself with its own `aria-label`."
                    >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <StatTile
                                data-demo="stale"
                                label="Tyre pressure, bench 2"
                                value="4.5"
                                unit="bar"
                                state={{ label: 'Stale', tone: 'neutral' }}
                                detail={<RelativeTime datetime={lastReading} />}
                            />
                            <StatTile
                                label="Jobs waiting"
                                value={7}
                                state={{ label: 'High', tone: 'warning' }}
                                chart={<Sparkline decorative values={waiting} color="--warning" />}
                            />
                            <StatTile
                                label="Bench time"
                                value="31.5"
                                unit="h"
                                to={HERE}
                                onNavigate={followRow}
                                aria-label="Bench time, 31.5 h, read 12 minutes ago"
                                detail={<RelativeTime datetime={lastReading} focusable={false} />}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A toned value"
                        note="With `valueTone` the value takes the state's ink, plain on the card: the
                      overdue pick-ups in danger, the jobs waiting for parts in warning. A neutral
                      state mutes it, so an old reading does not look fresh. The badge stays and
                      carries the word. The age is the detail: a clock glyph of the page's own
                      before a `RelativeTime`."
                    >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <StatTile
                                data-demo="toned-danger"
                                label="Overdue pick-ups"
                                value={3}
                                valueTone
                                state={{ label: 'Act now', tone: 'danger' }}
                                detail="Oldest: 6 days"
                            />
                            <StatTile
                                data-demo="toned-warning"
                                label="Waiting for parts"
                                value={9}
                                valueTone
                                state={{ label: 'Over target', tone: 'warning' }}
                                detail="Target: 5 or fewer"
                            />
                            <StatTile
                                data-demo="toned-stale"
                                label="Workshop temperature"
                                value="18.5"
                                unit="°C"
                                valueTone
                                state={{ label: 'Stale', tone: 'neutral' }}
                                detail={
                                    <span className="inline-flex items-center gap-1">
                                        <svg
                                            className="size-3"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            aria-hidden="true"
                                        >
                                            <circle cx="12" cy="12" r="10" />
                                            <path d="M12 6v6l4 2" />
                                        </svg>
                                        <RelativeTime datetime={lastReading} />
                                    </span>
                                }
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An accent edge"
                        note="With `edge` the tile takes a 3px start edge in a state tone, for the tiles
                      that need attention. The tone drives the edge and nothing else, so the value
                      and the badge stay as the caller sets them. A tile that is loading or in error
                      draws none, and a right-to-left page draws it on the right. The fifth tile has
                      no edge, for comparison."
                    >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                            <StatTile
                                data-demo="edge-danger"
                                label="Jobs overdue"
                                value={3}
                                edge="danger"
                            />
                            <StatTile
                                data-demo="edge-warning"
                                label="Waiting for parts"
                                value={9}
                                edge="warning"
                                onPress={() => {}}
                            />
                            <StatTile
                                data-demo="edge-info"
                                label="Due this week"
                                value={14}
                                edge="info"
                            />
                            <StatTile
                                data-demo="edge-success"
                                label="Ready for pickup"
                                value={6}
                                edge="success"
                            />
                            <StatTile
                                data-demo="edge-none"
                                label="Bench hours left"
                                value="31.5"
                                unit="h"
                            />
                            <StatTile
                                data-demo="edge-loading"
                                label="Jobs overdue"
                                loading
                                edge="danger"
                            />
                            <StatTile
                                data-demo="edge-error"
                                label="Jobs overdue"
                                error="Could not be loaded"
                                edge="danger"
                            />
                            <div dir="rtl" className="contents">
                                <StatTile
                                    data-demo="edge-rtl"
                                    label="Jobs overdue"
                                    value={3}
                                    edge="danger"
                                />
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="An edge in a summary strip"
                        note="An `edge` on a part of the strip is a 3px bar just inside it: the divider stays and
                      no text moves. A first part, a middle part, a linked part, a strip that wraps
                      and a right-to-left one."
                    >
                        <div className="grid gap-4">
                            <StatSummary>
                                <StatTile
                                    size="summary"
                                    data-demo="summary-edge-danger"
                                    label="Overdue"
                                    value={4}
                                    detail="repairs"
                                    edge="danger"
                                />
                                <StatTile
                                    size="summary"
                                    label="In work"
                                    value={12}
                                    detail="repairs"
                                />
                                <StatTile
                                    size="summary"
                                    data-demo="summary-edge-info"
                                    label="Booked"
                                    value={5}
                                    detail="this week"
                                    edge="info"
                                />
                                <StatTile
                                    size="summary"
                                    data-demo="summary-edge-warning"
                                    label="Waiting for parts"
                                    value={3}
                                    detail="since Monday"
                                    edge="warning"
                                    to={HERE}
                                    onNavigate={followRow}
                                />
                            </StatSummary>
                            <StatSummary className="max-w-[320px]">
                                <StatTile
                                    size="summary"
                                    label="Ready"
                                    value={7}
                                    detail="to collect"
                                />
                                <StatTile
                                    size="summary"
                                    data-demo="summary-edge-wrap-warning"
                                    label="Waiting for parts"
                                    value={3}
                                    detail="since Monday"
                                    edge="warning"
                                />
                                <StatTile
                                    size="summary"
                                    data-demo="summary-edge-wrap-success"
                                    label="Paid"
                                    value={18}
                                    detail="this week"
                                    edge="success"
                                />
                                <StatTile
                                    size="summary"
                                    data-demo="summary-edge-wrap-neutral"
                                    label="On hold"
                                    value={2}
                                    detail="no date"
                                    edge="neutral"
                                />
                            </StatSummary>
                            <div dir="rtl">
                                <StatSummary>
                                    <StatTile
                                        size="summary"
                                        data-demo="summary-edge-rtl-danger"
                                        label="Overdue"
                                        value={4}
                                        detail="repairs"
                                        edge="danger"
                                    />
                                    <StatTile
                                        size="summary"
                                        label="In work"
                                        value={12}
                                        detail="repairs"
                                    />
                                </StatSummary>
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A summary strip above a job's parts"
                    note="The totals follow the three fields below: labour at 10.00 an hour, brake pads
                      at 12.40, inner tubes at 6.30."
                >
                    <Card className="max-w-xl gap-4 p-4">
                        <StatSummary data-testid="stat-tile-totals">
                            <StatTile size="summary" label="Labour" value={hours || '0'} unit="h" />
                            <StatTile size="summary" label="Parts" value={money(partsTotal)} />
                            <StatTile size="summary" label="Total" value={money(total)} />
                        </StatSummary>
                        <form className="grid gap-3" onSubmit={(event) => event.preventDefault()}>
                            <FormField label="Labour hours">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        type="number"
                                        step="0.25"
                                        value={hours}
                                        onChange={(event) => setHours(event.target.value)}
                                    />
                                )}
                            </FormField>
                            <FormField label="Brake pads, front">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        type="number"
                                        min="0"
                                        value={pads}
                                        onChange={(event) => setPads(event.target.value)}
                                    />
                                )}
                            </FormField>
                            <FormField label="Inner tubes 700c">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        type="number"
                                        min="0"
                                        value={tubes}
                                        onChange={(event) => setTubes(event.target.value)}
                                    />
                                )}
                            </FormField>
                        </form>
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { Sparkline, StatSummary, StatTile } from '@noix-dev/brix-react';

<StatTile
  label="Open jobs"
  value={23}
  trend={{ direction: 'up', label: '+4', tone: 'success' }}
  detail="since last week"
  chart={<Sparkline decorative values={closed} />}
/>

<StatSummary>
  <StatTile size="summary" label="Labour" value="3.5" unit="h" />
</StatSummary>

You format \`value\`; null draws a dash. \`trend.tone\` is yours: the tile never decides that up is
good. \`state\` is a dotted badge on the label line. With \`to\` the tile is a link (a plain anchor;
route it in \`onNavigate\`), with an \`onPress\` a button; both draw spans instead of a definition
list. \`loading\` and \`error\` replace the content, and \`onRetry\` draws a button only on a tile that
is not itself a control. \`chart\` draws in the tile size only.

It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
