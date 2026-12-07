import type { ReactNode } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavGroup } from './NavGroup';
import { NavItem } from './NavItem';
import * as navClasses from './navClasses';
import { NAV_COLLAPSED } from './navRegistry';

afterEach(cleanup);

const TRIGGER = '[data-slot="nav-group-trigger"]';
const KIDS = '[data-slot="nav-group-kids"]';
const HOLDS = '[data-slot="nav-group-holds"]';

const get = (container: ParentNode, selector: string): HTMLElement =>
    container.querySelector(selector) as HTMLElement;
const all = (container: ParentNode, selector: string): HTMLElement[] => [
    ...container.querySelectorAll<HTMLElement>(selector),
];
const classesOf = (el: Element): string[] =>
    (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
const padOf = (el: Element) => classesOf(el).find((c) => c.startsWith('ps-'));

/** Whether nothing between the element and the document hides it (`display: none` is `v-show`). */
function visible(el: HTMLElement): boolean {
    for (let at: HTMLElement | null = el; at; at = at.parentElement) {
        if (at.style.display === 'none') return false;
    }
    return el.isConnected;
}

/** A group whose item can be taken away and whose open state the case drives. */
function Host({ open = false, show = true }: { open?: boolean; show?: boolean }) {
    return (
        <NavGroup label="Admin" open={open}>
            {show ? (
                <NavItem to="/users" current>
                    Users
                </NavItem>
            ) : null}
        </NavGroup>
    );
}

/** A tree of `levels` nested groups, every one open, with one item at the bottom. */
function nested(levels: number, current = false): HTMLElement {
    let tree: ReactNode = (
        <NavItem to="/leaf" current={current}>
            Leaf
        </NavItem>
    );
    for (let i = levels; i >= 1; i--) {
        tree = (
            <NavGroup label={`Group ${i}`} open>
                {tree}
            </NavGroup>
        );
    }
    return render(<>{tree}</>).container;
}

describe('NavGroup', () => {
    // Fails if: the group owns its open state instead of taking it (ADR 0017).
    it('takes `open` from the consumer and only asks for a change', () => {
        const onOpenChange = vi.fn();
        const { container } = render(
            <NavGroup label="Catalogue" open={false} onOpenChange={onOpenChange}>
                <div data-testid="kid" />
            </NavGroup>,
        );
        expect(visible(get(container, '[data-testid="kid"]'))).toBe(false);
        fireEvent.click(get(container, TRIGGER));
        expect(onOpenChange.mock.calls).toEqual([[true]]);
        expect(visible(get(container, '[data-testid="kid"]'))).toBe(false); // the consumer decides
    });

    // Fails if: an open group stops asking to be shut.
    it('asks to be shut when it is open', () => {
        const onOpenChange = vi.fn();
        const { container } = render(
            <NavGroup label="Catalogue" open onOpenChange={onOpenChange} />,
        );
        fireEvent.click(get(container, TRIGGER));
        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });

    // Fails if: a press on a group nobody listens to throws.
    it('takes a press with no `onOpenChange` without complaint', () => {
        const { container } = render(<NavGroup label="Catalogue" />);
        expect(() => fireEvent.click(get(container, TRIGGER))).not.toThrow();
        expect(get(container, TRIGGER).getAttribute('aria-expanded')).toBe('false');
    });

    // Fails if: the trigger stops saying whether it is open, or stops being a button.
    it('exposes the disclosure to assistive technology', () => {
        const shut = get(render(<NavGroup label="Catalogue" open={false} />).container, TRIGGER);
        expect(shut.tagName).toBe('BUTTON');
        expect(shut.getAttribute('type')).toBe('button');
        expect(shut.getAttribute('aria-expanded')).toBe('false');
        cleanup();
        const open = get(render(<NavGroup label="Catalogue" open />).container, TRIGGER);
        expect(open.getAttribute('aria-expanded')).toBe('true');
    });

    // Fails if: aria-controls stops naming the kids container, which stays mounted while shut.
    it('points aria-controls at the kids container, shut or open', () => {
        for (const open of [true, false]) {
            const { container } = render(<NavGroup label="Catalogue" open={open} />);
            const id = get(container, TRIGGER).getAttribute('aria-controls');
            expect(id).toBeTruthy();
            expect(get(container, KIDS).id).toBe(id);
            cleanup();
        }
    });

    // Fails if: a shut group's kids are left in reach (`display: none` is the one mechanism).
    it('takes the kids out of view while shut, and puts them back when open', () => {
        const kid = <div data-testid="kid" />;
        const { container, rerender } = render(
            <NavGroup label="Catalogue" open={false}>
                {kid}
            </NavGroup>,
        );
        expect(visible(get(container, '[data-testid="kid"]'))).toBe(false);
        rerender(
            <NavGroup label="Catalogue" open>
                {kid}
            </NavGroup>,
        );
        expect(visible(get(container, '[data-testid="kid"]'))).toBe(true);
    });

    // Fails if: a shut group stops being drawn as the current row (the record's
    // `.navitem.current`).
    it('draws a shut group that holds the current page as a current row', () => {
        const { container, rerender } = render(<Host open={false} />);
        const trigger = get(container, TRIGGER);
        // The whole current row, bar included: wash, ink, weight and the accent bar.
        expect(classesOf(trigger)).toEqual(
            expect.arrayContaining(navClasses.navRowCurrentClass.split(' ')),
        );
        expect(classesOf(trigger)).toContain('before:bg-accent-base');
        expect(classesOf(trigger)).not.toContain('text-sidebar-foreground');
        rerender(<Host open />);
        expect(classesOf(get(container, TRIGGER))).not.toContain('bg-sidebar-accent');
    });

    // Fails if: the chevron steps its size with depth. The rendered record draws every chevron at
    // the 15px of the row's icon, whatever the markup's width attribute says.
    it('draws the chevron at 15px at every depth', () => {
        const chevrons = all(nested(3), '[data-slot="nav-group-chevron"]');
        expect(chevrons).toHaveLength(3);
        for (const chevron of chevrons) expect(classesOf(chevron)).toContain('size-[15px]');
    });

    // Fails if: registrations never withdraw, so a removed item keeps naming the page.
    it('stops naming a current page once that item is gone', () => {
        const { container, rerender } = render(<Host />);
        expect(get(container, HOLDS).textContent).toContain('Users');
        rerender(<Host show={false} />);
        expect(get(container, HOLDS)).toBeNull();
    });

    // Fails if: the holds label is printed while the group is open (it is the shut state's cue).
    it('names the page it holds only while it is shut', () => {
        const { container, rerender } = render(<Host open />);
        expect(get(container, HOLDS)).toBeNull();
        rerender(<Host open={false} />);
        expect(get(container, HOLDS)).not.toBeNull();
    });

    // Fails if: a shut group with no current page still prints a holds label.
    it('prints nothing when no item it holds is current', () => {
        const { container } = render(
            <NavGroup label="Catalogue" open={false}>
                <div />
            </NavGroup>,
        );
        expect(get(container, HOLDS)).toBeNull();
    });

    // Fails if: a nested group does not announce itself, so a shut ancestor cannot name a page
    // two levels down.
    it('reaches a shut ancestor from a nested group', () => {
        const { container } = render(
            <NavGroup label="Outer" open={false}>
                <NavGroup label="Inner" open>
                    <NavItem to="/x" current>
                        Deep
                    </NavItem>
                </NavGroup>
            </NavGroup>,
        );
        expect(get(container, HOLDS).textContent).toContain('Deep');
    });

    // Fails if: a shut group stops naming its child while it is itself nested in an open parent,
    // or the open parent names it too.
    it('prints the held page once, on the shut group that holds it, not on its open parent', () => {
        const { container } = render(
            <NavGroup label="Outer" open>
                <NavGroup label="Inner" open={false}>
                    <NavItem to="/x" current>
                        Deep
                    </NavItem>
                </NavGroup>
            </NavGroup>,
        );
        expect(all(container, HOLDS)).toHaveLength(1);
    });

    // Fails if: a group stops stepping the depth, so nested rows all draw at level one.
    it('steps the depth it provides for its children', () => {
        const rows = all(nested(3), 'button, a');
        const heights = rows.map((r) => classesOf(r).find((c) => c.startsWith('h-[')));
        expect(heights).toEqual(['h-[31px]', 'h-[28px]', 'h-[27px]', 'h-[27px]']);
    });

    // Fails if: the indent is unclamped and a fifth level leaves no room for a word.
    it('clamps the indent at the third level', () => {
        expect(all(nested(5), KIDS).map(padOf)).toEqual([
            'ps-[22px]',
            'ps-[15px]',
            'ps-[13px]',
            'ps-[13px]',
            'ps-[13px]',
        ]);
    });

    // Fails if: the guide line is dropped, or its inset stops following the level.
    it('draws the nesting guide line at the record’s offsets', () => {
        const kids = all(nested(5), KIDS);
        expect(classesOf(kids[0]!)).toEqual(
            expect.arrayContaining([
                'before:start-[14px]',
                'before:w-px',
                'before:bg-sidebar-border',
            ]),
        );
        expect(classesOf(kids[1]!)).toContain('before:start-[7px]');
        for (const deep of kids.slice(1)) {
            expect(classesOf(deep)).toContain('before:start-[7px]');
            expect(classesOf(deep)).not.toContain('before:start-[14px]');
        }
    });

    // Fails if: the trigger row is written out inline instead of built from the row helpers.
    it('builds the trigger row from the navClasses helpers', () => {
        const trigger = get(nested(1), TRIGGER);
        const wanted = [
            // `cursor-default` is the resting row's; the interactive helper's cursor replaces it.
            ...navClasses.navRowClass.split(' ').filter((c) => c !== 'cursor-default'),
            ...navClasses.navRowInteractiveClass.split(' '),
            ...navClasses.navRowDepthClass(0).split(' '),
        ];
        expect(classesOf(trigger)).toEqual(expect.arrayContaining(wanted));
    });

    // Fails if: the chevron stops turning when the group shuts.
    it('turns the chevron when shut', () => {
        const { container, rerender } = render(<Host open />);
        const chevron = () => get(container, `${TRIGGER} [data-slot="nav-group-chevron"]`);
        expect(classesOf(chevron())).not.toContain('-rotate-90');
        rerender(<Host open={false} />);
        expect(classesOf(chevron())).toContain('-rotate-90');
    });

    // Fails if: the chevron loses its drawing or is read out.
    it('draws the chevron as a hidden glyph with the record’s path', () => {
        const chevron = get(render(<Host open />).container, '[data-slot="nav-group-chevron"]');
        expect(chevron.getAttribute('aria-hidden')).toBe('true');
        expect(chevron.getAttribute('viewBox')).toBe('0 0 24 24');
        expect(chevron.getAttribute('stroke-width')).toBe('2.5');
        expect(chevron.getAttribute('stroke-linecap')).toBe('round');
        expect(chevron.querySelector('path')?.getAttribute('d')).toBe('m6 9 6 6 6-6');
    });

    // Fails if: the icon is not drawn in the trigger.
    it('draws the icon in the trigger', () => {
        const { container } = render(
            <NavGroup label="Catalogue" open icon={<svg data-testid="ic" />} />,
        );
        expect(get(get(container, TRIGGER), '[data-testid="ic"]')).not.toBeNull();
    });

    // Fails if: a consumer class is lost, or cannot win over the group's own through
    // tailwind-merge.
    it('lets a consumer class land on the group and win over its own', () => {
        const root = get(
            render(<NavGroup label="C" open className="mt-4" />).container,
            '[data-slot="nav-group"]',
        );
        expect(classesOf(root)).toEqual(expect.arrayContaining(['mt-4', 'grid']));
        cleanup();
        const flex = get(
            render(<NavGroup label="C" open className="flex" />).container,
            '[data-slot="nav-group"]',
        );
        expect(classesOf(flex)).toContain('flex');
        expect(classesOf(flex)).not.toContain('grid');
    });

    // Fails if: a shut group that holds the current page leaves its icon dimmed (the record's
    // `.navitem.current svg { opacity: 1 }`), or an open one takes the current opacity.
    it('draws the icon opaque only while the group holds the current page shut', () => {
        const tree = (open: boolean) => (
            <NavGroup label="Admin" open={open} icon={<svg data-testid="ic" />}>
                <NavItem to="/users" current>
                    Users
                </NavItem>
            </NavGroup>
        );
        const { container, rerender } = render(tree(false));
        const box = () => get(container, `${TRIGGER} [data-testid="ic"]`).parentElement!;
        expect(box().className).toContain('opacity-100');
        expect(box().className).not.toContain('opacity-[0.72]');
        rerender(tree(true));
        expect(box().className).toContain('opacity-[0.72]');
        expect(box().className).not.toContain('opacity-100');
    });

    // Fails if: a consumer attribute can overwrite the root's data-slot, which every selector of
    // the family reads, or stops landing on the root.
    it('keeps its own data-slot against a consumer attribute', () => {
        const hostile = { 'data-slot': 'x', 'data-extra': 'y' };
        const { container } = render(<NavGroup label="C" open id="g" {...(hostile as object)} />);
        const root = get(container, '#g');
        expect(root.getAttribute('data-slot')).toBe('nav-group');
        expect(root.getAttribute('data-extra')).toBe('y');
    });

    // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value is
    // `undefined` still overrides in a spread: the group's own attributes must survive one.
    it('erases nothing it writes when a consumer passes a prop as undefined', () => {
        const props = { 'data-slot': undefined, className: undefined };
        const { container } = render(<NavGroup label="C" open {...(props as object)} />);
        const root = container.firstElementChild as HTMLElement;
        expect(root.getAttribute('data-slot')).toBe('nav-group');
        expect(classesOf(root)).toContain('grid');
    });

    // Fails if: a consumer handler on the group is not called, or stands in for the trigger's.
    it('runs a consumer handler on the group after the trigger has asked for the change', () => {
        const order: string[] = [];
        const { container } = render(
            <NavGroup
                label="C"
                open={false}
                onClick={() => order.push('group')}
                onOpenChange={() => order.push('change')}
            />,
        );
        fireEvent.click(get(container, TRIGGER));
        expect(order).toEqual(['change', 'group']);
    });

    describe('in a collapsed rail', () => {
        const rail = (holding: boolean, open = false) =>
            render(
                <NAV_COLLAPSED value>
                    <NavGroup label="Admin" open={open} icon={<svg data-testid="ic" />}>
                        <NavItem to="/users" current={holding}>
                            Users
                        </NavItem>
                    </NavGroup>
                </NAV_COLLAPSED>,
            ).container;

        // Fails if: the label is dropped with nothing left to name the button.
        it('keeps the name as hidden text and a title, and drops the chevron', () => {
            const trigger = get(rail(false), TRIGGER);
            expect(get(trigger, '.sr-only').textContent).toBe('Admin');
            expect(trigger.getAttribute('title')).toBe('Admin');
            expect(get(trigger, '[data-slot="nav-group-chevron"]')).toBeNull();
        });

        // Fails if: the rail's row geometry is lost.
        it('takes the collapsed row classes', () => {
            expect(classesOf(get(rail(false), TRIGGER))).toEqual(
                expect.arrayContaining(navClasses.navRowCollapsedClass.split(' ')),
            );
        });

        // Fails if: the group stops marking the page it holds in the rail, or prints a label
        // there.
        it('marks the held page as current and prints no label', () => {
            const container = rail(true);
            const trigger = get(container, TRIGGER);
            // The rail hangs the bar 6px out, so the open column's `-start-2` is replaced.
            const wanted = navClasses.navRowCurrentClass
                .split(' ')
                .filter((c) => c !== 'before:-start-2');
            expect(classesOf(trigger)).toEqual(expect.arrayContaining(wanted));
            expect(classesOf(trigger)).toContain('before:-start-1.5');
            expect(get(container, HOLDS)).toBeNull();
            expect(
                get(container, `${TRIGGER} [data-testid="ic"]`).parentElement!.className,
            ).toContain('opacity-100');
        });

        // Fails if: a rail group draws its kids in the column, or takes the consumer's `open`
        // as its own: the disclosure in a rail is its flyout's, and that is shut.
        it('keeps its kids out of the column and leaves the consumer’s `open` alone', () => {
            const container = rail(false, true);
            const trigger = get(container, TRIGGER);
            expect(visible(get(container, KIDS))).toBe(false);
            expect(get(container, KIDS).hasAttribute('id')).toBe(false);
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            expect(trigger.hasAttribute('aria-controls')).toBe(false);
            // Still mounted, so the row can name the page the branch holds.
            expect(get(container, '[data-slot="nav-item"]')).not.toBeNull();
        });

        // Fails if: a press on a rail group asks the consumer to open a group in the column.
        it('asks the consumer for nothing when pressed', () => {
            const onOpenChange = vi.fn();
            const { container } = render(
                <NAV_COLLAPSED value>
                    <NavGroup label="Admin" open={false} onOpenChange={onOpenChange} />
                </NAV_COLLAPSED>,
            );
            fireEvent.click(get(container, TRIGGER));
            expect(onOpenChange).not.toHaveBeenCalled();
        });
    });

    // Fails if: the open row has hidden text or a title it should not have outside a rail.
    it('adds no title and no hidden label outside a rail', () => {
        const trigger = get(render(<NavGroup label="C" open />).container, TRIGGER);
        expect(trigger.hasAttribute('title')).toBe(false);
        expect(get(trigger, '.sr-only')).toBeNull();
    });
});
