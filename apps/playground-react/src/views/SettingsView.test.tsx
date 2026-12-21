import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SettingsView } from './SettingsView';

afterEach(cleanup);

describe('the settings page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<SettingsView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        expect(container.textContent).toContain('Workshop settings');
        expect(container.textContent).toContain('Narrow');
    });

    it('names the switch by its row and draws the closing time invalid', () => {
        const { container } = render(<SettingsView />);

        const toggle = container.querySelector('[role="switch"]')!;
        const label = document.getElementById(toggle.getAttribute('aria-labelledby')!);
        expect(label?.textContent).toBe('Open on Saturdays');
        expect(container.querySelectorAll('[aria-invalid="true"]')).toHaveLength(1);
    });

    it('points every label at a control, and lets a button keep its own name', () => {
        const { container } = render(<SettingsView />);

        for (const label of container.querySelectorAll('label[for]')) {
            expect(document.getElementById(label.getAttribute('for')!)).not.toBeNull();
        }
        const labels = [...container.querySelectorAll('label')];
        for (const text of ['Recovery codes', 'Your passkeys', 'Codes', 'Front desk passkeys']) {
            const named = labels.filter((label) => label.textContent === text);
            expect(named.length).toBeGreaterThan(0);
            for (const label of named) expect(label.hasAttribute('for')).toBe(false);
        }
        const button = [...container.querySelectorAll('button')].find(
            (b) => b.textContent === 'Make new codes',
        )!;
        expect(button.hasAttribute('aria-labelledby')).toBe(false);
        const hint = document.getElementById(button.getAttribute('aria-describedby')!);
        expect(hint?.textContent).toContain('Each code works once.');
    });
});
