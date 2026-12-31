import { useRef, useState } from 'react';
import {
    Button,
    DEFAULT_DIALOG_EDGE,
    DEFAULT_DIALOG_SIZE,
    Dialog,
    DIALOG_EDGES,
    DIALOG_SIZES,
    DialogSurface,
    edgeTakesWidth,
    FormField,
    Input,
    RadioGroup,
    Textarea,
    type DialogEdge,
    type DialogSize,
    type RadioOption,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { SwitchStrip } from '../components/SwitchStrip';
import { repairJobs } from '../../../playground/src/fixtures/workshop';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, goes, need } from '../../../playground/src/lib/mediaDrive';

const headline = repairJobs[0];

const sizeSteps = (Object.keys(DIALOG_SIZES) as DialogSize[]).map((step) => ({
    id: step,
    label: step,
}));

/**
 * One dialog, drawn in whichever of five positions the reader picks. `undefined` is the centred
 * dialog and is not the same as `'end'`: the surface only reads an edge when it is given one.
 */
type Position = 'centred' | DialogEdge;
// Keyed by the position type, so a sixth edge in `DIALOG_EDGES` is a compile error here until it
// has a label, and the opener row reads the package's own list rather than a copy of it.
const POSITION_LABELS: Record<Position, string> = {
    centred: 'Centred',
    end: 'Slide-over',
    start: 'Leading edge',
    top: 'Top',
    bottom: 'Bottom',
};
const positions: { id: Position; label: string }[] = [
    'centred' as Position,
    DEFAULT_DIALOG_EDGE,
    ...(Object.keys(DIALOG_EDGES) as DialogEdge[]).filter((e) => e !== DEFAULT_DIALOG_EDGE),
].map((id) => ({ id, label: POSITION_LABELS[id] }));
const edgeOf = (at: Position): DialogEdge | undefined => (at === 'centred' ? undefined : at);

// A top or bottom sheet is full width and takes no size step; passing one warns in development.
const widthStep = (at: Position): DialogSize | undefined => {
    const edge = edgeOf(at);
    return edge === undefined || edgeTakesWidth(edge) ? 'sm' : undefined;
};

// The two phone forms. "New job" fills a phone below `sm` and starts the caret in its first field;
// "Move job" is a bottom sheet at every width. Narrow the window under 640px to see the first.
const benches: RadioOption[] = [
    { value: 'bench-1', label: 'Bench 1', description: 'Pavel Idris' },
    { value: 'bench-2', label: 'Bench 2', description: 'Hannah Voss' },
    { value: 'shelf', label: 'Waiting shelf', description: 'No mechanic' },
];

const lines = Array.from(
    { length: 24 },
    (_, i) => `Checklist step ${i + 1}: log it in the job book.`,
);

/**
 * What the page hands the contrast instrument on top of the resting page. A dialog draws
 * nothing until it is open, and it is portalled to `document.body`, so without these states the
 * panel — which is `--popover`, a different ground from the page, and in dark a lighter one —
 * would be measured as a page with no dialog on it.
 *
 * The first state opens the first dialog of "Variants". That one has a title, a description,
 * body text in the ink roles and a footer with two buttons, which is everything the family
 * draws. The second opens the full size step, the third the slide-over, and the fourth the bare
 * surface, which is the same panel with no padding and no chrome: its one line of text is
 * measured on the panel and nothing else.
 *
 * The page keeps its flags in component state, so a state does what a person does: a click on
 * the opener, then a wait for the panel. Each throws, naming what it looked for, when the
 * content is not on the page after the open. A state that quietly does nothing is measured as a
 * clean surface under its own name, which is worse than no answer; the walk prints a throw as
 * "Not measured".
 */
const MEASURED = 'dialog-measured';
const MEASURED_SURFACE = 'dialog-surface-measured';
const MEASURED_SIZE = 'dialog-size-measured';
const MEASURED_EDGE = 'dialog-edge-measured';

/** The one button on the page whose text is exactly `text`; a throw naming it otherwise. */
function buttonNamed(text: string): HTMLElement {
    const hits = [...document.querySelectorAll<HTMLElement>('button')].filter(
        (b) => b.textContent?.trim() === text,
    );
    if (hits.length !== 1) {
        throw new Error(
            `${hits.length} buttons reading "${text}" on the page, expected exactly one`,
        );
    }
    return hits[0]!;
}

/** The dialog's own close control, inside the element with test id `id`. */
function closeIn(id: string): HTMLElement {
    const close = need(id).querySelector<HTMLElement>('[data-testid="dialog-close"]');
    if (!close) throw new Error(`no close control inside the element with data-testid "${id}"`);
    return close;
}

const openStates: OpenState[] = [
    {
        name: 'the dialog open',
        open: async () => {
            buttonNamed('Open the job summary').click();
            await appears(MEASURED, 'a click on "Open the job summary"');
        },
        close: async () => {
            closeIn(MEASURED).click();
            await goes(MEASURED, 'a click on its close control');
        },
    },
    {
        name: 'the full step open',
        open: async () => {
            need('dialog-size-open-full').click();
            await appears(MEASURED_SIZE, 'a click on the full step');
        },
        close: async () => {
            closeIn(MEASURED_SIZE).click();
            await goes(MEASURED_SIZE, 'a click on its close control');
        },
    },
    {
        // The trailing-edge panel. It mounts off-screen inside `@starting-style` and slides in,
        // and an off-screen element does not tick its transition, so a reading taken in the frame
        // it opens could be of the pre-state. The walk reads computed colour only, never a
        // rectangle, and waits out running transitions itself (`stillSettling`), so the poll for
        // presence is all this state owes it.
        name: 'the slide-over open',
        open: async () => {
            need('dialog-edge-open-end').click();
            await appears(MEASURED_EDGE, 'a click on the slide-over');
        },
        close: async () => {
            closeIn(MEASURED_EDGE).click();
            await goes(MEASURED_EDGE, 'a click on its close control');
        },
    },
    {
        name: 'the bare surface open',
        open: async () => {
            buttonNamed('Open the bare surface').click();
            await appears(MEASURED_SURFACE, 'a click on "Open the bare surface"');
        },
        close: async () => {
            const close = [...need(MEASURED_SURFACE).querySelectorAll('button')].find(
                (b) => b.textContent?.trim() === 'Close',
            );
            if (!close) throw new Error(`no "Close" button inside "${MEASURED_SURFACE}"`);
            close.click();
            await goes(MEASURED_SURFACE, 'a click on its "Close" button');
        },
    },
];

export function DialogView() {
    const [plain, setPlain] = useState(false);
    const [described, setDescribed] = useState(false);
    const [persistent, setPersistent] = useState(false);
    const [custom, setCustom] = useState(false);
    const [scrapping, setScrapping] = useState(false);
    const keepIt = useRef<HTMLButtonElement>(null);
    const [long, setLong] = useState(false);
    const [outer, setOuter] = useState(false);
    const [inner, setInner] = useState(false);
    const [editing, setEditing] = useState(false);
    const [bare, setBare] = useState(false);
    const [sized, setSized] = useState(false);
    const [size, setSize] = useState<DialogSize>(DEFAULT_DIALOG_SIZE);
    const [slid, setSlid] = useState(false);
    const [position, setPosition] = useState<Position>(DEFAULT_DIALOG_EDGE);
    const [note, setNote] = useState('Replace the rear brake pads and true the wheel.');
    const [tag, setTag] = useState('W-1042');
    const [booking, setBooking] = useState(false);
    const [moving, setMoving] = useState(false);
    const [customer, setCustomer] = useState('Mara Linden');
    const [bike, setBike] = useState('City bike, 2019');
    const [work, setWork] = useState('Brake service, front and rear. Check the chain.');
    const [collectBy, setCollectBy] = useState('Fri 12 Dec 2026');
    const [bench, setBench] = useState('bench-1');

    function openAt(step: DialogSize): void {
        setSize(step);
        setSized(true);
    }

    function openAtPosition(at: Position): void {
        setPosition(at);
        setSlid(true);
    }

    return (
        <FamilyPage
            family="dialog"
            crumb="Structure & overlays · Dialog"
            title="Dialog"
            openStates={openStates}
            lead="A modal panel over a dimmed page: a title, a body that scrolls, an optional footer row
              and a close button. It is controlled: you hold a flag and it says when to clear it.
              Escape and a press outside close it, focus is kept inside while it is open and goes
              back to what held it when it closes. The cross is drawn by the package and can be
              replaced."
            variants={
                <>
                    <DemoBlock
                        title="A plain dialog, and one with a description"
                        note="The panel is `--popover`, the colour of anything that floats over the page, and
                      the page behind it is dimmed by a black scrim. The description is read out by a
                      screen reader and not shown; the body and the footer are yours."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button onClick={() => setPlain(true)}>Open the job summary</Button>
                            <Button variant="outline" onClick={() => setDescribed(true)}>
                                Open one with a description
                            </Button>
                        </div>

                        <Dialog
                            open={plain}
                            onOpenChange={setPlain}
                            data-testid={MEASURED}
                            title="Job summary"
                            description="The summary of job W-1042, for the customer's file."
                            footer={
                                <>
                                    <Button variant="outline" onClick={() => setPlain(false)}>
                                        Cancel
                                    </Button>
                                    <Button onClick={() => setPlain(false)}>Save</Button>
                                </>
                            }
                        >
                            <div className="grid gap-2 text-sm">
                                <p>
                                    {headline?.service} · {headline?.bike}
                                </p>
                                <p className="text-muted-foreground">{headline?.note}</p>
                            </div>
                        </Dialog>

                        <Dialog
                            open={described}
                            onOpenChange={setDescribed}
                            title="No footer, a description"
                            description="Read out by a screen reader, never drawn."
                        >
                            <p className="text-sm">
                                A dialog with no footer slot draws no footer row and no rule above
                                it.
                            </p>
                        </Dialog>
                    </DemoBlock>

                    <DemoBlock
                        title="Sizes"
                        note="Six named widths, `size` on the dialog. `lg` is the default, the width a dialog
                      has always had; `md` is the confirm dialog's, `wide` is 896px between `lg`
                      and `xl`, and `xl` the crop dialog's. The
                      panel is never wider than 95% of the viewport. Below a viewport of 640px the
                      `full` step is the tighter bound and keeps a 16px gutter each side; above it
                      the 95% bound governs and `full` adds nothing. A `class` of your own still
                      wins over the step."
                    >
                        <SwitchStrip
                            name="dialog-size-open"
                            label="Open at a size"
                            options={sizeSteps}
                            action
                            onPick={(step) => openAt(step as DialogSize)}
                        />

                        <Dialog
                            open={sized}
                            onOpenChange={setSized}
                            data-testid={MEASURED_SIZE}
                            size={size}
                            title={`The ${size} step`}
                            description={`A dialog at the ${size} step, ${DIALOG_SIZES[size]}.`}
                        >
                            <p className="text-sm">
                                This panel is drawn with <code>{DIALOG_SIZES[size]}</code>.
                            </p>
                        </Dialog>
                    </DemoBlock>

                    <DemoBlock
                        title="On a phone"
                        note='Two opt-in forms. `fullscreenBelow="sm"` fills the screen below 640px: edge to
                      edge, `100dvh`, no radius, the body scrolling between the header and the
                      footer, and the footer clear of the home indicator; above it the centred card,
                      unchanged. `sheet` draws a bottom sheet with a handle, an 18px top radius and a
                      cap of `85dvh`; the handle is decoration, and the cross, Escape and the scrim
                      close it. `initialFocus="first-field"` starts the caret in Customer.'
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button onClick={() => setBooking(true)}>New job</Button>
                            <Button variant="outline" onClick={() => setMoving(true)}>
                                Move job #1042
                            </Button>
                        </div>

                        <Dialog
                            open={booking}
                            onOpenChange={setBooking}
                            title="New job"
                            fullscreenBelow="sm"
                            initialFocus="first-field"
                            footer={
                                <>
                                    <Button variant="outline" onClick={() => setBooking(false)}>
                                        Cancel
                                    </Button>
                                    <Button onClick={() => setBooking(false)}>Book in</Button>
                                </>
                            }
                        >
                            <div className="grid gap-3.5">
                                <FormField label="Customer">
                                    {({ id, describedBy }) => (
                                        <Input
                                            id={id}
                                            aria-describedby={describedBy}
                                            value={customer}
                                            onValueChange={setCustomer}
                                        />
                                    )}
                                </FormField>
                                <FormField label="Bike">
                                    {({ id, describedBy }) => (
                                        <Input
                                            id={id}
                                            aria-describedby={describedBy}
                                            value={bike}
                                            onValueChange={setBike}
                                        />
                                    )}
                                </FormField>
                                <FormField label="Work">
                                    {({ id, describedBy }) => (
                                        <Textarea
                                            id={id}
                                            aria-describedby={describedBy}
                                            value={work}
                                            onValueChange={setWork}
                                        />
                                    )}
                                </FormField>
                                <FormField label="Collect by">
                                    {({ id, describedBy }) => (
                                        <Input
                                            id={id}
                                            aria-describedby={describedBy}
                                            value={collectBy}
                                            onValueChange={setCollectBy}
                                        />
                                    )}
                                </FormField>
                            </div>
                        </Dialog>

                        <Dialog
                            open={moving}
                            onOpenChange={setMoving}
                            title="Move job #1042"
                            sheet
                            footer={
                                <>
                                    <Button variant="outline" onClick={() => setMoving(false)}>
                                        Cancel
                                    </Button>
                                    <Button onClick={() => setMoving(false)}>Move</Button>
                                </>
                            }
                        >
                            <RadioGroup
                                value={bench}
                                onValueChange={setBench}
                                groupLabel="Bench"
                                options={benches}
                            />
                        </Dialog>
                    </DemoBlock>

                    <DemoBlock
                        title="From an edge"
                        note={
                            'The same dialog, in five positions: `edge` is the one prop that moves it. Centred ' +
                            'is what you get with no `edge`; a slide-over is `edge="end"`, the trailing ' +
                            'edge, and it mirrors under right-to-left. `start` and `end` follow the reading ' +
                            "direction, `top` and `bottom` do not. A size step sets a side panel's width and " +
                            'a top or bottom panel ignores it: that one is full width and as tall as its ' +
                            'content. Only the opening moves, and it moves by translation alone. The ' +
                            'switch inside the panel changes position without closing it.'
                        }
                    >
                        <SwitchStrip
                            name="dialog-edge-open"
                            label="Open at a position"
                            options={positions}
                            action
                            onPick={(at) => openAtPosition(at as Position)}
                        />

                        <Dialog
                            open={slid}
                            onOpenChange={setSlid}
                            data-testid={MEASURED_EDGE}
                            edge={edgeOf(position)}
                            size={widthStep(position)}
                            title="Job note"
                            description="The same dialog, whichever position it is drawn in."
                            footer={
                                <>
                                    <Button variant="outline" onClick={() => setSlid(false)}>
                                        Cancel
                                    </Button>
                                    <Button onClick={() => setSlid(false)}>Save</Button>
                                </>
                            }
                        >
                            <div className="grid gap-3 text-sm">
                                <SwitchStrip
                                    name="dialog-edge-switch"
                                    label="Position"
                                    options={positions}
                                    value={position}
                                    onValueChange={(at) => setPosition(at as Position)}
                                />
                                {lines.map((line) => (
                                    <p key={line} className="py-1">
                                        {line}
                                    </p>
                                ))}
                            </div>
                        </Dialog>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Persistent, scrolling, and with its own cross"
                        note="A persistent dialog ignores Escape and a press outside, so a half-filled form
                      cannot be lost to a slip; the cross still closes it. A long body scrolls
                      inside the panel and the title and footer stay put — and because a scrolling
                      box clips in both axes, the body pays the focus ring's 4px, which the field
                      at the top of that one is there to show. The third replaces the cross through
                      the `close-icon` slot. The fourth starts the focus on
                      Keep it (`initialFocus` names the button by its ref), so Enter
                      scraps nothing."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button variant="outline" onClick={() => setPersistent(true)}>
                                Persistent
                            </Button>
                            <Button variant="outline" onClick={() => setLong(true)}>
                                A long body
                            </Button>
                            <Button variant="outline" onClick={() => setCustom(true)}>
                                Its own cross
                            </Button>
                            <Button variant="outline" onClick={() => setScrapping(true)}>
                                Scrap a wheel
                            </Button>
                        </div>

                        <Dialog
                            open={persistent}
                            onOpenChange={setPersistent}
                            title="Unsaved changes"
                            persistent
                            footer={
                                <Button onClick={() => setPersistent(false)}>Keep editing</Button>
                            }
                        >
                            <p className="text-sm">
                                Escape and a press outside do nothing here. Use the cross or the
                                button.
                            </p>
                        </Dialog>

                        <Dialog
                            open={long}
                            onOpenChange={setLong}
                            title="The job book"
                            footer={<Button onClick={() => setLong(false)}>Done</Button>}
                        >
                            {/* A field at the very top of the scrolling body, which is where the
                                focus ring meets the clip: the body scrolls, so it clips in both
                                axes, and this field's ring has nothing above it to be drawn in
                                unless the body pays the 4px. The field is first on purpose —
                                further down the ring is reachable by scrolling, and a check at a
                                size where the condition cannot occur is not a check. */}
                            <FormField label="Job tag">
                                {({ id, describedBy }) => (
                                    <Input
                                        id={id}
                                        aria-describedby={describedBy}
                                        value={tag}
                                        onValueChange={setTag}
                                        data-testid="dialog-scroll-field"
                                    />
                                )}
                            </FormField>
                            {lines.map((line) => (
                                <p key={line} className="py-1 text-sm">
                                    {line}
                                </p>
                            ))}
                        </Dialog>

                        <Dialog
                            open={custom}
                            onOpenChange={setCustom}
                            title="A different glyph"
                            closeIcon={<span aria-hidden="true">✕</span>}
                        >
                            <p className="text-sm">
                                The close button holds whatever the slot gives it.
                            </p>
                        </Dialog>

                        <Dialog
                            open={scrapping}
                            onOpenChange={setScrapping}
                            title="Scrap the wheel?"
                            initialFocus={keepIt}
                            footer={
                                <>
                                    <Button
                                        ref={keepIt}
                                        variant="outline"
                                        onClick={() => setScrapping(false)}
                                    >
                                        Keep it
                                    </Button>
                                    <Button
                                        variant="destructive"
                                        onClick={() => setScrapping(false)}
                                    >
                                        Scrap
                                    </Button>
                                </>
                            }
                        >
                            <p className="text-sm">
                                The rear wheel of job #1042 leaves the shelf for good.
                            </p>
                        </Dialog>
                    </DemoBlock>

                    <DemoBlock
                        title="One dialog on top of another"
                        note="Open the outer one, then the inner one from inside it. Escape closes the inner
                      one only, and focus goes back to the button that opened it; a second Escape
                      closes the outer one."
                    >
                        <Button variant="outline" onClick={() => setOuter(true)}>
                            Open the outer dialog
                        </Button>
                        <Dialog open={outer} onOpenChange={setOuter} title="Outer dialog">
                            <p className="mb-3 text-sm">Open another one from here.</p>
                            <Button variant="outline" onClick={() => setInner(true)}>
                                Open the inner dialog
                            </Button>
                            <Dialog open={inner} onOpenChange={setInner} title="Inner dialog">
                                <p className="text-sm">
                                    Escape closes this one and leaves the outer open.
                                </p>
                            </Dialog>
                        </Dialog>
                    </DemoBlock>

                    <DemoBlock
                        title="The bare surface"
                        note="The panel and the scrim with nothing on them: no padding, no heading, no close
                      button. `Dialog` is this plus its chrome. Whatever is mounted inside draws its
                      own edge, and names the surface through `label` when it has no heading."
                    >
                        <Button variant="outline" onClick={() => setBare(true)}>
                            Open the bare surface
                        </Button>
                        <DialogSurface
                            open={bare}
                            onOpenChange={setBare}
                            data-testid={MEASURED_SURFACE}
                            label="A bare surface"
                            described={false}
                            size="sm"
                        >
                            <div className="flex items-center justify-between gap-3 p-3 text-sm">
                                <p>Nothing here but what the page drew.</p>
                                <Button size="sm" variant="outline" onClick={() => setBare(false)}>
                                    Close
                                </Button>
                            </div>
                        </DialogSurface>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A form inside a dialog"
                    note="The usual job: edit one record without leaving the list. Fields sit on the
                      panel, whose colour is `--popover`; the footer holds the pair of buttons."
                >
                    <Button variant="outline" onClick={() => setEditing(true)}>
                        Edit the note
                    </Button>
                    <Dialog
                        open={editing}
                        onOpenChange={setEditing}
                        title="Edit the job note"
                        footer={
                            <>
                                <Button variant="outline" onClick={() => setEditing(false)}>
                                    Cancel
                                </Button>
                                <Button onClick={() => setEditing(false)}>Save</Button>
                            </>
                        }
                    >
                        <FormField label="Note">
                            {({ id, describedBy }) => (
                                <Input
                                    id={id}
                                    aria-describedby={describedBy}
                                    value={note}
                                    onValueChange={setNote}
                                />
                            )}
                        </FormField>
                    </Dialog>
                </DemoBlock>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>{`<Dialog
    open={open}
    onOpenChange={setOpen}
    title="Job summary"
    footer={<Button onClick={() => setOpen(false)}>Done</Button>}
>
    <p>Body</p>
</Dialog>`}</code>
                </pre>
            }
        />
    );
}
