import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { NAV_FLYOUT_OPEN_DELAY } from './navChain';
import { NavGroup } from './NavGroup';
import { NavItem } from './NavItem';
import { NAV_COLLAPSED } from './navRegistry';

installDomShims();

/**
 * THE FIRST OPEN OF A FILE, restated from the Vue suite of the same name as far as it applies.
 * The Vue engine's content part is an async component, so whether its blanket `tabindex="-1"`
 * over the panel's rows has been written when the panel arrives depends on whether that module
 * is still being imported, and only the first panel a file opens meets the uncached order. The
 * engine here is imported statically and writes no `tabindex` on the rows at all, so that order
 * does not exist; what is kept is the case's claim on the first panel of a fresh module registry,
 * and one more reading the Vue file does not need: the rows are still tab stops after a press
 * inside the panel has rendered it again, which is when the hover card measured for this family
 * wrote the attribute back (ADR 0023).
 *
 * Keep this file to ONE case that opens a panel, and keep that case first.
 */

const PANEL = '[data-slot="nav-flyout"]';
const TRIGGER = '[data-slot="nav-group-trigger"]';
const ITEM = '[data-slot="nav-item"]';

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('NavFlyout, the first open of a file', () => {
    // Fails if: a tab stop is taken off a row of the panel, on its first open or after a press in
    // it. The control is the rows' own existence: a reading over zero rows passes for every input.
    it('leaves the panel’s rows in the tab order on the first open and after a press in it', async () => {
        const { container } = render(
            <NAV_COLLAPSED value>
                <NavGroup label="Catalog" icon={<svg />}>
                    <NavItem to="/manufacturers">Manufacturers</NavItem>
                    <NavGroup label="Assemblies" icon={<svg />}>
                        <NavItem to="/wheels">Wheels</NavItem>
                    </NavGroup>
                </NavGroup>
            </NAV_COLLAPSED>,
        );
        fireEvent.pointerEnter(container.querySelector(TRIGGER)!);
        await act(() => vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY));
        await act(() => vi.advanceTimersByTimeAsync(0));

        const panel = document.querySelector(PANEL)!;
        const rows = () => [
            ...panel.querySelectorAll<HTMLElement>(
                `:scope > ${ITEM}, :scope > [data-slot="nav-group"] > ${TRIGGER}`,
            ),
        ];
        expect(rows().map((row) => row.textContent?.trim())).toEqual([
            'Manufacturers',
            'Assemblies',
        ]);
        for (const row of rows()) {
            expect(row.getAttribute('tabindex'), row.textContent ?? '').toBeNull();
        }

        fireEvent.pointerDown(rows()[0]!);
        fireEvent.pointerUp(rows()[0]!);
        await act(() => vi.advanceTimersByTimeAsync(0));
        for (const row of rows()) {
            expect(row.getAttribute('tabindex'), row.textContent ?? '').toBeNull();
        }
    });
});
