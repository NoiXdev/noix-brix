import type { KeyboardEvent, MouseEvent } from 'react';

/** What a press may begin with, as React hands it on. */
export type PressEvent = MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>;

/**
 * What a press began with. A menu's engine turns Enter, Space and a press released on another row
 * into a click of its own, and a browser turns a key on a button into one, so the click alone does
 * not say what the person did: these remember the event before it for the rest of its task, and
 * `of` answers it for the click it made. A real pointer click (`detail` of 1 or more) is its own.
 */
export interface PressOrigin {
    /** Remembers `event` as what the next click in this task was made of. */
    from(event: PressEvent): void;
    /** What `click` was made of: the event remembered for it, else the click itself. */
    of(click: MouseEvent<HTMLElement>): PressEvent;
}

export function createPressOrigin(): PressOrigin {
    let pending: PressEvent | null = null;
    return {
        from(event) {
            pending = event;
            // One task: a key the engine left alone (a letter of its type-ahead, say) must not be
            // reported by a later press. The menu engine clicks a row at the latest a tick after.
            setTimeout(() => {
                if (pending === event) pending = null;
            }, 0);
        },
        of(click) {
            const origin = click.detail === 0 ? pending : null;
            pending = null;
            return origin ?? click;
        },
    };
}
