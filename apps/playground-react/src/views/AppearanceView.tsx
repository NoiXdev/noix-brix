import { useRef, useState, useSyncExternalStore } from 'react';
import {
    AppearancePicker,
    Badge,
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Input,
} from '@noix-dev/brix-react';
import { subscribeAppearance, type TableDensity, type ThemePreference } from '@noix-dev/brix-core';
import type { AppearanceChange } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

const themes = ['kingfisher', 'graphite', 'noix', 'klubkern'];

/** The segment's two sample widths: a user menu's room and a navigation column's footer. */
const SEGMENT_WIDTHS = [
    { box: 'w-57', label: '228px', heading: true },
    { box: 'w-50', label: '200px', heading: false },
];

/**
 * What is actually written on the document root, read back live. It is here because the
 * picker's own state is derived from these four, and seeing both at once is how you tell a
 * picker that is lying from a density rule that is not firing.
 *
 * Read as one string, which is the snapshot `useSyncExternalStore` can trust, and taken apart
 * where it is drawn.
 */
function readApplied(): string {
    const root = document.documentElement;

    return [
        root.dataset.brixTheme ?? '(none)',
        root.classList.contains('dark') ? 'dark' : 'light',
        root.dataset.brixTableDensity ?? 'normal',
        root.dataset.brixPageDensity ?? 'normal',
    ].join(' ');
}

/**
 * What the page hands the contrast instrument on top of the resting page: the popover's panel,
 * which exists only while the picker is open and draws `--muted-foreground` on `--popover`.
 * The picker owns its open flag and exposes none, so this presses its trigger the way a person
 * does. The panel is not portaled (CLAUDE.md, invariant 10), so it lands inside the page and
 * the walk reads it where it stands.
 *
 * Both lookups throw, naming what they looked for, because a state that quietly does nothing is
 * measured as a clean surface under its own name.
 */
const MEASURED = 'appearance-measured';

function trigger(): HTMLElement {
    const el = document.querySelector<HTMLElement>(
        `#${MEASURED} [data-testid="appearance-trigger"]`,
    );
    if (el === null) {
        throw new Error(`no appearance trigger inside #${MEASURED} on the page`);
    }
    return el;
}

const panel = (): Element | null =>
    document.querySelector(`#${MEASURED} [data-testid="appearance-panel"]`);

/** React renders a native press on its own tick; the wait is a timer, never a frame poll. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));

const openStates: OpenState[] = [
    {
        name: 'the popover open',
        open: async () => {
            const button = trigger();
            if (panel() === null) {
                button.click();
            }
            await settle();
            if (panel() === null) {
                throw new Error(
                    `no appearance panel inside #${MEASURED} after pressing the trigger`,
                );
            }
        },
        close: async () => {
            if (panel() !== null) {
                trigger().click();
            }
            await settle();
        },
    },
];

export function AppearanceView() {
    const [theme, mode, tableDensity, pageDensity] = useSyncExternalStore(
        subscribeAppearance,
        readApplied,
        readApplied,
    ).split(' ');

    // "Owned by the application": a controlled picker whose two values live here and are
    // applied nowhere, so the document does not move; and an uncontrolled one whose `persist`
    // stands for a workshop server that turns down every second save after a short wait.
    const [ownedMode, setOwnedMode] = useState<ThemePreference>('light');
    const [ownedDensity, setOwnedDensity] = useState<TableDensity>('normal');
    const saves = useRef(0);
    const [saveMessage, setSaveMessage] = useState('');

    function saveToWorkshop(change: AppearanceChange): Promise<void> {
        saves.current += 1;
        const refused = saves.current % 2 === 0;
        setSaveMessage(`Saving ${change.group} as ${change.value}…`);
        return new Promise((resolve, reject) =>
            setTimeout(() => {
                if (refused) {
                    reject(new Error('The workshop server is not answering.'));
                } else {
                    setSaveMessage(`Saved ${change.group} as ${change.value}.`);
                    resolve();
                }
            }, 400),
        );
    }

    function onPersistError(error: unknown, change: AppearanceChange): void {
        const reason = error instanceof Error ? error.message : String(error);
        setSaveMessage(`Not saved: ${reason} ${change.group} is back to ${change.previous}.`);
    }

    return (
        <FamilyPage
            family="appearance-picker"
            crumb="Appearance · Appearance picker"
            title="Appearance picker"
            openStates={openStates}
            lead="One component, three layouts, and no model needed: a pick is applied to the document
              root and written to storage on the spot. All three are mounted below, and so is the one in
              the header — change any of them and watch the other two follow."
            variants={
                <>
                    <DemoBlock
                        title='layout="popover"'
                        note="The application-chrome shape: one trigger that names the current theme, one panel
                      below it. Escape closes it and gives focus back to the trigger; a press outside
                      closes it too. This is the layout the header uses."
                    >
                        {/* This one carries the page's open state, so the contrast instrument can open
                     its panel and read it. */}
                        <div id={MEASURED}>
                            <AppearancePicker
                                themes={themes}
                                storagePrefix="brix"
                                layout="popover"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title='layout="rows"'
                        note="The settings-page shape: one row per setting with its one-line explanation,
                      hairlines between. The same four groups, the same writers."
                    >
                        <AppearancePicker
                            themes={themes}
                            storagePrefix="brix"
                            layout="rows"
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title='layout="segment"'
                        note="One group alone at its container's full width, for a menu or a navigation
                      column: the mode group and the theme group, at 228px (the room in a user menu)
                      and at 200px (a navigation column's footer). The mode glyphs give way below
                      228px; the theme group stacks below 280px. The first carries its heading."
                    >
                        <div className="flex flex-wrap items-start gap-6">
                            {SEGMENT_WIDTHS.map((width) => (
                                <div key={width.label} className={width.box}>
                                    <p className="text-muted-foreground mb-2 text-xs">
                                        {width.label}
                                    </p>
                                    <div className="grid gap-4">
                                        <AppearancePicker
                                            themes={themes}
                                            storagePrefix="brix"
                                            layout="segment"
                                            groups={['mode']}
                                            heading={width.heading}
                                        />
                                        <AppearancePicker
                                            themes={themes}
                                            storagePrefix="brix"
                                            layout="segment"
                                            groups={['theme']}
                                            heading={width.heading}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="What is applied right now"
                        note="Read from the document root, refreshed through `subscribeAppearance` — including
                      the colour flipping underneath you when the mode is `system` and the operating
                      system changes its scheme."
                    >
                        <dl className="grid gap-3 text-sm sm:grid-cols-4">
                            <div>
                                <dt className="text-muted-foreground text-xs">data-brix-theme</dt>
                                <dd>
                                    <Badge tone="teal">{theme}</Badge>
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">dark class</dt>
                                <dd>
                                    <Badge tone="blue">{mode}</Badge>
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">
                                    data-brix-table-density
                                </dt>
                                <dd>
                                    <Badge tone="orange">{tableDensity}</Badge>
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground text-xs">
                                    data-brix-page-density
                                </dt>
                                <dd>
                                    <Badge tone="purple">{pageDensity}</Badge>
                                </dd>
                            </div>
                        </dl>
                    </DemoBlock>

                    <DemoBlock
                        title="Two pickers, one truth"
                        note="Both of the pickers above and the one in the header are separate components with
                      no shared state. They stay in step because the core package announces every
                      change it applies, rather than because anything here watches the DOM.
                      This one is deliberately NOT inside a `Card`: the popover panel is positioned
                      `absolute` with no portal, and `Card` carries `overflow-hidden`, so a card would
                      cut the panel off a few pixels below the trigger and the control would look
                      dead. Inside a card, pass `overflow-visible` on the card or use the `rows`
                      layout."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <p className="text-sm font-medium">A single offered theme</p>
                            <p className="text-muted-foreground text-sm">
                                An application that ships one theme still gets the mode and both
                                density axes. A blank or repeated name is dropped rather than
                                rendered as an option that does nothing.
                            </p>
                            <AppearancePicker
                                themes={['kingfisher', 'kingfisher', '  ']}
                                storagePrefix="brix"
                                layout="popover"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="On a settings page, beside its neighbours"
                    note="The rows layout is the one that belongs on a settings page, among the other
                      settings and the buttons that save them."
                >
                    <div className="grid max-w-2xl gap-3">
                        <FormField label="Workshop name">
                            {({ id }) => <Input id={id} defaultValue="The Back Wheel" />}
                        </FormField>
                        <AppearancePicker themes={themes} storagePrefix="brix" layout="rows" />
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" defaultChecked />
                            Show the workshop on the home page
                        </label>
                        <div className="flex items-center gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Cancel</Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock
                        title="Inside a card, the way round that works"
                        note="The same popover in a `Card`, which is `overflow-hidden`. The card passes
                      `overflow-visible`, and because both classes are in the same tailwind-merge
                      group the consumer's one wins — open it and the panel is whole."
                    >
                        <Card className="max-w-2xl overflow-visible">
                            <CardHeader>
                                <CardTitle>A picker that escapes its card</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {/* Default `align="start"`: this trigger sits at the LEFT of its card,
                             so the panel belongs to its right. `align="end"` is for a trigger at
                             the right-hand end of a header, as in the chrome above. */}
                                <AppearancePicker
                                    themes={themes}
                                    storagePrefix="brix"
                                    layout="popover"
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Owned by the application"
                        note="A controlled picker shows the values it is handed and only emits a pick: its
                      models live in this page, which applies nothing, so the document stays as it
                      is. The second picker applies a pick at once and then saves it with
                      `persist`; the stand-in server turns down every second save, and the picker
                      puts the previous value back. Below them, a disabled picker whose reason is its
                      first row, the same picker as a popover, whose panel opens on the reason, and
                      one that draws the mode group only."
                    >
                        <div className="grid max-w-2xl gap-4">
                            <AppearancePicker
                                themes={themes}
                                storagePrefix="brix"
                                layout="rows"
                                groups={['mode', 'tableDensity']}
                                mode={ownedMode}
                                onModeChange={setOwnedMode}
                                tableDensity={ownedDensity}
                                onTableDensityChange={setOwnedDensity}
                            />
                            <p className="text-muted-foreground text-sm">
                                The page holds mode {ownedMode} and table density {ownedDensity}.
                            </p>
                            <AppearancePicker
                                themes={themes}
                                storagePrefix="brix"
                                layout="rows"
                                groups={['mode']}
                                persist={saveToWorkshop}
                                onPersistError={onPersistError}
                            />
                            <p className="text-muted-foreground text-sm" role="status">
                                {saveMessage}
                            </p>
                            <AppearancePicker
                                themes={themes}
                                storagePrefix="brix"
                                layout="rows"
                                disabled
                                disabledReason="Set by the workshop manager"
                            />
                            <AppearancePicker
                                data-demo="disabled-popover"
                                themes={themes}
                                storagePrefix="brix"
                                layout="popover"
                                disabled
                                disabledReason="The workshop sets the appearance on this shared screen."
                            />
                            <AppearancePicker
                                themes={themes}
                                storagePrefix="brix"
                                layout="popover"
                                groups={['mode']}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="In a scrolling rail"
                        note="A popover inside a box that scrolls clips its panel. With `portal` the panel is
                      drawn through the popover shell, teleported to the body and placed beside its
                      trigger, so the rail cannot cut it off."
                    >
                        <div className="h-40 w-64 overflow-y-auto rounded-lg border p-3">
                            <p className="text-muted-foreground mb-3 text-sm">
                                Jobs on the bench: a wheel truing, two chain swaps and a brake
                                bleed.
                            </p>
                            <AppearancePicker
                                themes={themes}
                                storagePrefix="brix"
                                layout="popover"
                                portal
                            />
                            <p className="text-muted-foreground mt-3 text-sm">
                                Parts on the shelf: inner tubes, brake pads, cassette tools and
                                spokes.
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A display name per theme"
                        note="`themeLabels` names a theme by what it should read as. The stored value
                      stays the attribute's, here `noix`, which could not spell the name drawn."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <AppearancePicker
                                themes={themes}
                                themeLabels={{ noix: 'Nuts & bolts' }}
                                storagePrefix="brix"
                                layout="popover"
                            />
                        </div>
                    </DemoBlock>
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`<AppearancePicker themes={['kingfisher', 'graphite']} storagePrefix="brix" layout="popover" />`}
                        </code>
                    </pre>
                </>
            }
        />
    );
}
