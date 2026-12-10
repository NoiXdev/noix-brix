import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Switch } from '../switch';
import { SettingsCard } from './SettingsCard';
import { SettingsRow, type SettingsRowSlotProps } from './SettingsRow';

afterEach(cleanup);

describe('SettingsRow', () => {
    it('wires the label, the hint and the error', () => {
        const { container } = render(
            <SettingsRow
                label="Closing time"
                hint="The last booking slot ends here."
                error="Enter a time between 00:00 and 23:59."
                id="closing"
            >
                {(field) => <input {...field.attrs} />}
            </SettingsRow>,
        );
        const input = container.querySelector('input')!;
        const label = container.querySelector('label')!;
        expect(label.getAttribute('for')).toBe(input.id);
        expect(input.id).toBe('closing');
        const hint = container.querySelector('p:not([role])')!;
        const error = container.querySelector('[role="alert"]')!;
        expect(hint.id).toBe('closing-hint');
        expect([...hint.classList]).toEqual(['text-muted-foreground', 'mt-0.5', 'text-xs']);
        expect(input.getAttribute('aria-describedby')).toBe(`${hint.id} ${error.id}`);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-labelledby')).toBe(label.id);
        expect(error.textContent).toBe('Enter a time between 00:00 and 23:59.');
        expect([...error.classList]).toEqual(['text-destructive', 'mt-1', 'text-xs']);
    });

    it('hands a switch its label id', () => {
        const { container } = render(
            <SettingsRow label="Open on Saturdays" align="end">
                {(field) => <Switch aria-labelledby={field.labelId} id={field.id} />}
            </SettingsRow>,
        );
        const control = container.querySelector('[role="switch"]')!;
        expect(control.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id);
        expect(control.parentElement?.className).toContain('justify-end');
    });

    it('names a switch it binds whole', () => {
        const { container } = render(
            <SettingsRow
                label="Open on Saturdays"
                hint="Bookings on Saturday mornings."
                align="end"
            >
                {(field) => <Switch {...field.attrs} />}
            </SettingsRow>,
        );
        const control = container.querySelector('[role="switch"]')!;
        expect(control.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id);
        expect(control.getAttribute('aria-describedby')).toBe(container.querySelector('p')!.id);
    });

    it('stacks below sm', () => {
        const { container } = render(
            <SettingsRow label="Workshop name">
                {(field) => <input {...field.attrs} />}
            </SettingsRow>,
        );
        const root = container.firstElementChild!;
        expect(root.getAttribute('data-slot')).toBe('settings-row');
        expect(root.classList.contains('grid-cols-1')).toBe(true);
        expect([...root.classList].some((name) => name.startsWith('sm:grid-cols-['))).toBe(true);
    });

    it("keeps today's nothing without hint or error", () => {
        let seen: SettingsRowSlotProps | undefined;
        const { container } = render(
            <SettingsRow label="Workshop name">
                {(field) => {
                    seen = field;
                    return <input {...field.attrs} />;
                }}
            </SettingsRow>,
        );
        expect(seen?.describedBy).toBeUndefined();
        expect(seen?.invalid).toBe(false);
        expect(Object.keys(seen!.attrs)).toEqual(['id', 'aria-labelledby']);
        expect(container.querySelector('p')).toBeNull();
        expect(container.querySelector('input')!.hasAttribute('aria-describedby')).toBe(false);
    });

    it('generates an id when given none', () => {
        const { container } = render(
            <SettingsRow label="Workshop name">
                {(field) => <input {...field.attrs} />}
            </SettingsRow>,
        );
        const id = container.querySelector('input')!.id;
        expect(id).toBeTruthy();
        expect(container.querySelector('label')!.getAttribute('for')).toBe(id);
    });
});

describe('SettingsCard', () => {
    it('draws its heading, description, rows and footer on an unclipped card', () => {
        const { container } = render(
            <SettingsCard
                title="Opening hours"
                description="Shown on receipts."
                footer={<div data-testid="footer" />}
            >
                <SettingsRow label="Workshop name">{() => <input />}</SettingsRow>
            </SettingsCard>,
        );
        const card = container.firstElementChild!;
        expect(card.getAttribute('data-slot')).toBe('card');
        expect([...card.classList]).toEqual(
            expect.arrayContaining(['gap-0', 'py-0', 'overflow-visible']),
        );
        expect(card.classList.contains('overflow-hidden')).toBe(false);
        expect(container.querySelector('h2')!.textContent).toBe('Opening hours');
        expect(container.querySelector('p')!.textContent).toBe('Shown on receipts.');
        expect([...card.children].at(-1)?.getAttribute('data-testid')).toBe('footer');
        expect(container.querySelector('[data-slot="settings-row"]')).not.toBeNull();
    });

    it('takes another heading level', () => {
        const { container } = render(<SettingsCard title="Opening hours" titleAs="h3" />);
        expect(container.querySelector('h2')).toBeNull();
        expect(container.querySelector('h3')!.textContent).toBe('Opening hours');
    });
});
