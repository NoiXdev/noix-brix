import { useState } from 'react';
import {
    Button,
    MenuCheckboxItem,
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, byTestId, goes, need } from '../../../playground/src/lib/mediaDrive';

/** Keep the menu open after a tickable row is chosen, so several can be ticked in one pass. */
const keepOpen = (event: Event): void => event.preventDefault();

/**
 * What the page hands the contrast instrument on top of the resting page. The menu draws nothing
 * until it is open and the library portals every panel to `document.body`, so without these
 * states the `--popover` ground (in dark a *lighter* ground than the page) would be measured as a
 * page with no menu on it.
 *
 * There are five, as on the Vue page, because the surfaces this family publishes are five
 * different grounds and one open menu reads only the first of them: the first menu with a row
 * highlighted; the cascade one level in, a sub-panel over the panel; two levels in; the tickable
 * menu, with a tick drawn and a row in the third state; and the labelled menu, whose 10px group
 * heading is the smallest text the family draws.
 *
 * The open is the keyboard's (ArrowDown on the trigger, ArrowRight into a sub-panel: a `keydown`
 * is the same event in a browser and in jsdom, and the library opens on it), and the highlight
 * is put on **by pointer** and insisted on. In this package the library marks a row
 * `data-highlighted` from its own `focus` event, which a pointer over the row triggers by focusing
 * it, so a document without focus shows no highlight: `pointerHighlight` then throws, and the walk
 * prints "Not measured" instead of reporting a clean panel about resting rows alone. Every lookup
 * happens when the state is **driven**, and each throws, naming the identifier it looked for,
 * when the surface is absent.
 */
const MEASURED = 'menu-measured';
const rowId = `${MEASURED}-row`;
const panelId = `${MEASURED}-panel`;

/**
 * Why a row can stay dark with the pointer on it: the library takes a menu row's highlight from
 * a real focus event, which a document without focus does not fire.
 */
const FOCUS_NOTE =
    'the library takes a menu row’s highlight from a real focus event, so a document without focus cannot show it';

function key(element: HTMLElement, name: string): void {
    element.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
}

/**
 * Opens the menu `trigger` names, the keyboard's way, and waits for its panel. Throws when the
 * panel is already there before the key: a state left open would otherwise be measured again
 * under the next state's name.
 */
async function openMenu(trigger: string, panel: string): Promise<HTMLElement> {
    if (byTestId(panel) !== null) {
        throw new Error(`the panel "${panel}" was already open: a state was left open`);
    }
    const button = need(trigger);
    button.focus({ preventScroll: true });
    key(button, 'ArrowDown');

    return appears(panel, `ArrowDown on "${trigger}"`);
}

/** Steps into the sub-panel a sub-trigger opens, and waits for it. */
async function intoSub(trigger: string, panel: string): Promise<HTMLElement> {
    const row = need(trigger);
    row.focus({ preventScroll: true });
    key(row, 'ArrowRight');

    return appears(panel, `ArrowRight on "${trigger}"`);
}

/** Escape, deepest panel first, until every one of them has gone. */
async function closeMenu(...panels: string[]): Promise<void> {
    for (const panel of [...panels].reverse()) {
        const open = byTestId(panel);
        if (open === null) continue;
        key(open, 'Escape');
        await goes(panel, `Escape on "${panel}"`);
    }
}

/** Throws, naming `what`, unless `selector` matches inside `scope`. */
function inside(scope: HTMLElement, selector: string, what: string): HTMLElement {
    const found = scope.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`no ${what} (${selector}) in the open panel`);

    return found;
}

const CASCADE_PANEL = 'menu-cascade-panel';
const CASCADE_SUB = 'menu-cascade-sub';
const CASCADE_DEEP = 'menu-cascade-deep';

const openStates: OpenState[] = [
    {
        name: 'the menu open, the first row highlighted',
        open: async () => {
            await openMenu(MEASURED, panelId);
            await pointerHighlight(
                need(rowId),
                'data-highlighted',
                `the menu row "${rowId}"`,
                FOCUS_NOTE,
            );
        },
        close: () => closeMenu(panelId),
    },
    {
        name: 'the cascade one level in, a sub-panel over the menu',
        open: async () => {
            await openMenu('menu-cascade', CASCADE_PANEL);
            const sub = await intoSub('menu-cascade-bench', CASCADE_SUB);
            // The ground this state exists for: the sub-panel is a sibling of the panel holding
            // its trigger, not a descendant, and it is drawn over it.
            if (need(CASCADE_PANEL).contains(sub)) {
                throw new Error('the sub-panel is inside the panel above it, not over it');
            }
            // The second row, not the first: opening by key already highlights the first, so
            // only the pointer can light this one, and a refusal here is the pointer's.
            await pointerHighlight(
                need('menu-cascade-bench-two'),
                'data-highlighted',
                'the second row of the sub-panel',
                FOCUS_NOTE,
            );
        },
        close: () => closeMenu(CASCADE_PANEL, CASCADE_SUB),
    },
    {
        name: 'the cascade two levels in, a panel over a panel over the menu',
        open: async () => {
            await openMenu('menu-cascade', CASCADE_PANEL);
            await intoSub('menu-cascade-bench', CASCADE_SUB);
            await intoSub('menu-cascade-store', CASCADE_DEEP);
            await pointerHighlight(
                need('menu-cascade-rack'),
                'data-highlighted',
                'the first row of the deepest panel',
                FOCUS_NOTE,
            );
        },
        close: () => closeMenu(CASCADE_PANEL, CASCADE_SUB, CASCADE_DEEP),
    },
    {
        name: 'the tickable menu open, a tick drawn and a row in the third state',
        open: async () => {
            const panel = await openMenu('menu-tickable', 'menu-tickable-panel');
            // The tick is the glyph this state is for, and a row that is off draws none: read it
            // off a row that is on rather than off the panel, so an unticked panel refuses.
            inside(need('menu-tickable-parts'), 'svg', 'tick on the row that is on');
            const mixed = inside(panel, '[aria-checked="mixed"]', 'row in the third state');
            inside(mixed, 'svg', 'tick on the row in the third state');
            await pointerHighlight(
                need('menu-tickable-parts'),
                'data-highlighted',
                'the ticked row of the tickable menu',
                FOCUS_NOTE,
            );
        },
        close: () => closeMenu('menu-tickable-panel'),
    },
    {
        name: 'the labelled menu open, its group heading over the panel',
        open: async () => {
            const panel = await openMenu('menu-labelled', 'menu-labelled-panel');
            const heading = need('menu-labelled-heading');
            if (!panel.contains(heading)) {
                throw new Error('the group heading is not inside the panel that was opened');
            }
        },
        close: () => closeMenu('menu-labelled-panel'),
    },
];

type Tick = boolean | 'indeterminate';

export function MenuView() {
    const [chosen, setChosen] = useState('nothing yet');
    const [density, setDensity] = useState('comfortable');
    const [controlled, setControlled] = useState(false);
    const [saved, setSaved] = useState('none yet');
    const [movedTo, setMovedTo] = useState('nowhere yet');
    const [showParts, setShowParts] = useState<Tick>(true);
    const [showLabour, setShowLabour] = useState<Tick>(false);
    const [showNotes, setShowNotes] = useState<Tick>('indeterminate');

    /** What the three tickable rows add up to, with the third state read as "some of them". */
    const names: string[] = [];
    if (showParts) names.push('parts');
    if (showLabour) names.push('labour');
    if (showNotes === 'indeterminate') names.push('some notes');
    else if (showNotes) names.push('notes');
    const shownColumns = names.length > 0 ? names.join(' · ') : 'nothing';

    return (
        <FamilyPage
            family="menu"
            crumb="Structure & overlays · Menu"
            title="Menu"
            openStates={openStates}
            lead="The parts of a dropdown menu, each one yours to place. A root holds the open state,
              a trigger opens it, a content draws the panel on the popover roles, and rows,
              radio rows, tickable rows and separators fill it. A sub-menu is three more parts
              and nests as deep as you like. The arrow keys move between rows and stop at the
              ends, ArrowRight and ArrowLeft step into and out of a sub-panel, Enter chooses,
              and Escape closes the menu and returns to the trigger."
            variants={
                <>
                    <DemoBlock
                        title="Root, trigger, content and rows"
                        note="The trigger is your own button (`asChild`), and the panel aligns to its end.
                      A row carries a quiet hint at the right, which switches ink with the row's
                      highlight when it is given `menuItemHintClass`. A separator is a hairline
                      between groups."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <MenuRoot>
                                <MenuTrigger asChild>
                                    <Button variant="outline" data-testid={MEASURED}>
                                        Actions
                                    </Button>
                                </MenuTrigger>
                                <MenuContent data-testid={panelId}>
                                    <MenuItem
                                        data-testid={rowId}
                                        onSelect={() => setChosen('Rename')}
                                    >
                                        <span>Rename</span>
                                        <span className={menuItemHintClass}>F2</span>
                                    </MenuItem>
                                    <MenuItem onSelect={() => setChosen('Duplicate')}>
                                        <span>Duplicate</span>
                                        <span className={menuItemHintClass}>Ctrl D</span>
                                    </MenuItem>
                                    <MenuSeparator />
                                    <MenuItem onSelect={() => setChosen('Archive')}>
                                        Archive
                                    </MenuItem>
                                </MenuContent>
                            </MenuRoot>
                            <p className="text-muted-foreground text-sm">
                                Chosen: <b className="text-foreground">{chosen}</b>
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A group with a heading"
                        note="`MenuLabel` is the heading and `MenuGroup` is what makes it one: the group is
                      named by the label inside it. The label carries no styling, so it takes your
                      `className`. A label outside a group has no id and labels nothing."
                    >
                        <MenuRoot modal={false}>
                            <MenuTrigger asChild>
                                <Button variant="outline" data-testid="menu-labelled">
                                    Sort
                                </Button>
                            </MenuTrigger>
                            <MenuContent align="start" data-testid="menu-labelled-panel">
                                <MenuGroup>
                                    <MenuLabel
                                        className={menuLabelClass}
                                        data-testid="menu-labelled-heading"
                                    >
                                        Sort by
                                    </MenuLabel>
                                    <MenuItem>Name</MenuItem>
                                    <MenuItem>Date</MenuItem>
                                </MenuGroup>
                            </MenuContent>
                        </MenuRoot>
                    </DemoBlock>

                    <DemoBlock
                        title="A radio group"
                        note="`MenuRadioGroup` holds the chosen value as `value` and `onValueChange`, and
                      each `MenuRadioItem` draws a tick when it is the one. The tick is a prop,
                      `indicatorIcon`, so it can be your own glyph."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <MenuRoot modal={false}>
                                <MenuTrigger asChild>
                                    <Button variant="outline">Density</Button>
                                </MenuTrigger>
                                <MenuContent className="min-w-40">
                                    <MenuRadioGroup value={density} onValueChange={setDensity}>
                                        <MenuRadioItem value="compact">Compact</MenuRadioItem>
                                        <MenuRadioItem value="comfortable">
                                            Comfortable
                                        </MenuRadioItem>
                                        <MenuRadioItem value="spacious">Spacious</MenuRadioItem>
                                    </MenuRadioGroup>
                                </MenuContent>
                            </MenuRoot>
                            <p className="text-muted-foreground text-sm">
                                Density: <b className="text-foreground">{density}</b>
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A sub-menu, three levels deep"
                        note="`MenuSub` holds one sub-panel's open state, `MenuSubTrigger` is the row that
                      opens it and `MenuSubContent` is the panel. Nest another `MenuSub` inside
                      that panel for a further level. By keyboard: ArrowRight, Enter or Space on
                      the row opens the panel and moves into it, ArrowLeft closes that one level
                      and comes back to its row, and Escape anywhere closes the lot and returns
                      to the button. The chevron is a prop, `indicatorIcon`."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <MenuRoot modal={false}>
                                <MenuTrigger asChild>
                                    <Button variant="outline" data-testid="menu-cascade">
                                        Move job
                                    </Button>
                                </MenuTrigger>
                                <MenuContent align="start" data-testid={CASCADE_PANEL}>
                                    <MenuItem onSelect={() => setMovedTo('kept where it is')}>
                                        Keep where it is
                                    </MenuItem>
                                    <MenuSeparator />
                                    <MenuSub>
                                        <MenuSubTrigger data-testid="menu-cascade-bench">
                                            To a bench
                                        </MenuSubTrigger>
                                        <MenuSubContent
                                            className="min-w-48"
                                            data-testid={CASCADE_SUB}
                                        >
                                            <MenuItem
                                                data-testid="menu-cascade-bench-one"
                                                onSelect={() => setMovedTo('bench one')}
                                            >
                                                Bench one
                                            </MenuItem>
                                            <MenuItem
                                                data-testid="menu-cascade-bench-two"
                                                onSelect={() => setMovedTo('bench two')}
                                            >
                                                Bench two
                                            </MenuItem>
                                            <MenuSeparator />
                                            <MenuSub>
                                                <MenuSubTrigger data-testid="menu-cascade-store">
                                                    Back of the shop
                                                </MenuSubTrigger>
                                                <MenuSubContent
                                                    className="min-w-44"
                                                    data-testid={CASCADE_DEEP}
                                                >
                                                    <MenuItem
                                                        data-testid="menu-cascade-rack"
                                                        onSelect={() =>
                                                            setMovedTo('the wheel rack')
                                                        }
                                                    >
                                                        Wheel rack
                                                    </MenuItem>
                                                    <MenuItem
                                                        onSelect={() =>
                                                            setMovedTo('the frame rack')
                                                        }
                                                    >
                                                        Frame rack
                                                    </MenuItem>
                                                </MenuSubContent>
                                            </MenuSub>
                                        </MenuSubContent>
                                    </MenuSub>
                                </MenuContent>
                            </MenuRoot>
                            <p className="text-muted-foreground text-sm">
                                Moved to: <b className="text-foreground">{movedTo}</b>
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Tickable rows"
                        note="`MenuCheckboxItem` takes a `value` that is `true`, `false` or
                      `'indeterminate'` — the third draws the tick and reports itself as mixed.
                      Choosing a row closes the menu like any row does, so these three prevent
                      the select, which keeps the menu open and lets several be ticked in one
                      pass."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <MenuRoot modal={false}>
                                <MenuTrigger asChild>
                                    <Button variant="outline" data-testid="menu-tickable">
                                        Columns
                                    </Button>
                                </MenuTrigger>
                                <MenuContent
                                    align="start"
                                    className="min-w-48"
                                    data-testid="menu-tickable-panel"
                                >
                                    <MenuGroup>
                                        <MenuLabel className={menuLabelClass}>Show</MenuLabel>
                                        <MenuCheckboxItem
                                            value={showParts}
                                            onValueChange={setShowParts}
                                            data-testid="menu-tickable-parts"
                                            onSelect={keepOpen}
                                        >
                                            Parts
                                        </MenuCheckboxItem>
                                        <MenuCheckboxItem
                                            value={showLabour}
                                            onValueChange={setShowLabour}
                                            onSelect={keepOpen}
                                        >
                                            Labour
                                        </MenuCheckboxItem>
                                        <MenuCheckboxItem
                                            value={showNotes}
                                            onValueChange={setShowNotes}
                                            data-testid="menu-tickable-notes"
                                            onSelect={keepOpen}
                                        >
                                            Notes
                                        </MenuCheckboxItem>
                                    </MenuGroup>
                                </MenuContent>
                            </MenuRoot>
                            <p className="text-muted-foreground text-sm">
                                Shown: <b className="text-foreground">{shownColumns}</b>
                            </p>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="A disabled row, and driven from outside"
                    note="A disabled row fades and chooses nothing. The second menu's root takes
                      `open` and `onOpenChange`, and the button beside it toggles the same state."
                >
                    <div className="flex flex-wrap items-center gap-4">
                        <MenuRoot>
                            <MenuTrigger asChild>
                                <Button variant="outline">With a disabled row</Button>
                            </MenuTrigger>
                            <MenuContent>
                                <MenuItem>Available</MenuItem>
                                <MenuItem disabled>Not available</MenuItem>
                            </MenuContent>
                        </MenuRoot>
                        <MenuRoot open={controlled} onOpenChange={setControlled} modal={false}>
                            <MenuTrigger asChild>
                                <Button variant="outline">Controlled</Button>
                            </MenuTrigger>
                            <MenuContent>
                                <MenuItem>One</MenuItem>
                                <MenuItem>Two</MenuItem>
                            </MenuContent>
                        </MenuRoot>
                        <Button variant="ghost" onClick={() => setControlled(!controlled)}>
                            {controlled ? 'Close it' : 'Open it'}
                        </Button>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Beside a form's actions"
                    note="A menu button sits among the form's own buttons without submitting it: the
                      trigger is a plain button, and choosing a row only reports what was chosen."
                >
                    <form
                        className="flex flex-wrap items-center gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <Button type="submit">Save</Button>
                        <MenuRoot>
                            <MenuTrigger asChild>
                                <Button type="button" variant="outline">
                                    More
                                </Button>
                            </MenuTrigger>
                            <MenuContent align="start">
                                <MenuItem onSelect={() => setSaved('Saved as a draft')}>
                                    Save as a draft
                                </MenuItem>
                                <MenuItem onSelect={() => setSaved('Discarded')}>
                                    Discard changes
                                </MenuItem>
                            </MenuContent>
                        </MenuRoot>
                        <p className="text-muted-foreground text-xs">Last action: {saved}</p>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { MenuRoot, MenuTrigger, MenuContent, MenuItem, MenuSub,
         MenuSubTrigger, MenuSubContent, MenuCheckboxItem } from '@noix-dev/brix-react';

<MenuRoot>
  <MenuTrigger asChild><button type="button">Actions</button></MenuTrigger>
  <MenuContent>
    <MenuItem onSelect={rename}>Rename</MenuItem>
    <MenuCheckboxItem value={pinned} onValueChange={setPinned}>Pinned</MenuCheckboxItem>
    <MenuSub>
      <MenuSubTrigger>Move to</MenuSubTrigger>
      <MenuSubContent>
        <MenuItem onSelect={() => move('first')}>First</MenuItem>
      </MenuSubContent>
    </MenuSub>
  </MenuContent>
</MenuRoot>

The parts compose in that order. MenuRadioItem goes inside a MenuRadioGroup, a MenuSub
nests inside a MenuSubContent for a further level, and \`menuItemHintClass\` styles a row's
quiet hint. All of it is on the root barrel.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
