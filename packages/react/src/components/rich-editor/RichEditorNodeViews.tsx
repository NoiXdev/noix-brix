import type { Editor } from '@tiptap/core';
import { memo, useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { type NodeViewEntry, nodeViewsOf } from './nodeViews';

/** One node's component, drawn again only when the node or `editable` changed. */
const DrawnNode = memo(function DrawnNode({
    entry,
    editable,
}: {
    entry: NodeViewEntry;
    editable: boolean;
}) {
    const { component: Drawn, node } = entry;
    const handed = useMemo(() => ({ ...node, editable }), [node, editable]);
    return <Drawn node={handed} />;
});

/**
 * The consumer's own nodes, each drawn by its component through a portal into the element the
 * library placed in the text (`nodeViews.ts`). Private to the family: rendered by `RichEditor`,
 * so that a component reads the contexts around the editor.
 */
export function RichEditorNodeViews({ editor, editable }: { editor: Editor; editable: boolean }) {
    const list = nodeViewsOf(editor);
    const entries = useSyncExternalStore(list.subscribe, list.entries, list.entries);
    return entries.map((entry) =>
        createPortal(<DrawnNode entry={entry} editable={editable} />, entry.dom, String(entry.key)),
    );
}
