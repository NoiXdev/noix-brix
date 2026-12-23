import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { SaveBarView } from './SaveBarView';

// The switch inside a form measures its control with `ResizeObserver`, which jsdom lacks.
installDomShims();
afterEach(cleanup);

describe('the save bar page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<SaveBarView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        expect(container.textContent).toContain('A settings card, dirty');
        expect(container.textContent).toContain('Could not save: the workshop is offline');
    });

    it('drives the first bar from the buttons above it', () => {
        const { container } = render(<SaveBarView />);

        const first = () => container.querySelector('[data-slot="save-bar"]')!;
        expect(first().getAttribute('role')).toBe('region');
        const clean = [...container.querySelectorAll('button')].find(
            (button) => button.textContent === 'clean',
        )!;
        fireEvent.click(clean);
        expect(first().hasAttribute('role')).toBe(false);
    });

    it("draws the stage 16 record's always-visible bars", () => {
        const { container } = render(<SaveBarView />);

        const secondary = [...container.querySelectorAll('[data-slot="save-bar-secondary"]')];
        expect(secondary.map((slot) => slot.textContent)).toEqual(['Delete customer', 'Cancel']);
        const dialog = container.querySelector('form[aria-label="New part"]')!;
        const submits = [...dialog.querySelectorAll<HTMLButtonElement>('[type="submit"]')];
        expect(submits.map((submit) => submit.value)).toEqual(['save-close']);
        const create = container.querySelectorAll('[data-slot="save-bar"]')[1]!;
        expect(create.hasAttribute('role')).toBe(false);
        expect(
            [...create.querySelectorAll('button')]
                .filter((b) => !b.hidden)
                .map((b) => b.textContent),
        ).toEqual(['Save and close', 'Save']);
    });
});
