import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { SwitchField } from './SwitchField';

installDomShims();
afterEach(cleanup);

const control = (): HTMLElement => screen.getByRole('switch');
const description = (root: HTMLElement): HTMLElement =>
    root.querySelector('[data-slot="switch-field-description"]') as HTMLElement;

describe('SwitchField', () => {
    it('names the switch by its label', () => {
        render(<SwitchField label="Text the customer" />);
        expect(screen.getByRole('switch', { name: 'Text the customer' })).toBeTruthy();
    });

    it('describes the switch with the description', () => {
        render(
            <SwitchField
                label="Text the customer"
                description="Sent once, when the job is marked done."
            />,
        );
        expect(
            screen.getByRole('switch', { description: 'Sent once, when the job is marked done.' }),
        ).toBeTruthy();
    });

    it("joins a consumer's aria-describedby", () => {
        render(
            <>
                <p id="sms-cost">Each text costs the workshop.</p>
                <SwitchField
                    label="Text the customer"
                    description="Sent once, when the job is marked done."
                    aria-describedby="sms-cost"
                />
            </>,
        );
        expect(control().getAttribute('aria-describedby')!.split(' ')[0]).toBe('sms-cost');
        expect(
            screen.getByRole('switch', {
                description:
                    'Each text costs the workshop. Sent once, when the job is marked done.',
            }),
        ).toBeTruthy();
    });

    it('toggles from the label', () => {
        const onValueChange = vi.fn();
        render(
            <SwitchField label="Text the customer" value={false} onValueChange={onValueChange} />,
        );
        fireEvent.click(screen.getByText('Text the customer'));
        expect(onValueChange.mock.calls).toEqual([[true]]);
    });

    it('toggles from the description', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                value={false}
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(description(container));
        expect(onValueChange.mock.calls).toEqual([[true]]);
    });

    it('does not toggle when a press ends a text selection in the description', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                value={false}
                onValueChange={onValueChange}
            />,
        );
        const selection = vi
            .spyOn(window, 'getSelection')
            .mockReturnValue({ toString: () => 'Sent' } as Selection);
        try {
            fireEvent.click(description(container));
            expect(onValueChange).not.toHaveBeenCalled();
        } finally {
            selection.mockRestore();
        }
    });

    it('does not toggle twice from the switch', () => {
        const onValueChange = vi.fn();
        render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                value={false}
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(control());
        expect(onValueChange.mock.calls).toEqual([[true]]);
    });

    it('does nothing when disabled', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                value={false}
                disabled
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(screen.getByText('Text the customer'));
        fireEvent.click(description(container));
        fireEvent.click(control());
        expect(onValueChange).not.toHaveBeenCalled();
        const label = container.querySelector('label')!;
        expect(label.className.split(/\s+/)).toEqual(
            expect.arrayContaining(['opacity-50', 'cursor-not-allowed']),
        );
    });

    it('keeps its own value when uncontrolled', () => {
        render(<SwitchField label="Text the customer" />);
        expect(control().getAttribute('aria-checked')).toBe('false');
        fireEvent.click(screen.getByText('Text the customer'));
        expect(control().getAttribute('aria-checked')).toBe('true');
    });

    it('follows the parent when it accepts the change', () => {
        function Parent() {
            const [on, setOn] = useState(true);
            return <SwitchField label="Text the customer" value={on} onValueChange={setOn} />;
        }
        render(<Parent />);
        fireEvent.click(control());
        expect(control().getAttribute('aria-checked')).toBe('false');
    });

    it('lands the id on the switch', () => {
        const { container } = render(
            <SwitchField label="Text the customer" id="notify-done" data-testid="notify" />,
        );
        expect(control().id).toBe('notify-done');
        expect(control().getAttribute('data-testid')).toBe('notify');
        expect(container.querySelector('label')!.getAttribute('for')).toBe('notify-done');
    });

    it('merges a consumer class on the row', () => {
        const { container } = render(
            <SwitchField label="Text the customer" className="max-w-sm" style={{ marginTop: 4 }} />,
        );
        const row = container.querySelector<HTMLElement>('[data-slot="switch-field"]')!;
        expect(row.className.split(/\s+/)).toEqual(expect.arrayContaining(['grid', 'max-w-sm']));
        expect(row.style.marginTop).toBe('4px');
        expect(control().className).not.toContain('max-w-sm');
    });

    it('sets the small switch on the label line', () => {
        const { unmount } = render(<SwitchField label="Text the customer" size="sm" />);
        expect(control().className.split(/\s+/)).toContain('mt-0.5');
        unmount();
        render(<SwitchField label="Text the customer" />);
        expect(control().className.split(/\s+/)).not.toContain('mt-0.5');
    });

    it("runs a consumer's onClick on the switch first and its own report after", () => {
        const order: string[] = [];
        render(
            <SwitchField
                label="Text the customer"
                onClick={() => order.push('consumer')}
                onValueChange={() => order.push('own')}
            />,
        );
        fireEvent.click(control());
        expect(order).toEqual(['consumer', 'own']);
    });
});
