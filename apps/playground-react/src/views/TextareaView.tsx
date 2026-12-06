import { useEffect, useRef, useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Label,
    LimitedTextarea,
    Textarea,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const LIMIT = 80;

// The same arrangement as the Vue page, with the family that is not ported yet as plain markup
// carrying the Vue family's class strings: `Checkbox`, which swaps in when it lands.
const CHECKBOX_CLASS =
    'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50';

export function TextareaView() {
    const [plain, setPlain] = useState(
        'The rear derailleur hanger is bent and the cable is frayed at the clamp.',
    );
    const [invalid, setInvalid] = useState('Fix');

    const [resting, setResting] = useState('Chain stretched, replace with the new one.');
    const [reached, setReached] = useState('x'.repeat(LIMIT));
    const [over, setOver] = useState(
        'Front wheel out of true, rear tyre worn through, brake cable frayed, and the saddle rail is cracked.',
    );

    // A field to type into, with a record of everything its counter said aloud.
    const [typed, setTyped] = useState(
        'Type past the limit of eighty characters to see both states.',
    );
    const demo = useRef<HTMLDivElement>(null);
    const [spoken, setSpoken] = useState<string[]>([]);
    useEffect(() => {
        const region = demo.current?.querySelector('[aria-live="polite"]');
        if (!region) return;
        const observer = new MutationObserver(() => {
            const text = region.textContent?.trim();
            if (text) setSpoken((lines) => [...lines, text]);
        });
        observer.observe(region, { childList: true, characterData: true, subtree: true });
        return () => observer.disconnect();
    }, []);

    const [notes, setNotes] = useState('Customer wants the bike back before Friday.');
    const [notify, setNotify] = useState(true);
    const [saved, setSaved] = useState(false);

    return (
        <FamilyPage
            family="textarea"
            crumb="Controls · Textarea"
            title="Textarea"
            lead="A multi-line field, and a limited one that shows how far a text is from its limit
              without ever cutting it. At the limit the field takes a warning wash; over it, the
              same wash with a destructive edge. Both are roles, so they follow the theme and the
              mode on their own."
            variants={
                <>
                    <DemoBlock
                        title="The plain field"
                        note="The same edge, focus ring and invalid tokens as `Input`, in a taller box that
                      grows with its content. Click in to see the ring."
                    >
                        <div className="grid max-w-xl gap-3">
                            <Textarea
                                value={plain}
                                onValueChange={setPlain}
                                aria-label="Job notes"
                            />
                            <Textarea
                                placeholder="What is wrong with it?"
                                aria-label="Empty field"
                            />
                            <Textarea
                                value={invalid}
                                onValueChange={setInvalid}
                                aria-invalid="true"
                                aria-label="Invalid field"
                            />
                            <Textarea value="Disabled" disabled aria-label="Disabled field" />
                            <Textarea value="Read only" readOnly aria-label="Read only field" />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Limited, in each of its three states"
                        note="The limit is 80 characters. The text is never cut: a pasted text stays whole and
                      the field says how far over it is. The count is trimmed, as a server trims."
                    >
                        <div className="grid max-w-xl gap-4">
                            <LimitedTextarea
                                value={resting}
                                onValueChange={setResting}
                                limit={LIMIT}
                                aria-label="Below the limit"
                            />
                            <LimitedTextarea
                                value={reached}
                                onValueChange={setReached}
                                limit={LIMIT}
                                aria-label="At the limit"
                            />
                            <LimitedTextarea
                                value={over}
                                onValueChange={setOver}
                                limit={LIMIT}
                                aria-label="Over the limit"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Type past the limit"
                        note="The counter speaks when a threshold is crossed, not at every keystroke. The log
                      records what its live region announced: once on reaching the limit, once on
                      going over, and nothing while the excess grows."
                    >
                        <div ref={demo} className="grid max-w-xl gap-3">
                            <LimitedTextarea
                                value={typed}
                                onValueChange={setTyped}
                                limit={LIMIT}
                                aria-label="Type here"
                                rows={3}
                            />
                            <div className="text-xs">
                                <span className="text-muted-foreground font-semibold">
                                    Announced so far
                                </span>
                                <ol className="mt-1 grid gap-0.5" data-testid="announce-log">
                                    {spoken.length === 0 ? (
                                        <li className="text-muted-foreground">Nothing yet.</li>
                                    ) : (
                                        spoken.map((line, index) => <li key={index}>{line}</li>)
                                    )}
                                </ol>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Wording overridden"
                        note="The words come from the label contract. A prop still overrides them for one
                      field: `reachedText` and `overText`, which receives the excess."
                    >
                        <div className="max-w-xl">
                            <LimitedTextarea
                                value={'x'.repeat(LIMIT + 7)}
                                limit={LIMIT}
                                reachedText="That is all there is room for."
                                overText={(excess) => `${excess} too many to print on the tag.`}
                                aria-label="Wording overridden"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="With a label, a hint and its neighbours"
                    note="A `FormField` hands the control its `id` and `describedBy`; the limited field
                      adds its counter after any description it is given, so the limit is read on
                      focus."
                >
                    <div className="grid max-w-xl gap-3">
                        <FormField
                            label="Job notes"
                            note={
                                <p className="text-muted-foreground text-xs">
                                    Printed on the tag that hangs off the handlebar.
                                </p>
                            }
                        >
                            {({ id, describedBy }) => (
                                <LimitedTextarea
                                    id={id}
                                    value={notes}
                                    onValueChange={setNotes}
                                    limit={LIMIT}
                                    aria-describedby={describedBy}
                                    rows={3}
                                />
                            )}
                        </FormField>
                        <FormField label="Internal remark" error="A remark is required.">
                            {({ id, describedBy }) => (
                                <Textarea
                                    id={id}
                                    aria-describedby={describedBy}
                                    aria-invalid="true"
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <button
                                id="notify-customer"
                                type="button"
                                role="checkbox"
                                aria-checked={notify}
                                data-state={notify ? 'checked' : 'unchecked'}
                                className={CHECKBOX_CLASS}
                                onClick={() => setNotify(!notify)}
                            >
                                {notify ? (
                                    <svg
                                        className="text-primary-foreground h-3.5 w-3.5"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="3"
                                        aria-hidden="true"
                                        focusable="false"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M5 12l5 5L20 7"
                                        />
                                    </svg>
                                ) : null}
                            </button>
                            <Label htmlFor="notify-customer">
                                Tell the customer when it is done
                            </Label>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button onClick={() => setSaved(true)}>Save</Button>
                            <Button variant="outline" onClick={() => setSaved(false)}>
                                Cancel
                            </Button>
                            {saved ? (
                                <span className="text-muted-foreground text-xs">Saved.</span>
                            ) : null}
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock
                        title="In a card"
                        note="The field is full width, and the counter sits under it."
                    >
                        <Card className="max-w-xl">
                            <CardHeader>
                                <CardTitle>Hand-over note</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <LimitedTextarea
                                    value={notes}
                                    onValueChange={setNotes}
                                    limit={LIMIT}
                                    aria-label="Hand-over note"
                                    rows={3}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<LimitedTextarea value={notes} onValueChange={setNotes} limit={80} />`}</code>
                    </pre>
                </>
            }
        />
    );
}
