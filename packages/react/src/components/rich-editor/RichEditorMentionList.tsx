import { formatLabel, RICH_EDITOR_LABELS } from '@noix-dev/brix-core';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { menuItemHintClass, menuPanelClass, menuRowClass } from '../menu/menuClasses';
import { BracesIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import { OPTION_EMPTY, OPTION_LOADING } from '../search-select/optionRowClasses';
import { initialsOf, type MentionBridge, optionId } from './presets';

/**
 * The field list's tile: `--muted` with its ink at rest, `--background` with `--foreground` on
 * the highlighted row, as the approved page draws it.
 */
const FIELD_TILE =
    'bg-muted text-muted-foreground group-data-highlighted/item:bg-background group-data-highlighted/item:text-foreground grid size-[22px] shrink-0 place-items-center rounded-md [&_svg]:size-3';

/**
 * The rich editor's mention list, private to the family: the menu panel under the caret while a
 * mention is typed, rows in the menu row's shape with a 22px avatar and a second line, and a hint
 * footer. The Vue family's `RichEditorMentionList`.
 *
 * **FOCUS NEVER COMES HERE.** The text keeps it, and names the highlighted option through
 * `aria-activedescendant` (the combobox pattern on a textbox, which the editor's own attributes
 * carry). So a highlighted row is marked with `data-highlighted` by the bridge rather than by a
 * menu engine, and takes the menu row's inset ring from that attribute. A press keeps the focus
 * in the text (`mousedown` is cancelled) and inserts the row; moving the pointer highlights it.
 *
 * The suggestion plugin places the panel at the caret's rectangle (Floating UI), so the panel is
 * portalled to the body and handed to it once drawn; its outermost element ends React's dispatch
 * there, as every portalling shell's does. It is 256px wide whatever its rows hold, and its rows
 * scroll inside 16rem, keeping the active one in view. Over a modal `Dialog` it takes the pointer
 * back (`pointer-events-auto`: the dialog takes it off the body), at the menu's layer; a press on
 * a row is inside the dialog for its engine, which reads the press on the component tree.
 *
 * While a newer query is answered the rows are the older one's: the list says it is busy
 * (`aria-busy`), and neither a key nor a press inserts one of them.
 *
 * The count is announced through `announce`, once when the list opens and again when its count
 * changes, never per row.
 *
 * With no row to show, the mentions' panel holds one line in the search select's status look:
 * "Loading…" for a query that takes its time, "No one found" for one that found nothing. **It is
 * then no listbox**: a listbox without an option is invalid, and there is nothing to choose, so
 * the text names no popup (`aria-expanded` is false) and the line is plain text. It is announced
 * once through the same `announce`, and is no live region of its own, which would say it twice.
 *
 * The merge fields' list is this list with `glyph="field"`: each row draws a braces tile in place of
 * the avatar, its second line is the `{{token}}` in a monospace hint, and the option is named
 * "Total, {{total}}" (the label, then the token).
 */
export function RichEditorMentionList({
    bridge,
    announce,
    glyph = 'avatar',
}: {
    bridge: MentionBridge;
    /** Says a line through the family's polite region. */
    announce: (text: string) => void;
    /** What a row draws before its label: an avatar (mentions) or a braces tile (merge fields). */
    glyph?: 'avatar' | 'field';
}) {
    const fieldRows = glyph === 'field';
    const labels = useFamilyLabels(RICH_EDITOR_LABELS);
    const state = useSyncExternalStore(bridge.subscribe, bridge.state, bridge.state);
    const count = state.open ? state.items.length : 0;
    const said = useRef<number | 'loading' | 'empty'>(0);

    useEffect(() => {
        const next = state.line ?? count;
        if (next === said.current) return;
        said.current = next;
        if (next === 'loading') announce(labels.loadingResults);
        else if (next === 'empty') announce(labels.editorMentionEmpty);
        else if (next > 0) announce(formatLabel(labels.editorMentionCount, { count: next }));
    }, [state.line, count, announce, labels]);

    useEffect(() => () => bridge.setListElement(null), [bridge]);

    // The active row stays in view as the arrows walk past the scrolled edge.
    useEffect(() => {
        if (!state.open) return;
        document
            .getElementById(optionId(bridge.listId, state.active))
            ?.scrollIntoView?.({ block: 'nearest' });
    }, [bridge, state.open, state.active]);

    /** The panel's element, handed to the plugin's positioning while it is drawn. */
    const place = useCallback(
        (element: HTMLDivElement | null) => bridge.setListElement(element),
        [bridge],
    );

    // The application's portal target, where one is provided; `body` otherwise.
    const portal = usePortalPlace();

    if (!state.open || typeof document === 'undefined') return null;
    const list = (
        <div
            ref={place}
            data-slot="rich-editor-mention-list"
            className={cn(menuPanelClass, 'pointer-events-auto absolute top-0 left-0 w-64 min-w-0')}
            {...boundaryFor(portal)}
        >
            {state.line === undefined ? (
                <>
                    <div
                        id={bridge.listId}
                        role="listbox"
                        aria-label={labels.editorMentionList}
                        aria-busy={state.busy ? 'true' : undefined}
                        className="max-h-64 overflow-y-auto"
                    >
                        {state.items.map((item, index) => (
                            <div
                                id={optionId(bridge.listId, index)}
                                key={item.id}
                                role="option"
                                aria-selected={index === state.active ? 'true' : 'false'}
                                aria-label={
                                    fieldRows ? `${item.label}, ${item.secondary ?? ''}` : undefined
                                }
                                data-highlighted={index === state.active ? '' : undefined}
                                className={cn(menuRowClass, 'gap-2.5 whitespace-nowrap')}
                                onMouseDown={(event) => event.preventDefault()}
                                onPointerMove={() => bridge.highlight(index)}
                                onClick={() => bridge.choose(index)}
                            >
                                {fieldRows ? (
                                    <span
                                        data-slot="rich-editor-field-tile"
                                        aria-hidden="true"
                                        className={FIELD_TILE}
                                    >
                                        <BracesIcon />
                                    </span>
                                ) : (
                                    <RecordAvatar
                                        shape="round"
                                        src={item.avatarUrl}
                                        initials={initialsOf(item.label)}
                                        className="size-[22px] text-[9px]"
                                    />
                                )}
                                <span className="grid min-w-0 gap-px">
                                    <span className="truncate">{item.label}</span>
                                    {item.secondary ? (
                                        <small
                                            className={cn(
                                                menuItemHintClass,
                                                fieldRows && 'font-mono',
                                                'truncate',
                                            )}
                                        >
                                            {item.secondary}
                                        </small>
                                    ) : null}
                                </span>
                            </div>
                        ))}
                    </div>
                    <div
                        aria-hidden="true"
                        className="text-muted-foreground px-2.5 pt-1.5 pb-1 text-[11px]"
                    >
                        {labels.editorMentionHint}
                    </div>
                </>
            ) : (
                <div
                    data-slot="rich-editor-mention-line"
                    className={state.line === 'loading' ? OPTION_LOADING : OPTION_EMPTY}
                    onMouseDown={(event) => event.preventDefault()}
                >
                    {state.line === 'loading' ? labels.loadingResults : labels.editorMentionEmpty}
                </div>
            )}
        </div>
    );
    return drawPortal(portal, list, (container) => createPortal(list, container ?? document.body));
}
