import { useState } from 'react';
import { Button, Dialog, FormField, Input, Keycap, Tooltip } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { until } from '../../../playground/src/lib/mediaDrive';

/** The two job titles the cut demo shows in a 12rem box: one fits, one is cut. */
const TITLES = ['Brake check', 'Front wheel truing and spoke tension check'];

/** The recipe's focus ring, with its gap, for a cut text that takes focus. */
const CUT_TEXT =
    'block w-48 truncate rounded-sm text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const tips = (): number => document.querySelectorAll('[data-slot="tooltip"]').length;

export function TooltipView() {
    const [pinned, setPinned] = useState(false);
    const [driven, setDriven] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [note, setNote] = useState('');
    const [ordered, setOrdered] = useState(false);
    const [unavailableNote, setUnavailableNote] = useState('');

    /** The press on an unavailable action: refused in its own handler, with a word on the page. */
    const fitWheel = () =>
        setUnavailableNote(ordered ? 'Fitting the wheel.' : 'The part is not on the shelf.');

    /**
     * A tooltip is portalled and drawn only while it is open, and nothing opens one from outside
     * the way a person does (a pointer that rests, a focus that a hidden pane never delivers). So
     * the page holds four of them open through their `open` prop, one per side, and hands the
     * contrast instrument that one state. It throws when the four do not appear or already stood
     * open.
     */
    const openStates: OpenState[] = [
        {
            name: 'a tooltip open on each of the four sides',
            open: async () => {
                if (tips() !== 0) {
                    throw new Error('a tooltip was already open: a state was left open');
                }
                setPinned(true);
                if (!(await until(() => tips() === 4))) {
                    throw new Error(`${tips()} tooltips open after pinning four, expected 4`);
                }
            },
            close: async () => {
                setPinned(false);
                if (!(await until(() => tips() === 0))) {
                    throw new Error(`${tips()} tooltips still open after unpinning them`);
                }
            },
        },
    ];

    // `undefined` leaves the tooltip's own state in charge, so the pointer still opens it.
    const held = pinned ? true : undefined;

    return (
        <FamilyPage
            family="tooltip"
            crumb="Structure & overlays · Tooltip"
            title="Tooltip"
            openStates={openStates}
            lead="A short hint for a control that takes focus. It opens on hover and on keyboard
              focus and closes on Escape, it describes and never holds an action, and it is
              never the only way to reach a fact. 500 ms on hover, none on focus, and none when
              the pointer moves on to a neighbour within 300 ms of the last one closing."
            variants={
                <>
                    <DemoBlock
                        title="A name, a shortcut and a truncated value"
                        note="Rest the pointer on one for half a second, or tab to it. The middle one
                      carries a keycap, which brings its own face. The right one wraps at 240px,
                      so the hint can say what the cell had to cut off."
                    >
                        <div className="flex flex-wrap items-center gap-6">
                            <Tooltip
                                as="label"
                                trigger={
                                    <Button variant="ghost" size="icon">
                                        <span aria-hidden="true">×</span>
                                    </Button>
                                }
                                content="Delete job"
                            />
                            <Tooltip
                                trigger={<Button variant="outline">Search</Button>}
                                content={
                                    <span className="inline-flex items-center gap-2">
                                        Search the jobs <Keycap keys={['Ctrl', 'K']} />
                                    </span>
                                }
                            />
                            <Tooltip
                                trigger={
                                    <span
                                        tabIndex={0}
                                        className="inline-block max-w-[15ch] truncate rounded-sm align-middle"
                                    >
                                        Chain, 11-speed, nickel plated
                                    </span>
                                }
                                content="Chain, 11-speed, nickel plated, 116 links, with quick link"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The four sides"
                        note="`side` is a preference: the tooltip flips to the opposite side and shifts
                      along the edge when it would leave the viewport. The gap to the trigger is
                      6px. `Show them open` holds all four open, which is also the state the
                      contrast instrument reads."
                    >
                        <div className="grid gap-4">
                            <div className="flex flex-wrap items-center justify-around gap-10 px-24 py-14">
                                <Tooltip
                                    open={held}
                                    side="top"
                                    trigger={
                                        <Button variant="outline" size="sm">
                                            Top
                                        </Button>
                                    }
                                    content="top (default)"
                                />
                                <Tooltip
                                    open={held}
                                    side="bottom"
                                    trigger={
                                        <Button variant="outline" size="sm">
                                            Bottom
                                        </Button>
                                    }
                                    content="bottom"
                                />
                                <Tooltip
                                    open={held}
                                    side="left"
                                    trigger={
                                        <Button variant="outline" size="sm">
                                            Left
                                        </Button>
                                    }
                                    content="left"
                                />
                                <Tooltip
                                    open={held}
                                    side="right"
                                    trigger={
                                        <Button variant="outline" size="sm">
                                            Right
                                        </Button>
                                    }
                                    content="right"
                                />
                            </div>
                            <Button
                                variant="ghost"
                                className="w-fit"
                                onClick={() => setPinned(!pinned)}
                            >
                                {pinned ? 'Put them away' : 'Show them open'}
                            </Button>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Disabled, driven from outside, and with no wait"
                        note="`disabled` keeps it shut however the open state is set, and closes one that is
                      open. The second is driven from outside by `open` and `onOpenChange`. The third has `delay` of 0: it
                      shows as the pointer arrives."
                    >
                        <div className="flex flex-wrap items-center gap-6">
                            <Tooltip
                                disabled
                                trigger={<Button variant="outline">Unavailable</Button>}
                                content="Never shown"
                            />
                            <Tooltip
                                open={driven}
                                onOpenChange={setDriven}
                                trigger={<Button variant="outline">Parts on the shelf</Button>}
                                content="Counted on Monday mornings"
                            />
                            <Button variant="ghost" onClick={() => setDriven(!driven)}>
                                {driven ? 'Close it' : 'Open it'}
                            </Button>
                            <Tooltip
                                delay={0}
                                trigger={<Button variant="outline">No wait</Button>}
                                content="Shown as the pointer arrives"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Only when cut"
                        note="`onlyWhenTruncated` lets the tooltip exist only while its text is cut. The
                      first title fits its 12rem box and says nothing; the second is cut, so it
                      takes a tab stop and its tooltip, given `as` of `label`, names it with the
                      whole title."
                    >
                        <ul className="grid gap-2" data-demo="only-when-cut">
                            {TITLES.map((title) => (
                                <li key={title}>
                                    <Tooltip
                                        onlyWhenTruncated
                                        as="label"
                                        trigger={<span className={CUT_TEXT}>{title}</span>}
                                        content={title}
                                    />
                                </li>
                            ))}
                        </ul>
                    </DemoBlock>
                    <DemoBlock
                        title="Opened by a press"
                        note="`openOnPress` lets a press or a tap on the trigger open the tooltip and the
                      next press close it, so a touch screen reaches it too. Hover and keyboard
                      focus still open it, and a polite live region says what a press opened."
                    >
                        <div className="flex items-center gap-2 text-sm" data-demo="open-on-press">
                            <span>Bench time</span>
                            <Tooltip
                                openOnPress
                                trigger={
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label="About bench time"
                                    >
                                        i
                                    </Button>
                                }
                                content="Booked in quarter hours"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Explaining an unavailable action"
                        note="A `disabled` button takes no focus and no pointer, so its tooltip could never
                      open. This one stays focusable with `aria-disabled`, refuses the press in its
                      own handler and takes the fade from the page (`opacity-50`)."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <Tooltip
                                trigger={
                                    <Button
                                        variant="outline"
                                        aria-disabled={ordered ? undefined : 'true'}
                                        className={
                                            ordered ? undefined : 'cursor-not-allowed opacity-50'
                                        }
                                        onClick={fitWheel}
                                    >
                                        Fit the new wheel
                                    </Button>
                                }
                                content={
                                    ordered ? 'Fits the wheel on bench 2' : 'Order the part first'
                                }
                            />
                            <Button variant="ghost" onClick={() => setOrdered(!ordered)}>
                                {ordered ? 'Send the part back' : 'Order the part'}
                            </Button>
                            <span className="text-muted-foreground text-sm" aria-live="polite">
                                {unavailableNote}
                            </span>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A hint on the button beside a field"
                    note="The button has a visible name of its own, so the tooltip describes it rather
                      than naming it. The field's own note stays under the field, because a tooltip
                      is never the only way to reach a fact."
                >
                    <form
                        className="grid max-w-md gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <FormField label="Customer note">
                            {({ id }) => (
                                <div className="flex items-center gap-2">
                                    <Input
                                        id={id}
                                        value={note}
                                        onChange={(event) => setNote(event.target.value)}
                                    />
                                    <Tooltip
                                        trigger={
                                            <Button type="button" variant="outline">
                                                Clear
                                            </Button>
                                        }
                                        content="Empties the note, nothing is saved"
                                    />
                                </div>
                            )}
                        </FormField>
                    </form>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock
                        title="Inside a dialog, and inside a scrolling panel"
                        note="It is portalled to the body on its own layer, so it shows above the dialog and
                      the scrolling box does not clip it. Escape closes the tooltip first and the
                      dialog on the second press."
                    >
                        <div className="flex flex-wrap items-start gap-6">
                            <Button variant="outline" onClick={() => setDialogOpen(true)}>
                                Open the dialog
                            </Button>
                            <div className="border-border h-24 w-64 overflow-auto rounded-lg border p-3">
                                <div className="grid h-56 content-between">
                                    <Tooltip
                                        trigger={
                                            <Button size="sm" variant="outline">
                                                Top of the list
                                            </Button>
                                        }
                                        content="Not clipped by the box"
                                    />
                                    <Tooltip
                                        side="bottom"
                                        trigger={
                                            <Button size="sm" variant="outline">
                                                End of the list
                                            </Button>
                                        }
                                        content="Not clipped by the box"
                                    />
                                </div>
                            </div>
                        </div>
                        <Dialog
                            open={dialogOpen}
                            onOpenChange={setDialogOpen}
                            title="Repair job 1042"
                        >
                            <p className="text-sm">New rear tyre and a brake adjustment.</p>
                            <Tooltip
                                trigger={
                                    <Button variant="outline" className="mt-3">
                                        Mark as done
                                    </Button>
                                }
                                content="Moves the job to the finished shelf"
                            />
                        </Dialog>
                    </DemoBlock>
                    <DemoBlock title="Usage">
                        <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                            <code>{`import { Tooltip } from '@noix-dev/brix-react';

<Tooltip
  trigger={<button type="button">Delete</button>}
  content="Removes repair job 1042"
/>

\`trigger\` takes ONE element. By default the tooltip is its description (\`aria-describedby\`,
while it is open); \`as="label"\` makes it the name, for an icon-only control with none.

\`side\`, \`align\` and \`sideOffset\` say where it goes, \`delay\` the wait on hover, \`disabled\`
keeps it shut and \`open\` with \`onOpenChange\` drives it. \`className\` is merged over its own.
It holds nothing a reader could press.

It is on the root barrel: no subpath is needed.`}</code>
                        </pre>
                    </DemoBlock>
                </>
            }
        />
    );
}
