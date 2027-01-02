import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Activity } from 'react';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NavItem } from './NavItem';
import * as navClasses from './navClasses';
import { NAV_COLLAPSED, NAV_DEPTH, NAV_DRAWER, NAV_GROUP } from './navRegistry';
import type { NavEntry, NavGroupApi } from './navRegistry';

const ROW = '[data-slot="nav-item"]';

// jsdom has no navigation, and an anchor press it is left to follow prints an error. A listener
// on the window runs after React's own (which sits on the root), so every handler under test has
// already seen the press, and `defaultPrevented` there is what the component made of it.
const swallow = (event: Event) => event.preventDefault();
beforeEach(() => window.addEventListener('click', swallow));

// Restored here and not at the end of each case, so a case that fails part-way does not leave a
// spy on `console.warn` or fake timers behind to redden the cases after it.
afterEach(() => {
    cleanup();
    window.removeEventListener('click', swallow);
    vi.restoreAllMocks();
    vi.useRealTimers();
});

/** A row under the given rail state, depth and group, the way a sidebar provides them. */
function mountRow(
    row: ReactNode,
    { collapsed, depth, group }: { collapsed?: boolean; depth?: number; group?: NavGroupApi } = {},
) {
    let tree = row;
    if (group !== undefined) tree = <NAV_GROUP value={group}>{tree}</NAV_GROUP>;
    if (depth !== undefined) tree = <NAV_DEPTH value={depth}>{tree}</NAV_DEPTH>;
    if (collapsed !== undefined) tree = <NAV_COLLAPSED value={collapsed}>{tree}</NAV_COLLAPSED>;
    return render(<>{tree}</>);
}

const rowOf = (container: HTMLElement): HTMLElement => container.querySelector(ROW) as HTMLElement;
const classesOf = (el: Element): string[] => el.className.split(/\s+/).filter(Boolean);

/** A component that draws its own text: the slot text a row cannot read before it renders. */
function Trans() {
    return <span>Customers</span>;
}

describe('NavItem', () => {
    // Fails if: a row with a destination stops being a real anchor.
    it('renders a plain anchor, handed `href`, since this package knows no router', () => {
        const { container } = mountRow(<NavItem to="/customers">Customers</NavItem>);
        const row = rowOf(container);
        expect(row.tagName).toBe('A');
        expect(row.getAttribute('href')).toBe('/customers');
    });

    // Fails if: an item with no destination still renders a link (a dead anchor takes a tab stop).
    it('renders a non-interactive element when there is no destination', () => {
        const { container } = mountRow(<NavItem>Customers</NavItem>);
        const row = rowOf(container);
        expect(row.tagName).toBe('DIV');
        expect(row.hasAttribute('href')).toBe(false);
        expect(row.hasAttribute('tabindex')).toBe(false);
    });

    // Fails if: `current` stops reaching the element assistive technology reads it from.
    it('marks the current row with aria-current="page" and nothing else marks it', () => {
        const current = mountRow(<NavItem to="/a" current />);
        expect(rowOf(current.container).getAttribute('aria-current')).toBe('page');
        cleanup();
        const resting = mountRow(<NavItem to="/a" />);
        expect(rowOf(resting.container).hasAttribute('aria-current')).toBe(false);
    });

    // Fails if: a collapsed row drops its label without leaving a name behind.
    it('names an icon-only row for a screen reader and for a pointer', () => {
        const { container } = mountRow(<NavItem to="/a" label="Customers" />, { collapsed: true });
        const row = rowOf(container);
        expect(row.getAttribute('aria-label')).toBe('Customers');
        expect(row.getAttribute('title')).toBe('Customers');
        expect(row.textContent).not.toContain('Customers');
    });

    // Fails if: the label is only read from the `label` prop, so a text-labelled collapsed row is
    // nameless.
    it('names a collapsed row from its children’s text when no label is given', () => {
        const { container } = mountRow(<NavItem to="/a">Customers</NavItem>, { collapsed: true });
        expect(rowOf(container).getAttribute('aria-label')).toBe('Customers');
    });

    // Fails if: the text is read from the top level only. An element the row is handed, a
    // fragment and an array are walked as the Vue `textOf` walks element vnodes; a component is
    // not, because what it draws is not known before it renders.
    it('reads the name through elements, fragments and arrays, and not through a component', () => {
        const { container } = mountRow(
            <NavItem to="/a">
                <b>Repair</b>
                <>{[' ', 'jobs']}</>
                <Trans />
            </NavItem>,
            { collapsed: true },
        );
        expect(rowOf(container).getAttribute('aria-label')).toBe('Repair jobs');
    });

    // Fails if: an expanded row carries a redundant aria-label or tooltip.
    it('leaves an expanded row to its visible text', () => {
        const { container } = mountRow(<NavItem to="/a">Customers</NavItem>);
        const row = rowOf(container);
        expect(row.hasAttribute('aria-label')).toBe(false);
        expect(row.hasAttribute('title')).toBe(false);
    });

    // Fails if: the icon's opacity moves onto the row, taking the label with it.
    it('keeps element opacity on the icon and off the text', () => {
        const { container, getByTestId } = mountRow(
            <NavItem to="/a" icon={<svg data-testid="i" />}>
                Customers
            </NavItem>,
        );
        expect(classesOf(rowOf(container)).some((c) => /^opacity-/.test(c))).toBe(false);
        const icon = getByTestId('i').parentElement!;
        expect(icon.className).toContain('opacity-[0.72]');
        // Element opacity anywhere but the icon wrapper is ink no contrast gate measures.
        const outside = [rowOf(container), ...rowOf(container).querySelectorAll('*')].filter(
            (el) => el !== icon && !icon.contains(el),
        );
        for (const el of outside) {
            expect(el.getAttribute('class') ?? '', el.outerHTML).not.toMatch(/(^|\s)opacity-/);
        }
    });

    // Fails if: the current row's icon stays dimmed, or the current row itself takes an opacity.
    it('draws the current row’s icon opaque', () => {
        const { container, getByTestId } = mountRow(
            <NavItem to="/a" current icon={<svg data-testid="i" />}>
                Customers
            </NavItem>,
        );
        const cls = getByTestId('i').parentElement!.className;
        expect(cls).toContain('opacity-100');
        expect(cls).not.toContain('opacity-[0.72]');
        expect(classesOf(rowOf(container)).some((c) => /^opacity-/.test(c))).toBe(false);
    });

    // Fails if: an icon box is drawn for a row that was given no icon.
    it('draws no icon box without an icon', () => {
        const { container } = mountRow(<NavItem to="/a">Customers</NavItem>);
        expect(rowOf(container).querySelectorAll('span')).toHaveLength(1);
    });

    // Fails if: an item stops announcing itself, so a shut group cannot name the page it holds.
    it('announces its label and its current state to an enclosing group', () => {
        const seen: NavEntry[] = [];
        const api: NavGroupApi = {
            register: (entry) => {
                seen.push(entry);
                return () => {};
            },
        };
        mountRow(
            <NavItem to="/a" current>
                Customers
            </NavItem>,
            { group: api },
        );
        expect(seen).toEqual([{ label: 'Customers', current: true }]);
    });

    // Fails if: an unmounted item stays registered, so a group names a page that is gone.
    it('withdraws its announcement when it unmounts', () => {
        let withdrawn = 0;
        const api: NavGroupApi = {
            register: () => () => {
                withdrawn += 1;
            },
        };
        const { unmount } = mountRow(<NavItem to="/a" />, { group: api });
        unmount();
        expect(withdrawn).toBe(1);
    });

    // Fails if: a row that becomes current keeps telling its group the old state. The Vue entry is
    // a computed ref the group reads; here the row withdraws the old entry and announces the new.
    it('tells its group when it becomes current, and withdraws what it said before', () => {
        const live = new Map<number, NavEntry>();
        let next = 0;
        const api: NavGroupApi = {
            register: (entry) => {
                const id = next++;
                live.set(id, entry);
                return () => live.delete(id);
            },
        };
        const { rerender } = mountRow(<NavItem to="/a">Customers</NavItem>, { group: api });
        expect([...live.values()]).toEqual([{ label: 'Customers', current: false }]);
        rerender(
            <NAV_GROUP value={api}>
                <NavItem to="/a" current>
                    Customers
                </NavItem>
            </NAV_GROUP>,
        );
        expect([...live.values()]).toEqual([{ label: 'Customers', current: true }]);
    });

    // The Vue case keeps an item in a `KeepAlive` and reads the group's registrations while it
    // is deactivated. React's `<Activity>` is the same shape: a hidden boundary keeps its subtree
    // and its state but destroys its effects, layout effects included, and creates them again
    // when it is shown.
    // Fails if: a hidden (Activity) item keeps naming a page for its group.
    it('withdraws while hidden and announces again when shown', () => {
        let live = 0;
        const api: NavGroupApi = {
            register: () => {
                live += 1;
                return () => {
                    live -= 1;
                };
            },
        };
        const host = (mode: 'visible' | 'hidden') => (
            <NAV_GROUP value={api}>
                <Activity mode={mode}>
                    <NavItem to="/a" />
                </Activity>
            </NAV_GROUP>
        );
        const { rerender, unmount } = render(host('visible'));
        expect(live).toBe(1);
        rerender(host('hidden'));
        expect(live).toBe(0);
        rerender(host('visible'));
        expect(live).toBe(1);
        unmount();
        expect(live).toBe(0);
    });

    // Fails if: the row height or ink stops following the record's three depth steps.
    it('takes its height and size from its depth', () => {
        const at = (depth: number) => {
            const { container, unmount } = mountRow(<NavItem to="/a" />, { depth });
            const classes = classesOf(rowOf(container));
            unmount();
            return classes;
        };
        expect(at(0)).toEqual(expect.arrayContaining(['h-[31px]', 'text-[13px]']));
        expect(at(1)).toEqual(expect.arrayContaining(['h-[28px]', 'text-[12.5px]']));
        expect(at(2)).toEqual(expect.arrayContaining(['h-[27px]', 'text-[12px]']));
        expect(at(4)).toEqual(expect.arrayContaining(['h-[27px]', 'text-[12px]']));
    });

    // Fails if: a bare row outside any section throws for want of a depth.
    it('renders at the first level with no depth provided', () => {
        const { container } = mountRow(<NavItem to="/a" />);
        expect(classesOf(rowOf(container))).toContain('h-[31px]');
    });

    // Fails if: the current row stops swapping its resting ink for the current ink.
    it('draws the sidebar roles for resting and current ink', () => {
        const rest = mountRow(<NavItem to="/a" />);
        expect(classesOf(rowOf(rest.container))).toContain('text-sidebar-foreground');
        cleanup();
        const cur = classesOf(rowOf(mountRow(<NavItem to="/a" current />).container));
        expect(cur).toEqual(
            expect.arrayContaining(['bg-sidebar-accent', 'text-primary-on-wash', 'font-[650]']),
        );
        expect(cur).not.toContain('text-sidebar-foreground');
    });

    // Fails if: any exported class string of the family names a fixed-palette colour. The hue
    // list is read from scripts/family-facts.mjs, which `facts:check` uses, so the two cannot drift.
    it('draws no fixed-palette colour anywhere in navClasses', () => {
        const root = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
        const facts = readFileSync(join(root, 'scripts/family-facts.mjs'), 'utf8');
        const hues = /const HUES =\s*'([^']+)'/.exec(facts)?.[1];
        expect(hues, 'the HUES list is still in family-facts.mjs').toBeTruthy();
        const fixed = new RegExp(`^(?:white|black|(?:${hues})(?:-\\d+)?)$`);
        const prefixes = [
            'ring-offset',
            'bg',
            'text',
            'border',
            'ring',
            'outline',
            'fill',
            'stroke',
            'divide',
            'from',
            'via',
            'to',
            'decoration',
            'accent',
            'caret',
            'shadow',
            'placeholder',
        ];
        const strings: string[] = [];
        for (const value of Object.values(navClasses) as unknown[]) {
            if (typeof value === 'string') strings.push(value);
            if (typeof value === 'function') {
                const step = value as (level: number) => string;
                strings.push(step(0), step(1), step(2));
            }
        }
        expect(strings.length).toBeGreaterThan(5);
        const hits: string[] = [];
        for (const word of strings.join(' ').split(/\s+/)) {
            const token = word
                .split(':')
                .pop()!
                .replace(/^!/, '')
                .replace(/\/[\w.[\]%]+$/, '');
            const prefix = prefixes.find((p) => token.startsWith(`${p}-`));
            if (prefix && fixed.test(token.slice(prefix.length + 1))) hits.push(word);
        }
        expect(hits).toEqual([]);
    });

    // Fails if: a consumer class cannot override the row's own (className is not merged last).
    it('lets a consumer class win over the row’s own', () => {
        const { container } = mountRow(<NavItem to="/a" className="h-10" />);
        const classes = classesOf(rowOf(container));
        expect(classes).toContain('h-10');
        expect(classes).not.toContain('h-[31px]');
    });

    // Fails if: a collapsed row with no destination is left with no name a screen reader reaches.
    it('names a collapsed row that has no destination without a prohibited aria-label', () => {
        const { container } = mountRow(<NavItem label="Customers" />, { collapsed: true });
        const row = rowOf(container);
        expect(row.tagName).toBe('DIV');
        expect(row.hasAttribute('aria-label')).toBe(false);
        expect(row.querySelector('.sr-only')?.textContent).toBe('Customers');
    });

    // Fails if: the collapsed current row's bar stays 8px out (-start-2) in a 6px gutter, or the
    // bar is taken away altogether: an offset is not a bar, so the pseudo-element is named too.
    it('hangs the collapsed current row’s bar 6px out, not 8px, and still draws one', () => {
        const rail = classesOf(
            rowOf(mountRow(<NavItem to="/a" current />, { collapsed: true }).container),
        );
        expect(rail).toContain('before:-start-1.5');
        expect(rail).not.toContain('before:-start-2');
        expect(rail).toContain('before:content-[""]');
        expect(rail).not.toContain('before:content-none');
        cleanup();
        const open = classesOf(rowOf(mountRow(<NavItem to="/a" current />).container));
        expect(open).toContain('before:-start-2');
        expect(open).toContain('before:content-[""]');
    });

    // Fails if: a pointer cursor is withheld from a link, or handed to a row that goes nowhere.
    it('takes the pointer cursor only when it can be pressed', () => {
        expect(classesOf(rowOf(mountRow(<NavItem to="/a" />).container))).toContain(
            'cursor-pointer',
        );
        cleanup();
        expect(classesOf(rowOf(mountRow(<NavItem />).container))).not.toContain('cursor-pointer');
    });

    // Fails if: a plain row warns about anything. The Vue case is about the RouterLink lookup,
    // which this package does not make; what is left of it is that a named row is silent.
    it('does not warn for a row that has a name', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mountRow(<NavItem to="/a">Customers</NavItem>, { collapsed: true });
        await act(() => vi.advanceTimersByTimeAsync(5000));
        expect(warn).not.toHaveBeenCalled();
    });

    describe('what the row takes from its props and what it keeps', () => {
        // Fails if: the consumer's attributes stop reaching the row, the element the Vue
        // fallthrough lands on.
        it('puts a consumer data attribute and id on the row', () => {
            const { container } = mountRow(<NavItem to="/a" id="r" data-extra="y" />);
            const row = rowOf(container);
            expect(row.id).toBe('r');
            expect(row.getAttribute('data-extra')).toBe('y');
        });

        // Fails if: `{...rest}` moves after the row's own attributes, so a consumer can rename the
        // selector anchor, point the link elsewhere or mark a second current row.
        it('keeps its data-slot, href and aria-current against a consumer value', () => {
            const hostile = { 'data-slot': 'other', href: '/elsewhere', 'aria-current': 'page' };
            const { container } = mountRow(<NavItem to="/a" {...(hostile as object)} />);
            const row = container.querySelector('a') as HTMLElement;
            expect(row.getAttribute('data-slot')).toBe('nav-item');
            expect(row.getAttribute('href')).toBe('/a');
            expect(row.hasAttribute('aria-current')).toBe(false);
        });

        // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value is
        // `undefined` still overrides in a spread: the row's own attributes must survive one.
        it('erases nothing it writes when a consumer passes a prop as undefined', () => {
            const props = {
                'data-slot': undefined,
                href: undefined,
                'aria-current': undefined,
                'aria-label': undefined,
                title: undefined,
                className: undefined,
            };
            const { container } = mountRow(
                <NavItem to="/a" current label="Customers" {...(props as object)} />,
                { collapsed: true },
            );
            const row = rowOf(container);
            expect(row.getAttribute('href')).toBe('/a');
            expect(row.getAttribute('aria-current')).toBe('page');
            expect(row.getAttribute('aria-label')).toBe('Customers');
            expect(row.getAttribute('title')).toBe('Customers');
            expect(classesOf(row)).toContain('h-[34px]');
        });

        // The Vue family's contract, kept: `aria-label` and `title` are the row's own and are
        // bound after the consumer's, so a consumer's value is discarded even where the row
        // writes none (an expanded row). Pass `label` instead.
        it('discards a consumer aria-label and title, as the Vue row does', () => {
            // The type takes no `title` (below), so it arrives untyped, as from JavaScript.
            const foreign: Record<string, string> = { title: 'Mine' };
            const { container } = mountRow(
                <NavItem to="/a" aria-label="Mine" {...foreign}>
                    Customers
                </NavItem>,
            );
            const row = rowOf(container);
            expect(row.hasAttribute('aria-label')).toBe(false);
            expect(row.hasAttribute('title')).toBe(false);
        });
    });

    describe('onNavigate', () => {
        // Fails if: a primary press on a link does not reach the consumer's router, or reaches it
        // without the destination and the event it can cancel.
        it('is called with `to` and the event for a primary press', () => {
            const onNavigate = vi.fn();
            const { container } = mountRow(
                <NavItem to="/jobs" onNavigate={onNavigate}>
                    Repair jobs
                </NavItem>,
            );
            fireEvent.click(rowOf(container), { button: 0 });
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onNavigate.mock.calls[0]![0]).toBe('/jobs');
            expect(onNavigate.mock.calls[0]![1].type).toBe('click');
        });

        // Fails if: the handler cannot route, because the event it is handed is not the press
        // the browser would follow.
        it('lets the consumer cancel the anchor’s own navigation', () => {
            let prevented: boolean | undefined;
            const { container } = mountRow(
                <NavItem
                    to="/jobs"
                    onNavigate={(_to, event) => {
                        event.preventDefault();
                        prevented = event.defaultPrevented;
                    }}
                />,
            );
            const press = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
            rowOf(container).dispatchEvent(press);
            expect(prevented).toBe(true);
            expect(press.defaultPrevented).toBe(true);
        });

        // Fails if: a press that opens a new tab or window, or saves the link, is routed in place.
        it.each([['metaKey'], ['ctrlKey'], ['shiftKey'], ['altKey']])(
            'is not called with %s held',
            (key) => {
                const onNavigate = vi.fn();
                const { container } = mountRow(<NavItem to="/jobs" onNavigate={onNavigate} />);
                fireEvent.click(rowOf(container), { button: 0, [key]: true });
                expect(onNavigate).not.toHaveBeenCalled();
            },
        );

        // Fails if: a press with another button than the primary one is routed.
        it('is not called for a press with another button', () => {
            const onNavigate = vi.fn();
            const { container } = mountRow(<NavItem to="/jobs" onNavigate={onNavigate} />);
            fireEvent.click(rowOf(container), { button: 1 });
            expect(onNavigate).not.toHaveBeenCalled();
        });

        // Fails if: a row the browser is told to open elsewhere is routed in place. The Vue row's
        // router link leaves such a press to the browser (vue-router's `guardEvent`).
        it.each([['_blank'], ['_parent'], ['_top'], ['preview']])(
            'is not called for a row whose target is %s',
            (target) => {
                const onNavigate = vi.fn();
                const { container } = mountRow(
                    <NavItem to="/jobs" target={target} onNavigate={onNavigate} />,
                );
                fireEvent.click(rowOf(container), { button: 0 });
                expect(onNavigate).not.toHaveBeenCalled();
            },
        );

        // The other half: a target that names this browsing context is a press followed in place.
        it.each([['_self'], ['_SELF'], ['']])(
            'is called for a row whose target is "%s"',
            (target) => {
                const onNavigate = vi.fn();
                const { container } = mountRow(
                    <NavItem to="/jobs" target={target} onNavigate={onNavigate} />,
                );
                fireEvent.click(rowOf(container), { button: 0 });
                expect(onNavigate).toHaveBeenCalledTimes(1);
            },
        );

        // Fails if: a row that goes nowhere calls the router with no destination.
        it('is not called for a row without `to`', () => {
            const onNavigate = vi.fn();
            const { container } = mountRow(<NavItem onNavigate={onNavigate}>Bench</NavItem>);
            fireEvent.click(rowOf(container), { button: 0 });
            expect(onNavigate).not.toHaveBeenCalled();
        });

        // Fails if: the consumer's own handler runs after the router, or cannot stop it.
        it('runs after the consumer’s onClick and not at all when it prevented the default', () => {
            const order: string[] = [];
            const { container, rerender } = mountRow(
                <NavItem
                    to="/jobs"
                    onClick={() => order.push('click')}
                    onNavigate={() => order.push('navigate')}
                />,
            );
            fireEvent.click(rowOf(container), { button: 0 });
            expect(order).toEqual(['click', 'navigate']);

            order.length = 0;
            rerender(
                <NavItem
                    to="/jobs"
                    onClick={(event) => {
                        order.push('click');
                        event.preventDefault();
                    }}
                    onNavigate={() => order.push('navigate')}
                />,
            );
            fireEvent.click(rowOf(container), { button: 0 });
            expect(order).toEqual(['click']);
        });

        // Fails if: a row's consumer onClick is dropped where there is nothing to navigate to.
        it('still runs the consumer’s onClick on a row without `to`', () => {
            const onClick = vi.fn();
            const { container } = mountRow(<NavItem onClick={onClick}>Bench</NavItem>);
            fireEvent.click(rowOf(container));
            expect(onClick).toHaveBeenCalledTimes(1);
        });
    });

    /**
     * The one case where this component can draw a row no screen reader can read: a rail drops
     * the label from view, and the text walk finds nothing in children that are a COMPONENT,
     * which is the ordinary i18n idiom. The grace period is `Dialog`'s, for `Dialog`'s reason: a
     * label that arrives from an API after the first render must not provoke a warning. So each
     * case advances the timers.
     */
    describe('a rail row that can derive no name', () => {
        const GRACE = 1500;
        const nameWarnings = (spy: { mock: { calls: unknown[][] } }) =>
            spy.mock.calls.filter((args) => String(args[0]).includes('no accessible name'));

        // Fails if: nothing warns about the row whose name silently went missing.
        it('warns once, after the grace period', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container, unmount } = mountRow(
                <NavItem to="/a">
                    <Trans />
                </NavItem>,
                { collapsed: true },
            );
            const row = rowOf(container);
            // What the warning is about, measured rather than asserted from the message: the row
            // is drawn, and it carries no name by any of the three routes.
            expect(row.hasAttribute('aria-label')).toBe(false);
            expect(row.hasAttribute('title')).toBe(false);
            expect(row.textContent).toBe('');

            expect(nameWarnings(warn)).toHaveLength(0);
            await act(() => vi.advanceTimersByTimeAsync(GRACE));
            expect(nameWarnings(warn)).toHaveLength(1);
            expect(String(nameWarnings(warn)[0]?.[0])).toContain('label');
            await act(() => vi.advanceTimersByTimeAsync(GRACE * 3));
            expect(nameWarnings(warn)).toHaveLength(1);
            unmount();
        });

        // The control, and it can fail: the same row with `label` is named, so nothing warns.
        it('says nothing when `label` closes the hole', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container } = mountRow(
                <NavItem to="/a" label="Customers">
                    <Trans />
                </NavItem>,
                { collapsed: true },
            );
            expect(rowOf(container).getAttribute('aria-label')).toBe('Customers');
            await act(() => vi.advanceTimersByTimeAsync(GRACE * 3));
            expect(nameWarnings(warn)).toHaveLength(0);
        });

        // Fails if: a name that arrives within the grace period still provokes the warning.
        it('says nothing when the name arrives within the grace period', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { rerender } = mountRow(
                <NavItem to="/a">
                    <Trans />
                </NavItem>,
                { collapsed: true },
            );
            await act(() => vi.advanceTimersByTimeAsync(GRACE / 2));
            rerender(
                <NAV_COLLAPSED value>
                    <NavItem to="/a" label="Customers">
                        <Trans />
                    </NavItem>
                </NAV_COLLAPSED>,
            );
            await act(() => vi.advanceTimersByTimeAsync(GRACE * 3));
            expect(nameWarnings(warn)).toHaveLength(0);
        });

        // Fails if: the timer outlives the row.
        it('clears its timer when the row unmounts', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { unmount } = mountRow(
                <NavItem to="/a">
                    <Trans />
                </NavItem>,
                { collapsed: true },
            );
            expect(vi.getTimerCount()).toBe(1);
            unmount();
            expect(vi.getTimerCount()).toBe(0);
            await vi.advanceTimersByTimeAsync(GRACE * 3);
            expect(nameWarnings(warn)).toHaveLength(0);
        });

        // Fails if: the message never says the consumer's own attribute was dropped. A consumer
        // who passed `aria-label` is told the row has no name and nothing about why.
        it.each(['aria-label', 'title'])('says a passed `%s` was discarded', async (name) => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container, unmount } = mountRow(
                <NavItem to="/a" {...{ [name]: 'Customers' }}>
                    <Trans />
                </NavItem>,
                { collapsed: true },
            );
            // The premise, measured: the attribute the consumer passed is not on the row.
            expect(rowOf(container).hasAttribute(name)).toBe(false);
            await act(() => vi.advanceTimersByTimeAsync(GRACE));
            expect(nameWarnings(warn)).toHaveLength(1);
            const message = String(nameWarnings(warn)[0]?.[0]);
            expect(message).toContain(`\`${name}\``);
            expect(message).toContain('discards');
            unmount();
        });

        // The control, and it can fail: a row the consumer passed no attribute to is not told
        // that one was discarded.
        it('does not claim a discarded attribute when none was passed', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { unmount } = mountRow(
                <NavItem to="/a">
                    <Trans />
                </NavItem>,
                { collapsed: true },
            );
            await act(() => vi.advanceTimersByTimeAsync(GRACE));
            expect(nameWarnings(warn)).toHaveLength(1);
            expect(String(nameWarnings(warn)[0]?.[0])).not.toContain('discards');
            unmount();
        });

        // Fails if: the warning is widened to the expanded column, where the children draw their
        // own text on screen and the row has a name whatever the walk could make of them.
        it('says nothing about the same row in the expanded column', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container, unmount } = mountRow(
                <NavItem to="/a">
                    <Trans />
                </NavItem>,
            );
            expect(rowOf(container).textContent).toBe('Customers');
            await act(() => vi.advanceTimersByTimeAsync(GRACE * 3));
            expect(nameWarnings(warn)).toHaveLength(0);
            unmount();
        });
    });
});

describe('NavItem types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no title, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof NavItem>[0]>[] = [
            // @ts-expect-error — the row writes its own `title`, its text while the column is collapsed and none otherwise
            { title: 'Brakes' },
        ];
        expect(written).toHaveLength(1);
    });
});

describe('NavItem as a drop target', () => {
    /** A drag event jsdom can carry: an Event with a `dataTransfer` defined on it. */
    async function drag(type: string, el: Element): Promise<Event> {
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'dataTransfer', { value: { dropEffect: 'move', types: [] } });
        await act(async () => void el.dispatchEvent(event));
        return event;
    }
    const isMarked = (el: Element) =>
        el.hasAttribute('data-drop-target') &&
        navClasses.navRowDropClass.split(' ').every((name) => el.classList.contains(name));

    // Fails if: the row is not marked while it takes a drag, keeps the mark, or drops what it refused.
    it('marks the row while it takes a drag, and hands on only the drop it took', async () => {
        const onDrop = vi.fn();
        let takes = true;
        const row = rowOf(
            mountRow(
                <NavItem to="/trash" canDrop={() => takes} onDrop={onDrop}>
                    Trash
                </NavItem>,
            ).container,
        );
        expect((await drag('dragenter', row)).defaultPrevented).toBe(true);
        expect(isMarked(row)).toBe(true);
        await drag('dragenter', row.firstElementChild!);
        await drag('dragleave', row);
        expect(isMarked(row)).toBe(true);
        expect((await drag('drop', row)).defaultPrevented).toBe(true);
        expect(onDrop).toHaveBeenCalledTimes(1);
        expect(isMarked(row)).toBe(false);

        takes = false;
        const over = await drag('dragover', row);
        expect(over.defaultPrevented).toBe(false);
        expect((over as DragEvent).dataTransfer!.dropEffect).toBe('none');
        expect(isMarked(row)).toBe(false);
        await drag('drop', row);
        expect(onDrop).toHaveBeenCalledTimes(1);

        takes = true;
        await drag('dragenter', row);
        await drag('dragend', document.body);
        expect(isMarked(row)).toBe(false);
    });

    it('is no target in a drawer, disabled or without canDrop, and is one in the rail', async () => {
        const canDrop = vi.fn(() => true);
        for (const node of [
            <NAV_DRAWER key="drawer" value>
                <NavItem to="/trash" canDrop={canDrop} label="Trash" />
            </NAV_DRAWER>,
            <NavItem key="disabled" aria-disabled="true" canDrop={canDrop} label="Trash" />,
            <NavItem key="plain" to="/trash" label="Trash" />,
        ]) {
            const row = rowOf(mountRow(node).container);
            expect((await drag('dragenter', row)).defaultPrevented).toBe(false);
            expect(isMarked(row)).toBe(false);
            cleanup();
        }
        expect(canDrop).not.toHaveBeenCalled();
        const railRow = <NavItem to="/trash" canDrop={canDrop} label="Trash" />;
        const rail = rowOf(mountRow(railRow, { collapsed: true }).container);
        await drag('dragenter', rail);
        expect(isMarked(rail)).toBe(true);
    });
});
