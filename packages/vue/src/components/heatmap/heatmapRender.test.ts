import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import CalendarHeatmap from './CalendarHeatmap.vue';
import MatrixHeatmap from './MatrixHeatmap.vue';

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

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

afterEach(() => {
    document.body.innerHTML = '';
});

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

describe('the heatmaps, drawn again', () => {
    it('draw neither the plates nor the table again while a pointer moves over the cells', async () => {
        const wrapper = mount(MatrixHeatmap, {
            props: {
                label: 'Bikes on the bench',
                rows: ROWS,
                columns: COLUMNS,
                values: VALUES,
                showValues: true,
                onCellPress: () => undefined,
            },
            attachTo: document.body,
        });
        expect([reads.plate, reads.number]).not.toEqual([0, 0]);
        const before = { ...reads };
        const cells = wrapper.findAll('[data-slot="heatmap-cell"]');
        for (const cell of cells.slice(0, 12)) await cell.trigger('pointerenter');
        await wrapper.get('[data-slot="heatmap-grid"]').trigger('pointerleave');
        expect(wrapper.find('[data-slot="heatmap-readout"]').exists()).toBe(false);
        expect([reads.plate, reads.number]).toEqual([before.plate, before.number]);
        // A change of the data draws them again.
        await wrapper.setProps({ values: VALUES.map((value) => value + 1) });
        expect(reads.plate).toBeGreaterThan(before.plate);
        expect(reads.number).toBeGreaterThan(before.number);
        wrapper.unmount();
    });

    it("draw a calendar's table no more while a pointer moves over its days", async () => {
        const wrapper = mount(CalendarHeatmap, {
            props: {
                label: 'Jobs finished',
                days: { '2026-12-02': 4, '2026-12-03': 1 },
                start: '2026-12-01',
                end: '2026-12-31',
            },
            attachTo: document.body,
        });
        const before = reads.number;
        for (const day of wrapper.findAll('[data-slot="heatmap-cell"]').slice(0, 10)) {
            await day.trigger('pointerenter');
        }
        expect(reads.number).toBe(before);
        wrapper.unmount();
    });
});

describe('the heatmaps, drawn again a row at a time', () => {
    it('draw only the rows of a matrix that hold the hovered cell, never every cell', async () => {
        const wrapper = mount(MatrixHeatmap, {
            props: { label: 'Bikes on the bench', rows: ROWS, columns: COLUMNS, values: VALUES },
            attachTo: document.body,
        });
        const cells = wrapper.findAll('[data-slot="heatmap-cell"]');
        const before = reads.cell;
        // Ten cells along the third row: each hover draws that row again, and nothing else.
        for (const cell of cells.slice(20, 30)) await cell.trigger('pointerenter');
        const drawn = reads.cell - before;
        expect(drawn).toBeGreaterThan(0);
        // A hover draws at most the row it leaves and the row it enters, not all 80 cells.
        expect(drawn).toBeLessThanOrEqual(10 * 2 * COLUMNS.length);
        wrapper.unmount();
    });

    it("draw only the weekdays' rows of a calendar that hold the hovered day", async () => {
        const wrapper = mount(CalendarHeatmap, {
            props: {
                label: 'Jobs finished',
                days: { '2026-03-02': 4, '2026-03-03': 1 },
                start: '2026-01-01',
                end: '2026-12-31',
            },
            attachTo: document.body,
        });
        const days = wrapper.findAll('[data-slot="heatmap-cell"]');
        expect(days).toHaveLength(365);
        const before = reads.day;
        for (const day of days.slice(100, 110)) await day.trigger('pointerenter');
        const drawn = reads.day - before;
        expect(drawn).toBeGreaterThan(0);
        // At most two rows of 53 weeks a hover, where every day is 365.
        expect(drawn).toBeLessThanOrEqual(10 * 2 * 53);
        wrapper.unmount();
    });
});

describe('the heatmaps in a dialog', () => {
    const kinds = [
        {
            name: 'a calendar',
            heatmap: () =>
                h(CalendarHeatmap, {
                    label: 'Jobs finished',
                    days: { '2026-12-02': 4 },
                    start: '2026-12-01',
                    end: '2026-12-31',
                }),
        },
        {
            name: 'a matrix',
            heatmap: () =>
                h(MatrixHeatmap, {
                    label: 'Bikes on the bench',
                    rows: ROWS.slice(0, 2),
                    columns: COLUMNS.slice(0, 3),
                    values: VALUES.slice(0, 6),
                }),
        },
    ];

    for (const kind of kinds) {
        it(`keep the dialog round ${kind.name} open on the Escape that lets a cell go`, async () => {
            const open = ref(true);
            const wrapper = mount(
                defineComponent({
                    setup: () => () =>
                        h(
                            Dialog,
                            {
                                open: open.value,
                                title: 'The week at the bench',
                                description: 'How busy the workshop was.',
                                'onUpdate:open': (value: boolean) => (open.value = value),
                            },
                            () => kind.heatmap(),
                        ),
                }),
                { attachTo: document.body },
            );
            await flushPromises();
            await wait(20);
            const cell = document.querySelector<SVGElement>(
                '[data-slot="heatmap-cell"][tabindex="0"]',
            )!;
            cell.focus();
            cell.dispatchEvent(new FocusEvent('focus'));
            await wait();
            expect(document.querySelector('[data-slot="heatmap-readout"]')).not.toBeNull();
            const escape = () => {
                const target = document.activeElement ?? document.body;
                target.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
                target.dispatchEvent(
                    new KeyboardEvent('keyup', { key: 'Escape', bubbles: true, cancelable: true }),
                );
            };
            escape();
            await flushPromises();
            await wait();
            expect(document.querySelector('[data-slot="heatmap-readout"]')).toBeNull();
            expect(open.value).toBe(true);
            // Nothing is held now: the next Escape is the dialog's.
            escape();
            await flushPromises();
            await wait();
            expect(open.value).toBe(false);
            wrapper.unmount();
        });
    }
});
