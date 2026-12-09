import { useEffect, useRef, useState } from 'react';
import {
    Card,
    CardContent,
    FormField,
    Input,
    SplitButton,
    type SplitButtonItem,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { repairJobs } from '../../../playground/src/fixtures/workshop';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

const headline = repairJobs[0];

const primary: SplitButtonItem = { value: 'save', label: 'Save' };
// The first two carry a hint and the third none, so the page shows a row with its quiet text
// at rest and a row without any; the first is the one the keyboard lands on when it opens.
const items: SplitButtonItem[] = [
    { value: 'show', label: 'Save and view', hint: 'Job page' },
    { value: 'edit', label: 'Save and keep editing', hint: 'Stay here' },
    { value: 'new', label: 'Save and add another' },
];
const longItems: SplitButtonItem[] = [
    {
        value: 'archive',
        label: 'Save, archive the previous revision and notify the workshop',
        hint: 'Takes a moment',
    },
    { value: 'draft', label: 'Save as a draft' },
];

/**
 * What the page hands the contrast instrument on top of the resting page. The menu draws
 * nothing until it is open, and it is portalled to `document.body`, so without this state the
 * panel (`--popover`, a different ground from the page and in dark a lighter one) would be
 * measured as a page with no menu on it.
 *
 * The state opens the first split button of "Variants" the way a keyboard does: ArrowDown on
 * the arrow. A key rather than a click, because the engine opens on a pointer press and on a
 * key, and a key is the same event in a browser and in jsdom.
 *
 * **The highlight is then put on the first row by pointer, and insisted on.** The key open
 * focuses that row, but in a pane `document.hasFocus()` is false, so the focus raises no event
 * and `data-highlighted` never appears. `pointerHighlight` sets it by pointer, which needs no
 * focus, and throws if the attribute is still absent.
 *
 * Both lookups happen when the state is **driven**, not when it is declared. A lookup throws,
 * naming what it looked for, when the menu is not on the page after the open: a state that
 * quietly does nothing is measured as a clean surface under its own name, and the walk prints a
 * throw as "Not measured".
 */
const MEASURED = 'split-measured';
const surfaceId = `${MEASURED}-item-show`;

const trigger = (): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${MEASURED}-menu"]`);
const surface = (): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${surfaceId}"]`);

/** The engine mounts its content a tick or two after the key; wait for it, briefly. */
async function until(present: boolean): Promise<void> {
    for (let tries = 0; tries < 30 && (surface() !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const openStates: OpenState[] = [
    {
        name: 'the menu open, the first row highlighted',
        open: async () => {
            const arrow = trigger();
            if (arrow === null) {
                throw new Error(`no trigger with data-testid "${MEASURED}-menu" on the page`);
            }
            arrow.focus({ preventScroll: true });
            arrow.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
            await until(true);
            const row = surface();
            if (row === null) {
                throw new Error(
                    `no menu row with data-testid "${surfaceId}" on the page after open`,
                );
            }
            await pointerHighlight(row, 'data-highlighted', `the menu row "${surfaceId}"`);
        },
        close: async () => {
            const row = surface();
            if (row === null) {
                return;
            }
            row.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await until(false);
        },
    },
];

const closing: SplitButtonItem = { value: 'close', label: 'Save and close' };

/** The busy demo: the main part runs a pretend request for two seconds after a press. */
function BusySplitButton() {
    const [busy, setBusy] = useState(false);
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);
    return (
        <SplitButton
            primary={closing}
            items={items}
            testid="split-busy"
            loading={busy}
            onSelect={() => {
                setBusy(true);
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => setBusy(false), 2000);
            }}
        />
    );
}

export function SplitButtonView() {
    const [chosen, setChosen] = useState('nothing yet');
    const [note, setNote] = useState(headline?.note ?? '');

    return (
        <FamilyPage
            family="split-button"
            crumb="Structure & overlays · Split button"
            title="Split button"
            openStates={openStates}
            lead="A filled primary button with an arrow joined to it. The main part does the usual
              thing; the arrow opens a menu of the alternatives. It only reports what was chosen,
              and what each choice does is yours. From the keyboard the arrow opens the menu with
              the first row focused, the up and down keys stop at the ends, Enter chooses and
              Escape closes it and returns to the arrow."
            variants={
                <DemoBlock
                    title="The main part, the arrow and the menu"
                    note="Open the menu with a press, or focus the arrow and press the down key. The panel
                      is `--popover`, a row carries a quiet hint at its right, and the row under
                      focus takes a wash and an inset ring. The last thing chosen is shown below."
                >
                    <div className="flex flex-wrap items-center gap-4">
                        <SplitButton
                            primary={primary}
                            items={items}
                            testid={MEASURED}
                            onSelect={setChosen}
                        />
                        <p className="text-muted-foreground text-sm">
                            Chosen: <b className="text-foreground">{chosen}</b>
                        </p>
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="Disabled, no alternatives, and its own arrow"
                        note="Disabled fades both parts to half and neither opens anything. With no items it is
                      one plain button with both corners rounded. The third replaces the chevron
                      through the `triggerIcon` prop."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            <SplitButton
                                primary={primary}
                                items={items}
                                testid="split-off"
                                disabled
                            />
                            <SplitButton primary={primary} items={[]} testid="split-plain" />
                            <SplitButton
                                primary={primary}
                                items={items}
                                testid="split-own"
                                triggerIcon={<span aria-hidden="true">+</span>}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Busy"
                        note="`loading` busies the main part as a busy `Button`: a leading spinner, presses
                      ignored, focus and full strength kept. The arrow fades and opens nothing,
                      because its menu would offer the same request again. Press the main part: it
                      is busy for two seconds."
                    >
                        <BusySplitButton />
                    </DemoBlock>

                    <DemoBlock
                        title="A long entry, and inside a card that clips"
                        note="A long label does not wrap: the panel grows to hold it. A card clips what
                      overflows it, and the menu is not clipped, because it is drawn on the page and
                      not inside the card. The button sits at the card's right edge, so the panel
                      opens leftwards from the arrow."
                    >
                        <div className="flex flex-wrap items-start gap-4">
                            <SplitButton primary={primary} items={longItems} testid="split-long" />
                            <Card className="w-72">
                                <CardContent className="flex justify-end">
                                    <SplitButton
                                        primary={primary}
                                        items={items}
                                        testid="split-card"
                                    />
                                </CardContent>
                            </Card>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="As a form's submit"
                    note="The usual job: one save that can also say where to go next. The fields and the
                      button sit on the page."
                >
                    <form
                        className="grid max-w-md gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <FormField label="Pick-up note">
                            {({ id }) => <Input id={id} value={note} onValueChange={setNote} />}
                        </FormField>
                        <div>
                            <SplitButton
                                primary={primary}
                                items={items}
                                testid="split-form"
                                onSelect={setChosen}
                            />
                        </div>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<SplitButton
  primary={{ value: 'save', label: 'Save' }}
  items={[{ value: 'show', label: 'Save and view', hint: 'Job page' }]}
  testid="save"
  onSelect={onSelect}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
