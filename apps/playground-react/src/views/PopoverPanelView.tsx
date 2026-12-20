import { useState } from 'react';
import { Button, FormField, Input, PopoverPanel } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { PortalBench } from '../components/PortalBench';
import { TurnedKiosk } from '../components/TurnedKiosk';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { closePicker, inside, openPicker } from '../../../playground/src/lib/popoverDrive';

/**
 * The panel is portalled and drawn only while open, so the page hands the contrast
 * instrument one state: the panel open over a short list. It opens by a click on the
 * trigger, found by the trailing word of its `aria-label`, and throws when the panel does
 * not appear or already stood open.
 */
const openStates: OpenState[] = [
    {
        name: 'the popover panel open on a list of actions',
        open: async () => {
            const panel = await openPicker('Actions');
            inside(panel, 'button', 'action in the panel');
        },
        close: () => closePicker('Actions'),
    },
];

export function PopoverPanelView() {
    const [picked, setPicked] = useState('none yet');
    const [menuOpen, setMenuOpen] = useState(false);
    const [stateOpen, setStateOpen] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [saved, setSaved] = useState('none yet');
    const [benchOpen, setBenchOpen] = useState(false);
    const [inPlaceOpen, setInPlaceOpen] = useState(false);

    function choose(name: string): void {
        setPicked(name);
        setMenuOpen(false);
    }

    return (
        <FamilyPage
            family="popover-panel"
            crumb="Structure & overlays · Popover panel"
            title="Popover panel"
            openStates={openStates}
            lead="The shell a dropdown hangs on. Put one button in `trigger` and anything in `panel`:
              the shell opens it on a click, closes it on Escape or a press outside, returns
              focus to the trigger, and draws the panel four pixels below it in the popover
              roles. The pickers, the filter menu and the column menu are built on it."
            variants={
                <>
                    <DemoBlock
                        title="A list of actions"
                        note="The trigger is the consumer's own button, and it is also the anchor: the
                      panel lands under it. The panel is named by its trigger, so give the
                      trigger a label that says what opens."
                    >
                        <div className="flex items-center gap-3">
                            <PopoverPanel
                                open={menuOpen}
                                onOpenChange={setMenuOpen}
                                trigger={
                                    <Button variant="outline" aria-label="Open, Actions">
                                        Actions
                                    </Button>
                                }
                                panel={
                                    <div className="grid w-44 gap-1">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => choose('Rename')}
                                        >
                                            Rename
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => choose('Duplicate')}
                                        >
                                            Duplicate
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => choose('Archive')}
                                        >
                                            Archive
                                        </Button>
                                    </div>
                                }
                            />
                            <p className="text-muted-foreground text-sm">
                                Chosen: <b className="text-foreground">{picked}</b>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Drawn into a frame, or in place"
                        note="`portalTarget` says where the panel is drawn: a selector or an element
                      puts it there, `null` draws it where it is declared, and unset it goes to
                      the page's body or to the target the application provided with
                      `PortalTargetProvider`. The first panel lands in the framed bench below;
                      the second stays beside its trigger, where a clipping ancestor would cut
                      it off."
                    >
                        <div className="grid gap-3">
                            <div className="flex flex-wrap items-center gap-3">
                                <PopoverPanel
                                    open={benchOpen}
                                    onOpenChange={setBenchOpen}
                                    portalTarget="#repair-bench-frame"
                                    trigger={<Button variant="outline">Parts on the bench</Button>}
                                    panel={
                                        <p className="w-52 text-sm">
                                            Chain, cassette, two brake pads.
                                        </p>
                                    }
                                />
                                <PopoverPanel
                                    open={inPlaceOpen}
                                    onOpenChange={setInPlaceOpen}
                                    portalTarget={null}
                                    trigger={<Button variant="outline">Parts in place</Button>}
                                    panel={
                                        <p className="w-52 text-sm">Drawn beside its trigger.</p>
                                    }
                                />
                            </div>
                            <div
                                id="repair-bench-frame"
                                data-testid="repair-bench-frame"
                                className="border-border relative ml-8 min-h-16 rounded-lg border border-dashed p-3"
                            >
                                <p className="text-muted-foreground text-xs">The repair bench</p>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Every overlay in a frame, or in place"
                        note="A subtree given a target with `PortalTargetProvider` sends every overlay in
                      it there, not only the popover panel: the dialog, the dropdown menu, the
                      select list and the tooltip of the first bench land in the back bench
                      below it. The second bench is given `null`, so each is drawn where it is
                      declared, inside the front bench."
                    >
                        <div className="grid gap-4">
                            <PortalBench kind="target" />
                            <PortalBench kind="in-place" />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A kiosk turned on its side"
                        note="A screen mounted in portrait turns the application with `transform:
                      rotate()`. The kiosk below is given a target inside the turned box and
                      `<PortalTargetProvider rotation>`, so the select list, the date and time
                      pickers, the menu and the context menu open beside their controls as the box
                      sees them. Turn it with the buttons."
                    >
                        <TurnedKiosk />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Disabled, and driven from outside"
                    note="`disabled` keeps the panel shut however the open state is set. The second
                      button toggles the same `open` the shell reports into."
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <PopoverPanel
                            disabled
                            trigger={
                                <Button variant="outline" disabled>
                                    Unavailable
                                </Button>
                            }
                            panel={<p className="text-sm">Never shown.</p>}
                        />
                        <PopoverPanel
                            open={stateOpen}
                            onOpenChange={setStateOpen}
                            trigger={<Button variant="outline">Details</Button>}
                            panel={
                                <p className="w-52 text-sm">
                                    Closes on Escape, or on a press outside.
                                </p>
                            }
                        />
                        <Button variant="ghost" onClick={() => setStateOpen(!stateOpen)}>
                            {stateOpen ? 'Close it' : 'Open it'}
                        </Button>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A panel with a field in a form"
                    note="Content that takes focus keeps it until the panel closes, and Escape hands
                      focus back to the trigger rather than submitting the form."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <FormField label="Name">{({ id }) => <Input id={id} />}</FormField>
                        <PopoverPanel
                            open={formOpen}
                            onOpenChange={setFormOpen}
                            trigger={
                                <Button type="button" variant="outline" className="w-fit">
                                    Add a note
                                </Button>
                            }
                            panel={
                                <div className="grid w-64 gap-2">
                                    <FormField label="Note">
                                        {({ id }) => <Input id={id} />}
                                    </FormField>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => setFormOpen(false)}
                                    >
                                        Done
                                    </Button>
                                </div>
                            }
                        />
                        <div className="flex items-center gap-2">
                            <Button type="submit">Save</Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setSaved('Cancelled')}
                            >
                                Cancel
                            </Button>
                        </div>
                        <p className="text-muted-foreground text-xs">Last action: {saved}</p>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { PopoverPanel } from '@noix-dev/brix-react';

<PopoverPanel
    open={open}
    onOpenChange={setOpen}
    trigger={<button type="button">Actions</button>}
    panel={...}
/>

\`trigger\` takes ONE element: it is the anchor and the trigger at once. The panel is
non-modal and named by its trigger, so there is no label prop.

\`side\`, \`align\` and \`sideOffset\` say where the panel goes: \`align="end"\` for a panel that
hangs off the right of its trigger, the default being \`start\` and a four-pixel gap. \`className\`
is merged over the panel's own, so \`className="max-w-none p-0"\` gives an unpadded, wider panel
rather than two padding classes fighting in the cascade. Everything else the engine offers
(\`collisionPadding\`, \`onOpenAutoFocus\`) lands on the panel.

\`aria-expanded\`, \`aria-controls\` and \`data-state\` on your trigger element are the shell's: a
value you write there is dropped, so the trigger always says what the panel is doing.

\`portalTarget\` moves the panel: a selector or an element draws it there, \`null\` in place.
Unset, it reads the target a \`PortalTargetProvider\` above it names, else the body.

It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
