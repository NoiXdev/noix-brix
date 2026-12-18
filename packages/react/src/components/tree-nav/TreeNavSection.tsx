import { TREE_NAV_LABELS, formatLabel } from '@noix-dev/brix-core';
import { use, useCallback, useId, useMemo, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { NavSection } from '../nav/NavSection';
import {
    navCountClass,
    navCountToneClass,
    navSectionHeadClass,
    navSectionTitleClass,
} from '../nav/navClasses';
import { NAV_COLLAPSED, NAV_COUNT_CAP } from '../nav/navRegistry';
import {
    TREE_NAV_SECTION_BUTTON,
    TREE_NAV_SECTION_CARET,
    TREE_NAV_SECTION_HEAD,
    TREE_NAV_SECTION_TITLE_HOVER,
    TREE_NAV_TOGGLE_GLYPH,
    TREE_NAV_TOGGLE_OPEN,
    TREE_NAV_TOGGLE_SHUT,
} from './treeNavClasses';
import { TREE_NAV_SECTION, type TreeNavSectionApi, type TreeNavTotal } from './treeNavContext';

export type TreeNavSectionProps = Omit<ComponentProps<'div'>, 'title' | 'children'> & {
    /** The heading, and the tree's name. */
    title: string;
    /** Whether the heading shuts and opens the tree. */
    collapsible?: boolean;
    /** Whether a collapsible section is shut (the Vue `v-model:shut`). */
    shut?: boolean;
    /** Called with every requested change of `shut`. */
    onShutChange?: (shut: boolean) => void;
    /** Whether the section starts shut while the parent gives no `shut`. */
    defaultShut?: boolean;
    /** The section's `TreeNav`. */
    children?: ReactNode;
};

/**
 * One tree under its heading, one per account: the navigation section's band, whose title names
 * the tree. With `collapsible` the heading is a button that shuts and opens the tree (`shut`,
 * `onShutChange` and `defaultShut`), says so with `aria-expanded`, and while the section is shut
 * draws the sum of every count in its tree, capped as a row's count is by the column's `countCap`
 * (else 99), which a screen reader hears in full with the `treeNavSectionSum` label. A shut section keeps its tree mounted and hidden, so its counts still
 * reach the heading and the column.
 *
 * It is drawn as a `NavSection`, so the rail's separator between bands and an accent hold: in the
 * rail the heading is the band's separator and a hidden title, and `collapsible` is ignored there.
 */
export function TreeNavSection({
    title,
    collapsible,
    shut: shutProp,
    onShutChange,
    defaultShut = false,
    className,
    children,
    ...rest
}: TreeNavSectionProps) {
    const labels = useFamilyLabels(TREE_NAV_LABELS);
    const collapsed = use(NAV_COLLAPSED);
    const cap = use(NAV_COUNT_CAP) ?? 99;
    const id = useId();
    const headingId = `${id}-head`;
    const bodyId = `${id}-body`;
    const [shut, setShut] = useControllableState({
        value: shutProp,
        defaultValue: defaultShut,
        onChange: onShutChange,
    });

    const button = !!collapsible && !collapsed;
    const hidden = button && shut;

    const [totals, setTotals] = useState<ReadonlyArray<{ total: TreeNavTotal }>>([]);
    let count = 0;
    let danger = false;
    for (const each of totals) {
        count += each.total.count;
        danger ||= each.total.count > 0 && each.total.tone === 'danger';
    }
    const tone = danger ? 'danger' : 'neutral';

    const register = useCallback((total: TreeNavTotal) => {
        const entry = { total };
        setTotals((was) => [...was, entry]);
        return () => setTotals((was) => was.filter((other) => other !== entry));
    }, []);
    const api = useMemo<TreeNavSectionApi>(
        () => ({ headingId: collapsed ? undefined : headingId, title, register }),
        [collapsed, headingId, title, register],
    );

    return (
        <NavSection {...rest} title={collapsed ? title : undefined} className={className}>
            {collapsed ? null : button ? (
                <button
                    type="button"
                    data-slot="tree-nav-section-head"
                    aria-expanded={!shut}
                    aria-controls={bodyId}
                    className={cn(TREE_NAV_SECTION_HEAD, TREE_NAV_SECTION_BUTTON)}
                    onClick={() => setShut(!shut)}
                >
                    <span
                        id={headingId}
                        data-slot="tree-nav-section-title"
                        className={cn(navSectionTitleClass, TREE_NAV_SECTION_TITLE_HOVER)}
                    >
                        {title}
                    </span>
                    <span
                        aria-hidden="true"
                        data-slot="tree-nav-section-caret"
                        className={TREE_NAV_SECTION_CARET}
                    >
                        <span
                            className={cn(
                                TREE_NAV_TOGGLE_GLYPH,
                                shut ? TREE_NAV_TOGGLE_SHUT : TREE_NAV_TOGGLE_OPEN,
                            )}
                        >
                            <CaretGlyph direction="right" strokeWidth="2.4" className="size-3" />
                        </span>
                    </span>
                    {shut && count > 0 ? (
                        <>
                            <span
                                aria-hidden="true"
                                data-slot="tree-nav-section-count"
                                className={cn(navCountClass, navCountToneClass[tone])}
                            >
                                {count > cap ? `${cap}+` : count}
                            </span>
                            <span className="sr-only">
                                {formatLabel(labels.treeNavSectionSum, { count })}
                            </span>
                        </>
                    ) : null}
                </button>
            ) : (
                <div data-slot="tree-nav-section-head" className={navSectionHeadClass}>
                    <span
                        id={headingId}
                        data-slot="tree-nav-section-title"
                        className={navSectionTitleClass}
                    >
                        {title}
                    </span>
                </div>
            )}
            <div id={bodyId} data-slot="tree-nav-section-body" hidden={hidden || undefined}>
                <TREE_NAV_SECTION value={api}>{children}</TREE_NAV_SECTION>
            </div>
        </NavSection>
    );
}
