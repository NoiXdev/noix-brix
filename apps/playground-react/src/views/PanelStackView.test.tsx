import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { PanelStackView } from './PanelStackView';

installDomShims();
afterEach(cleanup);

describe('the panel stack page', () => {
    it('opens a note from the job list, and opens it again rather than twice', () => {
        render(<PanelStackView />);
        const write = screen.getByRole('button', { name: 'Write to Ida Brandt' });
        const notes = () => document.querySelectorAll('[data-panel="1042"][role="dialog"]');
        const before = notes().length;
        fireEvent.click(write);
        expect(notes()).toHaveLength(before + 1);
        fireEvent.click(write);
        expect(notes()).toHaveLength(before + 1);
    });

    it('asks before it discards one', async () => {
        render(<PanelStackView />);
        fireEvent.click(screen.getByRole('button', { name: 'Write to Tilda Rehm' }));
        fireEvent.click(screen.getByRole('button', { name: 'Close Note to Tilda Rehm' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
        expect(document.querySelector('[data-panel="1048"]')).toBeNull();
    });
});
