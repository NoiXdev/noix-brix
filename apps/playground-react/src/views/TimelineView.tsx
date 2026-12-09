import {
    Button,
    Card,
    CardContent,
    FormField,
    Input,
    Timeline,
    type TimelineItem,
} from '@noix-dev/brix-react';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const base = Date.now();
const at = (ago: number) => base - ago;

/** The glyphs this page draws, as path data: the package's own icons are internal. */
const PATHS = {
    comment: 'M4 5h16v11H9l-5 4z',
    status: 'M5 12h14M13 6l6 6-6 6',
    box: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',
    alert: 'M12 3l9 17H3zM12 10v4M12 17h.01',
    clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2',
    user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
    check: 'M5 12l5 5 9-10',
} as const;
type Glyph = keyof typeof PATHS;

const glyphs = new Map<string | number, Glyph>();
function entry(item: TimelineItem, glyph?: Glyph): TimelineItem {
    if (glyph) glyphs.set(item.id, glyph);
    return item;
}
function icon({ item }: { item: TimelineItem }) {
    const glyph = glyphs.get(item.id);
    if (!glyph) return null;
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d={PATHS[glyph]} />
        </svg>
    );
}

const firstPage: TimelineItem[] = [
    entry({
        id: 'a1',
        at: at(12 * MIN),
        actor: 'Mara Linden',
        text: 'commented on Job #1042',
        avatar: { initials: 'ML' },
        body: 'The rear hub still clicks after the bearing swap. Can you look at the freehub too?',
    }),
    entry(
        {
            id: 'a2',
            at: at(2 * HOUR),
            actor: 'Jonas',
            text: 'changed the status',
            tone: 'info',
            transition: {
                from: { label: 'Waiting for parts', tone: 'warning' },
                to: { label: 'Ready', tone: 'success' },
            },
        },
        'status',
    ),
    entry(
        {
            id: 'a3',
            at: at(3 * HOUR),
            actor: 'Parts desk',
            text: 'received a freehub body, 11-speed',
            tone: 'success',
        },
        'box',
    ),
    entry(
        {
            id: 'a4',
            at: at(DAY),
            actor: 'Card reader',
            text: 'refused a payment for invoice 2026-311',
            tone: 'danger',
        },
        'alert',
    ),
    entry(
        {
            id: 'a5',
            at: at(DAY + 90 * MIN),
            actor: 'Workshop',
            text: 'moved the pick-up of Job #1042 to Friday',
            tone: 'warning',
            body: 'The supplier ships the freehub on Wednesday.',
        },
        'clock',
    ),
    entry(
        { id: 'a6', at: at(DAY + 7 * HOUR), actor: 'Mara Linden', text: 'was added as a customer' },
        'user',
    ),
];

function olderPage(page: number): TimelineItem[] {
    const start = 3 * DAY + page * DAY;
    return [
        entry(
            {
                id: `p${page}-1`,
                at: at(start),
                actor: 'Jonas',
                text: 'finished the test ride',
                tone: 'success',
            },
            'check',
        ),
        entry(
            {
                id: `p${page}-2`,
                at: at(start + 2 * HOUR),
                actor: 'Jonas',
                text: 'started work on Job #1042',
                tone: 'info',
            },
            'status',
        ),
        entry(
            {
                id: `p${page}-3`,
                at: at(start + 4 * HOUR),
                actor: 'Ida Roth',
                text: 'booked Job #1042 in',
            },
            'user',
        ),
    ];
}

const compact: TimelineItem[] = firstPage.slice(0, 5);

const consumerVars = {
    '--service': 'var(--primary)',
    '--service-on-wash': 'var(--primary-on-wash)',
} as CSSProperties;
const tones: TimelineItem[] = [
    entry({ id: 't1', at: at(5 * MIN), text: 'Neutral: printed the invoice' }, 'check'),
    entry({ id: 't2', at: at(6 * MIN), text: 'Info: started work', tone: 'info' }, 'status'),
    entry(
        { id: 't3', at: at(7 * MIN), text: 'Success: test ride passed', tone: 'success' },
        'check',
    ),
    entry({ id: 't4', at: at(8 * MIN), text: 'Warning: pick-up moved', tone: 'warning' }, 'clock'),
    entry({ id: 't5', at: at(9 * MIN), text: 'Danger: payment refused', tone: 'danger' }, 'alert'),
    entry(
        {
            id: 't6',
            at: at(10 * MIN),
            text: 'A consumer pair: yearly service due',
            tone: { wash: '--service', ink: '--service-on-wash' },
        },
        'clock',
    ),
];

const same = at(30 * MIN);
const callerOrder: TimelineItem[] = [
    { id: 'o1', at: same, actor: 'Jonas', text: 'fitted the chain (same minute, given first)' },
    { id: 'o2', at: same, actor: 'Jonas', text: 'indexed the gears (same minute, given second)' },
    { id: 'o3', at: at(DAY), actor: 'Workshop', text: 'ordered brake pads' },
    { id: 'o4', at: at(40 * MIN), actor: 'Ida Roth', text: 'called about Job #1042' },
];

export function TimelineView() {
    const [activity, setActivity] = useState(firstPage);
    const [pages, setPages] = useState(0);
    const [loadingMore, setLoadingMore] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    const [notes, setNotes] = useState<TimelineItem[]>([
        { id: 'n1', at: at(50 * MIN), actor: 'Jonas', text: 'noted: the chain is worn past 0.75' },
    ]);
    const [draft, setDraft] = useState('');
    const noteId = useRef(1);
    const addNote = (event: FormEvent) => {
        event.preventDefault();
        const text = draft.trim();
        if (!text) return;
        noteId.current += 1;
        const id = `n${noteId.current}`;
        setNotes((list) => [
            { id, at: Date.now(), actor: 'Jonas', text: `noted: ${text}` },
            ...list,
        ]);
        setDraft('');
    };

    const loadMore = () => {
        setLoadingMore(true);
        timer.current = setTimeout(() => {
            const page = pages + 1;
            setActivity((list) => [...list, ...olderPage(page)]);
            setPages(page);
            setLoadingMore(false);
        }, 500);
    };

    return (
        <FamilyPage
            family="timeline"
            crumb="Display · Timeline"
            title="Timeline"
            lead="What happened to a record, in the order the caller gives: a marker in a tone, the
              actor, the action, a state change, the time and a body, grouped by day."
            variants={
                <>
                    <DemoBlock
                        title="Activity on a job"
                        note="Two days on a card. The first entry carries an avatar and a body, the second a state change. Load older activity appends three entries after half a second, twice."
                    >
                        <Card className="max-w-xl">
                            <CardContent>
                                <Timeline
                                    items={activity}
                                    hasMore={pages < 2}
                                    loadingMore={loadingMore}
                                    onLoadMore={loadMore}
                                    icon={icon}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Compact, in a side panel"
                        note="An 8px dot of the tone, one line per entry cut with an ellipsis, no body and no day headings: the time says the day."
                    >
                        <Card className="w-80">
                            <CardContent>
                                <Timeline
                                    items={compact}
                                    density="compact"
                                    label="Activity on Job #1042"
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Tones"
                        note="The five semantic tones on the page, and a consumer's own pair of two custom properties, drawn the same way."
                    >
                        <div style={consumerVars}>
                            <Timeline items={tones} groupByDay={false} label="Tones" icon={icon} />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Loading"
                        note="Three skeleton entries in the timeline's shape, with one polite status line."
                    >
                        <Card className="max-w-xl">
                            <CardContent>
                                <Timeline items={[]} loading />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Empty"
                        note="No entries: the empty state, with the clock glyph."
                    >
                        <Card className="max-w-xl">
                            <CardContent>
                                <Timeline items={[]} />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Caller order"
                        note="Drawn as given, never sorted: two entries with the same time keep their order, and the feed returns to today after yesterday, which draws today twice."
                    >
                        <Timeline items={callerOrder} />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Under a note field"
                    note="A note added in the field above lands at the top of the timeline under it: the caller owns the order and puts the new entry first."
                >
                    <form className="grid max-w-xl gap-3" onSubmit={addNote}>
                        <FormField label="Note on Job #1042">
                            {({ id, describedBy }) => (
                                <Input
                                    id={id}
                                    value={draft}
                                    onValueChange={setDraft}
                                    aria-describedby={describedBy}
                                />
                            )}
                        </FormField>
                        <div>
                            <Button type="submit" size="sm">
                                Add note
                            </Button>
                        </div>
                        <Timeline items={notes} groupByDay={false} label="Notes on Job #1042" />
                    </form>
                </DemoBlock>
            }
        />
    );
}
