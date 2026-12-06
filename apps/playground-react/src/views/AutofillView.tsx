import { useRef, useState } from 'react';
import { AutoFillDialog, Button, FormField, Input } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, byTestId, goes, need } from '../../../playground/src/lib/mediaDrive';

/**
 * The dialog knows nothing about where its entries come from or what becomes of them, so this
 * page stands in for the application: it owns the entries, the labels already taken, the save
 * that runs after a confirm, and the failure that a refusal reports. The workshop vocabulary
 * (services, spare parts) belongs to the page; the dialog is given plain `{ value, label }`.
 */
const SERVICES = [
    { value: 's-1', label: 'Brake bleed' },
    { value: 's-2', label: 'Wheel truing' },
    { value: 's-3', label: 'Chain replacement' },
    { value: 's-4', label: 'Gear indexing' },
    { value: 's-5', label: 'Full inspection' },
    { value: 's-6', label: 'Tyre and tube' },
];

const PARTS = [
    { value: 'p-1', label: 'Brake pads' },
    { value: 'p-2', label: 'Inner tube 28"' },
    { value: 'p-3', label: 'Chain, 11-speed' },
    { value: 'p-4', label: 'Bar tape' },
    { value: 'p-5', label: 'Cassette 11-34' },
];

const LABELS = {
    cancelLabel: 'Cancel',
    confirmLabel: (count: number) => `Add ${count} to the bill`,
    alreadyLabel: 'already on the bill',
    emptyLabel: 'Nothing on the shelf matches.',
};

const REFUSAL = 'Not added, the shelf is empty: Cassette 11-34';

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

/**
 * Both dialogs are absent until opened and the engine portals them to the body, so without a
 * declared state the walk measures a page with no dialog on it. The multiple shape is declared
 * with its refusal showing, which is the one text the single shape does not have. The page keeps
 * its flags in component state, so each state does what a person does: a click on the opener,
 * then a wait for the search field; and a click on the dialog's own way out to close it.
 */
const openStates: OpenState[] = [
    {
        name: 'the single dialog',
        open: async () => {
            buttonNamed('Pick a service').click();
            await appears('autofill-search', 'a click on "Pick a service"');
        },
        close: async () => {
            if (byTestId('autofill-search') === null) return;
            need('dialog-close').click();
            await goes('autofill-search', 'a click on the close button');
        },
    },
    {
        name: 'the multiple dialog with a refusal',
        open: async () => {
            buttonNamed('Open with a refusal').click();
            await appears('autofill-search', 'a click on "Open with a refusal"');
        },
        close: async () => {
            if (byTestId('autofill-search') === null) return;
            need('autofill-cancel').click();
            await goes('autofill-search', 'a click on "Cancel"');
        },
    },
];

export function AutofillView() {
    const [singleOpen, setSingleOpen] = useState(false);
    const [multipleOpen, setMultipleOpen] = useState(false);
    const [picked, setPicked] = useState('Nothing picked yet.');
    const [service, setService] = useState('');
    const [bill, setBill] = useState<string[]>(['Chain, 11-speed']);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const dialog = useRef<{ setTicked: (labels: string[]) => void }>(null);

    function pick(label: string): void {
        setPicked(`Picked: ${label}`);
        setService(label);
    }

    /** Stands in for the save: the caller closes the dialog, or keeps it open with a refusal. */
    function confirm(labels: string[]): void {
        setBusy(true);
        setError(null);
        setTimeout(() => {
            setBusy(false);
            const refused = labels.filter((label) => label.startsWith('Cassette'));
            const taken = labels.filter((label) => !refused.includes(label));
            setBill((current) => [...current, ...taken]);
            if (refused.length > 0) {
                setError(`Not added, the shelf is empty: ${refused.join(', ')}`);
                dialog.current?.setTicked(refused);
                return;
            }
            setMultipleOpen(false);
        }, 600);
    }

    function openMultiple(): void {
        setError(null);
        setMultipleOpen(true);
    }

    function openRefused(): void {
        setMultipleOpen(true);
        setError(REFUSAL);
    }

    return (
        <FamilyPage
            family="autofill"
            crumb="Application · Autofill"
            title="Autofill"
            openStates={openStates}
            lead="A searchable list of entries in a dialog. One pick hands back the clicked label and
              asks to close; several hands back the ticked labels on confirm and leaves the
              closing to the caller, so a refusal can keep it open with the rest still ticked.
              Every string enters by prop, so two pickers on one screen can word themselves
              differently."
            variants={
                <>
                    <DemoBlock
                        title="One pick"
                        note="A click takes the label and closes. A label that is already taken is shown
                      but cannot be picked; the comparison trims and ignores case."
                    >
                        <div className="flex flex-wrap items-center gap-3">
                            <Button variant="outline" onClick={() => setSingleOpen(true)}>
                                Pick a service
                            </Button>
                            <span className="text-muted-foreground text-sm">{picked}</span>
                        </div>
                        <AutoFillDialog
                            open={singleOpen}
                            onOpenChange={setSingleOpen}
                            title="Pick a service"
                            hint="One service per job. Click to take it."
                            entries={SERVICES}
                            disabledLabels={['  full INSPECTION ']}
                            searchPlaceholder="Search services …"
                            cancelLabel="Cancel"
                            confirmLabel={(count) => `Take ${count}`}
                            alreadyLabel="booked"
                            emptyLabel="No service matches."
                            onPick={pick}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Several, with a limit"
                        note="Ticks stay until confirm. At the limit the unticked entries lock and the
                      ticked ones stay reachable, so one can be swapped. Confirm waits for the
                      caller: this page saves for a moment, then closes, or keeps the dialog open
                      with a refusal and only the failed entry ticked again (the cassette)."
                    >
                        <div className="flex flex-wrap items-center gap-3">
                            <Button variant="outline" onClick={openMultiple}>
                                Add parts from the shelf
                            </Button>
                            <span className="text-muted-foreground text-sm">
                                On the bill: {bill.join(', ')}
                            </span>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Empty and refused"
                    note="The first button opens the populated shelf; type a search that matches nothing to
                      draw the empty line. The second opens it with a refusal showing."
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <Button variant="outline" onClick={openMultiple}>
                            Open the shelf
                        </Button>
                        <Button variant="outline" onClick={openRefused}>
                            Open with a refusal
                        </Button>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Inside a job form"
                    note="The dialog's buttons never submit a surrounding form. The service field is
                      filled from the single picker, the bill from the multiple one. Open the shelf
                      from here and confirm to see the saving state: the stand-in save runs for 600 ms, during
                      which both buttons lock and the dialog will not close, so a failure report
                      cannot be swallowed."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <FormField label="Service">
                            {({ id, describedBy }) => (
                                <div className="flex gap-2">
                                    <Input
                                        id={id}
                                        aria-describedby={describedBy}
                                        value={service}
                                        onValueChange={setService}
                                        className="flex-1"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setSingleOpen(true)}
                                    >
                                        From the list
                                    </Button>
                                </div>
                            )}
                        </FormField>
                        <FormField label="Parts on the bill">
                            {({ id, describedBy }) => (
                                <div className="flex gap-2">
                                    <Input
                                        id={id}
                                        aria-describedby={describedBy}
                                        value={bill.join(', ')}
                                        readOnly
                                        className="flex-1"
                                    />
                                    <Button type="button" variant="outline" onClick={openMultiple}>
                                        From the shelf
                                    </Button>
                                </div>
                            )}
                        </FormField>
                    </form>
                    <AutoFillDialog
                        ref={dialog}
                        open={multipleOpen}
                        onOpenChange={setMultipleOpen}
                        multiple
                        title="Add parts from the shelf"
                        hint="Several can be ticked, three at most."
                        entries={PARTS}
                        disabledLabels={bill}
                        limitLeft={3}
                        busy={busy}
                        error={error}
                        searchPlaceholder="Search the shelf …"
                        {...LABELS}
                        onConfirm={confirm}
                    />
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<AutoFillDialog open={open} onOpenChange={setOpen} multiple title="…"
  entries={[{ value, label }]} disabledLabels={alreadyTaken} limitLeft={3}
  busy={saving} error={refusal} searchPlaceholder="…" cancelLabel="…"
  confirmLabel={(n) => …} alreadyLabel="…" emptyLabel="…"
  onConfirm={(labels) => save(labels)} />`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
