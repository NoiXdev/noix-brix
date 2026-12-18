import type { ReactElement } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import {
    AddressField,
    Checkbox,
    ChoiceCards,
    ColourPicker,
    Combobox,
    Dialog,
    DurationField,
    FileUpload,
    IconPicker,
    Input,
    LimitedTextarea,
    MoneyField,
    MorphSelect,
    MultiSelect,
    PinField,
    RadioGroup,
    Rating,
    SearchField,
    SearchSelect,
    SegmentedChoice,
    Select,
    SelectContent,
    SelectField,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Switch,
    SwitchField,
    TagInput,
    RecipientField,
    Textarea,
    TimePicker,
    TimeZoneSelect,
} from '../../index';
import { CodeEditor } from '../code-editor';
import { CommentComposer } from '../comments/composer';
import { DatePicker } from '../date-picker';
import { DateRangePicker } from '../date-range-picker';
import { DateTimePicker } from '../date-time-picker';
import { ImageUpload } from '../image-upload';
import { RichEditor } from '../rich-editor';

installDomShims();

/**
 * `initialFocus="first-field"` over every shipped field family, each the first control of a form
 * in the dialog's body, with a plain field after it. The focus lands on the control a person sees
 * and can reach, never on a native input a family keeps hidden beside or inside it, and a family
 * that draws no field (a picker drawn as a button, an empty address) passes the start on to the
 * field after it. Core's `dialogFocusTarget` holds the rule; this holds it to the families.
 */

const options = [
    { value: 'a', label: 'Bench 1' },
    { value: 'b', label: 'Bench 2' },
];
const AFTER = '[aria-label="After"]';

/** Each family, and the element the focus must land on: a selector, or AFTER for none. */
const families: [string, () => ReactElement, string][] = [
    ['Input', () => <Input aria-label="Customer" />, 'input[aria-label="Customer"]'],
    ['Textarea', () => <Textarea aria-label="Note" />, 'textarea'],
    ['LimitedTextarea', () => <LimitedTextarea limit={80} aria-label="Note" />, 'textarea'],
    ['Checkbox', () => <Checkbox name="paid" aria-label="Paid" />, '[role="checkbox"]'],
    ['Switch', () => <Switch name="paid" aria-label="Paid" />, '[role="switch"]'],
    ['SwitchField', () => <SwitchField label="Paid" />, '[role="switch"]'],
    ['FileUpload', () => <FileUpload />, '[role="button"][tabindex="0"]'],
    [
        'ImageUpload',
        () => <ImageUpload previewUrl={null} recropUrl={null} hasFile={false} />,
        '[role="button"][tabindex="0"]',
    ],
    [
        'Select',
        () => (
            <Select name="bench">
                <SelectTrigger aria-label="Bench">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="a">Bench 1</SelectItem>
                </SelectContent>
            </Select>
        ),
        '[data-slot="select-trigger"]',
    ],
    [
        'SelectField',
        () => <SelectField options={options} name="bench" aria-label="Bench" />,
        '[data-slot="select-trigger"]',
    ],
    [
        'SearchSelect',
        () => <SearchSelect value={null} options={options} name="bench" aria-label="Bench" />,
        '[data-slot="search-select"] > button',
    ],
    [
        'TimeZoneSelect',
        () => <TimeZoneSelect value={null} aria-label="Workshop zone" />,
        '[data-slot="search-select"] > button',
    ],
    [
        'MorphSelect',
        () => (
            <MorphSelect
                value={null}
                types={[{ value: 'job', label: 'Job' }]}
                search={async () => []}
                aria-label="Entry"
            />
        ),
        '[data-slot="select-trigger"]',
    ],
    [
        'Combobox',
        () => <Combobox options={[{ id: 1, label: 'Bench 1' }]} aria-label="Bench" />,
        'input[role="combobox"]',
    ],
    [
        'RadioGroup',
        () => <RadioGroup value="b" options={options} name="bench" groupLabel="Bench" />,
        '[role="radio"][aria-checked="true"]',
    ],
    [
        'ChoiceCards',
        () => <ChoiceCards options={options} name="bench" groupLabel="Bench" />,
        '[role="radio"]',
    ],
    [
        'SegmentedChoice',
        () => <SegmentedChoice value="b" options={options} groupLabel="Bench" />,
        '[role="radio"][aria-checked="true"]',
    ],
    ['Rating', () => <Rating value={0} aria-label="Stars" />, '[role="slider"]'],
    ['PinField', () => <PinField length={4} />, 'input[aria-label="Digit 1 of 4"]'],
    ['DurationField', () => <DurationField aria-label="Labour time" />, 'input'],
    ['MoneyField', () => <MoneyField currency="EUR" aria-label="Price" />, 'input'],
    ['MultiSelect', () => <MultiSelect options={options} aria-label="Mechanics" />, 'input'],
    ['TagInput', () => <TagInput aria-label="Tags" />, 'input'],
    ['RecipientField', () => <RecipientField aria-label="To" />, 'input'],
    ['SearchField', () => <SearchField label="Search parts" />, 'input'],
    ['TimePicker', () => <TimePicker aria-label="Ready at" />, 'input'],
    ['DatePicker', () => <DatePicker aria-label="Due" />, 'input'],
    ['DateRangePicker', () => <DateRangePicker aria-label="Due" />, 'input'],
    ['DateTimePicker', () => <DateTimePicker aria-label="Due" />, 'input'],
    ['RichEditor', () => <RichEditor value="" />, '[contenteditable="true"]'],
    ['CommentComposer', () => <CommentComposer value="" />, '[contenteditable="true"]'],
    // The code editor imports its library inside its effect, so its editable region arrives after
    // the dialog has placed the focus, and the start passes on (the Vue rich editors are late
    // too). Recorded in `docs/residuals.md`.
    ['CodeEditor', () => <CodeEditor value="" />, AFTER],
    ['ColourPicker', () => <ColourPicker />, AFTER],
    ['IconPicker', () => <IconPicker />, AFTER],
    ['AddressField', () => <AddressField value={null} />, AFTER],
];

const settle = async (): Promise<void> => {
    for (let i = 0; i < 4; i++) {
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
    }
};

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

describe('Dialog: the first field of every field family', () => {
    for (const [name, family, expected] of families) {
        it(`starts in ${name}`, async () => {
            render(
                <Dialog open title="New job" initialFocus="first-field">
                    <form>
                        <div data-family="">{family()}</div>
                        <input aria-label="After" />
                    </form>
                </Dialog>,
            );
            await settle();
            const active = document.activeElement as HTMLElement;
            const panel = document.querySelector('[role="dialog"]')!;
            const scope = expected === AFTER ? panel : panel.querySelector('[data-family]')!;
            expect(active).toBe(scope.querySelector(expected));
            expect(active.closest('[aria-hidden="true"]')).toBeNull();
            expect(active.getAttribute('tabindex')).not.toBe('-1');
            expect(active.getAttribute('type')).not.toBe('hidden');
            expect(active.getAttribute('type')).not.toBe('file');
        });
    }
});
