import { useState } from 'react';
import { FormField, TagInput } from '@noix-dev/brix-react';
import type { SearchSelectOption } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

/** The workshop's rule for a tag: lowercase letters, digits and dashes. */
function validate(tag: string): string | undefined {
    return /^[a-z0-9-]+$/.test(tag) ? undefined : 'Tags take lowercase letters, digits and dashes.';
}
const booked = (tag: string) => tag === 'booked-online';
const bookedReason = () => 'set by the booking form';

const known: SearchSelectOption[] = [
    { value: 'wheel-true', label: 'wheel-true', hint: 'Wheels' },
    { value: 'wheel-build', label: 'wheel-build', hint: 'Wheels' },
    { value: 'tubeless', label: 'tubeless', hint: 'Tyres' },
    { value: 'brake-bleed', label: 'brake-bleed', hint: 'Brakes' },
    { value: 'rush', label: 'rush' },
];

/**
 * The page's one open state: the suggestion panel of the second field, opened by typing and
 * with the pointer on its first row, so the resting row, the hint, the highlighted row and the
 * foot line are on the page together. The pointer rather than the keyboard, for the reason
 * `pointerHighlight` gives.
 */
const FIELD = 'tag-input-suggestions';
/** The field whose Tab commits, so the page's test can find it. */
const TAB_FIELD = 'tag-input-tab';

/** Long enough for React to have committed what the last event set. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 8));

function input(): HTMLInputElement {
    const el = document.getElementById(FIELD) as HTMLInputElement | null;
    if (!el) throw new Error(`no tag input with id "${FIELD}" on the page`);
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

const openStates: OpenState[] = [
    {
        name: 'the suggestions open, a row highlighted',
        open: async () => {
            await typeInto(input(), 'w');
            const row = document.querySelector<HTMLElement>('[role="listbox"] [role="option"]');
            if (!row) throw new Error('the suggestions of the tag field did not open');
            row.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
            await pointerHighlight(row, 'data-active', 'the first suggestion');
        },
        close: async () => {
            input().dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await typeInto(input(), '');
            if (document.querySelector('[role="listbox"]')) {
                throw new Error('the suggestions of the tag field did not close');
            }
        },
    },
];

export function TagInputView() {
    const [jobTags, setJobTags] = useState<string[]>(['booked-online', 'warranty', 'e-bike']);
    const [jobRefusal, setJobRefusal] = useState<string | null>(null);
    const [suggested, setSuggested] = useState<string[]>(['warranty']);
    const [tabbed, setTabbed] = useState<string[]>(['e-bike']);
    const [pasted, setPasted] = useState<string[]>(['warranty']);
    const [pasteRefusal, setPasteRefusal] = useState<string | null>(null);
    const [full, setFull] = useState<string[]>(['warranty', 'tubeless', 'rush']);
    const [shut, setShut] = useState<string[]>(['warranty', 'e-bike']);
    const [readOnly, setReadOnly] = useState<string[]>(['booked-online', 'warranty']);
    const [formTags, setFormTags] = useState<string[]>([]);
    const [formRefusal, setFormRefusal] = useState<string | null>(null);

    return (
        <FamilyPage
            family="tag-input"
            crumb="Controls · Tag input"
            title="Tag input"
            openStates={openStates}
            lead="A field whose value is a list of free-text tags. Enter or a comma commits the trimmed
              text, a paste of several values is split on commas and newlines, and Backspace in an
              empty input removes the last tag that is not locked. A refused tag keeps its text and
              the field reports the message; a duplicate is a hint, not an error."
            variants={
                <>
                    <DemoBlock
                        title="Job tags"
                        note="The first tag is locked: the chip's lock and no remove button, its reason read
                      after it, and Backspace skips it. Type `Rear Brake!` for the refusal, which the
                      page hands to the field's error line, or `warranty` for the duplicate: the
                      chip is marked for a moment and the line under the box says so."
                    >
                        <div className="max-w-md">
                            <FormField
                                label="Job tags"
                                hint="Press Enter or a comma to add a tag."
                                error={jobRefusal ?? undefined}
                            >
                                {({ attrs }) => (
                                    <TagInput
                                        {...attrs}
                                        value={jobTags}
                                        onValueChange={setJobTags}
                                        validate={validate}
                                        isLocked={booked}
                                        lockedReason={bookedReason}
                                        onRefusalChange={setJobRefusal}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Suggestions"
                        note="Typing opens the select's panel with nothing highlighted, so Enter adds the text
                      as typed; the down arrow picks a suggestion on purpose. A tag already there is
                      not offered."
                    >
                        <div className="max-w-md">
                            <FormField id={FIELD} label="Job tags">
                                {({ attrs }) => (
                                    <TagInput
                                        {...attrs}
                                        value={suggested}
                                        onValueChange={setSuggested}
                                        suggestions={known}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Tab adds a tag"
                        note="With `commitOnTab`, Tab adds the text as typed, or the suggestion the arrows picked, and keeps the caret
                      here for the next tag. A Tab that adds nothing, on empty text, a refusal or a
                      duplicate, moves on as usual, so the keyboard is never held."
                    >
                        <div className="max-w-md">
                            <FormField id={TAB_FIELD} label="Parts on the bench">
                                {({ attrs }) => (
                                    <TagInput
                                        {...attrs}
                                        value={tabbed}
                                        onValueChange={setTabbed}
                                        suggestions={known}
                                        validate={validate}
                                        commitOnTab
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Paste and the limit"
                        note="Paste `tubeless, wheel-true` and a line `Rush!` into the first: the two valid
                      parts become chips and the refused one stays. At `max` the second is read only
                      and its placeholder counts the tags; the chips stay removable."
                    >
                        <div className="grid max-w-md gap-4">
                            <FormField label="Job tags" error={pasteRefusal ?? undefined}>
                                {({ attrs }) => (
                                    <TagInput
                                        {...attrs}
                                        value={pasted}
                                        onValueChange={setPasted}
                                        validate={validate}
                                        onRefusalChange={setPasteRefusal}
                                    />
                                )}
                            </FormField>
                            <FormField label="Job tags, three at most">
                                {({ attrs }) => (
                                    <TagInput
                                        {...attrs}
                                        value={full}
                                        onValueChange={setFull}
                                        max={3}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Disabled and read only"
                        note="Disabled fades the whole field and no tag can be removed. Read only keeps the
                      chips at full strength without remove buttons on a dashed edge."
                    >
                        <div className="grid max-w-md gap-4 sm:grid-cols-2">
                            <FormField label="Job tags" disabled>
                                {({ attrs }) => (
                                    <TagInput {...attrs} value={shut} onValueChange={setShut} />
                                )}
                            </FormField>
                            <FormField label="Job tags">
                                {({ attrs }) => (
                                    <TagInput
                                        {...attrs}
                                        value={readOnly}
                                        onValueChange={setReadOnly}
                                        readonly
                                        isLocked={booked}
                                        lockedReason={bookedReason}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Required, with the refusal as the error"
                    note="The field reports a refusal and the page hands it to the form field's error, so
                      the box takes the destructive edge and the input is described by the message.
                      The next keystroke clears it."
                >
                    <div className="max-w-md">
                        <FormField
                            label="Tags for the invoice"
                            required
                            error={formRefusal ?? undefined}
                        >
                            {({ attrs }) => (
                                <TagInput
                                    {...attrs}
                                    value={formTags}
                                    onValueChange={setFormTags}
                                    validate={validate}
                                    onRefusalChange={setFormRefusal}
                                />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<FormField label="Job tags" error={refusal ?? undefined}>
    {({ attrs }) => (
        <TagInput
            {...attrs}
            value={tags}
            onValueChange={setTags}
            validate={validate}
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
