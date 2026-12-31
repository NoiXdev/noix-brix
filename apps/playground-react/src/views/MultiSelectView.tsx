import { useState } from 'react';
import { FormField, MultiSelect } from '@noix-dev/brix-react';
import type { MultiSelectOption } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

const mechanics: MultiSelectOption[] = [
    {
        value: 'mara',
        label: 'Mara Linden',
        description: 'Wheels and brakes',
        group: 'Bench',
        avatar: { initials: 'ML' },
    },
    {
        value: 'tomas',
        label: 'Tomás Oyelaran',
        description: 'Suspension, e-bikes',
        group: 'Bench',
        avatar: { initials: 'TO' },
    },
    {
        value: 'pavel',
        label: 'Pavel Idris',
        description: 'Frames and paint',
        group: 'Bench',
        avatar: { initials: 'PI' },
    },
    {
        value: 'hannah',
        label: 'Hannah Voss',
        description: 'Pick-up and quotes',
        group: 'Front desk',
        avatar: { initials: 'HV' },
    },
    {
        value: 'jonas',
        label: 'Jonas Brandt',
        description: 'On holiday until 6 January',
        group: 'Front desk',
        disabled: true,
    },
];
const parts: MultiSelectOption[] = [
    { value: 'bp-204', label: 'Brake pads, disc', hint: 'BP-204' },
    { value: 'rt-160', label: 'Rotor, 160 mm', hint: 'RT-160' },
    { value: 'ch-110', label: 'Chain, 11-speed', hint: 'CH-110' },
    { value: 'cs-132', label: 'Cassette, 11 to 32', hint: 'CS-132' },
    { value: 'it-28', label: 'Inner tube, 28 inch', hint: 'IT-28' },
    { value: 'sp-292', label: 'Spoke, 292 mm', hint: 'SP-292' },
];
const steps: MultiSelectOption[] = [
    { value: 'wash', label: 'Wash' },
    { value: 'strip', label: 'Strip the wheels' },
    { value: 'true', label: 'True the wheels' },
    { value: 'brakes', label: 'Set the brakes' },
    { value: 'gears', label: 'Index the gears' },
    { value: 'ride', label: 'Test ride' },
];

/** A part the shelf no longer stocks keeps its chip, labelled by the page. */
function noLongerStocked(id: string): string {
    return id === 'ch-10' ? 'Chain, 10-speed (no longer stocked)' : id;
}

/**
 * The page's one open state: the list of the first field open, with the pointer on its first
 * row, so the resting rows, the ticked and empty boxes, the group headings, the descriptions and
 * the highlighted row are on the page together. The pointer rather than the keyboard, for the
 * reason `pointerHighlight` gives.
 */
const FIELD = 'multi-select-mechanics';

/** Long enough for React to have committed what the last event set. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 8));

function input(): HTMLInputElement {
    const el = document.getElementById(FIELD) as HTMLInputElement | null;
    if (!el) throw new Error(`no multi-select input with id "${FIELD}" on the page`);
    return el;
}

const openStates: OpenState[] = [
    {
        name: 'the list open, a described row highlighted',
        open: async () => {
            if (input().getAttribute('aria-expanded') !== 'true') input().click();
            await settle();
            const row = document.querySelector<HTMLElement>('[role="listbox"] [role="option"]');
            if (!row) throw new Error('the list of the mechanics field did not open');
            row.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
            await pointerHighlight(row, 'data-active', 'the first option row');
        },
        close: async () => {
            input().dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await settle();
            if (document.querySelector('[role="listbox"][aria-multiselectable="true"]')) {
                throw new Error('the list of the mechanics field did not close');
            }
        },
    },
];

export function MultiSelectView() {
    const [onTheJob, setOnTheJob] = useState<string[]>(['mara', 'hannah', 'pavel']);
    const [atLimit, setAtLimit] = useState<string[]>(['mara', 'hannah', 'pavel']);
    const [ordered, setOrdered] = useState<string[]>(['bp-204', 'ch-110']);
    // What the last search found; the page stands in for the server.
    const [found, setFound] = useState<MultiSelectOption[]>([]);
    const [fitted, setFitted] = useState<string[]>([
        'bp-204',
        'ch-10',
        'rt-160',
        'ch-110',
        'it-28',
        'sp-292',
    ]);
    const [plan, setPlan] = useState<string[]>(['wash', 'true', 'brakes', 'gears', 'ride']);
    const [shut, setShut] = useState<string[]>(['mara']);
    const [readOnly, setReadOnly] = useState<string[]>(['mara', 'pavel']);
    const [crew, setCrew] = useState<string[]>([]);

    return (
        <FamilyPage
            family="multi-select"
            crumb="Controls · Multi select"
            title="Multi select"
            openStates={openStates}
            lead="A search select for several values. The value is a list of ids in the order they were
              chosen, and the chips in the box show that order. A chosen option stays in the list,
              ticked, so it can be unticked there; Backspace in an empty query removes the last
              chip, and every chip has its own remove button in the tab order."
            variants={
                <DemoBlock
                    title="Mechanics on the job"
                    note="Groups, a sentence under each name and an avatar in each chip. The disabled row
                      fades its box and its name and keeps its reason at full strength. Enter ticks
                      the highlighted row and the list stays open."
                >
                    <div className="max-w-md">
                        <FormField id={FIELD} label="Mechanics on the job">
                            {({ attrs }) => (
                                <MultiSelect
                                    {...attrs}
                                    value={onTheJob}
                                    onValueChange={setOnTheJob}
                                    options={mechanics}
                                    listLabel="Chosen mechanics"
                                    placeholder="Search people"
                                />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="At the limit"
                        note="At `max` the picker shuts by itself: the input is read only, its placeholder
                      says so and the reason is drawn under the box and announced. The chips stay
                      removable."
                    >
                        <div className="max-w-md">
                            <FormField label="Mechanics on the job">
                                {({ attrs }) => (
                                    <MultiSelect
                                        {...attrs}
                                        value={atLimit}
                                        onValueChange={setAtLimit}
                                        options={mechanics}
                                        max={3}
                                        listLabel="Chosen mechanics"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A value the options do not hold, and +N more"
                        note="A chosen part the shelf no longer stocks stays, in italic, with the label the
                      page gives it. Past `maxVisible` a toggle chip folds the rest away and opens
                      the box in place."
                    >
                        <div className="max-w-md">
                            <FormField label="Parts fitted">
                                {({ attrs }) => (
                                    <MultiSelect
                                        {...attrs}
                                        value={fitted}
                                        onValueChange={setFitted}
                                        options={parts}
                                        maxVisible={2}
                                        missingLabel={noLongerStocked}
                                        placeholder="Search parts"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="An order of its own"
                        note="The steps run in the order of the chips. Drag a chip, or press Alt with an arrow up
                      or down on its remove button. A bar shows where it lands. A move past the last
                      drawn chip, and a drag, open the fold."
                    >
                        <div className="max-w-md">
                            <FormField label="Service steps">
                                {({ attrs }) => (
                                    <MultiSelect
                                        {...attrs}
                                        reorder
                                        value={plan}
                                        onValueChange={setPlan}
                                        options={steps}
                                        maxVisible={3}
                                        placeholder="Add a step"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Server search"
                        note="The shelf is searched on the server, so the options are only what the current
                      search found. The chosen parts are given beside them, and their chips stay as
                      they are while the search shows others."
                    >
                        <div className="max-w-md">
                            <FormField label="Parts to order">
                                {({ attrs }) => (
                                    <MultiSelect
                                        {...attrs}
                                        value={ordered}
                                        onValueChange={setOrdered}
                                        options={found}
                                        selectedOptions={parts.filter((p) =>
                                            ordered.includes(p.value),
                                        )}
                                        serverFilter
                                        searchOnOpen
                                        placeholder="Search the shelf"
                                        onSearch={(term) =>
                                            setFound(
                                                parts.filter((p) =>
                                                    p.label
                                                        .toLowerCase()
                                                        .includes(term.trim().toLowerCase()),
                                                ),
                                            )
                                        }
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Disabled and read only"
                        note="Disabled fades the whole field and no chip can be removed. Read only keeps the
                      chips at full strength without remove buttons on a dashed edge; the input
                      still takes focus, so the values can be read."
                    >
                        <div className="grid max-w-md gap-4 sm:grid-cols-2">
                            <FormField label="Mechanics" disabled>
                                {({ attrs }) => (
                                    <MultiSelect
                                        {...attrs}
                                        value={shut}
                                        onValueChange={setShut}
                                        options={mechanics}
                                        placeholder="Search people"
                                    />
                                )}
                            </FormField>
                            <FormField label="Mechanics">
                                {({ attrs }) => (
                                    <MultiSelect
                                        {...attrs}
                                        value={readOnly}
                                        onValueChange={setReadOnly}
                                        options={mechanics}
                                        readonly
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Required and invalid"
                    note="Nothing is chosen, so the field shows its error: the box takes the destructive
                      edge at full strength and the input is invalid and described by the error.
                      Choose one and the error goes."
                >
                    <div className="max-w-md">
                        <FormField
                            label="Who works on this job?"
                            required
                            error={crew.length > 0 ? undefined : 'Choose at least one mechanic.'}
                        >
                            {({ attrs }) => (
                                <MultiSelect
                                    {...attrs}
                                    value={crew}
                                    onValueChange={setCrew}
                                    options={mechanics}
                                />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<FormField label="Mechanics on the job">
    {({ attrs }) => (
        <MultiSelect {...attrs} value={chosen} onValueChange={setChosen} options={mechanics} />
    )}
</FormField>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
