import { useState } from 'react';
import { Button, Dropdown } from '@noix-dev/brix-react';
import type { DropdownItem } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, byTestId, need, until } from '../../../playground/src/lib/mediaDrive';

/**
 * Why a row can stay dark with the pointer on it: the library takes a menu row's highlight from
 * a real focus event, which a document without focus does not fire.
 */
const FOCUS_NOTE =
    'the library takes a menu row’s highlight from a real focus event, so a document without focus cannot show it';

/**
 * The surfaces the contrast walk reads once the page has opened them. The panel is drawn only
 * while open and is portalled to `document.body`, so without these states the `--popover`
 * ground (in dark, lighter than the page) would be measured as a page with no menu on it.
 *
 * - the first dropdown with its first row highlighted: wash, inset ring and the hint's switched
 *   ink over the panel, plus a danger row and a disabled one at rest;
 * - a sub-panel over the panel that holds its trigger, with a row of it highlighted;
 * - the heading, radio and tickable dropdown, whose 10px heading is the smallest text here and
 *   whose tick is drawn on the panel and, highlighted, on the wash.
 *
 * Each opens by the keyboard and puts its highlight on by pointer, as `MenuView` does and for
 * the same reason (a focus-driven highlight never appears in a browser pane). Each throws,
 * naming what it looked for, when the surface is absent: the walk prints a throw as "Not
 * measured", which is an answer where a clean page that never opened its menu is not.
 */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));

function key(element: HTMLElement, name: string): void {
    element.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
}

const panels = (): HTMLElement[] => [
    ...document.body.querySelectorAll<HTMLElement>('[role="menu"]'),
];

/** Opens the dropdown inside `host` by the keyboard and waits for `row`, a row of its panel. */
async function openDropdown(host: string, row: string): Promise<HTMLElement> {
    if (panels().length > 0) {
        throw new Error(`a panel was already open before "${host}": a state was left open`);
    }
    const trigger = need(host);
    if (trigger.getAttribute('data-slot') !== 'button') {
        throw new Error(`"${host}" is not the dropdown's trigger button`);
    }
    trigger.focus({ preventScroll: true });
    key(trigger, 'ArrowDown');
    await settle();

    return appears(row, `ArrowDown on the trigger inside "${host}"`);
}

/** Escape on the deepest panel until none is left. */
async function closeDropdowns(): Promise<void> {
    while (panels().length > 0) {
        const before = panels().length;
        key(panels()[before - 1]!, 'Escape');
        await settle();
        if (!(await until(() => panels().length < before))) {
            throw new Error('Escape did not close the deepest open panel');
        }
    }
}

const openStates: OpenState[] = [
    {
        name: 'the dropdown open, the first row highlighted',
        open: async () => {
            await openDropdown('dd-main', 'dd-main-rename');
            await pointerHighlight(
                need('dd-main-rename'),
                'data-highlighted',
                'the first row',
                FOCUS_NOTE,
            );
        },
        close: closeDropdowns,
    },
    {
        name: 'a sub-panel over the dropdown, a row of it highlighted',
        open: async () => {
            await openDropdown('dd-sub', 'dd-sub-keep');
            const panel = panels()[0];
            const trigger = panel?.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
            if (trigger === null || trigger === undefined) {
                throw new Error('no sub-menu row in the open panel');
            }
            trigger.focus({ preventScroll: true });
            key(trigger, 'ArrowRight');
            await settle();
            const row = await appears('dd-sub-one', 'ArrowRight on the sub-menu row');
            if (panel?.contains(row) === true) {
                throw new Error('the sub-panel is inside the panel above it, not over it');
            }
            await pointerHighlight(
                row,
                'data-highlighted',
                'the first row of the sub-panel',
                FOCUS_NOTE,
            );
        },
        close: closeDropdowns,
    },
    {
        name: 'headings, radio rows and tickable rows open',
        open: async () => {
            const row = byTestId('dd-groups-parts');
            if (row !== null) throw new Error('the groups panel was already open');
            await openDropdown('dd-groups', 'dd-groups-parts');
            const ticked = need('dd-groups-parts');
            if (ticked.querySelector('svg') === null) throw new Error('no tick on the ticked row');
            if (document.body.querySelector('[role="group"] [role="menuitemradio"]') === null) {
                throw new Error('no radio row inside a headed group');
            }
            await pointerHighlight(ticked, 'data-highlighted', 'the ticked row', FOCUS_NOTE);
        },
        close: closeDropdowns,
    },
];

export function DropdownView() {
    const [chosen, setChosen] = useState('nothing yet');
    const [sort, setSort] = useState('name');
    const [showParts, setShowParts] = useState(true);
    const [showLabour, setShowLabour] = useState(false);
    const [controlled, setControlled] = useState(false);
    const [saved, setSaved] = useState('none yet');

    const rowItems: DropdownItem[] = [
        {
            kind: 'action',
            label: 'Rename',
            hint: 'F2',
            testid: 'dd-main-rename',
            handler: () => setChosen('Rename'),
        },
        {
            kind: 'action',
            label: 'Duplicate',
            hint: 'Ctrl D',
            handler: () => setChosen('Duplicate'),
        },
        { kind: 'separator' },
        {
            kind: 'action',
            label: 'Archive',
            hint: 'locked by the owner',
            disabled: true,
            handler: () => setChosen('Archive'),
        },
        {
            kind: 'action',
            label: 'Delete',
            danger: true,
            testid: 'dd-main-delete',
            handler: () => setChosen('Delete'),
        },
    ];

    /** The route a link row handed over: this page shows it rather than leaving. */
    const [lastRoute, setLastRoute] = useState('none yet');

    // Three kinds of link beside a command: a page of this application, which `onNavigate`
    // routes, a file to save and another site in a new tab, which are the browser's.
    const linkItems: DropdownItem[] = [
        { kind: 'action', label: 'Mark as ready', handler: () => setChosen('Mark as ready') },
        { kind: 'link', label: 'Open job card', href: '/jobs/w-1042', testid: 'dd-link-open' },
        { kind: 'link', label: 'Download invoice', href: '/invoices/w-1042.pdf', download: true },
        {
            kind: 'link',
            label: 'Parts supplier',
            href: 'https://parts.example.test/w-1042',
            target: '_blank',
            hint: 'new tab',
        },
    ];

    const groupItems: DropdownItem[] = [
        {
            kind: 'heading',
            label: 'Sort by',
            items: [
                {
                    kind: 'radio',
                    value: sort,
                    onSelect: setSort,
                    options: [
                        { value: 'name', label: 'Name' },
                        { value: 'date', label: 'Date' },
                        { value: 'size', label: 'Size', disabled: true },
                    ],
                },
            ],
        },
        { kind: 'separator' },
        {
            kind: 'heading',
            label: 'Show',
            items: [
                {
                    kind: 'check',
                    label: 'Parts',
                    checked: showParts,
                    testid: 'dd-groups-parts',
                    onChange: setShowParts,
                },
                {
                    kind: 'check',
                    label: 'Labour',
                    checked: showLabour,
                    testid: 'dd-groups-labour',
                    onChange: setShowLabour,
                },
            ],
        },
    ];

    const subItems: DropdownItem[] = [
        {
            kind: 'action',
            label: 'Keep where it is',
            testid: 'dd-sub-keep',
            handler: () => setChosen('kept'),
        },
        { kind: 'separator' },
        {
            kind: 'sub',
            label: 'To a bench',
            items: [
                {
                    kind: 'action',
                    label: 'Bench one',
                    testid: 'dd-sub-one',
                    handler: () => setChosen('bench one'),
                },
                { kind: 'action', label: 'Bench two', handler: () => setChosen('bench two') },
                { kind: 'separator' },
                {
                    kind: 'sub',
                    label: 'Back of the shop',
                    items: [
                        {
                            kind: 'action',
                            label: 'Wheel rack',
                            handler: () => setChosen('wheels'),
                        },
                    ],
                },
            ],
        },
        { kind: 'sub', label: 'Not available', disabled: true, items: [{ kind: 'separator' }] },
    ];

    const formItems: DropdownItem[] = [
        { kind: 'action', label: 'Save as a draft', handler: () => setSaved('Saved as a draft') },
        {
            kind: 'action',
            label: 'Discard changes',
            danger: true,
            handler: () => setSaved('Discarded'),
        },
    ];

    const shown =
        [showParts && 'parts', showLabour && 'labour'].filter(Boolean).join(' and ') || 'nothing';

    return (
        <FamilyPage
            family="dropdown"
            crumb="Structure & overlays · Dropdown"
            title="Dropdown"
            openStates={openStates}
            lead="A dropdown menu written as data. Pass an array of items and get a trigger and a
              panel: actions with an optional hint and a destructive form, separators, headings
              that name the rows beneath them, radio rows, tickable rows and nested sub-menus.
              It is drawn from the parts of the Menu family and nothing private, so a menu whose
              rows hold more than text is built from those parts directly instead."
            variants={
                <>
                    <DemoBlock
                        title="Actions, separators and a hint column"
                        note="An action carries a `handler`, an optional `hint` drawn at the right of the
                      row, and `danger` for the destructive ink. A disabled action fades, chooses
                      nothing, and keeps its hint to say why. A separator is a hairline."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <Dropdown
                                data-testid="dd-main"
                                items={rowItems}
                                label="Actions"
                                align="start"
                            />
                            <p className="text-muted-foreground text-sm">
                                Chosen: <b className="text-foreground">{chosen}</b>
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Headings, radio rows and tickable rows"
                        note="A heading wraps the rows it names, so it carries its own `items`. A radio
                      entry holds the chosen `value` and reports the new one through `onSelect`;
                      a check entry reports the flipped value through `onChange` and keeps the
                      panel open, so several can be ticked in a row (`closeOnSelect` closes it
                      instead); a radio choice closes it. Both are controlled: the page passes
                      the new state back in."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <Dropdown
                                data-testid="dd-groups"
                                items={groupItems}
                                label="View"
                                align="start"
                            />
                            <p className="text-muted-foreground text-sm">
                                Sorted by <b className="text-foreground">{sort}</b>, showing{' '}
                                <b className="text-foreground">{shown}</b>
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Link rows"
                        note="A `link` entry is the same menu row over a real anchor. Open job card is
                          a page of this application and is handed to `onNavigate`, which this page
                          shows below instead of routing; Download invoice saves a file and Parts
                          supplier opens another site in a new tab, and both are the browser's. A
                          modified or middle press on any of them is the browser's too: open in a
                          new tab, copy the link."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <Dropdown
                                data-testid="dd-links"
                                items={linkItems}
                                label="Job"
                                align="start"
                                onNavigate={(to, event) => {
                                    event.preventDefault();
                                    setLastRoute(to);
                                }}
                            />
                            <p className="text-muted-foreground text-sm">
                                Last route: <b className="text-foreground">{lastRoute}</b>
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Sub-menus"
                        note="A `sub` entry holds its own `items`, to any depth. ArrowRight opens the
                      panel and moves into it, ArrowLeft closes that one level. A sub-panel takes
                      no alignment: it goes beside its row."
                    >
                        <Dropdown
                            data-testid="dd-sub"
                            items={subItems}
                            label="Move job"
                            align="start"
                        />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Driven from outside, and a trigger of your own"
                    note="With `open` given the dropdown is controlled and says what the user asked
                      for through `onOpenChange`; the button beside it toggles the same state.
                      The `trigger` prop replaces the button's content, and `label` then names
                      the button for assistive technology."
                >
                    <div className="flex flex-wrap items-center gap-4">
                        <Dropdown
                            open={controlled}
                            onOpenChange={setControlled}
                            items={formItems}
                            label="Controlled"
                            align="start"
                        />
                        <Button variant="ghost" onClick={() => setControlled(!controlled)}>
                            {controlled ? 'Close it' : 'Open it'}
                        </Button>
                        <Dropdown
                            items={formItems}
                            label="More actions"
                            align="start"
                            trigger={({ open }) => (open ? '×' : '…')}
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Beside a form's actions"
                    note="The trigger is a plain button, so it sits among the form's own buttons
                      without submitting it."
                >
                    <form
                        className="flex flex-wrap items-center gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <Button type="submit">Save</Button>
                        <Dropdown items={formItems} label="More" align="start" />
                        <p className="text-muted-foreground text-xs">Last action: {saved}</p>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { Dropdown, type DropdownItem } from '@noix-dev/brix-react';

const items: DropdownItem[] = [
  { kind: 'action', label: 'Rename', hint: 'F2', handler: rename },
  { kind: 'separator' },
  { kind: 'heading', label: 'Show', items: [
    { kind: 'check', label: 'Parts', checked: parts, onChange: setParts },
  ] },
  { kind: 'sub', label: 'Move to', items: [
    { kind: 'action', label: 'First', handler: () => move('first') },
  ] },
  { kind: 'action', label: 'Delete', danger: true, testid: 'delete', handler: remove },
];

<Dropdown items={items} label="Actions" />

Labels and hints are text. A row that holds anything else is built from the Menu parts.

A \`className\` or \`data-testid\` lands on the trigger; \`panelClass\` reaches the panel.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
