import { provideUiLabels } from '../../labels';
import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import RowActions from '../row-actions/RowActions.vue';
import Table from './Table.vue';
import TableBody from './TableBody.vue';
import TableCaption from './TableCaption.vue';
import TableCell from './TableCell.vue';
import TableEmpty from './TableEmpty.vue';
import TableFooter from './TableFooter.vue';
import TableHead from './TableHead.vue';
import TableHeader from './TableHeader.vue';
import TableRow from './TableRow.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
});

/** A whole table, every part once, mounted in the document so selectors can run over it. */
function wholeTable(bodyRows = 2) {
    const wrapper = mount(
        {
            components: {
                Table,
                TableBody,
                TableCaption,
                TableCell,
                TableFooter,
                TableHead,
                TableHeader,
                TableRow,
            },
            props: { rows: { type: Number, default: 2 } },
            template: `
                <Table>
                    <TableCaption>Jobs on the bench</TableCaption>
                    <TableHeader>
                        <TableRow><TableHead>ID</TableHead><TableHead>Service</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                        <TableRow v-for="n in rows" :key="n">
                            <TableCell>W-{{ n }}</TableCell><TableCell>Service {{ n }}</TableCell>
                        </TableRow>
                    </TableBody>
                    <TableFooter>
                        <TableRow><TableCell>Total</TableCell><TableCell>{{ rows }}</TableCell></TableRow>
                    </TableFooter>
                </Table>`,
        },
        { props: { rows: bodyRows }, attachTo: document.body },
    );
    mounted.push(wrapper);
    return wrapper;
}

describe('Table', () => {
    it('renders a header and a row', () => {
        const wrapper = wholeTable(1);

        expect(wrapper.text()).toContain('ID');
        expect(wrapper.text()).toContain('W-1');
    });

    it('takes extra classes for its scroll container', () => {
        const wrapper = mount(Table, { props: { containerClass: 'border-t' } });

        expect(wrapper.get('[data-slot="table-container"]').classes()).toEqual(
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
        const wrapper = mount(Table);
        const classes = wrapper.get('[data-slot="table-container"]').classes();

        expect(classes).toContain('overflow-x-auto');
        expect(classes).toContain('py-1');
        expect(classes).toContain('-my-1');
    });

    it('takes extra classes for the table itself, and lets the last width win', () => {
        const wrapper = mount(Table, { props: { class: 'w-auto' } });
        const classes = wrapper.get('table').classes();

        expect(classes).toContain('w-auto');
        expect(classes).not.toContain('w-full');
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
            const wrapper = wholeTable();
            const found = wrapper.element.ownerDocument.querySelectorAll(`[data-slot="${hook}"]`);

            expect(found.length, hook).toBeGreaterThan(0);
            expect([...found].map((el) => el.tagName)).toEqual(Array(found.length).fill(tag));
        });

        it('passes attributes through to the element each part draws', () => {
            const wrapper = mount(TableRow, {
                attrs: { 'data-state': 'selected', 'aria-selected': 'true' },
                attachTo: document.createElement('tbody'),
            });
            mounted.push(wrapper);

            expect(wrapper.element.tagName).toBe('TR');
            expect(wrapper.attributes('data-state')).toBe('selected');
            expect(wrapper.attributes('aria-selected')).toBe('true');
        });

        it('shades a selected row and keeps the checkbox column tight', () => {
            const row = mount(TableRow, { attachTo: document.createElement('tbody') });
            const cell = mount(TableCell, { attachTo: document.createElement('tr') });
            mounted.push(row, cell);

            expect(row.classes()).toContain('data-[state=selected]:bg-muted');
            expect(cell.classes()).toContain('[&:has([role=checkbox])]:pr-0');
        });

        it('draws every part from roles: no palette colour, no dark variant, no halved ring', () => {
            // The whole directory, so a tenth part is covered without anyone adding it here.
            const files = readdirSync(import.meta.dirname).filter((name) => name.endsWith('.vue'));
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
            const wrapper = mount(
                defineComponent({
                    setup: () => () =>
                        h(Table, null, {
                            default: () => [
                                h(TableBody, null, {
                                    default: () => [
                                        h(TableEmpty, { colspan: 4, ...props }, () => message),
                                    ],
                                }),
                            ],
                        }),
                }),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            return wrapper;
        }

        it('spans the columns it is given inside one row', () => {
            const wrapper = emptyTable();
            const cell = wrapper.get('td');

            expect(cell.attributes('colspan')).toBe('4');
            expect(wrapper.findAll('tr')).toHaveLength(1);
        });

        it('shows what the caller says when there is nothing to show', () => {
            const wrapper = emptyTable();

            expect(wrapper.text()).toBe('No jobs yet');
            expect(wrapper.get('[data-slot="table-empty"]').attributes('data-state')).toBe('empty');
        });

        it('reads as loading rather than as empty while rows are on their way', () => {
            const wrapper = emptyTable({ loading: true });
            const state = wrapper.get('[data-slot="table-empty"]');

            // The one sentence the contract has for it, and not the caller's "nothing here":
            // a table that is still waiting must never tell the reader there are no rows.
            expect(wrapper.text()).toBe('Loading data…');
            expect(wrapper.text()).not.toContain('No jobs yet');
            expect(state.attributes('data-state')).toBe('loading');
        });

        it('tells assistive technology which of the two it is', () => {
            const wrapper = emptyTable({ loading: true });
            const state = wrapper.get('[data-slot="table-empty"]');

            expect(state.attributes('role')).toBe('status');
            // Busy lives on the table, not on the region: a busy live region holds its updates.
            expect(state.attributes('aria-busy')).toBeUndefined();

            // The spinner is decoration; the sentence beside it is what is announced.
            expect(wrapper.find('[data-slot="table-empty"] [aria-hidden="true"]').exists()).toBe(
                true,
            );

            const settled = emptyTable();
            const quiet = settled.get('[data-slot="table-empty"]');
            expect(quiet.attributes('role')).toBe('status');
            expect(quiet.attributes('aria-busy')).toBeUndefined();
        });

        it('turns into the empty state in place when the load finishes with no rows', async () => {
            const loading = { value: true };
            const wrapper = mount(
                defineComponent({
                    props: { loading: Boolean },
                    setup: (props) => () =>
                        h(Table, null, () =>
                            h(TableBody, null, () =>
                                h(
                                    TableEmpty,
                                    { colspan: 2, loading: props.loading },
                                    () => 'No jobs',
                                ),
                            ),
                        ),
                }),
                { props: { loading: loading.value }, attachTo: document.body },
            );
            mounted.push(wrapper);
            const before = wrapper.get('[data-slot="table-empty"]').element;
            expect(wrapper.text()).toBe('Loading data…');

            await wrapper.setProps({ loading: false });
            await nextTick();

            // The same node, so a live region that already exists is the one that changes.
            expect(wrapper.get('[data-slot="table-empty"]').element).toBe(before);
            expect(wrapper.text()).toBe('No jobs');
        });

        it('marks the table itself busy when it is told rows are coming', () => {
            const busy = mount(Table, { props: { loading: true } });
            const idle = mount(Table);
            mounted.push(busy, idle);

            expect(busy.get('table').attributes('aria-busy')).toBe('true');
            expect(idle.get('table').attributes('aria-busy')).toBeUndefined();
        });

        it('takes the loading sentence from the label contract, not from a literal', () => {
            const wrapper = mount(
                defineComponent({
                    setup() {
                        provideUiLabels({ tableLoading: 'Daten werden geladen…' });
                        return () =>
                            h(Table, null, () =>
                                h(TableBody, null, () => h(TableEmpty, { loading: true })),
                            );
                    },
                }),
            );
            mounted.push(wrapper);

            expect(wrapper.text()).toBe('Daten werden geladen…');
        });

        it('lets one call site word the loading sentence, and only while loading', () => {
            const loading = emptyTable({ loading: true, loadingText: 'Fetching the jobs…' });
            expect(loading.text()).toBe('Fetching the jobs…');
            expect(loading.get('td').attributes('loadingtext')).toBeUndefined();
            expect(loading.get('td').attributes('loading-text')).toBeUndefined();

            // Settled, the caller's own message is shown and the override is not.
            expect(emptyTable({ loadingText: 'Fetching the jobs…' }).text()).toBe('No jobs yet');
        });

        it('does not hand the loading flag down to the cell as an attribute', () => {
            const wrapper = emptyTable({ loading: true });

            expect(wrapper.get('td').attributes('loading')).toBeUndefined();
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
            const empty = mount(Table, {
                slots: {
                    default: () => h(TableBody, null, () => h(TableEmpty, null, () => 'None')),
                },
                attachTo: document.body,
            });
            mounted.push(empty);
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
            const wrapper = mount(Table, {
                slots: {
                    default: () =>
                        h(TableBody, null, () =>
                            h(TableRow, null, () =>
                                h(TableCell, null, () =>
                                    h(
                                        RowActions,
                                        {
                                            actions: [
                                                { label: 'Mark as ready', handler: () => {} },
                                            ],
                                        },
                                        () => 'Job 1042',
                                    ),
                                ),
                            ),
                        ),
                },
                attachTo: document.body,
            });
            mounted.push(wrapper);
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
            const wrapper = mount(Table, {
                slots: {
                    default: () => h(TableBody, null, () => h(TableEmpty, null, () => 'None')),
                },
                attachTo: document.body,
            });
            mounted.push(wrapper);

            expect(wrapper.get('td').attributes('data-slot')).toBe('table-cell');
            // The block inside carries its own vertical room, which the cell's padding rule does
            // not take; the cell's own `p-4` is what a denser setting removes.
            expect(wrapper.get('[data-slot="table-empty"]').classes()).toContain('py-10');
        });
    });
});

describe('Table names', () => {
    function named(attrs: Record<string, unknown>) {
        const wrapper = mount(Table, {
            attrs,
            slots: { default: () => h(TableBody, null, () => h(TableEmpty, null, () => 'None')) },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        return {
            table: wrapper.get('table[data-slot="table"]').element,
            container: wrapper.get('[data-slot="table-container"]').element,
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

    it('writes no aria-rowcount when it is not given', () => {
        const { table, container } = named({});
        expect(table.hasAttribute('aria-rowcount')).toBe(false);
        expect(container.hasAttribute('aria-rowcount')).toBe(false);
    });
});

describe('TableCell, wrap', () => {
    const cellClasses = (props: Record<string, unknown>) => {
        const cell = mount(TableCell, { attachTo: document.createElement('tr'), props });
        mounted.push(cell);
        expect(cell.attributes('wrap')).toBeUndefined();
        return cell.classes();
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
        const own = cellClasses({ wrap: true, class: 'align-bottom whitespace-pre-line' });
        expect(own).toContain('align-bottom');
        expect(own).toContain('whitespace-pre-line');
        expect(own).not.toContain('align-top');
        expect(own).not.toContain('whitespace-normal');
    });
});
