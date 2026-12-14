import { formatLabel, RICH_EDITOR_LABELS } from '@noix-dev/brix-core';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { menuItemHintClass, menuPanelClass, menuRowClass } from '../menu/menuClasses';
import { RecordAvatar } from '../record-avatar';
import { initialsOf, type MentionBridge, optionId } from './presets';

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
 */
export function RichEditorMentionList({
    bridge,
    announce,
}: {
    bridge: MentionBridge;
    /** Says a line through the family's polite region. */
    announce: (text: string) => void;
}) {
    const labels = useFamilyLabels(RICH_EDITOR_LABELS);
    const state = useSyncExternalStore(bridge.subscribe, bridge.state, bridge.state);
    const count = state.open ? state.items.length : 0;
    const said = useRef(0);

    useEffect(() => {
        if (count === said.current) return;
        said.current = count;
        if (count > 0) announce(formatLabel(labels.editorMentionCount, { count }));
    }, [count, announce, labels]);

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
                        data-highlighted={index === state.active ? '' : undefined}
                        className={cn(menuRowClass, 'gap-2.5 whitespace-nowrap')}
                        onMouseDown={(event) => event.preventDefault()}
                        onPointerMove={() => bridge.highlight(index)}
                        onClick={() => bridge.choose(index)}
                    >
                        <RecordAvatar
                            shape="round"
                            src={item.avatarUrl}
                            initials={initialsOf(item.label)}
                            className="size-[22px] text-[9px]"
                        />
                        <span className="grid min-w-0 gap-px">
                            <span className="truncate">{item.label}</span>
                            {item.secondary ? (
                                <small className={cn(menuItemHintClass, 'truncate')}>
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
        </div>
    );
    return drawPortal(portal, list, (container) => createPortal(list, container ?? document.body));
}
