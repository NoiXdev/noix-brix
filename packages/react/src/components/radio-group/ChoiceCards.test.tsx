import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChoiceCards } from './ChoiceCards';
import type { RadioOption } from './radioOption';

afterEach(cleanup);

const OPTIONS: RadioOption[] = [
    { value: 'sms', label: 'Text message', description: 'Sent as soon as the job is ready.' },
    { value: 'phone', label: 'Phone call', description: "On the front desk's call list." },
    {
        value: 'email',
        label: 'Email',
        description: 'A written note.',
        disabled: true,
        reason: 'No email address on file for this customer.',
    },
    { value: 'post', label: 'Letter' },
];

const GROUP_LABEL = 'How should we tell the customer?';
const make = (props: Record<string, unknown> = {}) =>
    render(<ChoiceCards options={OPTIONS} groupLabel={GROUP_LABEL} {...props} />);
const radios = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[role="radio"]')];
const checked = (c: HTMLElement) =>
    radios(c)
        .filter((r) => r.getAttribute('aria-checked') === 'true')
        .map((r) => r.querySelector('[data-slot="radio-label"]')!.textContent);
const classesOf = (el: Element) => [...el.classList];

function Controlled({ start = 'sms' }: { start?: string }) {
    const [value, setValue] = useState(start);
    return <ChoiceCards options={OPTIONS} groupLabel="g" value={value} onValueChange={setValue} />;
}

describe('ChoiceCards', () => {
    it('is a radiogroup named by groupLabel', () => {
        const { container } = make();
        const root = container.querySelector('[data-slot="choice-cards"]')!;
        expect(root.getAttribute('role')).toBe('radiogroup');
        expect(root.getAttribute('aria-label')).toBe(GROUP_LABEL);
        expect(radios(container)).toHaveLength(4);
    });

    it('asks for the clicked option', () => {
        const onValueChange = vi.fn();
        const { container } = make({ value: 'sms', onValueChange });
        fireEvent.click(radios(container)[1]!);
        expect(onValueChange).toHaveBeenCalledWith('phone');
        expect(checked(container)).toEqual(['Text message']);
    });

    it('keeps its own value when uncontrolled', () => {
        const { container } = make({ defaultValue: 'sms' });
        expect(checked(container)).toEqual(['Text message']);
        fireEvent.click(radios(container)[1]!);
        expect(checked(container)).toEqual(['Phone call']);
        const none = make();
        expect(checked(none.container)).toEqual([]);
    });

    it('shows a value set back to undefined as nothing chosen, and submits nothing', () => {
        function Host() {
            const [value, setValue] = useState<string | undefined>(undefined);
            return (
                <>
                    <ChoiceCards
                        options={OPTIONS}
                        groupLabel="g"
                        name="contact"
                        value={value}
                        onValueChange={setValue}
                    />
                    <button type="button" onClick={() => setValue(undefined)}>
                        Reset
                    </button>
                </>
            );
        }
        const { container, getByText } = render(<Host />);
        fireEvent.click(radios(container)[1]!);
        expect(checked(container)).toEqual(['Phone call']);
        expect(container.querySelector('[data-slot="radio-input"]')).not.toBeNull();
        fireEvent.click(getByText('Reset'));
        expect(checked(container)).toEqual([]);
        expect(container.querySelector('[data-slot="radio-input"]')).toBeNull();
    });

    it('holds a value given without onValueChange', () => {
        const { container } = make({ value: 'sms' });
        fireEvent.click(radios(container)[1]!);
        expect(checked(container)).toEqual(['Text message']);
    });

    it('asks for nothing when the chosen option is pressed again', () => {
        const onValueChange = vi.fn();
        const { container } = make({ value: 'phone', onValueChange });
        fireEvent.click(radios(container)[1]!);
        fireEvent.keyDown(radios(container)[1]!, { key: ' ' });
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('submits nothing while nothing is chosen, the group is disabled or the choice is gone', () => {
        const input = (c: HTMLElement) => c.querySelector('[data-slot="radio-input"]');
        expect(input(make({ name: 'contact' }).container)).toBeNull();
        expect(
            input(make({ name: 'contact', value: 'phone', disabled: true }).container),
        ).toBeNull();
        const { container, rerender } = make({ name: 'contact', value: 'phone' });
        expect(input(container)).not.toBeNull();
        rerender(
            <ChoiceCards
                options={OPTIONS.filter((o) => o.value !== 'phone')}
                groupLabel={GROUP_LABEL}
                name="contact"
                value="phone"
            />,
        );
        expect(checked(container)).toEqual([]);
        expect(input(container)).toBeNull();
    });

    it('submits nothing while the chosen card is disabled, as a disabled native radio', () => {
        const { container } = make({ name: 'contact', value: 'email' });
        expect(checked(container)).toEqual(['Email']);
        expect(container.querySelector('[data-slot="radio-input"]')).toBeNull();
    });

    it('leaves an arrow pressed with a modifier to the browser', () => {
        const onValueChange = vi.fn();
        const { container } = make({ value: 'sms', onValueChange });
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
            const allowed = fireEvent.keyDown(radios(container)[0]!, {
                key: 'ArrowDown',
                [modifier]: true,
            });
            expect(allowed, modifier).toBe(true);
        }
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('moves and chooses with the arrows', () => {
        const { container } = render(<Controlled />);
        fireEvent.keyDown(radios(container)[0]!, { key: 'ArrowDown' });
        expect(checked(container)).toEqual(['Phone call']);
        expect(document.activeElement).toBe(radios(container)[1]);
        fireEvent.keyDown(radios(container)[1]!, { key: 'ArrowRight' });
        expect(checked(container)).toEqual(['Letter']);
        fireEvent.keyDown(radios(container)[3]!, { key: 'ArrowUp' });
        expect(checked(container)).toEqual(['Phone call']);
        fireEvent.keyDown(radios(container)[1]!, { key: 'ArrowLeft' });
        expect(checked(container)).toEqual(['Text message']);
    });

    it('wraps from the last option to the first and back', () => {
        const { container } = render(<Controlled start="post" />);
        fireEvent.keyDown(radios(container)[3]!, { key: 'ArrowDown' });
        expect(checked(container)).toEqual(['Text message']);
        fireEvent.keyDown(radios(container)[0]!, { key: 'ArrowUp' });
        expect(checked(container)).toEqual(['Letter']);
    });

    it('jumps to the ends with Home and End', () => {
        const { container } = render(<Controlled start="phone" />);
        fireEvent.keyDown(radios(container)[1]!, { key: 'End' });
        expect(checked(container)).toEqual(['Letter']);
        fireEvent.keyDown(radios(container)[3]!, { key: 'Home' });
        expect(checked(container)).toEqual(['Text message']);
    });

    it('steps over a disabled option', () => {
        const onValueChange = vi.fn();
        const { container } = make({ value: 'phone', onValueChange });
        fireEvent.keyDown(radios(container)[1]!, { key: 'ArrowDown' });
        expect(onValueChange).toHaveBeenLastCalledWith('post');
        onValueChange.mockClear();
        fireEvent.click(radios(container)[2]!);
        expect(onValueChange).not.toHaveBeenCalled();
        expect(radios(container)[2]!.getAttribute('aria-disabled')).toBe('true');
    });

    it('chooses the focused option with Space and ignores Enter', () => {
        const onValueChange = vi.fn();
        const { container } = make({ value: 'sms', onValueChange });
        const enter = fireEvent.keyDown(radios(container)[1]!, { key: 'Enter' });
        expect(enter).toBe(false);
        expect(onValueChange).not.toHaveBeenCalled();
        fireEvent.keyDown(radios(container)[1]!, { key: ' ' });
        expect(onValueChange).toHaveBeenCalledWith('phone');
    });

    it('is one tab stop', () => {
        const { container } = make({ value: 'phone' });
        expect(radios(container).map((r) => r.getAttribute('tabindex'))).toEqual([
            '-1',
            '0',
            '-1',
            '-1',
        ]);
    });

    it('offers the first enabled option when nothing is chosen', () => {
        const { container } = make();
        expect(radios(container).map((r) => r.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
        ]);
    });

    it('shows a disabled chosen option as checked but makes the first enabled one the tab stop', () => {
        const onValueChange = vi.fn();
        const { container } = make({ value: 'email', onValueChange });
        expect(checked(container)).toEqual(['Email']);
        expect(radios(container).map((r) => r.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
        ]);
        fireEvent.keyDown(radios(container)[0]!, { key: 'ArrowDown' });
        expect(onValueChange).toHaveBeenLastCalledWith('phone');
    });

    it('checks nothing for a value that names no option', () => {
        expect(checked(make({ value: 'fax' }).container)).toEqual([]);
    });

    it('has no tab stop and chooses nothing when every option is disabled', () => {
        const onValueChange = vi.fn();
        const { container } = make({ disabled: true, value: 'sms', onValueChange });
        expect(radios(container).map((r) => r.getAttribute('tabindex'))).toEqual([
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        fireEvent.click(radios(container)[1]!);
        fireEvent.keyDown(radios(container)[0]!, { key: 'ArrowDown' });
        expect(onValueChange).not.toHaveBeenCalled();
        expect(container.querySelector('[role="radiogroup"]')!.getAttribute('aria-disabled')).toBe(
            'true',
        );
    });

    it("reads a disabled option's reason with it", () => {
        const { container } = make();
        const email = radios(container)[2]!;
        const texts = email
            .getAttribute('aria-describedby')!
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent);
        expect(texts).toEqual(['A written note.', 'No email address on file for this customer.']);
        expect(
            classesOf(email.querySelector('[data-slot="radio-reason"]')!).join(' '),
        ).not.toContain('opacity');
        expect(document.getElementById(email.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Email',
        );
        expect(radios(container)[3]!.getAttribute('aria-describedby')).toBeNull();
    });

    it('carries aria-required', () => {
        expect(
            make({ required: true })
                .container.querySelector('[role="radiogroup"]')!
                .getAttribute('aria-required'),
        ).toBe('true');
        expect(
            make().container.querySelector('[role="radiogroup"]')!.getAttribute('aria-required'),
        ).toBeNull();
    });

    // Fails if: the group's own `required` binding overwrites the one a FormField's attrs carry.
    it('takes aria-required from the attributes it is given', () => {
        const group = (c: HTMLElement) => c.querySelector('[role="radiogroup"]')!;
        expect(
            group(make({ 'aria-required': 'true' }).container).getAttribute('aria-required'),
        ).toBe('true');
        cleanup();
        // An explicit attribute is the caller's word, and `required` does not overrule it.
        expect(
            group(make({ required: true, 'aria-required': 'false' }).container).getAttribute(
                'aria-required',
            ),
        ).toBe('false');
        cleanup();
        expect(group(make({ required: true }).container).getAttribute('aria-required')).toBe(
            'true',
        );
    });

    // Fails if: a group with no name stays silent in development, as Tabs and Dialog do not.
    it('warns once in development when it has no name', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(<ChoiceCards options={OPTIONS} />);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`ChoiceCards`');
        cleanup();
        render(<ChoiceCards options={OPTIONS} aria-label="Contact by" />);
        render(<ChoiceCards options={OPTIONS} aria-labelledby="contact-label" />);
        render(<ChoiceCards options={OPTIONS} groupLabel="Contact by" />);
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    // Fails (typecheck) if: `groupLabel` is required again.
    it('is named by an aria-labelledby without groupLabel', () => {
        const { container } = render(
            <>
                <span id="contact-label">Contact by</span>
                <ChoiceCards options={OPTIONS} aria-labelledby="contact-label" />
            </>,
        );
        const root = container.querySelector('[data-slot="choice-cards"]')!;
        expect(root.getAttribute('aria-labelledby')).toBe('contact-label');
        expect(root.hasAttribute('aria-label')).toBe(false);
    });

    it('writes the value into a hidden input when named', () => {
        const { container } = make({ name: 'contact', value: 'phone' });
        const input = container.querySelector<HTMLInputElement>('[data-slot="radio-input"]')!;
        expect(input.type).toBe('hidden');
        expect(input.name).toBe('contact');
        expect(input.value).toBe('phone');
        expect(make().container.querySelector('[data-slot="radio-input"]')).toBeNull();
    });

    it('puts the id and the class on the group', () => {
        const { container } = make({ id: 'contact', className: 'mt-2' });
        const root = container.querySelector('[role="radiogroup"]')!;
        expect(root.id).toBe('contact');
        expect(classesOf(root)).toContain('mt-2');
    });

    it('draws a label and a description per option', () => {
        const first = radios(make().container)[0]!;
        expect(first.getAttribute('data-slot')).toBe('choice-card');
        expect(first.getAttribute('type')).toBe('button');
        expect(first.querySelector('[data-slot="choice-card-title"]')!.textContent).toBe(
            'Text message',
        );
        expect(first.querySelector('[data-slot="radio-description"]')!.textContent).toBe(
            'Sent as soon as the job is ready.',
        );
    });

    it('marks the chosen card and only that one', () => {
        const { container } = make({ value: 'phone' });
        expect(checked(container)).toEqual(['Phone call']);
        const circle = radios(container)[1]!.querySelector('[data-slot="radio-indicator"]')!;
        for (const cls of [
            'rounded-full',
            'group-aria-checked:bg-primary',
            'group-aria-checked:border-primary',
        ])
            expect(classesOf(circle)).toContain(cls);
    });

    it('marks the selected card with an edge and the radio, without a wash', () => {
        const card = radios(make({ value: 'phone' }).container)[1]!;
        for (const cls of [
            'aria-checked:border-primary',
            'aria-checked:inset-ring-1',
            'aria-checked:inset-ring-primary',
        ])
            expect(classesOf(card)).toContain(cls);
        expect(classesOf(card).some((c) => c.includes('bg-primary/'))).toBe(false);
        expect(classesOf(card).join(' ')).not.toMatch(/\bring-in(?:set)\b/);
        expect(classesOf(card)).toContain('bg-card');
    });

    it('draws the invalid edge on the card at full strength', () => {
        const { container } = make({ 'aria-invalid': true });
        expect(container.querySelector('[role="radiogroup"]')!.getAttribute('aria-invalid')).toBe(
            'true',
        );
        for (const card of radios(container)) {
            expect(classesOf(card)).toContain('group-aria-invalid/rg:border-destructive');
            expect(classesOf(card)).toContain('group-aria-invalid/rg:ring-destructive/20');
            expect(classesOf(card)).toContain('dark:group-aria-invalid/rg:ring-destructive/40');
            expect(classesOf(card).join(' ')).not.toMatch(/border-destructive\/\d/);
        }
    });

    it('puts the focus ring on the card', () => {
        const card = radios(make().container)[0]!;
        for (const cls of [
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'outline-none',
        ])
            expect(classesOf(card)).toContain(cls);
        expect(classesOf(card.querySelector('[data-slot="radio-indicator"]')!)).not.toContain(
            'group-focus-visible:ring-2',
        );
    });

    it('draws an info badge after the title', () => {
        const { container } = make({
            options: [
                { value: 'repair', label: 'Repair', badge: 'Most common' },
                { value: 'service', label: 'Service' },
            ],
        });
        const cards = radios(container);
        const badge = cards[0]!.querySelector(
            '[data-slot="choice-card-title"] [data-slot="badge"]',
        )!;
        expect(badge.textContent).toBe('Most common');
        expect(badge.getAttribute('data-tone')).toBe('info');
        expect(cards[1]!.querySelector('[data-slot="badge"]')).toBeNull();
        expect(
            document.getElementById(cards[0]!.getAttribute('aria-labelledby')!)?.textContent,
        ).toBe('Repair');
    });

    it('reads the badge with the card, after its description and before its reason', () => {
        const { container } = make({
            options: [
                {
                    value: 'repair',
                    label: 'Repair',
                    description: 'We fix what is broken.',
                    badge: 'Most common',
                    disabled: true,
                    reason: 'The bench is full this week.',
                },
                { value: 'service', label: 'Service', badge: 'New' },
            ],
        });
        const said = (card: HTMLElement) =>
            card
                .getAttribute('aria-describedby')!
                .split(' ')
                .map((id) => document.getElementById(id)!.textContent!.trim());
        expect(said(radios(container)[0]!)).toEqual([
            'We fix what is broken.',
            'Most common',
            'The bench is full this week.',
        ]);
        expect(said(radios(container)[1]!)).toEqual(['New']);
    });

    it('draws the icon tile only when an icon is given', () => {
        expect(make().container.querySelector('[data-slot="choice-card-icon"]')).toBeNull();
        const { container } = render(
            <ChoiceCards
                options={OPTIONS}
                groupLabel="g"
                icon={(option) => <svg data-testid={`glyph-${option.value}`} />}
            />,
        );
        const tile = radios(container)[0]!.querySelector('[data-slot="choice-card-icon"]')!;
        expect(tile.querySelector('[data-testid="glyph-sms"]')).not.toBeNull();
        expect(classesOf(tile)).toContain('bg-muted');
    });

    it('fades a disabled card but not its reason', () => {
        const email = radios(make().container)[2]!;
        expect(email.getAttribute('aria-disabled')).toBe('true');
        for (const slot of ['radio-indicator', 'choice-card-title', 'radio-description'])
            expect(classesOf(email.querySelector(`[data-slot="${slot}"]`)!)).toContain(
                'group-aria-disabled:opacity-50',
            );
        expect(
            classesOf(email.querySelector('[data-slot="radio-reason"]')!).join(' '),
        ).not.toContain('opacity');
    });
});
