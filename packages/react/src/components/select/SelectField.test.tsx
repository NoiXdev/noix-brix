import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { FormField } from '../form-field';
import { SelectField } from './SelectField';
import type { SelectFieldOption } from './types';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const sizes: readonly SelectFieldOption[] = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
    { value: 'xl', label: 'XL', disabled: true },
];

/** The engine mounts the list on a layout effect and positions it on another turn. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const trigger = (): HTMLButtonElement =>
    document.querySelector<HTMLButtonElement>('[data-slot="select-trigger"]')!;
const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];

/** A pointer press on the trigger, the event the engine opens on. */
async function open(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

async function choose(name: string): Promise<void> {
    await open();
    fireEvent.click(screen.getByRole('option', { name }));
    await settle();
}

describe('SelectField', () => {
    it('draws one tag as a full-width select', () => {
        render(<SelectField options={sizes} />);
        const classes = trigger().className.split(/\s+/);
        expect(classes).toContain('w-full');
        expect(classes).not.toContain('w-fit');
    });

    it('lists the options and chooses one', async () => {
        const onValueChange = vi.fn();
        render(<SelectField options={sizes} onValueChange={onValueChange} />);
        await choose('Medium');
        expect(onValueChange.mock.calls).toEqual([['m']]);
    });

    it('draws a disabled option disabled', async () => {
        render(<SelectField options={sizes} />);
        await open();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'Small',
            'Medium',
            'Large',
            'XL',
        ]);
        expect(screen.getByRole('option', { name: 'XL' }).getAttribute('aria-disabled')).toBe(
            'true',
        );
    });

    it("uses the label contract's placeholder", () => {
        const { unmount } = render(
            <UiLabelsProvider labels={{ selectPlaceholder: 'Pick a size…' }}>
                <SelectField options={sizes} />
            </UiLabelsProvider>,
        );
        expect(trigger().textContent).toBe('Pick a size…');
        unmount();
        render(<SelectField options={sizes} />);
        expect(trigger().textContent).toBe('Select…');
    });

    it('takes a placeholder of its own', () => {
        render(<SelectField options={sizes} placeholder="Frame size" />);
        expect(trigger().textContent).toBe('Frame size');
    });

    it('does not draw an option with an empty value', async () => {
        render(<SelectField options={[{ value: '', label: 'None' }, ...sizes]} />);
        await open();
        expect(options().map((o) => o.textContent?.trim())).not.toContain('None');
        expect(options()).toHaveLength(4);
    });

    it('lands id, aria-describedby and aria-invalid on the trigger', () => {
        const { container } = render(
            <FormField
                label="Frame size"
                error="Choose a size."
                note="Measured from the seat tube."
            >
                {({ id, describedBy }) => (
                    <SelectField
                        id={id}
                        aria-describedby={describedBy}
                        aria-invalid="true"
                        options={sizes}
                    />
                )}
            </FormField>,
        );
        const button = trigger();
        expect(screen.getByRole('combobox', { name: 'Frame size' })).toBe(button);
        const described = button.getAttribute('aria-describedby')!.split(' ');
        const texts = described.map((id) => document.getElementById(id)?.textContent?.trim());
        expect(texts).toEqual(['Measured from the seat tube.', 'Choose a size.']);
        expect(button.getAttribute('aria-invalid')).toBe('true');
        expect(button.className.split(/\s+/)).toContain('aria-invalid:border-destructive');
        expect(container.querySelectorAll('[aria-invalid]')).toHaveLength(1);
    });

    it('disables the trigger', () => {
        render(<SelectField options={sizes} disabled />);
        expect(trigger().disabled).toBe(true);
    });

    it('keeps a value the options do not hold', async () => {
        const onValueChange = vi.fn();
        render(
            <SelectField
                options={sizes}
                value="xxl"
                placeholder="Frame size"
                onValueChange={onValueChange}
            />,
        );
        await settle();
        expect(onValueChange).not.toHaveBeenCalled();
        // The placeholder's words, as the Vue field shows them; the trigger is not marked as
        // showing a placeholder, because a value is held.
        expect(document.querySelector('[data-slot="select-value"]')!.textContent).toBe(
            'Frame size',
        );
        expect(trigger().hasAttribute('data-placeholder')).toBe(false);
    });

    it('keeps a starting value the options do not hold, and shows a chosen one after it', async () => {
        render(<SelectField options={sizes} defaultValue="xxl" placeholder="Frame size" />);
        await settle();
        expect(document.querySelector('[data-slot="select-value"]')!.textContent).toBe(
            'Frame size',
        );
        await choose('Large');
        expect(trigger().textContent).toBe('Large');
    });

    it('keeps its own value when uncontrolled', async () => {
        render(<SelectField options={sizes} />);
        await choose('Large');
        expect(trigger().textContent).toBe('Large');
    });

    it('follows a parent that owns the value', async () => {
        let seen = '';
        function Host() {
            const [value, setValue] = useState('s');
            seen = value;
            return <SelectField options={sizes} value={value} onValueChange={setValue} />;
        }
        render(<Host />);
        expect(trigger().textContent).toBe('Small');
        await choose('Medium');
        expect(seen).toBe('m');
        expect(trigger().textContent).toBe('Medium');
    });

    it('submits through name', async () => {
        render(
            <form>
                <SelectField options={sizes} name="frame" defaultValue="l" required />
            </form>,
        );
        await settle();
        const form = document.querySelector('form')!;
        expect(new FormData(form).get('frame')).toBe('l');
        expect(form.querySelector('select')?.required).toBe(true);
    });

    it('merges a consumer class on the trigger', () => {
        render(<SelectField options={sizes} className="w-64" />);
        const classes = trigger().className.split(/\s+/);
        expect(classes).toContain('w-64');
        expect(classes).not.toContain('w-full');
    });

    it('takes the small size', () => {
        render(<SelectField options={sizes} size="sm" />);
        expect(trigger().getAttribute('data-size')).toBe('sm');
    });

    it('follows the documented test path', async () => {
        const onValueChange = vi.fn();
        render(
            <FormField label="Frame size">
                {({ id, describedBy }) => (
                    <SelectField
                        id={id}
                        aria-describedby={describedBy}
                        options={sizes}
                        onValueChange={onValueChange}
                    />
                )}
            </FormField>,
        );
        // Find the trigger by its role and name, open it with a pointer press, press the option.
        fireEvent.pointerDown(screen.getByRole('combobox', { name: 'Frame size' }), {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
        });
        await settle();
        fireEvent.click(await screen.findByRole('option', { name: 'Medium' }));
        expect(onValueChange).toHaveBeenCalledWith('m');
    });
});
