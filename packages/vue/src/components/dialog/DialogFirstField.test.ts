import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, type VNode } from 'vue';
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
const families: [string, () => VNode, string][] = [
    ['Input', () => h(Input, { 'aria-label': 'Customer' }), 'input[aria-label="Customer"]'],
    ['Textarea', () => h(Textarea, { 'aria-label': 'Note' }), 'textarea'],
    ['LimitedTextarea', () => h(LimitedTextarea, { limit: 80, 'aria-label': 'Note' }), 'textarea'],
    [
        'Checkbox',
        () => h(Checkbox, { modelValue: false, name: 'paid', 'aria-label': 'Paid' }),
        '[role="checkbox"]',
    ],
    [
        'Switch',
        () => h(Switch, { modelValue: false, name: 'paid', 'aria-label': 'Paid' }),
        '[role="switch"]',
    ],
    ['SwitchField', () => h(SwitchField, { modelValue: false, label: 'Paid' }), '[role="switch"]'],
    ['FileUpload', () => h(FileUpload, {}), '[role="button"][tabindex="0"]'],
    [
        'ImageUpload',
        () => h(ImageUpload, { previewUrl: null, recropUrl: null, hasFile: false }),
        '[role="button"][tabindex="0"]',
    ],
    [
        'Select',
        () =>
            h(Select, { name: 'bench' }, () => [
                h(SelectTrigger, { 'aria-label': 'Bench' }, () => h(SelectValue)),
                h(SelectContent, () => h(SelectItem, { value: 'a' }, () => 'Bench 1')),
            ]),
        '[data-slot="select-trigger"]',
    ],
    [
        'SelectField',
        () => h(SelectField, { options, name: 'bench', 'aria-label': 'Bench' }),
        '[data-slot="select-trigger"]',
    ],
    [
        'SearchSelect',
        () => h(SearchSelect, { modelValue: null, options, name: 'bench', 'aria-label': 'Bench' }),
        '[data-slot="search-select"] > button',
    ],
    [
        'TimeZoneSelect',
        () => h(TimeZoneSelect, { modelValue: null, 'aria-label': 'Workshop zone' }),
        '[data-slot="search-select"] > button',
    ],
    [
        'MorphSelect',
        () =>
            h(MorphSelect, {
                modelValue: null,
                types: [{ value: 'job', label: 'Job' }],
                search: async () => [],
                'aria-label': 'Entry',
            }),
        '[data-slot="select-trigger"]',
    ],
    [
        'Combobox',
        () =>
            h(Combobox, {
                modelValue: null,
                options: [{ id: 1, label: 'Bench 1' }],
                'aria-label': 'Bench',
            }),
        'input[role="combobox"]',
    ],
    [
        'RadioGroup',
        () => h(RadioGroup, { modelValue: 'b', options, name: 'bench', groupLabel: 'Bench' }),
        '[role="radio"][aria-checked="true"]',
    ],
    [
        'ChoiceCards',
        () => h(ChoiceCards, { modelValue: 'a', options, name: 'bench', groupLabel: 'Bench' }),
        '[role="radio"][aria-checked="true"]',
    ],
    [
        'SegmentedChoice',
        () => h(SegmentedChoice, { modelValue: 'b', options, name: 'bench', groupLabel: 'Bench' }),
        '[role="radio"][aria-checked="true"]',
    ],
    [
        'Rating',
        () => h(Rating, { modelValue: 0, name: 'stars', 'aria-label': 'Stars' }),
        '[role="slider"]',
    ],
    ['PinField', () => h(PinField, { length: 4 }), 'input[aria-label="Digit 1 of 4"]'],
    [
        'DurationField',
        () => h(DurationField, { modelValue: null, 'aria-label': 'Labour time' }),
        'input',
    ],
    [
        'MoneyField',
        () => h(MoneyField, { modelValue: null, currency: 'EUR', 'aria-label': 'Price' }),
        'input',
    ],
    [
        'MultiSelect',
        () => h(MultiSelect, { modelValue: [], options, 'aria-label': 'Mechanics' }),
        'input',
    ],
    ['TagInput', () => h(TagInput, { modelValue: [], 'aria-label': 'Tags' }), 'input'],
    ['RecipientField', () => h(RecipientField, { modelValue: [], 'aria-label': 'To' }), 'input'],
    ['SearchField', () => h(SearchField, { modelValue: '', label: 'Search parts' }), 'input'],
    ['TimePicker', () => h(TimePicker, { modelValue: '', 'aria-label': 'Ready at' }), 'input'],
    ['DatePicker', () => h(DatePicker, { modelValue: '', 'aria-label': 'Due' }), 'input'],
    [
        'DateRangePicker',
        () => h(DateRangePicker, { from: '', to: '', 'aria-label': 'Due' }),
        'input',
    ],
    ['DateTimePicker', () => h(DateTimePicker, { modelValue: null, 'aria-label': 'Due' }), 'input'],
    // The three editors build their editable region after the dialog has placed the focus (the
    // library's view is made once the family is mounted), so there is no field yet and the start
    // passes on. Recorded in `docs/residuals.md`.
    ['RichEditor', () => h(RichEditor, { modelValue: '' }), AFTER],
    ['CommentComposer', () => h(CommentComposer, { modelValue: '' }), AFTER],
    ['CodeEditor', () => h(CodeEditor, { modelValue: '' }), AFTER],
    ['ColourPicker', () => h(ColourPicker, {}), AFTER],
    ['IconPicker', () => h(IconPicker, {}), AFTER],
    ['AddressField', () => h(AddressField, { modelValue: null }), AFTER],
];

const settle = async (): Promise<void> => {
    for (let i = 0; i < 4; i++) {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
};

const mounted: { unmount(): void }[] = [];
afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = '';
});

describe('Dialog: the first field of every field family', () => {
    for (const [name, family, expected] of families) {
        it(`starts in ${name}`, async () => {
            const wrapper = mount(
                {
                    render: () =>
                        h(
                            Dialog,
                            { open: true, title: 'New job', initialFocus: 'first-field' },
                            () =>
                                h('form', [
                                    h('div', { 'data-family': '' }, [family()]),
                                    h('input', { 'aria-label': 'After' }),
                                ]),
                        ),
                },
                { attachTo: document.body },
            );
            mounted.push(wrapper);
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
