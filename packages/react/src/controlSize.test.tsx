import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { normalise, splitTopLevel } from '../../tokens/src/css';
import { DatePicker } from './components/date-picker';
import { DateRangePicker } from './components/date-range-picker';
import { DateTimePicker } from './components/date-time-picker';
import {
    Button,
    Checkbox,
    Chip,
    ChoiceCards,
    ColourPicker,
    Combobox,
    CopyButton,
    CopyField,
    FormField,
    IconPicker,
    Input,
    Label,
    MenuCheckboxItem,
    MenuContent,
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    PinField,
    RadioGroup,
    SearchSelect,
    SegmentedChoice,
    SplitButton,
    Switch,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    SwitchField,
    Tabs,
    Textarea,
    TimePicker,
} from './index';
import { installDomShims } from './test/dom';

installDomShims();

/**
 * The touch size reaches a part through a selector in the tokens package's `control-size.css`
 * (ADR 0027). This suite renders the React parts under the attribute and asserts which rules
 * land on which element, with the expectations of the Vue package's `controlSize.test.ts`: the
 * two packages share the stylesheet, so a part whose markup differs between them shows here.
 */
const css = normalise(
    readFileSync(resolve(import.meta.dirname, '../../tokens/src/control-size.css'), 'utf8'),
);
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, prelude, body]) => ({
    selectors: splitTopLevel(prelude!.trim()),
    properties: body!
        .split(';')
        .map((declaration) => declaration.split(':')[0]!.trim())
        .filter((name) => name.length > 0),
}));

/** Every property a rule of the stylesheet declares for `el`. */
function declared(el: Element): Set<string> {
    const found = new Set<string>();
    for (const rule of rules) {
        if (rule.selectors.some((selector) => el.matches(selector))) {
            for (const property of rule.properties) found.add(property);
        }
    }
    return found;
}

afterEach(cleanup);

/** Render `node` inside an element that carries the touch size. */
function touch(node: ReactNode): HTMLElement {
    return render(<div data-brix-control-size="touch">{node}</div>).container
        .firstElementChild as HTMLElement;
}

const one = (root: ParentNode, selector: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(selector);
    expect(found, selector).not.toBeNull();
    return found!;
};

const noop = () => {};

describe('the touch size reaches', () => {
    it('nothing without the attribute', () => {
        const { container } = render(<Button>Book</Button>);
        expect([...declared(one(container, '[data-slot="button"]'))]).toEqual([]);
    });

    it('a button, and makes an icon button square', () => {
        const host = touch(
            <>
                <Button>Book</Button>
                <Button size="icon-sm" aria-label="Remove">
                    x
                </Button>
            </>,
        );
        const [text, icon] = host.querySelectorAll('[data-slot="button"]');
        expect(declared(text!)).toEqual(
            new Set(['min-height', 'gap', 'padding-inline', 'border-radius', 'font-size']),
        );
        expect(declared(icon!).has('min-width')).toBe(true);
        expect(declared(text!).has('min-width')).toBe(false);
        // A minimum, never a fixed size: a larger button (`size="xl"`, a consumer's `h-14`) stays larger.
        for (const button of [text!, icon!]) {
            expect(declared(button).has('height')).toBe(false);
            expect(declared(button).has('width')).toBe(false);
        }
    });

    it('an input, a textarea and a label', () => {
        const host = touch(
            <>
                <Label htmlFor="n">Name</Label>
                <Input id="n" />
                <Textarea aria-label="Notes" />
            </>,
        );
        expect(declared(one(host, 'input'))).toEqual(
            new Set(['min-height', 'border-radius', 'font-size', 'padding-inline']),
        );
        expect(declared(one(host, 'textarea'))).toEqual(
            new Set(['min-height', 'padding', 'border-radius', 'font-size']),
        );
        expect(declared(one(host, 'label')).has('font-size')).toBe(true);
    });

    it("a select's trigger", () => {
        const host = touch(
            <Select defaultValue="28">
                <SelectTrigger aria-label="Wheel size">
                    <SelectValue />
                </SelectTrigger>
            </Select>,
        );
        expect(declared(one(host, '[data-slot="select-trigger"]'))).toEqual(
            new Set(['min-height', 'border-radius', 'font-size', 'padding-inline-start']),
        );
    });

    it("a search select's trigger, its clear button only by the rule both take, and its rows", () => {
        const host = touch(
            <SearchSelect
                value="chain"
                onValueChange={noop}
                clearable
                options={[
                    { value: 'chain', label: 'Chain' },
                    { value: 'tube', label: 'Inner tube' },
                ]}
            />,
        );
        const trigger = one(host, '[role="combobox"]');
        expect(declared(trigger)).toEqual(
            new Set(['min-height', 'font-size', 'padding-inline', 'border-radius']),
        );
        const clear = one(host, '[data-slot="search-select"] > button[aria-label]');
        expect(declared(clear)).toEqual(new Set(['min-height', 'font-size']));

        act(() => {
            fireEvent.click(trigger);
        });
        const row = one(host, '[role="option"]');
        expect(declared(row)).toEqual(new Set(['min-height', 'font-size', 'padding-block']));
    });

    it("a date picker's box, its input and its two buttons", () => {
        const host = touch(
            <DatePicker value="2026-12-10" onValueChange={noop} aria-label="Drop-off" />,
        );
        const box = one(host, '[data-slot="date-picker"] > div');
        expect(declared(box)).toEqual(new Set(['min-height', 'border-radius', 'font-size']));
        expect(declared(one(box, 'input'))).toEqual(new Set(['padding-inline', 'font-size']));
        const buttons = box.querySelectorAll(':scope > button');
        expect(buttons).toHaveLength(2);
        for (const button of buttons)
            expect(declared(button)).toEqual(new Set(['min-width', 'height', 'align-self']));
    });

    it("a time picker's box, whose input takes the box's type", () => {
        const host = touch(<TimePicker value="16:30" onValueChange={noop} label="Pickup" />);
        const box = one(host, 'div[data-slot="input"]');
        expect(declared(box)).toEqual(new Set(['min-height', 'border-radius', 'font-size']));
        expect(declared(one(box, 'input'))).toEqual(new Set(['font-size']));
    });

    it("a PinField's boxes in both modes, and no Input in a field", () => {
        const host = touch(
            <>
                <PinField value="12" onValueChange={noop} label="Locker" />
                <PinField value="12" onValueChange={noop} label="Readout" interactive={false} />
                <PinField value="12" onValueChange={noop} label="One input" variant="single" />
            </>,
        );
        const boxes = host.querySelectorAll('[data-slot="form-field"] [data-slot="input"]');
        expect(boxes.length).toBeGreaterThanOrEqual(12);
        for (const box of boxes) {
            expect(declared(box).has('min-width'), box.outerHTML).toBe(true);
            expect(declared(box).has('min-height')).toBe(true);
        }
        const plain = touch(
            <div data-slot="form-field">
                <Input aria-label="Plain" />
            </div>,
        );
        expect(declared(one(plain, 'input')).has('min-width')).toBe(false);
    });

    it('a toggle chip and a removable one, not a static one; the resting edge only at rest', () => {
        const host = touch(
            <>
                <Chip label="Fact" />
                <Chip label="Road bike" kind="removable" onRemove={noop} />
                <Chip label="Repairs" kind="toggle" pressed={false} onPressedChange={noop} />
                <Chip label="Service" kind="toggle" pressed onPressedChange={noop} />
            </>,
        );
        const [fact, removable, resting, pressed] = host.querySelectorAll('[data-slot="chip"]');
        expect(declared(fact!).has('min-height')).toBe(false);
        expect(declared(removable!).has('min-height')).toBe(true);
        expect(declared(resting!).has('border-color')).toBe(true);
        expect(declared(pressed!).has('min-height')).toBe(true);
        expect(declared(pressed!).has('border-color')).toBe(false);
        expect(declared(one(removable!, '[data-slot="chip-remove"]'))).toEqual(
            new Set(['min-width', 'min-height', 'margin-inline-end']),
        );
    });

    it("a SwitchField's row, its switch and the thumb in both states", () => {
        const host = touch(
            <>
                <SwitchField label="Text me" value={false} onValueChange={noop} />
                <SwitchField label="Call me" value onValueChange={noop} />
            </>,
        );
        const rows = host.querySelectorAll('[data-slot="switch-field"]');
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            expect(declared(row).has('min-height')).toBe(true);
            const control = one(row, '[role="switch"]');
            expect(declared(control)).toEqual(new Set(['width', 'height', 'margin-top']));
            expect(declared(one(control, 'span'))).toEqual(
                new Set(['width', 'height', 'translate']),
            );
            expect(declared(one(row, 'label')).has('line-height')).toBe(true);
        }
        expect(one(rows[1]!, '[role="switch"]').getAttribute('data-state')).toBe('checked');
    });

    it("a radio option's row and its circle", () => {
        const host = touch(
            <RadioGroup
                value="sms"
                onValueChange={noop}
                groupLabel="Contact"
                options={[
                    { value: 'sms', label: 'Text message' },
                    { value: 'phone', label: 'Phone call' },
                ]}
            />,
        );
        expect(declared(one(host, '[data-slot="radio-option"]')).has('min-height')).toBe(true);
        expect(declared(one(host, '[data-slot="radio-indicator"]'))).toEqual(
            new Set(['width', 'height']),
        );
    });

    it('a tab', () => {
        const host = touch(
            <Tabs
                value="jobs"
                onValueChange={noop}
                listLabel="Workshop"
                items={[
                    { value: 'jobs', label: 'Repair jobs' },
                    { value: 'parts', label: 'Parts' },
                ]}
            />,
        );
        const triggers = host.querySelectorAll('[data-slot="tabs-trigger"]');
        expect(triggers.length).toBe(2);
        for (const trigger of triggers) {
            expect(declared(trigger)).toEqual(
                new Set(['min-height', 'padding-inline', 'font-size']),
            );
        }
    });

    it('a split button as one control: both parts, the arrow square, the join square', () => {
        const host = touch(
            <>
                <SplitButton
                    testid="ready"
                    primary={{ value: 'ready', label: 'Mark ready' }}
                    items={[{ value: 'part', label: 'Order a part' }]}
                />
                <SplitButton
                    testid="alone"
                    primary={{ value: 'ready', label: 'Mark ready' }}
                    items={[]}
                />
            </>,
        );
        const [joined, alone] = host.querySelectorAll('[data-slot="split-button"]');
        const main = one(joined!, ':scope > [data-slot="button"]');
        const arrow = one(joined!, ':scope > [data-slot="split-button-trigger"]');
        expect(declared(main).has('min-height')).toBe(true);
        for (const corner of ['border-start-end-radius', 'border-end-end-radius'])
            expect(declared(main).has(corner), corner).toBe(true);
        expect(declared(arrow)).toEqual(
            new Set([
                'min-height',
                'min-width',
                'padding-inline',
                'border-start-start-radius',
                'border-end-start-radius',
                'border-start-end-radius',
                'border-end-end-radius',
            ]),
        );
        // Without a menu the main part is the whole control and keeps all four corners.
        const lone = one(alone!, ':scope > [data-slot="button"]');
        expect(declared(lone).has('border-start-end-radius')).toBe(false);
    });

    it('a checkbox at 28px and its glyph', () => {
        const host = touch(<Checkbox value onValueChange={noop} aria-label="Test ride" />);
        const box = one(host, '[data-slot="checkbox"]');
        expect(declared(box)).toEqual(new Set(['min-width', 'min-height', 'border-radius']));
        expect(declared(one(box, '[data-slot="checkbox-indicator"] svg'))).toEqual(
            new Set(['width', 'height']),
        );
    });

    it('a switch outside a SwitchField, and its thumb in both states', () => {
        const host = touch(
            <>
                <Switch value={false} onValueChange={noop} aria-label="Express" />
                <Switch value onValueChange={noop} aria-label="Courier" />
            </>,
        );
        const [off, on] = host.querySelectorAll('[data-slot="switch"]');
        for (const control of [off!, on!]) {
            expect(declared(control)).toEqual(new Set(['width', 'height']));
            expect(declared(one(control, '[data-slot="switch-thumb"]'))).toEqual(
                new Set(['width', 'height', 'translate']),
            );
        }
        expect(one(on!, '[data-slot="switch-thumb"]').getAttribute('data-state')).toBe('checked');
    });

    it("a segmented choice's track and options", () => {
        const host = touch(
            <SegmentedChoice
                value="28"
                onValueChange={noop}
                groupLabel="Wheel size"
                options={[
                    { value: '26', label: '26 inch' },
                    { value: '28', label: '28 inch' },
                ]}
            />,
        );
        expect(declared(one(host, '[data-slot="segmented-choice"]'))).toEqual(
            new Set(['min-height']),
        );
        for (const option of host.querySelectorAll('[data-slot="segmented-choice-option"]'))
            expect(declared(option)).toEqual(new Set(['min-height', 'padding', 'font-size']));
    });

    it("a combobox's box, its clear button and its rows", () => {
        const host = touch(
            <Combobox
                value={1}
                onValueChange={noop}
                label="Customer"
                options={[
                    { id: 1, label: 'Ines Carvalho' },
                    { id: 2, label: 'Tomas Weber' },
                ]}
            />,
        );
        const field = one(host, '[data-slot="combobox-field"]');
        expect(declared(field)).toEqual(
            new Set(['min-height', 'padding-inline', 'border-radius', 'font-size']),
        );
        expect(declared(one(field, '[data-slot="combobox-clear"]'))).toEqual(
            new Set(['min-width', 'align-self', 'margin-block', 'margin-inline-end']),
        );
        act(() => {
            fireEvent.click(one(field, 'input'));
        });
        expect(declared(one(host, '[data-slot="combobox-option"]'))).toEqual(
            new Set(['min-height', 'padding-block', 'font-size']),
        );
    });

    it('a choice card, its circle by the radio slots', () => {
        const host = touch(
            <ChoiceCards
                value="sms"
                onValueChange={noop}
                groupLabel="Contact"
                options={[
                    { value: 'sms', label: 'Text message', description: 'When it is ready' },
                    { value: 'phone', label: 'Phone call' },
                ]}
            />,
        );
        const card = one(host, '[data-slot="choice-card"]');
        expect(declared(card)).toEqual(new Set(['min-height', 'font-size']));
        expect(declared(one(card, '[data-slot="radio-indicator"]'))).toEqual(
            new Set(['width', 'height']),
        );
        expect(declared(one(card, '[data-slot="radio-description"]'))).toEqual(
            new Set(['font-size']),
        );
    });

    it("a copy button in both looks, and a copy field's box and its two buttons", () => {
        const host = touch(
            <>
                <CopyButton value="J-1042" label="Copy job number" labelled />
                <CopyField value="https://workshop.example.test" label="Copy link" masked />
            </>,
        );
        const [labelled, ...icons] = host.querySelectorAll('[data-slot="copy-button"]');
        expect(declared(labelled!)).toEqual(
            new Set(['min-height', 'gap', 'padding-inline', 'border-radius', 'font-size']),
        );
        for (const icon of icons) expect(declared(icon).has('min-width')).toBe(true);
        expect(declared(one(host, '[data-slot="copy-field-reveal"]')).has('min-width')).toBe(true);
        expect(declared(one(host, '[data-slot="copy-field-box"]'))).toEqual(
            new Set(['min-height', 'border-radius']),
        );
    });

    it("a colour picker's and an icon picker's trigger, not a time picker's clock", () => {
        const host = touch(
            <>
                <ColourPicker value="#0f766e" onValueChange={noop} label="Frame colour" />
                <IconPicker value="" onValueChange={noop} label="Job symbol" />
                <TimePicker value="16:30" onValueChange={noop} label="Pickup" />
            </>,
        );
        const [colour, icon, time] = host.querySelectorAll('[data-slot="form-field"]');
        for (const field of [colour!, icon!]) {
            expect(declared(one(field, '[data-slot="input"] > button'))).toEqual(
                new Set(['height', 'align-self', 'padding-inline', 'font-size']),
            );
        }
        expect([...declared(one(time!, '[data-slot="input"] > button'))]).toEqual([]);
    });

    it("a field's hint", () => {
        const host = touch(
            <FormField label="Frame size" hint="As printed on the frame">
                {(field) => <Input {...field.attrs} />}
            </FormField>,
        );
        expect(declared(one(host, '[data-slot="form-field-hint"]'))).toEqual(
            new Set(['font-size']),
        );
    });

    it("a select's rows and the menu's four row kinds, through a touch root", async () => {
        document.documentElement.setAttribute('data-brix-control-size', 'touch');
        const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const rows = (slots: string[]) => {
            for (const slot of slots) {
                expect(declared(one(document.body, `[data-slot="${slot}"]`)), slot).toEqual(
                    new Set(['min-height', 'font-size']),
                );
            }
        };
        try {
            const list = render(
                <Select defaultOpen>
                    <SelectTrigger aria-label="Wheel">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="front">Front wheel</SelectItem>
                    </SelectContent>
                </Select>,
            );
            await settle();
            rows(['select-item']);
            list.unmount();
            render(
                <MenuRoot defaultOpen modal={false}>
                    <MenuTrigger>Job actions</MenuTrigger>
                    <MenuContent>
                        <MenuItem>Mark as ready</MenuItem>
                        <MenuCheckboxItem checked>Express</MenuCheckboxItem>
                        <MenuRadioGroup value="bench">
                            <MenuRadioItem value="bench">Bench</MenuRadioItem>
                        </MenuRadioGroup>
                        <MenuSub>
                            <MenuSubTrigger>Move to</MenuSubTrigger>
                            <MenuSubContent>
                                <MenuItem>Shelf</MenuItem>
                            </MenuSubContent>
                        </MenuSub>
                    </MenuContent>
                </MenuRoot>,
            );
            await settle();
            rows(['menu-item', 'menu-checkbox-item', 'menu-radio-item', 'menu-sub-trigger']);
        } finally {
            document.documentElement.removeAttribute('data-brix-control-size');
        }
    });

    it('the date-time and the date-range boxes, as the date box', () => {
        const host = touch(
            <>
                <DateTimePicker
                    value="2026-12-10T14:30:00Z"
                    onValueChange={noop}
                    aria-label="Pickup"
                />
                <DateRangePicker
                    from="2026-12-10"
                    to="2026-12-14"
                    onFromChange={noop}
                    onToChange={noop}
                    aria-label="Booking"
                />
            </>,
        );
        for (const slot of ['date-time-picker', 'date-range-picker']) {
            const box = one(host, `[data-slot="${slot}"] > div`);
            expect(declared(box), slot).toEqual(
                new Set(['min-height', 'border-radius', 'font-size']),
            );
            expect(declared(one(box, 'input'))).toEqual(new Set(['padding-inline', 'font-size']));
        }
    });

    it("a radio option's lines, a chip's glyphs and a SwitchField's description", () => {
        const host = touch(
            <>
                <RadioGroup
                    value="sms"
                    onValueChange={noop}
                    groupLabel="Contact"
                    options={[
                        { value: 'sms', label: 'Text message', description: 'When it is ready' },
                        { value: 'post', label: 'Post', disabled: true, reason: 'No address yet' },
                    ]}
                />
                <Chip label="Road bike" kind="toggle" pressed={false} icon={<svg />} />
                <Chip label="Frame" kind="removable" locked />
                <SwitchField
                    label="Text me"
                    description="Once a day"
                    value={false}
                    onValueChange={noop}
                />
            </>,
        );
        expect(declared(one(host, '[data-slot="radio-dot"]'))).toEqual(
            new Set(['width', 'height']),
        );
        expect(declared(one(host, '[data-slot="radio-label"]'))).toEqual(new Set(['line-height']));
        for (const slot of ['radio-description', 'radio-reason', 'switch-field-description'])
            expect(declared(one(host, `[data-slot="${slot}"]`)), slot).toEqual(
                new Set(['font-size']),
            );
        expect(declared(one(host, '[data-slot="chip-icon"]')).size).toBe(0);
        expect(declared(one(host, '[data-slot="chip-lock"]'))).toEqual(
            new Set(['width', 'height']),
        );
        expect(declared(one(host, '[data-slot="chip-icon"] svg'))).toEqual(
            new Set(['width', 'height']),
        );
    });
});
