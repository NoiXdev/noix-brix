import { useState } from 'react';
import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import { Card, FormField, RecipientField, RecipientFieldGroup } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

const MARA: Recipient = {
    name: 'Mara Linden',
    address: 'mara.linden@example.test',
    avatar: { initials: 'ML' },
};
const HANNAH: Recipient = {
    name: 'Hannah Voss',
    address: 'hannah.voss@example.test',
    avatar: { initials: 'HV' },
};
const TOMAS: Recipient = {
    name: 'Tomás Oyelaran',
    address: 't.oyelaran@example.test',
    avatar: { initials: 'TO' },
};
const JONAS: Recipient = {
    name: 'Jonas Brecht',
    address: 'jonas.brecht@example.test',
    avatar: { initials: 'JB' },
};
const PAVEL: Recipient = {
    name: 'Pavel Idris',
    address: 'pavel.idris@example.test',
    avatar: { initials: 'PI' },
};
const LONG: Recipient = {
    name: 'Aurelia Konstantinou-Whitfield',
    address: 'aurelia.konstantinou-whitfield@example.test',
    avatar: { initials: 'AK' },
};
const TEAM: Recipient = {
    name: 'Workshop team',
    address: 'team@example.test',
    group: { count: 4 },
};
const RIDERS: Recipient = {
    name: 'Riders club',
    address: 'riders@example.test',
    group: { count: 12 },
};
const CONTACTS: Recipient[] = [MARA, HANNAH, TOMAS, JONAS, PAVEL, LONG, TEAM, RIDERS];

const isKnown = (r: Recipient) =>
    CONTACTS.some((c) => c.address.toLowerCase() === r.address.toLowerCase());
const resolve = (address: string) =>
    CONTACTS.find((c) => c.address.toLowerCase() === address.toLowerCase());
const matching = (term: string): RecipientSuggestion[] => {
    const text = term.trim().toLowerCase();
    // No text asks for no rows, so the rows of the text that was there are dropped.
    if (text === '') return [];
    return CONTACTS.filter((c) => `${c.name} ${c.address}`.toLowerCase().includes(text));
};

const CLIPBOARD =
    'Mara Linden <mara.linden@example.test>, t.oyelaran@example.test; Hannah Voss <hannah.voss@example>, "Brecht, Jonas" <jonas.brecht@example.test>; spokes@example.test';

/** The groups' members, after a short wait, as a directory lookup might take. */
const MEMBERS: Record<string, Recipient[]> = {
    'team@example.test': [MARA, JONAS, PAVEL, { ...HANNAH }],
    'riders@example.test': [LONG, TOMAS],
};
const expandGroup = (group: Recipient) =>
    new Promise<Recipient[]>((done) =>
        setTimeout(() => done(MEMBERS[group.address.toLowerCase()] ?? []), 400),
    );

/** A check that takes a second and a half, as an address lookup might. */
const slowCommit = () => new Promise<void>((done) => setTimeout(done, 1500));

/**
 * The page's one open state: the suggestion list, opened by typing, with the pointer on its first
 * row, so the resting rows, a heading, the highlighted row and the foot line are on the page
 * together. The pointer rather than the keyboard, for the reason `pointerHighlight` gives.
 */
const FIELD = 'recipient-field-suggestions';

/** Long enough for React to have committed what the last event set. */
const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 8));

function input(): HTMLInputElement {
    const el = document.getElementById(FIELD) as HTMLInputElement | null;
    if (!el) throw new Error(`no recipient field with id "${FIELD}" on the page`);
    return el;
}

/** Types through the element's own value setter, so React sees a change. */
async function typeInto(el: HTMLInputElement, text: string): Promise<void> {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!set) throw new Error('the input value setter is missing');
    set.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
}

export function RecipientFieldView() {
    const [atRest, setAtRest] = useState<Recipient[]>([
        MARA,
        TOMAS,
        { address: 'frame.supplier@example.test' },
    ]);
    const [onCard, setOnCard] = useState<Recipient[]>([HANNAH, TEAM]);
    const [many, setMany] = useState<Recipient[]>(CONTACTS);
    const [kinds, setKinds] = useState<Recipient[]>([
        HANNAH,
        { address: 'frame.supplier@example.test' },
        { address: 'jonas.brecht@example' },
        TEAM,
    ]);
    const [kindsRefusal, setKindsRefusal] = useState<string | null>(null);
    const [suggested, setSuggested] = useState<Recipient[]>([MARA]);
    const [shown, setShown] = useState<RecipientSuggestion[]>([]);
    const [loading, setLoading] = useState(false);
    const [pasted, setPasted] = useState<Recipient[]>([]);
    const [pasteRefusal, setPasteRefusal] = useState<string | null>(null);
    const [groupTo, setGroupTo] = useState<Recipient[]>([MARA, TEAM, TOMAS]);
    const [groupCc, setGroupCc] = useState<Recipient[]>([HANNAH]);
    const [groupBcc, setGroupBcc] = useState<Recipient[]>([]);
    const [resting, setResting] = useState<Recipient[]>([MARA]);
    const [shut, setShut] = useState<Recipient[]>([MARA, HANNAH]);
    const [readOnly, setReadOnly] = useState<Recipient[]>([MARA, TEAM]);
    const [full, setFull] = useState<Recipient[]>([MARA, HANNAH, TOMAS]);
    const [slow, setSlow] = useState<Recipient[]>([MARA]);
    const [required, setRequired] = useState<Recipient[]>([]);
    const [typed, setTyped] = useState<Recipient[]>([HANNAH]);
    const [typedRefusal, setTypedRefusal] = useState<string | null>(null);

    const openStates: OpenState[] = [
        {
            name: 'the suggestions open, a row highlighted',
            open: async () => {
                setShown(matching('a'));
                await typeInto(input(), 'a');
                const row = document.querySelector<HTMLElement>(
                    '[data-slot="recipient-field-suggestion"]',
                );
                if (!row) throw new Error('the suggestions of the recipient field did not open');
                row.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
                await pointerHighlight(row, 'data-active', 'the first suggestion');
            },
            close: async () => {
                input().dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
                await typeInto(input(), '');
                if (document.querySelector('[data-slot="recipient-field-panel"]')) {
                    throw new Error('the suggestions of the recipient field did not close');
                }
            },
        },
    ];

    return (
        <FamilyPage
            family="recipient-field"
            crumb="Controls · Recipient field"
            title="Recipient field"
            openStates={openStates}
            lead="A field for a list of recipients: chips that show a display name and keep an
              address. The address is in each chip's name and in a tooltip; a chip is known,
              unknown, invalid or a group; suggestions come from the page while typing, and a
              pasted list becomes one chip per address."
            variants={
                <>
                    <DemoBlock
                        title="At rest, on the page"
                        note="A known contact has its face; the third chip has no name, so it shows the
                      address, and it is not a contact. Point at a chip, or tab to its remove
                      button, for the address."
                    >
                        <div className="max-w-md">
                            <FormField label="To">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={atRest}
                                        onValueChange={setAtRest}
                                        isKnown={isKnown}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="On a card, and many recipients"
                        note="The box grows by one chip height per line; a long name is cut at 16rem and its
                      address stays whole in the name and the tooltip."
                    >
                        <div className="grid max-w-md gap-4">
                            <Card className="p-4">
                                <FormField label="To">
                                    {({ attrs }) => (
                                        <RecipientField
                                            {...attrs}
                                            value={onCard}
                                            onValueChange={setOnCard}
                                            isKnown={isKnown}
                                        />
                                    )}
                                </FormField>
                            </Card>
                            <FormField label="Notify on pick-up">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={many}
                                        onValueChange={setMany}
                                        isKnown={isKnown}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Chip kinds"
                        note="Known, unknown (dashed, the at glyph), invalid (outlined in the destructive
                      ink, the alert glyph, and the field's error) and a group with its count. Type
                      `hannah.voss@example.test` for the duplicate."
                    >
                        <div className="max-w-md">
                            <FormField label="To" error={kindsRefusal ?? undefined}>
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={kinds}
                                        onValueChange={setKinds}
                                        isKnown={isKnown}
                                        onRefusalChange={setKindsRefusal}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Suggestions"
                        note="Typing opens the list with nothing highlighted; people and groups under their
                      own headings. A new valid address with no match is offered as the last row."
                    >
                        <div className="grid max-w-md gap-3">
                            <FormField id={FIELD} label="To">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={suggested}
                                        onValueChange={setSuggested}
                                        suggestions={shown}
                                        loading={loading}
                                        isKnown={isKnown}
                                        placeholder="Add recipients"
                                        onSearch={(term) => setShown(matching(term))}
                                    />
                                )}
                            </FormField>
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={loading}
                                    onChange={(event) => setLoading(event.target.checked)}
                                />{' '}
                                Loading
                            </label>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Pasting a list"
                        note={`Copy this and paste it into the field: ${CLIPBOARD}`}
                    >
                        <div className="max-w-md">
                            <FormField label="To" error={pasteRefusal ?? undefined}>
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={pasted}
                                        onValueChange={setPasted}
                                        isKnown={isKnown}
                                        resolve={resolve}
                                        onRefusalChange={setPasteRefusal}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="To, Cc and Bcc"
                        note="Drag a chip into another field, or press Alt+Arrow Up or Alt+Arrow Down on its
                      remove button. The chevron on the workshop team shows its members, and
                      Replace with members puts them in its place."
                    >
                        <RecipientFieldGroup className="grid max-w-md gap-3">
                            <FormField label="To">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={groupTo}
                                        onValueChange={setGroupTo}
                                        listLabel="To"
                                        isKnown={isKnown}
                                        expandGroup={expandGroup}
                                    />
                                )}
                            </FormField>
                            <FormField label="Cc">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={groupCc}
                                        onValueChange={setGroupCc}
                                        listLabel="Cc"
                                        isKnown={isKnown}
                                        expandGroup={expandGroup}
                                    />
                                )}
                            </FormField>
                            <FormField label="Bcc">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={groupBcc}
                                        onValueChange={setGroupBcc}
                                        listLabel="Bcc"
                                        isKnown={isKnown}
                                        expandGroup={expandGroup}
                                    />
                                )}
                            </FormField>
                        </RecipientFieldGroup>
                    </DemoBlock>
                    <DemoBlock
                        title="States"
                        note="Resting, disabled, read only, at `max`, and waiting for a slow commit: add a
                      recipient to the last field and the spinner stays for a second and a half."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField label="To" hint="Names or addresses, separated by commas.">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={resting}
                                        onValueChange={setResting}
                                    />
                                )}
                            </FormField>
                            <FormField label="To" disabled>
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={shut}
                                        onValueChange={setShut}
                                    />
                                )}
                            </FormField>
                            <FormField label="To">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={readOnly}
                                        onValueChange={setReadOnly}
                                        readonly
                                    />
                                )}
                            </FormField>
                            <FormField label="Notify on pick-up">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={full}
                                        onValueChange={setFull}
                                        max={3}
                                    />
                                )}
                            </FormField>
                            <FormField label="To">
                                {({ attrs }) => (
                                    <RecipientField
                                        {...attrs}
                                        value={slow}
                                        onValueChange={setSlow}
                                        commit={slowCommit}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a form: required, and a refusal as the error"
                    note="The first is required and left empty: the page's own error. In the second,
                      type `pavel.idris@` and Enter: the field reports the refusal and the page hands
                      it to the form field's error, so the box keeps its destructive edge under focus."
                >
                    <div className="grid max-w-md gap-4">
                        <FormField label="To" required error="Add at least one recipient.">
                            {({ attrs }) => (
                                <RecipientField
                                    {...attrs}
                                    value={required}
                                    onValueChange={setRequired}
                                />
                            )}
                        </FormField>
                        <FormField label="To" error={typedRefusal ?? undefined}>
                            {({ attrs }) => (
                                <RecipientField
                                    {...attrs}
                                    value={typed}
                                    onValueChange={setTyped}
                                    onRefusalChange={setTypedRefusal}
                                />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<FormField label="To" error={refusal ?? undefined}>
    {({ attrs }) => (
        <RecipientField
            {...attrs}
            value={recipients}
            onValueChange={setRecipients}
            suggestions={shown}
            isKnown={isKnown}
            onSearch={search}
            onRefusalChange={setRefusal}
        />
    )}
</FormField>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
