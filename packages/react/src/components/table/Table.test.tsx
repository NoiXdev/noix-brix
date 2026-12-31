import { cleanup, render, within } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { RowActions } from '../row-actions';
import { Table } from './Table';
import { TableBody } from './TableBody';
import { TableCaption } from './TableCaption';
import { TableCell, type TableCellProps } from './TableCell';
import { TableEmpty } from './TableEmpty';
import { TableFooter } from './TableFooter';
import { TableHead } from './TableHead';
import { TableHeader } from './TableHeader';
import { TableRow } from './TableRow';

afterEach(cleanup);

/** A whole table, every part once, rendered in the document so selectors can run over it. */
function wholeTable(bodyRows = 2) {
    return render(
        <Table>
            <TableCaption>Jobs on the bench</TableCaption>
            <TableHeader>
                <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Service</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {Array.from({ length: bodyRows }, (_, i) => i + 1).map((n) => (
                    <TableRow key={n}>
                        <TableCell>W-{n}</TableCell>
                        <TableCell>Service {n}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
            <TableFooter>
                <TableRow>
                    <TableCell>Total</TableCell>
                    <TableCell>{bodyRows}</TableCell>
                </TableRow>
            </TableFooter>
        </Table>,
    );
}

const classesOf = (el: Element): string[] => Array.from(el.classList);

/** A body part has to sit inside a table to be valid markup; React warns otherwise. */
const inTable = (node: ReactElement) => (
    <Table>
        <TableBody>{node}</TableBody>
    </Table>
);

describe('Table', () => {
    it('renders a header and a row', () => {
        const { container } = wholeTable(1);

        expect(container.textContent).toContain('ID');
        expect(container.textContent).toContain('W-1');
    });

    it('takes extra classes for its scroll container', () => {
        const { container } = render(<Table containerClass="border-t" />);

        expect(classesOf(container.querySelector('[data-slot="table-container"]')!)).toEqual(
            expect.arrayContaining(['overflow-x-auto', 'border-t']),
        );
    });

    // CLAUDE.md, "Focus": a container that clips in either axis cuts the ring off, and a family
    // that puts a focusable control inside anything scrollable owes the same 4px the scrolling
    // tab list pays. `overflow-x-auto` makes the block axis clip too, and a cell holds
    // checkboxes and row-actions kebabs. Measured on the playground before this was paid: the
    // header checkbox's halo was cut 2.3px of its 4 at the top and the kebab in the last row
    // 2.9px at the bottom; after it, 1.8px and 1.1px of room to spare, with nothing moved.
    // The padding and the margin have to be equal and opposite, which is what the pair asserts.
    it('pays the focus ring the 4px its own clipping takes away, and moves nothing', () => {
        const { container } = render(<Table />);
        const classes = classesOf(container.querySelector('[data-slot="table-container"]')!);

        expect(classes).toContain('overflow-x-auto');
        expect(classes).toContain('py-1');
        expect(classes).toContain('-my-1');
    });

    it('takes extra classes for the table itself, and lets the last width win', () => {
        const { container } = render(<Table className="w-auto" />);
        const classes = classesOf(container.querySelector('table')!);

        expect(classes).toContain('w-auto');
        expect(classes).not.toContain('w-full');
    });

    // Fails if: the consumer's class is applied to the container instead of the table, or the
    // container's own utilities lose to nothing and a `containerClass` width does not win.
    it('lets a consumer container class win through tailwind-merge', () => {
        const { container } = render(<Table containerClass="w-auto" />);
        const classes = classesOf(container.querySelector('[data-slot="table-container"]')!);

        expect(classes).toContain('w-auto');
        expect(classes).not.toContain('w-full');
    });

    // The Vue root is the container, so a fallthrough attribute lands there and not on the table.
    it('puts the other attributes on the container, as the Vue fallthrough does', () => {
        const { container } = render(<Table data-testid="jobs" />);

        expect(container.querySelector('[data-testid="jobs"]')).toBe(
            container.querySelector('[data-slot="table-container"]'),
        );
        expect(container.querySelector('table')!.hasAttribute('data-testid')).toBe(false);
    });

    it('does not let a consumer overwrite the data-slot hooks', () => {
        const { container } = render(
            <Table {...({ 'data-slot': 'other' } as object)}>
                <TableBody {...({ 'data-slot': 'other' } as object)} />
            </Table>,
        );

        expect(container.querySelector('[data-slot="table-container"]')).not.toBeNull();
        expect(container.querySelector('[data-slot="table-body"]')).not.toBeNull();
        expect(container.querySelector('[data-slot="other"]')).toBeNull();
    });

    describe('the parts, one element and one hook each', () => {
        const parts: Array<[hook: string, tag: string]> = [
            ['table-container', 'DIV'],
            ['table', 'TABLE'],
            ['table-caption', 'CAPTION'],
            ['table-header', 'THEAD'],
            ['table-body', 'TBODY'],
            ['table-footer', 'TFOOT'],
            ['table-row', 'TR'],
            ['table-head', 'TH'],
            ['table-cell', 'TD'],
        ];

        it.each(parts)('draws %s as exactly one kind of element', (hook, tag) => {
            const { container } = wholeTable();
            const found = container.ownerDocument.querySelectorAll(`[data-slot="${hook}"]`);

            expect(found.length, hook).toBeGreaterThan(0);
            expect([...found].map((el) => el.tagName)).toEqual(Array(found.length).fill(tag));
        });

        it('passes attributes through to the element each part draws', () => {
            const { container } = render(
                inTable(<TableRow data-state="selected" aria-selected="true" />),
            );
            const row = container.querySelector('tr')!;

            expect(row.getAttribute('data-state')).toBe('selected');
            expect(row.getAttribute('aria-selected')).toBe('true');
        });

        // Fails if: a part drops the consumer's class, or lets the consumer's class lose to
        // the part's own utility of the same kind.
        it('lets a consumer class win on every part', () => {
            const { container } = render(
                <Table>
                    <TableCaption className="mt-0" />
                    <TableHeader className="border-0">
                        <TableRow className="border-0">
                            <TableHead className="h-10" />
                        </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y" />
                    <TableFooter className="bg-card">
                        <TableRow>
                            <TableCell className="px-4" />
                        </TableRow>
                    </TableFooter>
                </Table>,
            );
            const at = (slot: string) =>
                classesOf(container.querySelector(`[data-slot="${slot}"]`)!);

            expect(at('table-caption')).toContain('mt-0');
            expect(at('table-caption')).not.toContain('mt-4');
            expect(at('table-head')).toContain('h-10');
            expect(at('table-head')).not.toContain('h-8');
            expect(at('table-cell')).toContain('px-4');
            expect(at('table-cell')).not.toContain('px-2.5');
            expect(at('table-footer')).toContain('bg-card');
            expect(at('table-footer')).not.toContain('bg-muted/50');
            expect(at('table-body')).toContain('divide-y');
            expect(at('table-row')).toContain('border-0');
            expect(at('table-row')).not.toContain('border-b');
        });

        it('shades a selected row and keeps the checkbox column tight', () => {
            const { container } = render(
                inTable(
                    <TableRow>
                        <TableCell />
                    </TableRow>,
                ),
            );

            expect(classesOf(container.querySelector('tr')!)).toContain(
                'data-[state=selected]:bg-muted',
            );
            expect(classesOf(container.querySelector('td')!)).toContain(
                '[&:has([role=checkbox])]:pr-0',
            );
        });

        it('draws every part from roles: no palette colour, no dark variant, no halved ring', () => {
            // The whole directory, so a tenth part is covered without anyone adding it here.
            const files = readdirSync(import.meta.dirname).filter(
                (name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'),
            );
            expect(files.length).toBeGreaterThanOrEqual(9);
            const source = files
                .map((name) => readFileSync(resolve(import.meta.dirname, name), 'utf8'))
                .join('\n');

            const palette =
                /\b(?:bg|text|border|ring|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)\b/;
            expect(source).not.toMatch(palette);
            expect(source).not.toMatch(/\bdark:/);
            expect(source).not.toMatch(/ring-ring\/\d+/);
            // The roles the parts do name, so the claim is about what is there and not only
            // about what is absent.
            for (const role of [
                'bg-muted',
                'text-muted-foreground',
                'text-foreground',
                'border-current',
            ]) {
                expect(source, role).toContain(role);
            }
        });
    });

    describe('the empty and the loading state', () => {
        function emptyTable(props: Record<string, unknown> = {}, message = 'No jobs yet') {
            return render(
                <Table>
                    <TableBody>
                        <TableEmpty colspan={4} {...props}>
                            {message}
                        </TableEmpty>
                    </TableBody>
                </Table>,
            );
        }

        it('spans the columns it is given inside one row', () => {
            const { container } = emptyTable();

            expect(container.querySelector('td')!.getAttribute('colspan')).toBe('4');
            expect(container.querySelectorAll('tr')).toHaveLength(1);
        });

        it('spans one column when it is told nothing', () => {
            const { container } = render(
                <Table>
                    <TableBody>
                        <TableEmpty>None</TableEmpty>
                    </TableBody>
                </Table>,
            );

            expect(container.querySelector('td')!.getAttribute('colspan')).toBe('1');
        });

        it('shows what the caller says when there is nothing to show', () => {
            const { container } = emptyTable();

            expect(container.textContent).toBe('No jobs yet');
            expect(
                container.querySelector('[data-slot="table-empty"]')!.getAttribute('data-state'),
            ).toBe('empty');
        });

        it('reads as loading rather than as empty while rows are on their way', () => {
            const { container } = emptyTable({ loading: true });
            const state = container.querySelector('[data-slot="table-empty"]')!;

            // The one sentence the contract has for it, and not the caller's "nothing here":
            // a table that is still waiting must never tell the reader there are no rows.
            expect(container.textContent).toBe('Loading data…');
            expect(container.textContent).not.toContain('No jobs yet');
            expect(state.getAttribute('data-state')).toBe('loading');
        });

        it('tells assistive technology which of the two it is', () => {
            const { container } = emptyTable({ loading: true });
            const state = container.querySelector('[data-slot="table-empty"]')!;

            expect(state.getAttribute('role')).toBe('status');
            // Busy lives on the table, not on the region: a busy live region holds its updates.
            expect(state.hasAttribute('aria-busy')).toBe(false);

            // The spinner is decoration; the sentence beside it is what is announced.
            expect(
                container.querySelector('[data-slot="table-empty"] [aria-hidden="true"]'),
            ).not.toBeNull();

            cleanup();
            const settled = emptyTable();
            const quiet = settled.container.querySelector('[data-slot="table-empty"]')!;
            expect(quiet.getAttribute('role')).toBe('status');
            expect(quiet.hasAttribute('aria-busy')).toBe(false);
        });

        it('turns into the empty state in place when the load finishes with no rows', () => {
            const tree = (loading: boolean) => (
                <Table>
                    <TableBody>
                        <TableEmpty colspan={2} loading={loading}>
                            No jobs
                        </TableEmpty>
                    </TableBody>
                </Table>
            );
            const { container, rerender } = render(tree(true));
            const before = container.querySelector('[data-slot="table-empty"]')!;
            expect(container.textContent).toBe('Loading data…');

            rerender(tree(false));

            // The same node, so a live region that already exists is the one that changes.
            expect(container.querySelector('[data-slot="table-empty"]')).toBe(before);
            expect(container.textContent).toBe('No jobs');
        });

        it('marks the table itself busy when it is told rows are coming', () => {
            const busy = render(<Table loading />);
            expect(busy.container.querySelector('table')!.getAttribute('aria-busy')).toBe('true');
            cleanup();

            const idle = render(<Table />);
            expect(idle.container.querySelector('table')!.hasAttribute('aria-busy')).toBe(false);
        });

        it('takes the loading sentence from the label contract, not from a literal', () => {
            const { container } = render(
                <UiLabelsProvider labels={{ tableLoading: 'Daten werden geladen…' }}>
                    <Table>
                        <TableBody>
                            <TableEmpty loading />
                        </TableBody>
                    </Table>
                </UiLabelsProvider>,
            );

            expect(container.textContent).toBe('Daten werden geladen…');
        });

        it('lets one call site word the loading sentence, and only while loading', () => {
            const loading = emptyTable({ loading: true, loadingText: 'Fetching the jobs…' });
            expect(loading.container.textContent).toBe('Fetching the jobs…');
            const cell = loading.container.querySelector('td')!;
            expect(cell.hasAttribute('loadingtext')).toBe(false);
            expect(cell.hasAttribute('loading-text')).toBe(false);
            cleanup();

            // Settled, the caller's own message is shown and the override is not.
            expect(emptyTable({ loadingText: 'Fetching the jobs…' }).container.textContent).toBe(
                'No jobs yet',
            );
        });

        it('does not hand the loading flag down to the cell as an attribute', () => {
            const { container } = emptyTable({ loading: true });

            expect(container.querySelector('td')!.hasAttribute('loading')).toBe(false);
        });

        // The row is the root, as in Vue, so a consumer's attribute lands on it; the class
        // lands on the cell and merges over the cell's own padding.
        it('puts attributes on the row and the class on the cell', () => {
            const { container } = emptyTable({ 'data-testid': 'none', className: 'p-2' });
            const row = container.querySelector('tr')!;
            const cell = container.querySelector('td')!;

            expect(row.getAttribute('data-testid')).toBe('none');
            expect(cell.hasAttribute('data-testid')).toBe(false);
            expect(classesOf(cell)).toContain('p-2');
            expect(classesOf(cell)).not.toContain('p-4');
        });
    });

    describe('the density hooks', () => {
        const css = readFileSync(
            resolve(import.meta.dirname, '../../../../tokens/src/density.css'),
            'utf8',
        )
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/\s+/g, ' ');

        /** Every selector in density.css whose subject — its last compound — is `slot`. */
        function selectorsFor(slot: string): string[] {
            return [...css.matchAll(/([^{}]+)\{/g)]
                .flatMap((m) => m[1]!.split(','))
                .map((s) => s.trim())
                .filter((s) => s.endsWith(`[data-slot='${slot}']`));
        }

        it.each([
            ['table-cell', 'TD'],
            ['table-head', 'TH'],
        ])('reaches every %s and nothing but a %s', (slot, tag) => {
            wholeTable();
            render(
                <Table>
                    <TableBody>
                        <TableEmpty>None</TableEmpty>
                    </TableBody>
                </Table>,
            );
            const doc = document.documentElement;

            const selectors = selectorsFor(slot);
            // A rule list that found nothing would make the loop vacuous.
            expect(selectors.length, slot).toBeGreaterThan(0);

            try {
                for (const selector of selectors) {
                    // The rule's own setting, read off the selector, so each runs where it applies.
                    const level =
                        /^\[data-brix-table-density='(comfortable|compact|dense)'\]/.exec(
                            selector,
                        )?.[1] ?? 'compact';
                    doc.setAttribute('data-brix-table-density', level);
                    const hit = [...document.querySelectorAll(selector)];
                    const hooked = [...document.querySelectorAll(`[data-slot='${slot}']`)];

                    expect(hit.length, selector).toBeGreaterThan(0);
                    // Every hit is the element the rule is about, and every element the
                    // component hooks is hit: no wrapper hides one, no sibling shares one.
                    expect(new Set(hit.map((el) => el.tagName)), selector).toEqual(new Set([tag]));
                    expect(hit, selector).toEqual(hooked);
                }
            } finally {
                doc.removeAttribute('data-brix-table-density');
            }
        });

        it('takes the row menu padding out at compact and dense, never at comfortable', () => {
            render(
                <Table>
                    <TableBody>
                        <TableRow>
                            <TableCell>
                                <RowActions
                                    actions={[{ label: 'Mark as ready', handler: () => {} }]}
                                >
                                    Job 1042
                                </RowActions>
                            </TableCell>
                        </TableRow>
                    </TableBody>
                </Table>,
            );
            const doc = document.documentElement;
            const menuRules = selectorsFor('row-actions');
            expect(menuRules.length).toBeGreaterThan(0);
            const reached = (level: string) => {
                doc.setAttribute('data-brix-table-density', level);
                return menuRules.some((s) => document.querySelector(s) !== null);
            };

            try {
                expect(reached('compact')).toBe(true);
                expect(reached('dense')).toBe(true);
                expect(reached('comfortable')).toBe(false);
            } finally {
                doc.removeAttribute('data-brix-table-density');
            }
            expect(menuRules.some((s) => document.querySelector(s) !== null)).toBe(false);
        });

        it('reaches the cell and the head at comfortable', () => {
            wholeTable();
            const doc = document.documentElement;
            doc.setAttribute('data-brix-table-density', 'comfortable');
            try {
                for (const slot of ['table-cell', 'table-head']) {
                    const own = selectorsFor(slot).filter((s) =>
                        s.startsWith("[data-brix-table-density='comfortable']"),
                    );
                    expect(own, slot).toHaveLength(1);
                    expect(document.querySelectorAll(own[0]!).length, slot).toBeGreaterThan(0);
                }
            } finally {
                doc.removeAttribute('data-brix-table-density');
            }
        });

        it('lets the empty state through the cell rule, because it is drawn with a cell', () => {
            const { container } = render(
                <Table>
                    <TableBody>
                        <TableEmpty>None</TableEmpty>
                    </TableBody>
                </Table>,
            );

            expect(container.querySelector('td')!.getAttribute('data-slot')).toBe('table-cell');
            // The block inside carries its own vertical room, which the cell's padding rule does
            // not take; the cell's own `p-4` is what a denser setting removes.
            expect(classesOf(container.querySelector('[data-slot="table-empty"]')!)).toContain(
                'py-10',
            );
            expect(within(container).getByRole('status').textContent).toBe('None');
        });
    });
});

describe('Table names', () => {
    function named(props: Record<string, string>) {
        const { container: host } = render(
            <Table {...props}>
                <TableBody>
                    <TableEmpty>None</TableEmpty>
                </TableBody>
            </Table>,
        );
        return {
            table: host.querySelector('table[data-slot="table"]')!,
            container: host.querySelector('[data-slot="table-container"]')!,
        };
    }

    // Fails if: the name lands on the scrolling box, where it names a generic box and not the table.
    it('puts aria-label on the table element, not on its scrolling box', () => {
        const { table, container } = named({
            'aria-label': 'Parts on the shelf',
            'data-testid': 'shelf',
        });
        expect(table.getAttribute('aria-label')).toBe('Parts on the shelf');
        expect(container.hasAttribute('aria-label')).toBe(false);
        // Every other attribute still lands on the container.
        expect(container.getAttribute('data-testid')).toBe('shelf');
        expect(table.hasAttribute('data-testid')).toBe(false);
    });

    it('puts aria-labelledby on the table element, not on its scrolling box', () => {
        const { table, container } = named({ 'aria-labelledby': 'shelf-heading' });
        expect(table.getAttribute('aria-labelledby')).toBe('shelf-heading');
        expect(container.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('writes aria-rowcount on the table, not on the box', () => {
        const { table, container } = named({ 'aria-rowcount': '20001' });
        expect(table.getAttribute('aria-rowcount')).toBe('20001');
        expect(container.hasAttribute('aria-rowcount')).toBe(false);
    });

    it('writes an aria-rowcount that is no number as given, as the Vue table does', () => {
        const { table } = named({ 'aria-rowcount': 'many' });
        expect(table.getAttribute('aria-rowcount')).toBe('many');
    });

    it('writes no aria-rowcount when it is not given', () => {
        const { table, container } = named({});
        expect(table.hasAttribute('aria-rowcount')).toBe(false);
        expect(container.hasAttribute('aria-rowcount')).toBe(false);
    });
});

describe('TableCell, wrap', () => {
    const cellClasses = (props: TableCellProps) => {
        const { container } = render(
            inTable(
                <TableRow>
                    <TableCell {...props} />
                </TableRow>,
            ),
        );
        const cell = container.querySelector('td')!;
        expect(cell.hasAttribute('wrap')).toBe(false);
        return classesOf(cell);
    };

    it('takes several lines at the top of the row, and one line without it', () => {
        const wrapping = cellClasses({ wrap: true });
        for (const token of ['whitespace-normal', 'wrap-anywhere', 'align-top']) {
            expect(wrapping).toContain(token);
        }
        for (const token of ['whitespace-nowrap', 'align-middle']) {
            expect(wrapping).not.toContain(token);
            expect(cellClasses({})).toContain(token);
        }
    });

    it("lets the caller's class win", () => {
        const own = cellClasses({ wrap: true, className: 'align-bottom whitespace-pre-line' });
        expect(own).toContain('align-bottom');
        expect(own).toContain('whitespace-pre-line');
        expect(own).not.toContain('align-top');
        expect(own).not.toContain('whitespace-normal');
    });
});
