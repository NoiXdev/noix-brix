import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { use } from 'react';
import type { ReactNode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NavGroup } from './NavGroup';
import { NavItem } from './NavItem';
import { NavSection } from './NavSection';
import * as navClasses from './navClasses';
import { NAV_COLLAPSED, NAV_DEPTH, NAV_GROUP } from './navRegistry';

afterEach(cleanup);

const ROOT = '[data-slot="nav-section"]';
const HEADER = '[data-slot="nav-section-header"]';
const TITLE = '[data-slot="nav-section-title"]';
const DOT = '[data-slot="nav-section-dot"]';

const get = (container: HTMLElement, selector: string): HTMLElement =>
    container.querySelector(selector) as HTMLElement;
const classesOf = (el: Element): string[] => el.className.split(/\s+/).filter(Boolean);

function mountSection(node: ReactNode) {
    return render(<>{node}</>).container;
}

// Reports what a child placed directly inside a section reads from the family's contexts.
function Probe() {
    const group = use(NAV_GROUP);
    const depth = use(NAV_DEPTH);
    return <i data-testid="probe" data-has-group={String(group !== null)} data-depth={depth} />;
}

describe('NavSection', () => {
    // Fails if: `shrink-0` leaves `navSectionClass`, so a column shorter than its content squashes
    // the sections and, with them, the rows they hold.
    it('does not shrink inside the column, so its rows keep their height', () => {
        const root = get(mountSection(<NavSection title="Master data" />), ROOT);
        expect(root.className).toMatch(/(^|\s)shrink-0(\s|$)/);
    });

    // Fails if: the accent name is read as a colour instead of opening a subtree.
    it('puts the accent on a data-brix-accent subtree and reads no colour itself', () => {
        const root = get(mountSection(<NavSection title="Master data" accent="teal" />), ROOT);
        expect(root.getAttribute('data-brix-accent')).toBe('teal');
        expect(classesOf(root).filter((c) => /accent|teal/.test(c))).toEqual([]);
    });

    // Fails if: the trim goes back to the raw prop, so a blank name renders
    // `data-brix-accent=""` and `[data-brix-accent]` turns the dot on.
    it('treats an empty or whitespace-only accent as no accent, and trims a padded one', () => {
        for (const blank of ['', '   ', '\t\n']) {
            const container = mountSection(<NavSection title="T" accent={blank} />);
            expect(get(container, ROOT).hasAttribute('data-brix-accent')).toBe(false);
            expect(get(container, DOT)).toBeNull();
            cleanup();
        }
        const padded = mountSection(<NavSection title="T" accent=" teal " />);
        expect(get(padded, ROOT).getAttribute('data-brix-accent')).toBe('teal');
        expect(get(padded, DOT)).not.toBeNull();
    });

    // Fails if: the dot is drawn without an accent, or stops reading --accent-base.
    it('draws the section dot only under an accent', () => {
        const accented = mountSection(<NavSection title="T" accent="teal" />);
        expect(classesOf(get(accented, DOT))).toEqual(
            expect.arrayContaining(['bg-accent-base', 'size-[7px]', 'rounded-[2px]', 'flex-none']),
        );
        cleanup();
        expect(get(mountSection(<NavSection title="T" />), DOT)).toBeNull();
    });

    // Fails if: the current row's only cue is the bar, so an accent set whose bar is under 3:1
    // leaves the row unmarked. The ink is the second cue and it is gated at 4.5:1. jsdom cannot
    // see the cascade: this pins the classes the row is drawn with, and that the two roles are
    // different ones.
    it('says “current” with the row’s ink and not only with the bar', () => {
        const container = mountSection(
            <NavSection title="Master data" accent="amber">
                <NavItem to="/jobs">Repair jobs</NavItem>
                <NavItem to="/customers" current>
                    Customers
                </NavItem>
            </NavSection>,
        );
        const rows = [...container.querySelectorAll('[data-slot="nav-item"]')];
        const current = rows.find((r) => r.getAttribute('aria-current') === 'page')!;
        const resting = rows.find((r) => !r.hasAttribute('aria-current'))!;
        expect(classesOf(current)).toContain('text-primary-on-wash');
        expect(classesOf(current)).not.toContain('text-sidebar-foreground');
        expect(classesOf(resting)).toContain('text-sidebar-foreground');
        expect(classesOf(resting)).not.toContain('text-primary-on-wash');
        // The bar is still there: the ink is a second cue, not a replacement.
        expect(classesOf(current)).toContain('before:bg-accent-base');
    });

    // Fails if: the header's ink, size, weight or tracking drifts from the record.
    it('draws the header at the record’s scale', () => {
        const container = mountSection(<NavSection title="Master data" />);
        expect(classesOf(get(container, TITLE))).toEqual(
            expect.arrayContaining([
                'text-[9.5px]',
                'font-extrabold',
                'tracking-[0.08em]',
                'uppercase',
                'text-muted-foreground',
            ]),
        );
        expect(classesOf(get(container, HEADER))).toEqual(
            expect.arrayContaining([
                'pt-[11px]',
                'px-2',
                'pb-1',
                'flex',
                'items-center',
                'gap-1.5',
            ]),
        );
        expect(get(container, TITLE).textContent).toBe('Master data');
    });

    // Fails if: a section with no title renders an empty header box.
    it('renders no header element when there is no title', () => {
        const container = mountSection(
            <NavSection>
                <div data-testid="kid" />
            </NavSection>,
        );
        expect(get(container, HEADER)).toBeNull();
        expect(get(container, TITLE)).toBeNull();
        expect(get(container, '[data-testid="kid"]')).not.toBeNull();
    });

    // Fails if: a title that is a node (the Vue `#title` slot) is not drawn, or gets no header.
    // The Vue slot and prop are one prop here, so "the slot wins over the prop" has no case.
    it('takes a node as its title, as the Vue `#title` slot', () => {
        const container = mountSection(<NavSection title={<b>Slot</b>} />);
        expect(get(container, TITLE).innerHTML).toContain('<b>Slot</b>');
    });

    // Fails if: a blank title (empty or whitespace only) is treated as a title.
    it('renders no header for an empty or whitespace-only title', () => {
        for (const title of ['', '   ', null, false]) {
            expect(get(mountSection(<NavSection title={title} />), HEADER)).toBeNull();
            cleanup();
        }
    });

    // Fails if: `{...rest}` moves after `data-slot`, so a consumer attribute overwrites it and
    // every selector in the family stops matching.
    it('keeps its own data-slot against a consumer attribute, and merges className', () => {
        const hostile = { 'data-slot': 'other' };
        const container = mountSection(
            <NavSection title="T" className="mine gap-2" id="x" {...(hostile as object)} />,
        );
        const root = get(container, '#x');
        expect(root.getAttribute('data-slot')).toBe('nav-section');
        expect(classesOf(root)).toContain('mine');
        // `gap-2` and the section's own `gap-px` are one tailwind-merge group: the consumer wins.
        expect(classesOf(root)).toContain('gap-2');
        expect(classesOf(root)).not.toContain('gap-px');
    });

    // Fails if: a consumer data attribute does not land on the root, where the Vue fallthrough
    // lands it.
    it('puts a consumer data attribute on its root', () => {
        const container = mountSection(<NavSection title="T" data-extra="y" />);
        expect(get(container, ROOT).getAttribute('data-extra')).toBe('y');
    });

    // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value is
    // `undefined` still overrides in a spread: the section's own attributes must survive one.
    it('erases nothing it writes when a consumer passes a prop as undefined', () => {
        const props = { 'data-slot': undefined, 'data-brix-accent': undefined };
        const container = mountSection(
            <NavSection title="T" accent="teal" className={undefined} {...(props as object)} />,
        );
        const root = get(container, ROOT);
        expect(root.getAttribute('data-slot')).toBe('nav-section');
        expect(root.getAttribute('data-brix-accent')).toBe('teal');
        expect(classesOf(root)).toContain('shrink-0');
    });

    // The Vue family's contract, kept: the accent attribute is the section's own and is bound
    // after the consumer's, so a consumer cannot open an accent subtree past the `accent` prop.
    it('writes no accent a consumer passes as an attribute', () => {
        const props = { 'data-brix-accent': 'teal' };
        const container = mountSection(<NavSection title="T" {...(props as object)} />);
        expect(get(container, ROOT).hasAttribute('data-brix-accent')).toBe(false);
    });

    // Fails if: the section intercepts registration (provides its own registry), so a shut group
    // goes silent about a current page it holds because a section sits between them.
    it('lets a current row inside it be named by a shut group around it', () => {
        const container = mountSection(
            <NavGroup label="Admin" open={false}>
                <NavSection title="S">
                    <NavItem to="/users" current>
                        Users
                    </NavItem>
                </NavSection>
            </NavGroup>,
        );
        expect(get(container, '[data-slot="nav-group-holds"]').textContent).toContain('Users');
    });

    // Fails if: the section stops resetting depth (a row inside a group's section reads 1 or
    // more), or starts providing a registry (see the case above for why it must not).
    it('provides depth 0, even inside a group, and no registry of its own', () => {
        const direct = get(
            mountSection(
                <NavSection>
                    <Probe />
                </NavSection>,
            ),
            '[data-testid="probe"]',
        );
        expect(direct.getAttribute('data-has-group')).toBe('false');
        expect(direct.getAttribute('data-depth')).toBe('0');
        cleanup();

        const nested = get(
            mountSection(
                <NavGroup label="G" open>
                    <NavSection>
                        <Probe />
                    </NavSection>
                </NavGroup>,
            ),
            '[data-testid="probe"]',
        );
        expect(nested.getAttribute('data-depth')).toBe('0');
        expect(nested.getAttribute('data-has-group')).toBe('true');
    });

    // Fails if: the band keeps its header in a rail, or keeps no name there.
    it('draws a separator and keeps its title as hidden text in a rail', () => {
        const container = mountSection(
            <NAV_COLLAPSED value>
                <NavSection title="Master data" accent="teal" />
            </NAV_COLLAPSED>,
        );
        expect(get(container, HEADER)).toBeNull();
        const sep = get(container, '[data-slot="nav-section-rail-sep"]');
        expect(sep.getAttribute('aria-hidden')).toBe('true');
        expect(classesOf(sep)).toEqual(
            expect.arrayContaining(navClasses.navSectionRailSepClass.split(' ')),
        );
        expect(get(container, '.sr-only').textContent).toBe('Master data');
    });

    // Fails if: NavSection.tsx's own source carries a colour utility, inline or inside an
    // arbitrary variant. A descendant rule such as `[&_[data-slot=nav-item]]:text-foreground` on
    // the root would recolour every row's ink and no class assertion on a row would see it.
    // `(` admits Tailwind 4's `text-(--foo)`; the prefix list is every utility family that carries
    // colour, not only those this component uses. A false hit such as `text-sm` is the safe side.
    // Comments are stripped first; the source is read as written, not as rendered.
    it('carries no colour utility in its own source', () => {
        const source = readFileSync(
            join(dirname(fileURLToPath(import.meta.url)), 'NavSection.tsx'),
            'utf8',
        )
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/^\s*\/\/.*$/gm, '');
        const hits =
            source.match(
                /(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|divide|decoration|accent|caret|placeholder|shadow|from|via|to)-[\w[#(]\S*/g,
            ) ?? [];
        expect(hits).toEqual([]);
    });

    // Fails if: the rendered header, title or dot drift from the strings navClasses exports. It
    // does NOT catch inlining: an identical inline copy passes. The source scan above guards that.
    it('renders the class strings navClasses exports', () => {
        const container = mountSection(<NavSection title="T" accent="teal" />);
        expect(classesOf(get(container, TITLE))).toEqual(
            expect.arrayContaining(navClasses.navSectionTitleClass.split(' ')),
        );
        expect(classesOf(get(container, DOT))).toEqual(
            expect.arrayContaining(navClasses.navSectionDotClass.split(' ')),
        );
        expect(classesOf(get(container, HEADER))).toEqual(
            expect.arrayContaining(navClasses.navSectionHeadClass.split(' ')),
        );
    });
});
