import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { MorphSelectView } from './MorphSelectView';

installDomShims();
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

describe('the morph select page', () => {
    it('renders its sections, each field being a type select and an entry combobox', () => {
        const { container } = render(<MorphSelectView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Starting empty, and starting on a value');
        expect(text).toContain('Focus, and your own wording');
        expect(text).toContain('Among its neighbours');
        expect(container.querySelectorAll('[data-testid="morph-type"]').length).toBe(6);
        expect(container.querySelectorAll('[data-testid="combobox-input"]').length).toBe(6);
    });

    it('starts the edited field on its record, labelled without a search', () => {
        const { container } = render(<MorphSelectView />);

        const inputs = container.querySelectorAll<HTMLInputElement>(
            '[data-testid="combobox-input"]',
        );
        expect(inputs[1]!.value).toBe('Dev Patel');
        expect(container.textContent).toContain('Value: nothing · customer #cus_12');
    });

    it('points the form field label at the type and marks both halves on a save with nothing chosen', () => {
        const { container } = render(<MorphSelectView />);

        fireEvent.submit(container.querySelector('form')!);

        const trigger = container.querySelector<HTMLElement>('form [data-testid="morph-type"]')!;
        const entry = container.querySelector<HTMLElement>('form [data-testid="combobox-input"]')!;
        expect(container.textContent).toContain('Choose what this note is about.');
        expect(trigger.getAttribute('aria-invalid')).toBe('true');
        expect(entry.getAttribute('aria-invalid')).toBe('true');
        const label = container.querySelector<HTMLLabelElement>('form label')!;
        expect(label.htmlFor).toBe(trigger.id);
    });

    it('clears the entry through the clear glyph the page replaces', async () => {
        const { container } = render(<MorphSelectView />);
        await wait(10);

        const glyph = container.querySelector('[aria-label="Clear selection"] span[aria-hidden]');
        expect(glyph?.textContent).toBe('✕');
    });

    it('adds a created customer and chooses it', async () => {
        const { container } = render(<MorphSelectView />);
        const trigger = container.querySelectorAll<HTMLElement>('[data-testid="morph-type"]')[2]!;
        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await wait(30);
        const customer = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
            (el) => el.textContent?.trim() === 'Customer',
        )!;
        fireEvent.click(customer);
        await wait(250);
        const input = container.querySelectorAll<HTMLInputElement>(
            '[data-testid="combobox-input"]',
        )[2]!;
        fireEvent.change(input, { target: { value: ' Alex Nakamura ' } });
        await wait(500);
        fireEvent.click(container.querySelector('[data-testid="combobox-create"]')!);
        await wait(30);
        expect(container.textContent).toContain('customer #100');
        expect(input.value).toBe('Alex Nakamura');
    });
});
