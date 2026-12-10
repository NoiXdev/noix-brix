import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { ContextMenuView } from './ContextMenuView';

installDomShims();
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

describe('the context menu page', () => {
    it('opens a part card menu on a right-click and holds its wash', async () => {
        render(<ContextMenuView />);
        const card = document.querySelector<HTMLElement>('[data-testid="part-Rear wheel"]')!;
        fireEvent.contextMenu(card);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const rows = [...document.querySelectorAll('[role="menuitem"]')].map(
            (row) => row.textContent,
        );
        expect(rows).toEqual(['Rename', 'Duplicate', 'Remove']);
        expect(card.hasAttribute('data-menu-open')).toBe(true);
    });
});
