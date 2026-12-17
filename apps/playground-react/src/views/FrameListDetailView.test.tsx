import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FrameListDetailView } from './FrameListDetailView';

afterEach(cleanup);

describe('the list-detail frame page', () => {
    it('fills the sidebar frame and opens the job a row names', () => {
        const { container } = render(<FrameListDetailView />);
        const $ = (selector: string) => container.querySelector<HTMLElement>(selector)!;
        expect($('[data-slot="frame-content"]').classList).toContain('grid');
        expect($('[data-slot="frame-detail"] h2').textContent).toBe('No job chosen');

        const row = container.querySelectorAll<HTMLElement>('[data-testid="job-row"]')[1]!;
        fireEvent.click(row);
        expect(row.getAttribute('aria-current')).toBe('true');
        expect($('[data-slot="frame-detail"]').getAttribute('aria-label')).toMatch(/^W-\d+, /);
        expect($('[data-slot="frame-detail"]').textContent).toContain('Mark ready');

        fireEvent.click($('[data-slot="frame-list-detail-back"]'));
        expect($('[data-slot="frame-detail"] h2').textContent).toBe('No job chosen');
    });

    it('stores the width a key gives the separator, and draws no empty detail for an empty list', () => {
        const { container } = render(<FrameListDetailView />);
        const $ = (selector: string) => container.querySelector<HTMLElement>(selector)!;
        expect($('[data-testid="list-width"]').textContent).toBe('no width stored');
        fireEvent.keyDown($('[data-slot="frame-list-detail-separator"]'), { key: 'ArrowRight' });
        expect($('[data-testid="list-width"]').textContent).toBe('356px');

        fireEvent.click($('#empty-list'));
        expect($('[data-slot="frame-detail"] h2')).toBeNull();
        expect(container.textContent).toContain('No repair jobs yet.');
    });
});
