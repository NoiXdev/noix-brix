import { createRef, useState, type ComponentProps } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PostalAddress } from '@noix-dev/brix-core';
import { installDomShims } from '../../test/dom';
import { UiLabelsProvider } from '../../labels';
// The package barrel, what a consumer mounts: the dialog is brix's own `Dialog`.
import { AddressField } from '../../index';

installDomShims();

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const hamburg: PostalAddress = {
    street: 'Hafenstraße',
    houseNumber: '12',
    postalCode: '20457',
    city: 'Hamburg',
    country: 'Germany',
};

const PARTS = ['street', 'houseNumber', 'postalCode', 'city', 'country'] as const;

type Props = ComponentProps<typeof AddressField>;

/** A parent that owns the value, as an application does, and records what the field reported. */
function Wired({ heard, ...props }: Props & { heard: unknown[] }) {
    const [value, setValue] = useState<Props['value']>(props.value);
    const [seen, setSeen] = useState<Props['value']>(props.value);
    // An external change of the value (a rerender with another one) replaces the state.
    if (props.value !== seen) {
        setSeen(props.value);
        setValue(props.value);
    }
    return (
        <AddressField
            {...props}
            value={value}
            onValueChange={(next) => {
                heard.push(next);
                setValue(next);
            }}
        />
    );
}

async function mountField(props: Partial<Props> = {}) {
    const heard: unknown[] = [];
    const view = render(<Wired value={hamburg} {...props} heard={heard} />);
    await settle();
    const again = async (next: Partial<Props>) => {
        view.rerender(<Wired value={hamburg} {...props} {...next} heard={heard} />);
        await settle();
    };
    return { ...view, heard, again };
}

const lines = () =>
    [...document.querySelectorAll('[data-testid="address-line"]')].map((line) => line.textContent);
const editButton = () => document.querySelector<HTMLButtonElement>('[data-testid="address-edit"]')!;
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`);
const input = (name: string) => part(name)?.querySelector<HTMLInputElement>('input') ?? null;
const buttonNamed = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent?.trim() === text,
    );
const classes = (el: Element | null | undefined) => (el?.className ?? '').split(/\s+/);

async function open() {
    fireEvent.click(editButton());
    await settle();
}

function typeInto(name: string, value: string): void {
    fireEvent.change(input(name)!, { target: { value } });
}

async function press(text: string) {
    fireEvent.click(buttonNamed(text)!);
    await settle();
}

async function pressEscape() {
    fireEvent.keyDown(document, { key: 'Escape' });
    await settle();
}

/** A primary-button press outside the panel: the two events a real one carries. */
async function outsidePress() {
    const target = document.querySelector('[data-testid="dialog-overlay"]') ?? document.body;
    fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse' });
    fireEvent.click(target, { button: 0 });
    await settle();
}

describe('AddressField, reading', () => {
    it('keeps its one column within the space it is given', () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { container } = render(<AddressField label="Workshop address" />);
        expect((container.firstElementChild as HTMLElement).classList).toContain(
            'grid-cols-[minmax(0,1fr)]',
        );
    });

    it('reads the parts as lines, the street with its number, the postcode with its city', async () => {
        await mountField();
        expect(lines()).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
    });

    it('lets the pre-rendered summary win over the parts when it is given', async () => {
        await mountField({ summary: 'Postfach 5\nc/o Hafen\n20457 Hamburg' });
        expect(lines()).toEqual(['Postfach 5', 'c/o Hafen', '20457 Hamburg']);
    });

    it('drops blank lines from the summary and reads CRLF as a break', async () => {
        await mountField({ summary: 'One\r\n\r\n  \r\nTwo' });
        expect(lines()).toEqual(['One', 'Two']);
    });

    it('falls back to the parts when the summary is empty or only whitespace', async () => {
        const { again } = await mountField({ summary: ' \n ' });
        expect(lines()).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
        await again({ summary: '' });
        expect(lines()).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
    });

    it('shows a summary even when the parts say nothing, and offers to edit it', async () => {
        const { container } = await mountField({ value: null, summary: 'Postfach 5' });
        expect(lines()).toEqual(['Postfach 5']);
        expect(editButton().textContent?.trim()).toBe('Edit');
        expect(container.textContent).not.toContain('No address yet');
    });

    it('stops showing a summary the person has just made out of date, until a new one arrives', async () => {
        const { again } = await mountField({ summary: 'Old street 1\n11111 Oldtown' });
        await open();
        typeInto('street', 'Neue Straße');
        await press('Save');
        expect(lines()[0]).toBe('Neue Straße 12');
        await again({ summary: 'Neue Straße 12\n20457 Hamburg' });
        expect(lines()).toEqual(['Neue Straße 12', '20457 Hamburg']);
    });

    it('lets the edit glyph be replaced through editIcon', async () => {
        const { unmount } = render(
            <AddressField value={hamburg} editIcon={<b data-testid="mine">e</b>} />,
        );
        expect(editButton().querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(editButton().querySelector('svg')).toBeNull();
        unmount();
        render(<AddressField value={hamburg} />);
        expect(editButton().querySelector('svg')).not.toBeNull();
    });

    it('draws its own pen when editIcon is nothing', () => {
        for (const nothing of [null, undefined, false, '', ' ']) {
            const { unmount } = render(<AddressField value={hamburg} editIcon={nothing} />);
            expect(editButton().querySelector('svg')).not.toBeNull();
            unmount();
        }
    });

    it('says there is no address yet, and offers to add one', async () => {
        const { container } = await mountField({ value: null });
        expect(lines()).toEqual([]);
        expect(container.textContent).toContain('No address yet');
        expect(editButton().textContent?.trim()).toBe('Add');
    });

    it('reads an address with nothing in it as no address', async () => {
        const { container } = await mountField({
            value: { street: '', houseNumber: ' ', postalCode: '', city: '', country: '' },
        });
        expect(container.textContent).toContain('No address yet');
        expect(editButton().textContent?.trim()).toBe('Add');
    });

    it('reads an address with parts missing as far as it goes', async () => {
        await mountField({
            value: { street: 'Hafenstraße', city: null, houseNumber: undefined } as never,
        });
        expect(lines()).toEqual(['Hafenstraße']);
        expect(editButton().textContent?.trim()).toBe('Edit');
    });

    it('names the lines as a group after the heading, and the button after both', async () => {
        const { container } = await mountField({ label: 'Delivery address' });
        const group = container.querySelector('[role="group"]')!;
        const heading = document.getElementById(group.getAttribute('aria-labelledby')!)!;
        expect(heading.textContent).toBe('Delivery address');
        expect(heading.tagName).toBe('SPAN');
        expect(editButton().getAttribute('aria-label')).toBe('Edit, Delivery address');
    });

    it('draws a pen on the button, hidden from the accessibility tree, whichever word it carries', async () => {
        const { again } = await mountField({ value: null });
        for (const filled of [false, true]) {
            await again({ value: filled ? hamburg : null });
            const svg = editButton().querySelector('svg')!;
            expect(svg).not.toBeNull();
            expect(svg.getAttribute('aria-hidden')).toBe('true');
            // The pen is the PenLine glyph: its baseline is the first of its two paths.
            expect(svg.querySelector('path')?.getAttribute('d')).toBe('M12 20h9');
        }
        expect(editButton().getAttribute('aria-label')).toBe('Edit, Address');
    });

    it('is called Address when it is given no label', async () => {
        const { container } = await mountField();
        const group = container.querySelector('[role="group"]')!;
        expect(document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Address',
        );
    });

    it('draws the summary box and the button with the Vue family classes', async () => {
        const { container } = await mountField();
        const box = container.querySelector('[role="group"]')!;
        for (const token of [
            'border-border',
            'bg-background',
            'flex',
            'rounded-lg',
            'border',
            'p-3',
        ]) {
            expect(classes(box), token).toContain(token);
        }
        expect(classes(editButton())).toContain('ml-auto');
        expect(editButton().getAttribute('data-slot')).toBe('button');
        expect(editButton().getAttribute('type')).toBe('button');
    });
});

describe('AddressField, the value it cannot hold (Review Focus 1)', () => {
    it('shows parts that are only whitespace as nothing, and reports nothing on mount', async () => {
        const { container, heard } = await mountField({
            value: { street: '  ', houseNumber: '\t', postalCode: '', city: ' ', country: '' },
        });
        expect(lines()).toEqual([]);
        expect(container.textContent).toContain('No address yet');
        expect(heard).toEqual([]);
    });

    it('trims a part for the lines and keeps an unknown extra part out of them', async () => {
        const { heard } = await mountField({
            value: { street: '  S ', houseNumber: '  ', extra: 'x', city: 5 } as never,
        });
        expect(lines()).toEqual(['S']);
        await open();
        // The dialog shows what is stored, untrimmed, and reads a part that is no string as empty.
        expect(PARTS.map((name) => input(name)?.value)).toEqual(['  S ', '  ', '', '', '']);
        await press('Save');
        // Nothing the person did changed the address as it reads, so nothing is reported.
        expect(heard).toEqual([]);
    });

    it('leaves a stored value with untrimmed parts alone until a person changes a part', async () => {
        const { heard } = await mountField({ value: { ...hamburg, street: ' Hafenstraße ' } });
        await open();
        await press('Save');
        expect(heard).toEqual([]);
        await open();
        typeInto('city', 'Bremen');
        await press('Save');
        expect(heard).toEqual([{ ...hamburg, city: 'Bremen' }]);
    });

    it('reports nothing for an address of blanks saved as it was, and for null saved over whitespace', async () => {
        const first = await mountField({
            value: { street: ' ', houseNumber: '', postalCode: '', city: '', country: '' },
        });
        await open();
        await press('Save');
        expect(first.heard).toEqual([]);
        first.unmount();
        const second = await mountField({ value: null });
        await open();
        typeInto('city', '   ');
        await press('Save');
        expect(second.heard).toEqual([]);
    });

    it('reports null, never undefined or an address of blanks, when every part is cleared', async () => {
        const { heard } = await mountField();
        await open();
        for (const name of PARTS) typeInto(name, name === 'houseNumber' ? '   ' : '');
        await press('Save');
        expect(heard).toEqual([null]);
    });

    it('reads a value the parent changes while the dialog is open at the next opening, not now', async () => {
        const { again, heard } = await mountField();
        await open();
        typeInto('city', 'Bremen');
        await again({ value: { ...hamburg, city: 'Lübeck' } });
        // The draft is the person's, as in the Vue family (probed).
        expect(input('city')?.value).toBe('Bremen');
        await press('Save');
        expect(heard).toEqual([{ ...hamburg, city: 'Bremen' }]);
    });

    it('reads a parent that hands in undefined after a value as cleared, and keeps it controlled', async () => {
        const onValueChange = vi.fn();
        const { rerender, container } = render(
            <AddressField value={hamburg} onValueChange={onValueChange} />,
        );
        expect(lines()).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
        rerender(<AddressField value={undefined} onValueChange={onValueChange} />);
        expect(lines()).toEqual([]);
        expect(container.textContent).toContain('No address yet');
        expect(editButton().textContent?.trim()).toBe('Add');
        fireEvent.click(editButton());
        await settle();
        expect(PARTS.map((name) => input(name)?.value)).toEqual(['', '', '', '', '']);
        typeInto('city', 'Bremen');
        await press('Save');
        expect(onValueChange.mock.calls).toEqual([
            [{ street: '', houseNumber: '', postalCode: '', city: 'Bremen', country: '' }],
        ]);
        // The parent did not take it: the field still shows what the parent holds.
        expect(lines()).toEqual([]);
    });

    it('keeps its own value when it is never given one, and starts from defaultValue', async () => {
        const onValueChange = vi.fn();
        render(<AddressField defaultValue={hamburg} onValueChange={onValueChange} />);
        expect(lines()).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
        fireEvent.click(editButton());
        await settle();
        typeInto('city', 'Bremen');
        await press('Save');
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(lines()).toEqual(['Hafenstraße 12', '20457 Bremen', 'Germany']);
    });

    it('starts empty with neither value nor defaultValue', () => {
        const { container } = render(<AddressField />);
        expect(container.textContent).toContain('No address yet');
    });
});

describe('AddressField, the dialog', () => {
    it('opens with every part filled from the value, each under its own label', async () => {
        await mountField();
        expect(dialog()).toBeNull();
        await open();
        expect(dialog()).not.toBeNull();
        const expected = ['Street', 'Number', 'Postcode', 'City', 'Country'];
        PARTS.forEach((name, index) => {
            expect(input(name)?.value, name).toBe(hamburg[name]);
            expect(input(name)?.labels?.[0]?.textContent?.trim(), name).toBe(expected[index]);
        });
    });

    it('is titled after the field', async () => {
        await mountField({ label: 'Billing address' });
        await open();
        expect(dialog()?.textContent).toContain('Billing address');
        expect(dialog()?.getAttribute('aria-labelledby')).toBeTruthy();
    });

    it('gives each part the span of the approved grid: street wide beside a short number, a short postcode beside a wide city, country across', async () => {
        await mountField();
        await open();
        const spanOf = (name: string) =>
            classes(part(name)).filter((cls) => /^col-span-/.test(cls));
        expect(spanOf('street')).toEqual(['col-span-4']);
        expect(spanOf('houseNumber')).toEqual(['col-span-2']);
        expect(spanOf('postalCode')).toEqual(['col-span-2']);
        expect(spanOf('city')).toEqual(['col-span-4']);
        expect(spanOf('country')).toEqual(['col-span-full']);
        // The rows add up to the six columns of the grid, so a part is never left a gap beside it.
        expect(part('street')?.parentElement?.className).toContain('grid-cols-6');
        expect(part('street')?.getAttribute('data-slot')).toBe('form-field');
        expect(input('street')?.getAttribute('data-slot')).toBe('input');
    });

    it('reads the parts in order: street and number, postcode and city, country', async () => {
        await mountField();
        await open();
        const order = [...document.querySelectorAll('[data-part]')].map((el) =>
            el.getAttribute('data-part'),
        );
        expect(order).toEqual([...PARTS]);
    });

    it('draws the dialog at the md size', async () => {
        await mountField();
        await open();
        expect(classes(dialog())).toContain('max-w-md');
    });

    it('hands back one value on save, every part a string and the typed ones trimmed', async () => {
        const { heard } = await mountField();
        await open();
        typeInto('street', '  Speicherstraße ');
        typeInto('postalCode', '20459');
        await press('Save');
        expect(heard).toEqual([{ ...hamburg, street: 'Speicherstraße', postalCode: '20459' }]);
        expect(dialog()).toBeNull();
    });

    it('hands back nothing on cancel, and starts the next opening from what is stored', async () => {
        const { heard } = await mountField();
        await open();
        typeInto('city', 'Bremen');
        await press('Cancel');
        expect(heard).toEqual([]);
        expect(dialog()).toBeNull();
        await open();
        expect(input('city')?.value).toBe('Hamburg');
    });

    it('hands back nothing when it is closed with the close button', async () => {
        const { heard } = await mountField();
        await open();
        typeInto('city', 'Bremen');
        fireEvent.click(document.querySelector('[data-testid="dialog-close"]')!);
        await settle();
        expect(dialog()).toBeNull();
        expect(heard).toEqual([]);
        await open();
        expect(input('city')?.value).toBe('Hamburg');
    });

    it('saves from Enter in a part, and not while an input method is composing', async () => {
        const { heard } = await mountField();
        await open();
        typeInto('city', 'Bremen');
        fireEvent.keyDown(input('city')!, { key: 'Enter', isComposing: true });
        await settle();
        expect(heard).toEqual([]);
        expect(dialog()).not.toBeNull();
        fireEvent.keyDown(input('city')!, { key: 'Enter' });
        await settle();
        expect(heard).toEqual([{ ...hamburg, city: 'Bremen' }]);
        expect(dialog()).toBeNull();
    });

    it('takes the default of Enter so a surrounding form is not submitted', async () => {
        const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
        render(
            <form onSubmit={onSubmit}>
                <AddressField value={hamburg} />
            </form>,
        );
        await open();
        // The dialog is portalled out of the form, and its buttons are `type="button"`.
        expect(buttonNamed('Save')?.getAttribute('type')).toBe('button');
        expect(buttonNamed('Cancel')?.getAttribute('type')).toBe('button');
        const notPrevented = fireEvent.keyDown(input('city')!, { key: 'Enter' });
        expect(notPrevented).toBe(false);
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('hands back null when every part has been cleared, so a stored address can be removed', async () => {
        const { heard, container } = await mountField();
        await open();
        for (const name of PARTS) typeInto(name, name === 'houseNumber' ? '   ' : '');
        await press('Save');
        expect(heard).toEqual([null]);
        expect(container.textContent).toContain('No address yet');
    });

    it('hands back nothing when there was no address and still is none', async () => {
        const { heard } = await mountField({ value: null });
        await open();
        expect(PARTS.map((name) => input(name)?.value)).toEqual(['', '', '', '', '']);
        await press('Save');
        expect(heard).toEqual([]);
        expect(dialog()).toBeNull();
    });

    it('hands back nothing when an address with nothing in it is saved as it was', async () => {
        const { heard } = await mountField({
            value: { street: '', houseNumber: '', postalCode: '', city: '', country: '' },
        });
        await open();
        await press('Save');
        expect(heard).toEqual([]);
    });

    it('saves an address that was none, as a whole one', async () => {
        const { heard } = await mountField({ value: null });
        await open();
        typeInto('city', 'Hamburg');
        await press('Save');
        expect(heard).toEqual([
            { street: '', houseNumber: '', postalCode: '', city: 'Hamburg', country: '' },
        ]);
    });

    it('opens an address with parts missing with those parts empty, and leaves it alone unless edited', async () => {
        const { heard } = await mountField({
            value: { street: 'Hafenstraße', city: null } as never,
        });
        await open();
        expect(PARTS.map((name) => input(name)?.value)).toEqual(['Hafenstraße', '', '', '', '']);
        await press('Save');
        expect(heard).toEqual([]);
        await open();
        typeInto('postalCode', '20457');
        await press('Save');
        expect(heard).toEqual([
            { street: 'Hafenstraße', houseNumber: '', postalCode: '20457', city: '', country: '' },
        ]);
    });

    it('reads a part that is not a string as empty, in the dialog as it does in the lines', async () => {
        await mountField({ value: { street: 'Hafenstraße', houseNumber: 12 } as never });
        expect(lines()).toEqual(['Hafenstraße']);
        await open();
        expect(input('houseNumber')?.value).toBe('');
    });

    it('reads the model again at each opening', async () => {
        const { again } = await mountField();
        await again({ value: { ...hamburg, city: 'Lübeck' } });
        await open();
        expect(input('city')?.value).toBe('Lübeck');
    });

    it('puts the focus back on its button when the dialog closes, not where it was when it opened', async () => {
        await mountField();
        const elsewhere = document.createElement('button');
        document.body.appendChild(elsewhere);
        elsewhere.focus();
        expect(document.activeElement).toBe(elsewhere);
        await open();
        await press('Cancel');
        await settle();
        expect(document.activeElement).toBe(editButton());
    });
});

describe('AddressField, an abandoned dialog and a double press (Review Focus 5)', () => {
    const edited = async (props: Partial<Props> = {}) => {
        const view = await mountField(props);
        await open();
        typeInto('city', 'Bremen');
        typeInto('street', 'Abandoned');
        return view;
    };
    const reopenedFromValue = async () => {
        await open();
        expect(PARTS.map((name) => input(name)?.value)).toEqual(PARTS.map((name) => hamburg[name]));
    };

    it('Cancel discards the draft, reports nothing, and a reopen starts from the value', async () => {
        const { heard } = await edited();
        await press('Cancel');
        expect(dialog()).toBeNull();
        await reopenedFromValue();
        expect(heard).toEqual([]);
    });

    it('Escape discards the draft, reports nothing, and a reopen starts from the value', async () => {
        const { heard } = await edited();
        await pressEscape();
        expect(dialog()).toBeNull();
        await reopenedFromValue();
        expect(heard).toEqual([]);
    });

    it('a press outside discards the draft, reports nothing, and a reopen starts from the value', async () => {
        const { heard } = await edited();
        await outsidePress();
        expect(dialog()).toBeNull();
        await reopenedFromValue();
        expect(heard).toEqual([]);
    });

    it('Escape and a press outside return the focus to the edit button', async () => {
        await edited();
        await pressEscape();
        expect(document.activeElement).toBe(editButton());
        await open();
        await outsidePress();
        expect(document.activeElement).toBe(editButton());
    });

    it('a save returns the focus to the edit button as well', async () => {
        await mountField();
        await open();
        await press('Save');
        expect(document.activeElement).toBe(editButton());
    });

    it('a confirm with every part empty reports null, as the Vue family does (probed), and once an empty one is stored, nothing', async () => {
        const first = await mountField();
        await open();
        for (const name of PARTS) typeInto(name, '');
        await press('Save');
        expect(first.heard).toEqual([null]);
        // The parent echoed null back: the same save now has nothing to report.
        await open();
        await press('Save');
        expect(first.heard).toEqual([null]);
    });

    it('has no required part: a confirm with one part empty reports the address with that part empty', async () => {
        const { heard } = await mountField();
        await open();
        typeInto('street', '');
        await press('Save');
        expect(heard).toEqual([{ ...hamburg, street: '' }]);
    });

    // Two bare `.click()` calls in one tick, outside `act`: `fireEvent` would apply a state change
    // before the next press and so hide a double report. The first press that reports is the only
    // one heard until the dialog is opened again, as in the Vue family.
    it('a double press on Save reports once', async () => {
        const { heard } = await mountField();
        await open();
        typeInto('city', 'Bremen');
        const save = buttonNamed('Save')!;
        save.click();
        save.click();
        await settle();
        expect(heard).toEqual([{ ...hamburg, city: 'Bremen' }]);
        expect(dialog()).toBeNull();
    });

    it('a double press on Save of a cleared address reports null once', async () => {
        const { heard } = await mountField();
        await open();
        for (const name of PARTS) typeInto(name, '');
        const save = buttonNamed('Save')!;
        save.click();
        save.click();
        await settle();
        expect(heard).toEqual([null]);
    });

    it('reports again after the window, on a field that is still open', async () => {
        vi.useFakeTimers({ toFake: ['performance'] });
        try {
            const { heard } = await mountField();
            await open();
            typeInto('city', 'Bremen');
            buttonNamed('Save')!.click();
            // The dialog is still drawn: the first Save's close lands on the next render.
            vi.advanceTimersByTime(600);
            buttonNamed('Save')!.click();
            await settle();
            expect(heard).toHaveLength(2);
        } finally {
            vi.useRealTimers();
        }
    });

    it('reports again when the same field is opened again', async () => {
        const { heard } = await mountField();
        await open();
        typeInto('city', 'Bremen');
        const save = buttonNamed('Save')!;
        save.click();
        save.click();
        await settle();

        await open();
        typeInto('city', 'Kiel');
        await press('Save');
        expect(heard).toEqual([
            { ...hamburg, city: 'Bremen' },
            { ...hamburg, city: 'Kiel' },
        ]);
    });

    it('a double press on Save with nothing changed reports nothing', async () => {
        const { heard } = await mountField();
        await open();
        const save = buttonNamed('Save')!;
        save.click();
        save.click();
        await settle();
        expect(heard).toEqual([]);
    });

    it('two Enter presses in one tick report once', async () => {
        const { heard } = await mountField();
        await open();
        typeInto('city', 'Bremen');
        const field = input('city')!;
        field.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        field.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(heard).toHaveLength(1);
    });
});

describe('AddressField, errors', () => {
    it('shows a per-part error beside its own field, and marks only that field', async () => {
        await mountField({ fieldErrors: { postalCode: 'Not a postcode' } });
        await open();
        const alert = part('postalCode')?.querySelector('[role="alert"]');
        expect(alert?.textContent).toBe('Not a postcode');
        expect(input('postalCode')?.getAttribute('aria-invalid')).toBe('true');
        expect(input('postalCode')?.getAttribute('aria-describedby')).toBe(alert?.id);
        for (const other of PARTS.filter((name) => name !== 'postalCode')) {
            expect(part(other)?.querySelector('[role="alert"]'), other).toBeNull();
            expect(input(other)?.getAttribute('aria-invalid'), other).toBeNull();
        }
    });

    it('names every rejected part on the field itself while the dialog is closed, by the label its input carries', async () => {
        const { container } = await mountField({
            error: 'The address is not valid',
            fieldErrors: { postalCode: 'Not a postcode', houseNumber: 'Required' },
        });
        const alert = container.querySelector('[role="alert"]')!;
        expect(alert.textContent).toContain('The address is not valid');
        expect(alert.textContent).toContain('Postcode: Not a postcode');
        expect(alert.textContent).toContain('Number: Required');
        expect(alert.textContent).not.toContain('Street');
        for (const token of ['text-destructive', 'grid', 'gap-0.5', 'text-sm']) {
            expect(classes(alert), token).toContain(token);
        }
    });

    it('says it once: the part summary leaves the field while the dialog is open', async () => {
        const { container } = await mountField({
            error: 'The address is not valid',
            fieldErrors: { postalCode: 'Not a postcode' },
        });
        await open();
        expect(container.querySelector('[role="alert"]')).toBeNull();
        const all = [...document.querySelectorAll('[role="alert"]')].map((el) => el.textContent);
        expect(all.filter((text) => text?.includes('Not a postcode'))).toHaveLength(1);
        expect(all.filter((text) => text?.includes('The address is not valid'))).toHaveLength(1);
    });

    it('brings the field errors back when the dialog is cancelled', async () => {
        const { container } = await mountField({ fieldErrors: { city: 'Unknown city' } });
        await open();
        await press('Cancel');
        expect(container.querySelector('[role="alert"]')?.textContent).toContain(
            'City: Unknown city',
        );
    });

    it('shows nothing when there is no error, and ignores an empty message', async () => {
        const { container } = await mountField({ fieldErrors: { city: '' }, error: '' });
        expect(container.querySelector('[role="alert"]')).toBeNull();
        await open();
        expect(document.querySelector('[role="alert"]')).toBeNull();
        expect(input('city')?.getAttribute('aria-invalid')).toBeNull();
    });
});

describe('AddressField, disabled', () => {
    it('disables its button and opens nothing', async () => {
        await mountField({ disabled: true });
        expect(editButton().disabled).toBe(true);
        // A disabled button does not click in a real browser, and `fireEvent` still dispatches,
        // so the handler's own guard is what is under test.
        editButton().dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        expect(dialog()).toBeNull();
    });

    it('closes an open dialog without handing anything back when it becomes disabled', async () => {
        const { heard, again } = await mountField();
        await open();
        typeInto('city', 'Bremen');
        await again({ disabled: true });
        expect(dialog()).toBeNull();
        expect(heard).toEqual([]);
    });

    it('leaves the focus on the document when it closes the dialog by becoming disabled', async () => {
        // The edit button the focus goes back to is disabled by then and cannot take it, and the
        // close's own return is cancelled, so the focus falls to the body. The Vue family does
        // the same (probed: closed, focus on the body, nothing reported).
        const { heard, again } = await mountField();
        await open();
        await again({ disabled: true });
        await settle();
        expect(dialog()).toBeNull();
        expect(editButton().disabled).toBe(true);
        expect(document.activeElement).toBe(document.body);
        expect(heard).toEqual([]);
    });
});

describe('AddressField, wording', () => {
    it('takes its words from the labels contract, and a language provided above it', () => {
        const { container } = render(
            <UiLabelsProvider
                labels={{ addressFieldEmpty: 'Noch keine Adresse', addressFieldAdd: 'Hinzufügen' }}
            >
                <AddressField value={null} />
            </UiLabelsProvider>,
        );
        expect(container.textContent).toContain('Noch keine Adresse');
        expect(editButton().textContent?.trim()).toBe('Hinzufügen');
    });

    it('overrides member by member, and the rest keep the contract wording', async () => {
        const { container } = await mountField({
            value: null,
            labels: { addressFieldAdd: 'Insert', addressFieldPostalCode: 'ZIP' },
        });
        expect(editButton().textContent?.trim()).toBe('Insert');
        expect(container.textContent).toContain('No address yet');
        await open();
        expect(input('postalCode')?.labels?.[0]?.textContent?.trim()).toBe('ZIP');
        expect(input('street')?.labels?.[0]?.textContent?.trim()).toBe('Street');
    });

    it('does not let a member given as undefined blank the contract wording', async () => {
        const { container } = await mountField({
            value: null,
            labels: { addressFieldAdd: undefined, addressFieldEmpty: undefined },
        });
        expect(editButton().textContent?.trim()).toBe('Add');
        expect(container.textContent).toContain('No address yet');
        await open();
        expect(buttonNamed('Save')).toBeDefined();
        expect(buttonNamed('Cancel')).toBeDefined();
    });

    it('takes the dialog Cancel from the contract only, and the Save word from labels', async () => {
        render(
            <UiLabelsProvider labels={{ cancel: 'Abbrechen' }}>
                <AddressField value={hamburg} labels={{ addressFieldSave: 'Store' }} />
            </UiLabelsProvider>,
        );
        await open();
        expect(buttonNamed('Abbrechen')).toBeDefined();
        expect(buttonNamed('Store')).toBeDefined();
    });

    it('names a rejected part with the overridden label', async () => {
        const { container } = await mountField({
            labels: { addressFieldPostalCode: 'ZIP' },
            fieldErrors: { postalCode: 'Bad' },
        });
        expect(container.querySelector('[role="alert"]')?.textContent).toContain('ZIP: Bad');
    });
});

describe('AddressField, what a consumer can and cannot set', () => {
    it('lands the ref on the outer element', async () => {
        const ref = createRef<HTMLDivElement>();
        const { container } = await mountField({ ref });
        expect(ref.current).toBe(container.firstElementChild);
        expect(ref.current?.contains(editButton())).toBe(true);
    });

    // The dialog is portalled to the end of `body`, outside the outer element, and the dialog
    // surface stops React's dispatch at its portal (ADR 0024), so a press or a key inside the
    // dialog does not reach the handlers given to the field, as in the Vue family, where the
    // teleported dialog is outside that element for its listeners too.
    it('keeps a press and a key inside its dialog from the handlers given to the field', async () => {
        const onClick = vi.fn();
        const onKeyDown = vi.fn();
        const { container, heard } = await mountField({ onClick, onKeyDown });
        await open();
        // The edit button is inside the outer element, so its own press reaches the handler.
        expect(onClick).toHaveBeenCalledTimes(1);
        const field = container.firstElementChild!;
        expect(field.contains(dialog())).toBe(false);
        fireEvent.click(input('city')!);
        expect(onClick).toHaveBeenCalledTimes(1);
        typeInto('city', 'Bremen');
        // Enter still saves; the key goes no further than the dialog.
        fireEvent.keyDown(input('city')!, { key: 'Enter' });
        await settle();
        expect(heard).toHaveLength(1);
        expect(onKeyDown).not.toHaveBeenCalled();
    });

    it('lets a consumer className win through tailwind-merge, on the outer element', async () => {
        const { container } = await mountField({ className: 'gap-4 max-w-sm' });
        const root = container.firstElementChild!;
        expect(classes(root)).toContain('grid');
        expect(classes(root)).toContain('gap-4');
        expect(classes(root)).not.toContain('gap-1.5');
        expect(classes(root)).toContain('max-w-sm');
    });

    it('lands a data attribute on the outer element, where the Vue fallthrough lands it', async () => {
        const { container } = await mountField({ 'data-x': 'y', id: 'mine' } as Partial<Props>);
        const root = container.firstElementChild!;
        expect(root.getAttribute('data-x')).toBe('y');
        expect(root.getAttribute('id')).toBe('mine');
        expect(container.querySelectorAll('[data-x]')).toHaveLength(1);
    });

    it('writes no data-slot on the outer element: a consumer one lands there and the parts keep theirs', async () => {
        const { container } = await mountField({ 'data-slot': 'mine' } as Partial<Props>);
        expect(container.firstElementChild?.getAttribute('data-slot')).toBe('mine');
        expect(editButton().getAttribute('data-slot')).toBe('button');
        await open();
        expect(part('street')?.getAttribute('data-slot')).toBe('form-field');
        expect(input('street')?.getAttribute('data-slot')).toBe('input');
    });

    it('erases nothing it writes when a consumer prop is undefined', async () => {
        const { container } = await mountField({
            className: undefined,
            summary: undefined,
            error: undefined,
            fieldErrors: undefined,
            label: undefined,
            labels: undefined,
            disabled: undefined,
            editIcon: undefined,
            'aria-label': undefined,
            role: undefined,
        } as Partial<Props>);
        expect(classes(container.firstElementChild)).toContain('grid');
        expect(container.querySelector('[role="group"]')).not.toBeNull();
        expect(editButton().getAttribute('aria-label')).toBe('Edit, Address');
        expect(editButton().querySelector('svg')).not.toBeNull();
        expect(lines()).toEqual(['Hafenstraße 12', '20457 Hamburg', 'Germany']);
        await open();
        expect(dialog()).not.toBeNull();
    });
});

describe('AddressField, an extra line and a default country', () => {
    const riverside = {
        street: 'Mill Lane',
        houseNumber: '4',
        addition: 'c/o Riverside Cycles\nRear entrance, courtyard',
        postalCode: '10115',
        city: 'Berlin',
        country: 'Germany',
    };
    const textarea = () => part('addition')?.querySelector<HTMLTextAreaElement>('textarea') ?? null;
    const typeAddition = (value: string) => fireEvent.change(textarea()!, { target: { value } });

    it("keeps today's output without the new props", async () => {
        const { heard } = await mountField({ value: riverside });
        expect(lines()).toEqual(['Mill Lane 4', '10115 Berlin', 'Germany']);
        await open();
        expect(document.querySelectorAll('[role="dialog"] input')).toHaveLength(5);
        expect(part('addition')).toBeNull();
        typeInto('city', 'Potsdam');
        await press('Save');
        expect(heard).toEqual([
            {
                street: 'Mill Lane',
                houseNumber: '4',
                postalCode: '10115',
                city: 'Potsdam',
                country: 'Germany',
            },
        ]);
    });

    it('edits an addition in a textarea across the grid', async () => {
        await mountField({ value: riverside, withAddition: true });
        await open();
        const names = [...document.querySelectorAll('[role="dialog"] [data-part]')].map((el) =>
            el.getAttribute('data-part'),
        );
        expect(names).toEqual([
            'street',
            'houseNumber',
            'addition',
            'postalCode',
            'city',
            'country',
        ]);
        expect(classes(part('addition'))).toContain('col-span-full');
        expect(textarea()!.getAttribute('rows')).toBe('2');
        expect(textarea()!.value).toBe(riverside.addition);
        const label = part('addition')!.querySelector('label')!;
        expect(label.textContent?.trim()).toBe('Additional line');
        expect(label.getAttribute('for')).toBe(textarea()!.id);
    });

    it('shows the addition in the summary', async () => {
        await mountField({ value: riverside, withAddition: true });
        expect(lines()).toEqual([
            'Mill Lane 4',
            'c/o Riverside Cycles',
            'Rear entrance, courtyard',
            '10115 Berlin',
            'Germany',
        ]);
    });

    it('summarises an address holding only its addition without the default country', async () => {
        await mountField({
            value: {
                street: '',
                houseNumber: '',
                addition: 'c/o Riverside Cycles',
                postalCode: '',
                city: '',
                country: 'Germany',
            },
            withAddition: true,
            defaultCountry: 'Germany',
        });
        expect(lines()).toEqual(['c/o Riverside Cycles']);
    });

    it('keeps a default country beside other parts and a different country beside an addition', async () => {
        await mountField({ value: riverside, withAddition: true, defaultCountry: 'Germany' });
        expect(lines().at(-1)).toBe('Germany');
        cleanup();
        await mountField({
            value: {
                ...riverside,
                street: '',
                houseNumber: '',
                postalCode: '',
                city: '',
                country: 'Austria',
            },
            withAddition: true,
            defaultCountry: 'Germany',
        });
        expect(lines().at(-1)).toBe('Austria');
    });

    it('names the addition in the error summary', async () => {
        await mountField({
            value: riverside,
            withAddition: true,
            fieldErrors: { addition: 'Too long.' },
        });
        expect(document.querySelector('[role="alert"]')!.textContent).toContain(
            'Additional line: Too long.',
        );
    });

    it('emits six keys with withAddition', async () => {
        const { heard } = await mountField({ value: hamburg, withAddition: true });
        await open();
        typeAddition('  Side door  ');
        await press('Save');
        expect(heard).toEqual([{ ...hamburg, addition: 'Side door' }]);
        await open();
        typeAddition('');
        typeInto('street', 'Quay Road');
        await press('Save');
        expect(heard[1]).toEqual({ ...hamburg, street: 'Quay Road', addition: '' });
    });

    it('does not save on Enter in the addition', async () => {
        const { heard } = await mountField({ value: hamburg, withAddition: true });
        await open();
        const kept = fireEvent.keyDown(textarea()!, { key: 'Enter' });
        await settle();
        expect(kept).toBe(true);
        expect(heard).toEqual([]);
        expect(dialog()).not.toBeNull();
    });

    it('prefills an empty country on open', async () => {
        await mountField({ value: { ...hamburg, country: '' }, defaultCountry: 'Germany' });
        await open();
        expect(input('country')!.value).toBe('Germany');
    });

    it('emits nothing when only the prefilled country differs', async () => {
        const { heard } = await mountField({
            value: { ...hamburg, country: '' },
            defaultCountry: 'Germany',
        });
        await open();
        await press('Save');
        expect(heard).toEqual([]);
        await open();
        typeInto('houseNumber', '14');
        await press('Save');
        expect(heard).toEqual([{ ...hamburg, houseNumber: '14', country: 'Germany' }]);
    });

    it('emits null for an address of only the default country', async () => {
        const { heard } = await mountField({ defaultCountry: 'Germany' });
        await open();
        for (const name of ['street', 'houseNumber', 'postalCode', 'city']) typeInto(name, '');
        await press('Save');
        expect(heard).toEqual([null]);
    });

    it('reads a stored address of only the default country as no address', async () => {
        const blankButCountry = {
            street: '',
            houseNumber: '',
            postalCode: '',
            city: '',
            country: 'Germany',
        };
        const { heard, container } = await mountField({
            value: blankButCountry,
            defaultCountry: ' Germany ',
        });
        expect(lines()).toEqual([]);
        expect(container.textContent).toContain('No address yet');
        expect(editButton().textContent).toContain('Add');
        expect(heard).toEqual([]);
        await open();
        await press('Save');
        expect(heard).toEqual([]);
    });

    it('keeps a stored country over the default', async () => {
        const { heard } = await mountField({
            value: { ...hamburg, country: 'Denmark' },
            defaultCountry: 'Germany',
        });
        expect(lines()).toContain('Denmark');
        await open();
        expect(input('country')!.value).toBe('Denmark');
        await press('Save');
        expect(heard).toEqual([]);
    });
});

/**
 * Issue 188: the field's dialog over a container of the application's own that closes on a
 * `document` keydown and skips a cancelled key. The first Escape closes the dialog alone.
 */
describe('AddressField over a container that closes on a document Escape', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    it('closes only its dialog, and puts the focus back on the edit button', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const { heard } = await mountField();
        act(() => editButton().focus());
        await open();
        const focused = document.activeElement as HTMLElement;
        expect(dialog()?.contains(focused)).toBe(true);

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => void focused.dispatchEvent(event));
        await settle();

        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(editButton());
        expect(heard).toEqual([]);
    });
});
