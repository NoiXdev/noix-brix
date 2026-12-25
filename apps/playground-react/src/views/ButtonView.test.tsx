import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ButtonView } from './ButtonView';

afterEach(cleanup);

describe('the button page', () => {
    it('renders its four sections and the family it takes its facts from', () => {
        const { container } = render(<ButtonView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('Every variant');
        expect(text).toContain('Disabled and invalid');
        expect(text).toContain('Beside a field, a checkbox and a pair of buttons');
        expect(text).toContain('Rendered as something else');
    });

    it('draws the real button, as an anchor where the page asks for one', () => {
        const { container } = render(<ButtonView />);

        const anchors = container.querySelectorAll('a[data-slot="button"]');
        expect(anchors).toHaveLength(2);
        for (const anchor of Array.from(anchors)) {
            expect(anchor.getAttribute('href')).toBe('#/');
            expect(anchor.querySelector('button')).toBeNull();
        }
        // Nine variants twice in the first block and twice in the states block, one glyph
        // button more per variant, and the rest of the page.
        expect(container.querySelectorAll('button[data-slot="button"]').length).toBeGreaterThan(40);
    });

    it('draws the solid destructive ink on the button, the wash under the pointer and a choice', () => {
        const { container } = render(<ButtonView />);
        const block = container.querySelector('[data-testid="button-destructive-ink"]')!;
        expect([...block.querySelectorAll('button')].map((button) => button.textContent)).toEqual([
            'Cancel',
            'Scrap the frame',
            'Remove part',
        ]);
        expect(block.querySelector('[data-variant="destructive-solid"]')!.classList).toContain(
            'text-destructive-foreground',
        );
        expect(block.querySelector('[data-variant="destructive"]')!.classList).toContain(
            'hover:text-destructive-foreground',
        );
        const scrap = [...block.querySelectorAll('[data-testid="button-solid-choice"] span')].find(
            (span) => span.textContent?.trim() === 'Scrap',
        )!;
        expect(scrap.classList).toContain('bg-destructive');
        expect(scrap.classList).toContain('text-destructive-foreground');
    });

    it('draws the solid destructive variant, beside the wash on a panel, and in a danger dialog', async () => {
        const { container } = render(<ButtonView />);
        const block = container.querySelector('[data-testid="button-solid"]')!;
        const solid = block.querySelectorAll(
            '[data-slot="button"][data-variant="destructive-solid"]',
        );
        expect(solid.length).toBe(5);
        expect(block.querySelector('[data-variant="destructive"]')?.textContent).toBe(
            'Remove parts',
        );
        const open = Array.from(block.querySelectorAll('button')).find(
            (button) => button.textContent === 'Delete job 1042…',
        )!;
        await act(async () => {
            fireEvent.click(open);
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        const dialog = document.querySelector('[role="alertdialog"]')!;
        expect(dialog.textContent).toContain('Delete job 1042?');
        const confirm = Array.from(dialog.querySelectorAll('button')).find(
            (button) => button.textContent === 'Delete job',
        )!;
        expect(confirm.getAttribute('data-variant')).toBe('destructive-solid');
        await act(async () => {
            fireEvent.click(confirm);
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        expect(block.textContent).toContain('Job 1042 was deleted.');
    });

    it('draws an icon button whose tooltip names it', () => {
        const { container } = render(<ButtonView />);
        const button = container.querySelector('[data-testid="button-tooltip"]')!;
        expect(button.hasAttribute('aria-label')).toBe(false);
        const id = button.getAttribute('aria-labelledby')!;
        expect(document.getElementById(id)?.textContent).toBe('Add a part to the job');
    });

    it('draws its field with the ported form field and input', () => {
        const { container } = render(<ButtonView />);

        const field = Array.from(container.querySelectorAll('[data-slot="form-field"]')).find(
            (el) => el.querySelector('[data-slot="label"]')?.textContent === 'Bike',
        );
        expect(field).toBeDefined();
        const input = field!.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input).not.toBeNull();
        expect(field!.querySelector('label')!.htmlFor).toBe(input.id);
    });
});

describe('the busy demo', () => {
    afterEach(() => vi.useRealTimers());

    it('busies a pressed button for two seconds, and the disabled one stays both', () => {
        vi.useFakeTimers();
        const { container } = render(<ButtonView />);

        const form = Array.from(container.querySelectorAll('form')).find((f) =>
            f.textContent?.includes('Send quote'),
        )!;
        const buttons = Array.from(form.querySelectorAll('button'));
        const send = buttons.find((b) => b.textContent === 'Send quote')!;
        expect(send.hasAttribute('aria-busy')).toBe(false);
        fireEvent.click(send);
        expect(send.getAttribute('aria-busy')).toBe('true');
        expect(send.querySelector('[data-slot="spinner"]')).not.toBeNull();
        act(() => {
            vi.advanceTimersByTime(2000);
        });
        expect(send.hasAttribute('aria-busy')).toBe(false);

        const refresh = form.querySelector<HTMLButtonElement>('[aria-label="Refresh the bench"]')!;
        fireEvent.click(refresh);
        expect(refresh.getAttribute('aria-busy')).toBe('true');
        // On an icon button the spinner replaces the glyph, which stays in the DOM.
        expect(
            Array.from(refresh.querySelectorAll('svg')).map(
                (svg) => svg.getAttribute('data-slot') ?? 'glyph',
            ),
        ).toEqual(['spinner', 'glyph']);
        expect(refresh.classList).toContain('aria-busy:[&>:not([data-slot=spinner])]:sr-only');
        act(() => {
            vi.advanceTimersByTime(2000);
        });
        expect(refresh.hasAttribute('aria-busy')).toBe(false);

        const both = buttons.at(-1)!;
        expect(both.disabled).toBe(true);
        expect(both.getAttribute('aria-busy')).toBe('true');
    });
});
