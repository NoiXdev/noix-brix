import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button, FormField, MorphSelect } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

type Related = { type: string; id: number } | null;
type KeyedRelated = { type: string; id: string } | null;

const types = [
    { value: 'customer', label: 'Customer' },
    { value: 'job', label: 'Repair job' },
];

const records: Record<string, { id: number; label: string }[]> = {
    customer: [
        { id: 11, label: 'Marta Lindqvist' },
        { id: 12, label: 'Dev Patel' },
        { id: 13, label: 'Sam Brooks' },
        { id: 14, label: 'Lena Fischer' },
    ],
    job: [
        { id: 21, label: 'Job 4821: brake service' },
        { id: 22, label: 'Job 4822: wheel true' },
        { id: 23, label: 'Job 4823: full overhaul' },
    ],
};

// A stand-in for a request: the page answers after a short wait, as a server would.
async function search(type: string, q: string): Promise<{ id: number; label: string }[]> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return (records[type] ?? []).filter((r) => r.label.toLowerCase().includes(q.toLowerCase()));
}

// The same records under string keys, as a store that hands out its own keys would.
const keyed: Record<string, { id: string; label: string }[]> = Object.fromEntries(
    Object.entries(records).map(([type, list]) => [
        type,
        list.map((r) => ({ id: `${type === 'customer' ? 'cus' : 'job'}_${r.id}`, label: r.label })),
    ]),
);

async function searchKeyed(type: string, q: string): Promise<{ id: string; label: string }[]> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return (keyed[type] ?? []).filter((r) => r.label.toLowerCase().includes(q.toLowerCase()));
}

const CREATABLE_TYPES = ['customer'];

const describe = (value: Related | KeyedRelated): string =>
    value ? `${value.type} #${value.id}` : 'nothing';

export function MorphSelectView() {
    // Quick-create, for customers only: the page keeps what is created beside the shelf's
    // records, chooses it, and hands the field its label, since the last search did not hold it.
    const [added, setAdded] = useState<{ id: number; label: string }[]>([]);
    const searchWithAdded = async (
        type: string,
        q: string,
    ): Promise<{ id: number; label: string }[]> => {
        const found = await search(type, q);
        const extra =
            type === 'customer'
                ? added.filter((r) => r.label.toLowerCase().includes(q.toLowerCase()))
                : [];
        return [...found, ...extra];
    };
    const [related, setRelated] = useState<Related>(null);
    const [createdOption, setCreatedOption] = useState<{ id: number; label: string }>();
    function addCustomer(created: { type: string; term: string }): void {
        const entry = { id: 100 + added.length, label: created.term };
        setAdded([...added, entry]);
        setCreatedOption(entry);
        setRelated({ type: created.type, id: entry.id });
    }

    const [fresh, setFresh] = useState<Related>(null);
    const [edited, setEdited] = useState<KeyedRelated>({ type: 'customer', id: 'cus_12' });
    const [form, setForm] = useState<Related>(null);
    const [submitted, setSubmitted] = useState(false);
    // Named once, so the field's error and the control's `aria-invalid` cannot drift apart:
    // `aria-invalid` says "this value is wrong", which is the error and nothing else.
    const formError = submitted && !form ? 'Choose what this note is about.' : undefined;

    return (
        <FamilyPage
            family="morph-select"
            crumb="Controls · Morph select"
            title="Morph select"
            lead="One value that can point at different kinds of record: pick a type, then search the
              records of that type. Changing the type clears the entry and loads the new list. Both
              halves are keyboard-operable: the type is a select, the entry is a combobox that
              opens with the down arrow."
            variants={
                <>
                    <DemoBlock
                        title="Starting empty, and starting on a value"
                        note="The first has nothing chosen: pick a type and the list for it loads. The second
                      is an edit form being filled in: it is given the record's label up front, so
                      it reads right before any search has run, and its records are keyed by
                      strings such as cus_12, which come back as they were given."
                    >
                        <div className="grid max-w-xl gap-3">
                            <MorphSelect
                                value={fresh}
                                onValueChange={setFresh}
                                types={types}
                                search={search}
                            />
                            <MorphSelect
                                value={edited}
                                onValueChange={setEdited}
                                types={types}
                                search={searchKeyed}
                                initialOption={{ id: 'cus_12', label: 'Dev Patel' }}
                            />
                            <p className="text-muted-foreground text-xs">
                                Value: {describe(fresh)} · {describe(edited)}
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Add a new customer"
                        note="With creatable, the entry offers a name the list does not hold as a last, dashed
                      row, here for customers only: choose Customer and type a new name. Choosing
                      the row reports the type and the trimmed name; the field adds nothing itself.
                      This page adds the customer and chooses it, handing the field its label."
                    >
                        <div className="grid max-w-xl gap-3">
                            <MorphSelect
                                value={related}
                                onValueChange={setRelated}
                                types={types}
                                search={searchWithAdded}
                                creatable={CREATABLE_TYPES}
                                initialOption={createdOption}
                                onCreate={addCustomer}
                            />
                            <p className="text-muted-foreground text-xs">
                                Value: {describe(related)}
                            </p>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Focus, and your own wording"
                    note="Tab to the type for the ring, press the down arrow to open its list, choose with
                      Enter, then Tab to the entry and press the down arrow again. Both placeholders
                      can be replaced, and so can the glyph on the clear button (the second
                      field), through a `clearIcon` prop."
                >
                    <div className="grid max-w-xl gap-3">
                        <MorphSelect
                            value={fresh}
                            onValueChange={setFresh}
                            types={types}
                            search={search}
                            placeholder="Relates to"
                            entityPlaceholder="Search customers or jobs…"
                            entityLabel="Customer or job"
                        />
                        <MorphSelect
                            value={edited}
                            onValueChange={setEdited}
                            types={types}
                            search={searchKeyed}
                            initialOption={{ id: 'cus_12', label: 'Dev Patel' }}
                            clearIcon={<span aria-hidden="true">✕</span>}
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Among its neighbours"
                    note="The form field's label points at the type, the first of the two controls."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event: FormEvent) => {
                            event.preventDefault();
                            setSubmitted(true);
                        }}
                    >
                        <FormField label="Note relates to" error={formError}>
                            {({ id, describedBy }) => (
                                <MorphSelect
                                    id={id}
                                    value={form}
                                    onValueChange={setForm}
                                    types={types}
                                    search={search}
                                    aria-describedby={describedBy}
                                    aria-invalid={formError ? 'true' : undefined}
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button type="submit">Save</Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setSubmitted(false)}
                            >
                                Cancel
                            </Button>
                        </div>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<MorphSelect
  value={relatedTo}
  onValueChange={setRelatedTo}
  types={[{ value: 'customer', label: 'Customer' }]}
  search={(type, q) => findRecords(type, q)}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
