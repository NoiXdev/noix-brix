import { useEffect, useRef, useState } from 'react';
import type { DragEvent as ReactDragEvent, HTMLAttributes } from 'react';
import { claimDrop, claimedDrop, trackDragPresence, type DragPresence } from '@noix-dev/brix-core';

type DragProps = Pick<
    HTMLAttributes<HTMLElement>,
    'onDragEnter' | 'onDragOver' | 'onDragLeave' | 'onDrop'
>;

/**
 * A navigation row as a drop target: the handlers for its element, each the consumer's own first,
 * and whether it is marked. Without `canDrop` there are none and the consumer's stay as they are.
 */
export function useRowDrop(
    canDrop: ((event: DragEvent) => boolean) | undefined,
    name: string,
    own: DragProps,
): { marked: boolean; props: DragProps & { 'data-drop-target'?: '' } } {
    const [marked, setMarked] = useState(false);
    // `marked` as the handlers last wrote it, which a drop reads before React renders.
    const taken = useRef(false);
    const presence = useRef<DragPresence | null>(null);

    const mark = (next: boolean) => {
        taken.current = next;
        setMarked(next);
    };
    const end = () => {
        presence.current?.reset();
        mark(false);
    };
    const active = canDrop !== undefined;
    useEffect(() => {
        if (!marked) return;
        const ended = () => {
            presence.current?.reset();
            taken.current = false;
            setMarked(false);
        };
        if (!active) {
            ended();
            return;
        }
        document.addEventListener('dragend', ended, true);
        return () => document.removeEventListener('dragend', ended, true);
    }, [marked, active]);
    useEffect(() => () => presence.current?.reset(), []);

    if (canDrop === undefined) return { marked: false, props: {} };

    const hover = (event: ReactDragEvent<HTMLElement>, entering: boolean) => {
        presence.current ??= trackDragPresence(() => mark(false));
        if (entering) presence.current.enter();
        else presence.current.over();
        // Something inside the row, or the consumer's own handler, has answered this drag.
        if (claimedDrop(event.nativeEvent) !== null || event.defaultPrevented) {
            mark(false);
            return;
        }
        if (canDrop(event.nativeEvent) === true) {
            event.preventDefault();
            claimDrop(event.nativeEvent, name);
            mark(true);
            return;
        }
        mark(false);
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    };
    return {
        marked,
        props: {
            'data-drop-target': marked ? '' : undefined,
            onDragEnter: (event) => {
                own.onDragEnter?.(event);
                hover(event, true);
            },
            onDragOver: (event) => {
                own.onDragOver?.(event);
                hover(event, false);
            },
            onDragLeave: (event) => {
                own.onDragLeave?.(event);
                presence.current?.leave();
            },
            onDrop: (event) => {
                const took =
                    taken.current &&
                    claimedDrop(event.nativeEvent) === null &&
                    !event.defaultPrevented;
                end();
                if (!took) return;
                event.preventDefault();
                claimDrop(event.nativeEvent, name);
                own.onDrop?.(event);
            },
        },
    };
}
