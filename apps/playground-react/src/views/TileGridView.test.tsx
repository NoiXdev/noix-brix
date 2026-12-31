import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { TileGridView } from './TileGridView';

installDomShims();
afterEach(cleanup);

describe('the tile grid page', () => {
    it('opens a tile by a press, and deletes what is chosen with the bar', () => {
        const { container } = render(<TileGridView />);
        const demo = container.querySelector<HTMLElement>('[data-testid="tile-demo"]')!;
        const grid = screen.getByRole('grid', { name: 'Photos of the bench' });
        const tile = (id: string) => grid.querySelector<HTMLElement>(`[data-tile-key="s${id}"]`)!;
        expect(tile('photo-2').getAttribute('aria-current')).toBe('true');

        fireEvent.click(tile('photo-3'));
        expect(tile('photo-3').getAttribute('aria-current')).toBe('true');

        fireEvent.click(within(tile('photo-1')).getByRole('checkbox'));
        fireEvent.click(tile('photo-4'), { ctrlKey: true });
        expect(demo.textContent).toContain('Selected: 2 of 18');
        fireEvent.click(demo.querySelector('[data-testid="delete"]')!);
        expect(demo.textContent).toContain('Deleted 2');
        expect(tile('photo-1')).toBeNull();
    });
});
