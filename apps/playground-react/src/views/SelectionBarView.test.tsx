import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { SelectionBarView } from './SelectionBarView';

installDomShims();
afterEach(cleanup);

describe('the selection bar page', () => {
    it('draws the bar once a part is ticked, and deletes what is ticked', () => {
        const { container } = render(<SelectionBarView />);
        const demo = container.querySelector('[data-testid="selection-demo"]')!;
        expect(demo.querySelector('[role="group"][aria-label="Selection"]')).toBeNull();

        fireEvent.click(screen.getByRole('checkbox', { name: 'Bell' }));
        expect(demo.textContent).toContain('Selected: 1 of 5');

        fireEvent.click(demo.querySelector('[data-testid="delete"]')!);
        expect(demo.textContent).toContain('Deleted 1');
        expect(demo.querySelector('[role="group"][aria-label="Selection"]')).toBeNull();
    });
});
