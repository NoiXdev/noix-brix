import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useEffect, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
import { CalendarHeatmap } from './CalendarHeatmap';
import { MatrixHeatmap } from './MatrixHeatmap';

// Each read of a class constant is a part being drawn: the plates read HEATMAP_PLATE, the table's
// value cells HEATMAP_NUMBER, a matrix cell HEATMAP_CELL and a day HEATMAP_DAY, so a count that
// does not move says none of them was drawn again.
const reads = { plate: 0, number: 0, cell: 0, day: 0 };
vi.mock('./heatmapClasses', async (original) => {
    const classes = await original<typeof import('./heatmapClasses')>();
    return {
        ...classes,
        get HEATMAP_PLATE() {
            reads.plate += 1;
            return classes.HEATMAP_PLATE;
        },
        get HEATMAP_NUMBER() {
            reads.number += 1;
            return classes.HEATMAP_NUMBER;
        },
        get HEATMAP_CELL() {
            reads.cell += 1;
            return classes.HEATMAP_CELL;
        },
        get HEATMAP_DAY() {
            reads.day += 1;
            return classes.HEATMAP_DAY;
        },
    };
});

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

// Bikes on the bench, by hour and by stand.
const ROWS = Array.from({ length: 8 }, (_, index) => ({
    id: `stand-${index}`,
    label: `Stand ${index + 1}`,
}));
const COLUMNS = Array.from({ length: 10 }, (_, index) => ({
    id: `h${index}`,
    label: `${8 + index}`,
}));
const VALUES = Array.from({ length: 80 }, (_, index) => index % 7);
const DAYS = { '2026-12-02': 4, '2026-12-03': 1 };
// Stable, as a caller's data should be: an inline object would draw every row on each render.
const YEAR = { '2026-03-02': 4, '2026-03-03': 1 };

describe('the heatmaps, drawn again', () => {
    it('draw neither the plates nor the table again while a pointer moves over the cells', () => {
        const press = () => undefined;
        const matrix = (values: number[]) => (
            <MatrixHeatmap
                label="Bikes on the bench"
                rows={ROWS}
                columns={COLUMNS}
                values={values}
                showValues
                onCellPress={press}
            />
        );
        const { container, rerender } = render(matrix(VALUES));
        expect([reads.plate, reads.number]).not.toEqual([0, 0]);
        const before = { ...reads };
        const cells = [...container.querySelectorAll('[data-slot="heatmap-cell"]')];
        for (const cell of cells.slice(0, 12)) fireEvent.pointerEnter(cell);
        fireEvent.pointerLeave(container.querySelector('[data-slot="heatmap-grid"]')!);
        expect(container.querySelector('[data-slot="heatmap-readout"]')).toBeNull();
        expect([reads.plate, reads.number]).toEqual([before.plate, before.number]);
        // A change of the data draws them again.
        rerender(matrix(VALUES.map((value) => value + 1)));
        expect(reads.plate).toBeGreaterThan(before.plate);
        expect(reads.number).toBeGreaterThan(before.number);
    });

    it("draw a calendar's table no more while a pointer moves over its days", () => {
        const { container } = render(
            <CalendarHeatmap
                label="Jobs finished"
                days={DAYS}
                start="2026-12-01"
                end="2026-12-31"
            />,
        );
        const before = reads.number;
        for (const day of [...container.querySelectorAll('[data-slot="heatmap-cell"]')].slice(
            0,
            10,
        )) {
            fireEvent.pointerEnter(day);
        }
        expect(reads.number).toBe(before);
    });
});

describe('the heatmaps, drawn again a row at a time', () => {
    it('draw only the rows of a matrix that hold the hovered cell, never every cell', () => {
        const { container } = render(
            <MatrixHeatmap
                label="Bikes on the bench"
                rows={ROWS}
                columns={COLUMNS}
                values={VALUES}
            />,
        );
        const cells = [...container.querySelectorAll('[data-slot="heatmap-cell"]')];
        const before = reads.cell;
        // Ten cells along the third row: each hover draws that row again, and nothing else.
        for (const cell of cells.slice(20, 30)) fireEvent.pointerEnter(cell);
        const drawn = reads.cell - before;
        expect(drawn).toBeGreaterThan(0);
        // A hover draws at most the row it leaves and the row it enters, not all 80 cells.
        expect(drawn).toBeLessThanOrEqual(10 * 2 * COLUMNS.length);
    });

    it("draw only the weekdays' rows of a calendar that hold the hovered day", () => {
        const { container } = render(
            <CalendarHeatmap
                label="Jobs finished"
                days={YEAR}
                start="2026-01-01"
                end="2026-12-31"
            />,
        );
        const days = [...container.querySelectorAll('[data-slot="heatmap-cell"]')];
        expect(days).toHaveLength(365);
        const before = reads.day;
        for (const day of days.slice(100, 110)) fireEvent.pointerEnter(day);
        const drawn = reads.day - before;
        expect(drawn).toBeGreaterThan(0);
        // At most two rows of 53 weeks a hover, where every day is 365.
        expect(drawn).toBeLessThanOrEqual(10 * 2 * 53);
    });
});

describe('the heatmaps in a dialog', () => {
    const kinds: Array<{ name: string; heatmap: ReactNode }> = [
        {
            name: 'a calendar',
            heatmap: (
                <CalendarHeatmap
                    label="Jobs finished"
                    days={DAYS}
                    start="2026-12-01"
                    end="2026-12-31"
                />
            ),
        },
        {
            name: 'a matrix',
            heatmap: (
                <MatrixHeatmap
                    label="Bikes on the bench"
                    rows={ROWS.slice(0, 2)}
                    columns={COLUMNS.slice(0, 3)}
                    values={VALUES.slice(0, 6)}
                />
            ),
        },
    ];

    for (const kind of kinds) {
        it(`keep the dialog round ${kind.name} open on the Escape that lets a cell go`, async () => {
            const log = { open: true };
            function InDialog() {
                const [open, setOpen] = useState(true);
                useEffect(() => {
                    log.open = open;
                });
                return (
                    <Dialog open={open} onOpenChange={setOpen} title="The week at the bench">
                        {kind.heatmap}
                    </Dialog>
                );
            }
            render(<InDialog />);
            await settle();
            const cell = document.querySelector<SVGElement>(
                '[data-slot="heatmap-cell"][tabindex="0"]',
            )!;
            act(() => cell.focus());
            expect(document.querySelector('[data-slot="heatmap-readout"]')).not.toBeNull();
            const escape = async () => {
                const target = document.activeElement ?? document.body;
                await act(async () => {
                    target.dispatchEvent(
                        new KeyboardEvent('keydown', {
                            key: 'Escape',
                            bubbles: true,
                            cancelable: true,
                        }),
                    );
                    target.dispatchEvent(
                        new KeyboardEvent('keyup', {
                            key: 'Escape',
                            bubbles: true,
                            cancelable: true,
                        }),
                    );
                });
                await settle();
            };
            await escape();
            expect(document.querySelector('[data-slot="heatmap-readout"]')).toBeNull();
            expect(log.open).toBe(true);
            expect(document.querySelector('[role="dialog"]')).not.toBeNull();
            // Nothing is held now: the next Escape is the dialog's.
            await escape();
            expect(log.open).toBe(false);
        });
    }
});
