import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button } from '@noix-dev/brix-react';
import { subscribeAppearance } from '@noix-dev/brix-core/appearance';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import {
    getDriveOpenStates,
    setDriveOpenStates,
    subscribeDriveOpenStates,
} from '../../../playground/src/lib/openStatesState';
import facts from '../facts.generated.json';
import {
    BEFORE_FIRST_WALK,
    ContrastWalk,
    type Unread,
    WCAG_AA,
    type WalkState,
} from '../lib/contrastWalk';
import { devViewOn } from '../lib/devView';
import { docsUrl, hasDocs } from '../lib/docs';
import { CopyText } from './CopyText';
import { DemoBlockLevel } from './DemoBlock';

/**
 * The one page every component family has, restated from the Vue playground's
 * `FamilyPage.vue`: breadcrumb, title, lead, then four sections in a fixed order — Variants,
 * States, In a form, Usage.
 *
 * The four sections are the Vue page's named slots, and they arrive by the one translation the
 * port uses everywhere: a named slot becomes a prop that takes a node. "In a form" is required
 * — a control looks right alone and wrong beside its neighbours, and that section is where the
 * page-density axis becomes visible — so a page without one throws rather than quietly
 * skipping the check.
 *
 * `family` is the key into `facts.generated.json` (the family's directory name). A family with
 * no generated facts refuses to render rather than showing a bar of blanks, whether or not
 * the bar is on the page.
 *
 * **The facts bar and the contrast panel are behind the dev view** (`lib/devView.ts`). With it
 * off neither is on the page and **no reading is taken at all**. The instrument is
 * `lib/contrastWalk.ts`; this component draws what it reports. The panel is always rendered
 * where it is rendered at all: "Measuring…" while the figures are not final, and afterwards a
 * line saying how many readings the walk took and over what — a clean page says so, rather than
 * leaving a reader to take an empty panel for a pass.
 *
 * **Open states.** A page may declare `openStates` (the type the Vue page takes, from
 * `measureContrast.ts`, honoured in full): a dialog, a list's panel, a highlighted row. They
 * are **off by default**, because driving one puts the real surface over the page, and the panel
 * names every state it left closed ("Left closed") so the figures it does have cannot be read as
 * the whole page. A switch in the panel arms them, under the same `sessionStorage` key the Vue
 * page uses (`openStatesState.ts`), and moving it re-measures. The contract a state is written
 * to is documented on `OpenState`; a view highlights a row with `lib/pointerHighlight.ts`.
 */
interface ComposedFacts {
    files: number;
    lines: number;
    roles: number;
    fixed: number;
    deps: string[];
}

interface FamilyFacts {
    source: string;
    files: number;
    lines: number;
    deps: string[];
    roles: number;
    fixed: number;
    tests: number;
    composes: Record<string, ComposedFacts>;
}

export interface FamilyPageProps {
    family: string;
    title: string;
    lead: string;
    crumb: string;
    /** The status beside the breadcrumb (`to port`, `to build`). A shipped family has none. */
    tag?: string;
    variants?: ReactNode;
    states?: ReactNode;
    form: ReactNode;
    usage?: ReactNode;
    /** The open states the contrast walk may drive. Module-level, as the Vue pages declare them. */
    openStates?: OpenState[];
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

const sectionTitles = {
    variants: 'Variants',
    states: 'States',
    form: 'In a form',
    usage: 'Usage',
} as const;

const headingClass = 'text-muted-foreground text-[10.5px] font-bold tracking-[0.08em] uppercase';
const cellClass = 'border-border min-w-[132px] flex-1 border-r px-3 py-[9px] last:border-r-0';
const termClass = 'text-muted-foreground mb-0.5 text-[9.5px] font-bold tracking-[0.07em] uppercase';

function FactCells({ cells }: { cells: { label: string; value: string }[] }) {
    return cells.map((cell) => (
        <div key={cell.label} className={cellClass}>
            <dt className={termClass}>{cell.label}</dt>
            <dd className="text-[12.5px] font-semibold">{cell.value}</dd>
        </div>
    ));
}

function factsFor(family: string): FamilyFacts {
    const entry = (facts as Record<string, FamilyFacts>)[family];
    if (!entry) {
        throw new Error(`No generated facts for "${family}": run \`pnpm facts\`.`);
    }
    return entry;
}

/**
 * The family's own imports, then those it reaches only through an internal directory, marked
 * with the directory: a dependency that arrives that way is as real as one imported here.
 */
function dependsOn(entry: FamilyFacts): string {
    const own = new Set(entry.deps);
    const from = new Map<string, string[]>();
    for (const [dir, composed] of Object.entries(entry.composes)) {
        for (const dep of composed.deps) {
            if (own.has(dep)) continue;
            from.set(dep, [...(from.get(dep) ?? []), dir]);
        }
    }
    const via = [...from].map(([dep, dirs]) => `${dep} (via ${dirs.join(', ')})`);
    const all = [...entry.deps, ...via];
    return all.length ? all.join(', ') : 'nothing';
}

function FactsBar({ entry }: { entry: FamilyFacts }) {
    const cells = [
        { label: 'Source', value: entry.source },
        {
            label: 'Size',
            value: `${plural(entry.files, 'file', 'files')} · ${plural(entry.lines, 'line', 'lines')}`,
        },
        { label: 'Depends on', value: dependsOn(entry) },
        {
            label: 'Roles',
            value: `${plural(entry.roles, 'utility', 'utilities')} · ${entry.fixed} fixed`,
        },
        { label: 'Tests', value: plural(entry.tests, 'suite', 'suites') },
    ];
    // What the family draws that it does not own, each internal directory its own entry and
    // never summed into the cells above, which are the family's directory and nothing else.
    const composed = Object.entries(entry.composes).map(([name, figures]) => ({
        label: `+ ${name}`,
        value: [
            plural(figures.files, 'file', 'files'),
            plural(figures.lines, 'line', 'lines'),
            plural(figures.roles, 'utility', 'utilities'),
            `${figures.fixed} fixed`,
        ].join(' · '),
    }));

    return (
        <div
            data-slot="family-facts"
            className="border-border bg-card mb-6 overflow-hidden rounded-[10px] border"
        >
            <dl className="flex flex-wrap">
                <FactCells cells={cells} />
            </dl>
            {composed.length > 0 ? (
                <dl data-slot="family-composes" className="border-border flex flex-wrap border-t">
                    <FactCells cells={composed} />
                </dl>
            ) : null}
        </div>
    );
}

const where = (entry: { label: string; state: string }): string =>
    entry.state === '' ? entry.label : `${entry.state} · ${entry.label}`;

const REASON: Record<Unread['why'], string> = {
    faded: 'faded',
    hidden: 'hidden',
    'no-ground': 'no ground colour',
};

const times = (entry: { label: string; state: string; count: number }): string =>
    entry.count > 1 ? `${where(entry)} (×${entry.count})` : where(entry);
const total = (entries: Unread[]): number => entries.reduce((sum, entry) => sum + entry.count, 0);

/**
 * The panel sits outside the walked root, so the instrument never reports on its own report.
 * `unmeasured` is the declared states the walk is not driving, by name; `declared` is how many
 * there are, which is what decides whether there is a switch at all.
 */
export function ContrastPanel({
    walk,
    unmeasured = [],
    declared = 0,
    driving = false,
}: {
    walk: WalkState;
    unmeasured?: string[];
    declared?: number;
    driving?: boolean;
}) {
    const exempt = walk.nothingRead.filter((entry) => entry.why === 'faded');
    const unread = walk.nothingRead.filter((entry) => entry.why !== 'faded');
    const canvases = walk.canvasCount;
    const them = canvases === 1 ? 'it' : 'them';
    const abandoned = walk.refusals.some((refusal) => refusal.abandoned === true);
    const settled = !walk.measuring && !walk.walking;
    const scope =
        'the resting page' +
        (walk.drivenCount > 0
            ? ` and ${plural(walk.drivenCount, 'declared state', 'declared states')}`
            : '') +
        (walk.notReadCount > 0 ? `, ${walk.notReadCount} not read` : '');

    return (
        <div
            data-slot="contrast-panel"
            className="border-border bg-muted text-muted-foreground mt-0 grid gap-1 rounded-[10px] border px-3 py-2 text-[11.5px]"
        >
            {!settled ? (
                <p data-slot="contrast-measuring" className="text-muted-foreground">
                    Measuring…
                </p>
            ) : walk.readCount > 0 ? (
                <p data-slot="contrast-measured" className="text-muted-foreground">
                    <b>Measured</b> — {plural(walk.readCount, 'reading', 'readings')} over {scope}
                    {walk.findings.length === 0 ? `, none below ${WCAG_AA}` : ''}.
                </p>
            ) : abandoned ? null : (
                // A finished walk that read nothing says so. The panel used to print nothing
                // here, and an empty panel is what a reader takes for a pass.
                <p data-slot="contrast-empty" className="text-muted-foreground">
                    <b>No readings</b> — the walk found no text on this page: 0 readings, so nothing
                    here was measured.
                </p>
            )}
            {/* "Left closed", not "Not measured": that lead belongs to a refusal below, where the
                walk drove a state and could not read it. A state nobody opened is a third answer
                and says so in its own words. */}
            {unmeasured.length > 0 ? (
                <p data-slot="contrast-unarmed" className="text-foreground">
                    <b>Left closed</b> —{' '}
                    {plural(unmeasured.length, 'declared state', 'declared states')} the walk did
                    not drive, so nothing here is a reading of{' '}
                    {unmeasured.length === 1 ? 'it' : 'them'}: {unmeasured.join(', ')}.
                </p>
            ) : null}
            {canvases > 0 ? (
                <p data-slot="contrast-canvas" className="text-foreground">
                    <b>Not read</b> — {plural(canvases, 'canvas', 'canvases')} on this page{' '}
                    {canvases === 1 ? 'has' : 'have'} no computed style, so none of the figures
                    above are readings of {them}. Measure {them} by hand.
                </p>
            ) : null}
            {walk.findings.map((finding, index) => (
                <p key={`f${index}`} data-slot="contrast-finding" className="text-destructive">
                    <b>Contrast {finding.ratio.toFixed(2)}</b> — {where(finding)}: {finding.text} on{' '}
                    {finding.background}, below {WCAG_AA}
                    {finding.count > 1 ? ` (×${finding.count})` : ''}.
                </p>
            ))}
            {exempt.length > 0 ? (
                <p data-slot="contrast-exempt" className="text-muted-foreground">
                    <b>Exempt</b> — {total(exempt)} of {walk.readCount} readings were of a faded
                    element, which is how a disabled control is drawn here and what WCAG 1.4.3
                    exempts: {exempt.map(times).join(', ')}.
                </p>
            ) : null}
            {unread.length > 0 ? (
                <p data-slot="contrast-unread" className="text-muted-foreground">
                    <b>No reading</b> — {total(unread)} of {walk.readCount} readings produced none.
                    That is not a pass:{' '}
                    {unread.map((entry) => `${times(entry)} (${REASON[entry.why]})`).join(', ')}.
                </p>
            ) : null}
            {walk.refusals.map((refusal, index) => (
                <p
                    key={`r${index}`}
                    data-slot={refusal.abandoned === true ? 'contrast-abandoned' : 'contrast-error'}
                    className="text-destructive"
                >
                    <b>{refusal.abandoned === true ? 'Nothing measured' : 'Not measured'}</b> —{' '}
                    {where(refusal)}: {refusal.message}
                    {refusal.count > 1 ? ` (×${refusal.count} elements)` : ''}
                </p>
            ))}
            {declared > 0 ? (
                <p data-slot="contrast-arming" className="-ml-2.5">
                    <Button
                        variant="link"
                        size="sm"
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => setDriveOpenStates(!driving)}
                    >
                        {driving
                            ? 'Leave the states closed'
                            : `Measure ${plural(declared, 'declared state', 'declared states')}`}
                    </Button>
                </p>
            ) : null}
        </div>
    );
}

export function FamilyPage({
    family,
    title,
    lead,
    crumb,
    tag,
    variants,
    states,
    form,
    usage,
    openStates,
}: FamilyPageProps) {
    if (form === undefined || form === null || form === false) {
        throw new Error(
            `The ${title} page has no "In a form" section: every family page needs one.`,
        );
    }
    const entry = factsFor(family);
    const dev = devViewOn();
    const root = useRef<HTMLDivElement>(null);
    const [walk, setWalk] = useState<WalkState>(BEFORE_FIRST_WALK);
    const driving = useSyncExternalStore(subscribeDriveOpenStates, getDriveOpenStates);
    const declared = openStates ?? [];
    // Read by the walk when it runs, not captured when it starts: a page re-renders with the
    // same declaration, and the walk must always see the current one and the current switch.
    const source = useRef({ declared, driving });
    // Written in an effect declared **before** the walk's, so that the walk's first read at mount
    // already sees it.
    useEffect(() => {
        source.current = { declared, driving };
    });

    useEffect(() => {
        const host = root.current;
        // The mount read is the one entry no subscription covers: without the dev view there
        // is no walk, no subscription, and so no reading of any kind.
        if (!dev || !host) return;
        const instrument = new ContrastWalk(host, setWalk, {
            driven: () => (getDriveOpenStates() ? source.current.declared : []),
        });
        instrument.start();
        // Subscribed after the mount read, as the Vue page does. The switch goes down the path an
        // appearance change takes: its figures were taken over a scope the page no longer claims,
        // in both directions, and that path already withdraws them and hands over a walk in flight.
        const stopAppearance = subscribeAppearance(instrument.remeasure);
        const stopSwitch = subscribeDriveOpenStates(instrument.remeasure);

        return () => {
            stopAppearance();
            stopSwitch();
            instrument.stop();
        };
    }, [dev]);

    const sections = { variants, states, form, usage };
    const present = (Object.keys(sectionTitles) as (keyof typeof sectionTitles)[]).filter(
        (key) => sections[key] !== undefined && sections[key] !== null && sections[key] !== false,
    );

    return (
        <div className="max-w-[1080px]">
            <div className="text-muted-foreground mb-1 flex items-center gap-2 text-[11.5px]">
                {crumb}
                {tag ? (
                    <span
                        data-slot="family-tag"
                        className="bg-muted text-foreground rounded-full px-2 py-px text-[10px] font-semibold tracking-wide uppercase"
                    >
                        {tag}
                    </span>
                ) : null}
            </div>
            <h1 className="font-heading mr-3 mb-1 inline-block text-[25px] font-extrabold tracking-tight">
                {title}
            </h1>
            {hasDocs(family) ? (
                // `noopener` is what the link is specified to carry; `noreferrer` would also
                // withhold the playground's address from the docs, which nothing here needs.
                // eslint-disable-next-line react/jsx-no-target-blank
                <a
                    data-slot="family-docs-link"
                    href={docsUrl(family)}
                    target="_blank"
                    rel="noopener"
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background rounded text-[12.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                >
                    Docs
                </a>
            ) : null}
            <p className="text-muted-foreground mb-4 max-w-[66ch] text-sm">
                <CopyText text={lead} />
            </p>

            {dev ? <FactsBar entry={entry} /> : null}

            {/* The four sections own the page's `h2`, so a block inside one is an `h3`. */}
            <DemoBlockLevel value="h3">
                <div ref={root}>
                    {present.map((key) =>
                        key === 'form' ? (
                            // The application's own markup around the control: the page-shape
                            // marker on one card, and the form-section hook the density rules
                            // key on.
                            <div
                                key={key}
                                data-brix-page-shape=""
                                className="border-border bg-card mb-6 rounded-[10px] border"
                            >
                                <section
                                    data-slot="form-section"
                                    className="flex flex-col gap-4 px-4 py-4"
                                >
                                    <h2 className={headingClass}>{sectionTitles[key]}</h2>
                                    <div className="grid gap-4">{sections[key]}</div>
                                </section>
                            </div>
                        ) : (
                            <section key={key} className="mb-6">
                                <h2 className={`${headingClass} mb-2`}>{sectionTitles[key]}</h2>
                                <div className="grid gap-4">{sections[key]}</div>
                            </section>
                        ),
                    )}
                </div>
            </DemoBlockLevel>

            {dev ? (
                <ContrastPanel
                    walk={walk}
                    unmeasured={driving ? [] : declared.map((state) => state.name)}
                    declared={declared.length}
                    driving={driving}
                />
            ) : null}
        </div>
    );
}
