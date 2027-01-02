import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { NavSidebar } from './NavSidebar';
import type { NavNode } from './navNode';

installDomShims();

function Icon() {
    return <svg data-testid="icon" />;
}

const NODES: NavNode[] = [
    { label: 'Repair jobs', to: '/jobs', icon: <Icon /> },
    { label: 'Customers', to: '/customers', icon: <Icon /> },
];

/** The brand draws the mark alone in the rail, the mark and the word in the open column. */
const brand = ({ collapsed }: { collapsed: boolean }) => (
    <>
        <span data-testid="mark" />
        {collapsed ? null : <span data-testid="word">Spoke &amp; Chain</span>}
    </>
);

const HEAD =
    '-mx-2 -mt-2 mb-2 flex shrink-0 items-center gap-2.5 border-b border-sidebar-border ps-3.5 pe-2 min-h-[max(46px,var(--brix-frame-bar-height,46px))]';
const RAIL_HEAD =
    '-mt-2 mb-2 flex shrink-0 items-center gap-2.5 border-b border-sidebar-border min-h-[max(46px,var(--brix-frame-bar-height,46px))] -mx-1.5 justify-center self-stretch ps-0 pe-0';

const slots = (element: Element) =>
    [...element.children].map((child) => child.getAttribute('data-slot'));

afterEach(cleanup);

describe('NavSidebar, the brand at the head of the column', () => {
    // Fails if: `columnBrand` does not draw the brand above the rows outside a drawer, draws it
    // inside the navigation landmark, or gives it a close button.
    it('draws a head row above the rows', () => {
        const { container } = render(
            <NavSidebar items={NODES} columnBrand brand={brand} aria-label="Main" />,
        );
        const column = container.querySelector('[data-slot="nav-sidebar-column"]')!;
        expect(slots(column)).toEqual(['nav-sidebar-head', 'nav-sidebar']);
        const head = container.querySelector('[data-slot="nav-sidebar-head"]')!;
        expect(head.getAttribute('class')).toBe(HEAD);
        expect(head.querySelector('[data-testid="mark"]')).not.toBeNull();
        expect(head.querySelector('[data-testid="word"]')).not.toBeNull();
        expect(head.querySelector('button')).toBeNull();
        const nav = container.querySelector('nav')!;
        expect(nav.getAttribute('aria-label')).toBe('Main');
        expect(nav.querySelector('[data-testid="mark"]')).toBeNull();
    });

    // Fails if: a brand given as a node is not drawn in the head.
    it('takes a brand given as a node', () => {
        const { container } = render(
            <NavSidebar items={NODES} columnBrand brand={<b data-testid="node">Spoke</b>} />,
        );
        expect(
            container.querySelector('[data-slot="nav-sidebar-head"] [data-testid="node"]'),
        ).not.toBeNull();
    });

    // Fails if: the rail's head keeps the open column's gutter and padding, or the brand is not
    // told that the column is a rail.
    it('shows what the brand draws for the rail, centred', () => {
        const { container } = render(
            <NavSidebar items={NODES} columnBrand collapsed brand={brand} />,
        );
        const head = container.querySelector('[data-slot="nav-sidebar-head"]')!;
        expect(head.getAttribute('class')).toBe(RAIL_HEAD);
        expect(head.querySelector('[data-testid="mark"]')).not.toBeNull();
        expect(head.querySelector('[data-testid="word"]')).toBeNull();
        expect(
            container.querySelector('[data-slot="nav-sidebar-column"]')!.getAttribute('data-rail'),
        ).toBe('');
    });

    // Fails if: the head is drawn inside the rows' scroller, so it scrolls away with them.
    it('keeps the head outside the rows’ scroller, above a footer', () => {
        const { container } = render(
            <NavSidebar
                items={NODES}
                columnBrand
                brand={brand}
                footer={<b data-testid="footer" />}
            />,
        );
        const column = container.querySelector('[data-slot="nav-sidebar-column"]')!;
        expect(slots(column)).toEqual(['nav-sidebar-head', 'nav-sidebar', 'nav-sidebar-footer']);
        expect(column.classList).toContain('overflow-hidden');
        expect(container.querySelector('nav')!.classList).toContain('overflow-y-auto');
    });

    // Fails if: `columnBrand` without a brand draws an empty head or a wrapper.
    it('draws nothing new without a brand', () => {
        const plain = render(<NavSidebar items={NODES} />).container.innerHTML;
        cleanup();
        expect(render(<NavSidebar items={NODES} columnBrand />).container.innerHTML).toBe(plain);
    });

    // Fails if: `columnBrand` changes the complete drawer, whose head carries the close button.
    it('leaves the complete drawer as it is', () => {
        const drawn: string[] = [];
        for (const columnBrand of [false, true]) {
            render(
                <NavSidebar
                    items={NODES}
                    drawer
                    open
                    columnBrand={columnBrand}
                    brand={brand}
                    aria-label="Main"
                />,
            );
            const head = document.querySelector('[data-slot="nav-sidebar-head"]')!;
            expect(head.querySelector('button')!.getAttribute('aria-label')).toBe('Close menu');
            expect(head.querySelector('[data-testid="word"]')).not.toBeNull();
            drawn.push(
                document
                    .querySelector('[role="dialog"]')!
                    .innerHTML.replace(/radix-[^"]*/g, 'radix-id'),
            );
            cleanup();
        }
        expect(drawn[1]).toBe(drawn[0]);
    });
});
