import { enhanceProseTable, PROSE_LABELS, type ProseTableEnhancement } from '@noix-dev/brix-core';
import { type ComponentProps, type Ref, useCallback, useEffect, useRef } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';

function assignRef<E>(ref: Ref<E> | undefined, node: E | null): void {
    if (typeof ref === 'function') ref(node);
    else if (ref !== null && ref !== undefined) ref.current = node;
}

/** The props `ProseTable` takes: those of the `<div>` it draws. */
export type ProseTableProps = ComponentProps<'div'>;

/**
 * The scroll box for a table written as a child of `Prose`, so that a wide table scrolls inside
 * its own box rather than widening the page. `Prose` draws the box (a 1px `--border` ring, 8px
 * radius) and its table; this part is only the box, and it moves nothing: the table is
 * `children`, where React put it.
 *
 * While the table is wider than the box, the box is a focus stop (`tabindex="0"`,
 * `role="region"`) named by the table's caption, else the label contract's `proseTable`
 * ("Table"), so a keyboard can scroll it with the arrows; once it fits it is no stop. That is
 * core's `enhanceProseTable`, run after mount, which also reads the box again when the table grows
 * with no change to the box (a picture in a cell loads). A bare child table, outside this part, is drawn
 * as a plain table and left alone. Other props, `className` and a ref land on the box.
 */
export function ProseTable({ ref, ...rest }: ProseTableProps) {
    const labels = useFamilyLabels(PROSE_LABELS);
    const root = useRef<HTMLDivElement | null>(null);
    const stop = useRef<ProseTableEnhancement | undefined>(undefined);
    const setRoot = useCallback(
        (node: HTMLDivElement | null) => {
            root.current = node;
            assignRef(ref, node);
        },
        [ref],
    );

    // Built on the first run, told again when the label changes; StrictMode's second mount builds
    // it anew after the cleanup below.
    useEffect(() => {
        const options = { tableLabel: labels.proseTable };
        if (stop.current !== undefined) stop.current.update(options);
        else if (root.current !== null) stop.current = enhanceProseTable(root.current, options);
    }, [labels.proseTable]);

    useEffect(
        () => () => {
            stop.current?.destroy();
            stop.current = undefined;
        },
        [],
    );

    return <div {...rest} ref={setRoot} data-slot="prose-table" />;
}
