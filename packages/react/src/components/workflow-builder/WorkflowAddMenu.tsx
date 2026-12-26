import { holdFocusReturn } from '@noix-dev/brix-core';
import { Fragment, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { Input } from '../input/Input';
import {
    MenuContent,
    MenuItem,
    MenuLabel,
    MenuRoot,
    MenuTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '../menu';
import type { WorkflowAddEntry } from './types';
import {
    WORKFLOW_ADD_EMPTY,
    WORKFLOW_ADD_ROW,
    WORKFLOW_ADD_SEARCH,
} from './workflowBuilderClasses';

/**
 * Private: the workflow builder's "Add a step" menu (stage 24, section W). The catalogue as a menu
 * at a point, with a search field above its rows: the entries the caller gave no heading first,
 * then each of the caller's headings in catalogue order, the builder's own kinds last under
 * "Flow". The search field takes the focus as the menu opens and filters the rows by their name
 * and their second line; ArrowDown goes from it to the first row shown, and a printable key typed
 * there never reaches the menu's type-ahead, and ArrowUp on the first row shown goes back to it.
 * Escape closes the menu, and the focus goes back to `returnFocus`. The field and the line that says
 * nothing matches sit inside the menu's panel, which the engine names `role="menu"`: the engine
 * draws that role on the panel itself, so they cannot be put outside it (`docs/residuals.md`). The menu opens at `point`, from a zero-size anchor portalled where the panel goes.
 */
export function WorkflowAddMenu({
    open,
    onOpenChange,
    point,
    entries,
    label,
    searchLabel,
    noMatch,
    returnFocus,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    point: { x: number; y: number } | null;
    entries: readonly WorkflowAddEntry[];
    label: string;
    searchLabel: string;
    noMatch: string;
    returnFocus: () => HTMLElement | null;
}) {
    const [query, setQuery] = useState('');
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) setQuery('');
    }
    const anchorPlace = usePortalPlace();

    /** The rows the search keeps, by heading in the order the builder gave them. */
    const words = query.trim().toLocaleLowerCase();
    const groups: { heading: string | undefined; entries: WorkflowAddEntry[] }[] = [];
    for (const entry of entries) {
        const text = `${entry.label} ${entry.description ?? ''}`.toLocaleLowerCase();
        if (words !== '' && !text.includes(words)) continue;
        const last = groups[groups.length - 1];
        if (last !== undefined && last.heading === entry.group) last.entries.push(entry);
        else groups.push({ heading: entry.group, entries: [entry] });
    }

    function onOpenAutoFocus(event: Event): void {
        event.preventDefault();
        const panel = event.target as HTMLElement | null;
        setTimeout(() =>
            panel
                ?.querySelector<HTMLInputElement>('input[type="search"]')
                ?.focus({ preventScroll: true }),
        );
    }
    function onCloseAutoFocus(event: Event): void {
        event.preventDefault();
        const focused = document.activeElement;
        if (
            focused instanceof HTMLElement &&
            focused !== document.body &&
            focused.isConnected &&
            focused.closest('[data-slot="menu-content"]') === null
        ) {
            return;
        }
        returnFocus()?.focus({ preventScroll: true });
    }

    /** The search field's keys: ArrowDown goes to the rows, Escape is the menu's, the rest its own. */
    function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        if (event.key === 'Escape') return;
        event.stopPropagation();
        if (event.key !== 'ArrowDown') return;
        event.preventDefault();
        const panel = event.currentTarget.closest('[data-slot="menu-content"]');
        panel
            ?.querySelector<HTMLElement>('[role="menuitem"]:not([data-disabled])')
            ?.focus({ preventScroll: true });
    }

    /**
     * The rows' keys, in the capture phase so the engine's own move never sees them: ArrowUp on the
     * first row shown goes back to the search field, where the engine would keep the focus put.
     */
    function onRowsKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.key !== 'ArrowUp' || event.altKey || event.ctrlKey || event.metaKey) return;
        const row = (event.target as HTMLElement).closest<HTMLElement>('[role="menuitem"]');
        const panel = row?.closest('[data-slot="menu-content"]');
        if (row === null || row === undefined || panel === null || panel === undefined) return;
        if (panel.querySelector('[role="menuitem"]:not([data-disabled])') !== row) return;
        event.preventDefault();
        event.stopPropagation();
        panel
            .querySelector<HTMLInputElement>('input[type="search"]')
            ?.focus({ preventScroll: true });
    }

    // A zero-size box at the point, which is all the collision logic asks of an anchor.
    const anchorStyle: CSSProperties = {
        position: 'fixed',
        left: point?.x,
        top: point?.y,
        width: 0,
        height: 0,
        pointerEvents: 'none',
    };
    const anchor = (
        <MenuTrigger asChild>
            <span aria-hidden="true" style={anchorStyle} {...boundaryFor(anchorPlace)} />
        </MenuTrigger>
    );

    if (point === null) return null;
    return (
        <MenuRoot open={open} onOpenChange={onOpenChange}>
            {drawPortal(anchorPlace, anchor, (container) =>
                createPortal(anchor, container ?? document.body),
            )}
            <MenuContent
                align="start"
                aria-label={label}
                aria-labelledby={undefined}
                className="w-72"
                data-testid="workflow-add-menu"
                // private prop of the engine's panel, absent from its public type
                {...{ onOpenAutoFocus }}
                onCloseAutoFocus={onCloseAutoFocus}
                onKeyDownCapture={onRowsKeyDown}
            >
                <Input
                    value={query}
                    onValueChange={setQuery}
                    type="search"
                    autoComplete="off"
                    data-testid="workflow-add-search"
                    className={WORKFLOW_ADD_SEARCH}
                    aria-label={searchLabel}
                    placeholder={searchLabel}
                    onKeyDown={onSearchKeyDown}
                />
                {groups.map((group, index) => (
                    <Fragment key={group.heading ?? `$${index}`}>
                        {group.heading !== undefined ? (
                            <MenuLabel className={menuLabelClass}>{group.heading}</MenuLabel>
                        ) : null}
                        {group.entries.map((entry) => (
                            <MenuItem
                                key={entry.testid}
                                data-testid={entry.testid}
                                className={WORKFLOW_ADD_ROW}
                                onSelect={() => {
                                    holdFocusReturn(returnFocus());
                                    entry.handler();
                                }}
                            >
                                <span>{entry.label}</span>
                                {entry.description !== undefined ? (
                                    <span className={menuItemHintClass}>{entry.description}</span>
                                ) : null}
                            </MenuItem>
                        ))}
                    </Fragment>
                ))}
                {groups.length === 0 ? (
                    <p role="status" className={WORKFLOW_ADD_EMPTY}>
                        {noMatch}
                    </p>
                ) : null}
            </MenuContent>
        </MenuRoot>
    );
}
