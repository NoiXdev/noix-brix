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
});
