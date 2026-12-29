/**
 * The parts of the chip a focus can rest on: the start button, the one pause and resume toggle,
 * stop, and the label while it is a link or cut.
 */
export type TimerControl = 'start' | 'toggle' | 'stop' | 'label';

/** Which part an element is, by its `data-slot`; `null` for anything else in the chip. */
export function timerControlOf(el: Element | null): TimerControl | null {
    const slot = el?.getAttribute('data-slot');
    if (slot === 'timer-chip-start') return 'start';
    if (slot === 'timer-chip-pause' || slot === 'timer-chip-resume') return 'toggle';
    if (slot === 'timer-chip-stop') return 'stop';
    if (slot === 'timer-chip-label') return 'label';
    return null;
}

/**
 * Where the focus goes when the control it rested on has gone: stop hands it to start (the chip
 * went idle) or to the toggle, start to the toggle or stop (the chip runs), the toggle to stop
 * or start (a pause given without a resume, or the reverse), and the label to start.
 * `undefined` when none is drawn.
 */
export function timerSuccessor(root: Element, gone: TimerControl): HTMLElement | undefined {
    const find = (...slots: string[]) =>
        slots
            .map((slot) => root.querySelector<HTMLElement>(`[data-slot="timer-chip-${slot}"]`))
            .find((el) => el !== null) ?? undefined;
    if (gone === 'stop') return find('start', 'pause', 'resume');
    if (gone === 'start') return find('pause', 'resume', 'stop');
    if (gone === 'label') return find('start');
    return find('stop', 'start');
}

/** Tells a focus a pointer brought from one the keyboard brought; see `trackPointer`. */
export type PointerTracker = {
    /** A pointer or mouse button went down on a control. */
    down: () => void;
    /** A key went down on a control. */
    key: () => void;
    /** A control took the focus: whether a pointer is behind it, so that its tooltip stays shut. */
    focused: () => boolean;
    /** Focuses `el` for the control that went, whose last press says what is behind the focus. */
    hand: (el: HTMLElement | undefined) => void;
};

/**
 * What brought the focus to a control, for its tooltip, which takes every focus with no pointer
 * down on its own trigger for the keyboard's. Two are not: a focus the chip hands on after a
 * pointer press on the control that went, and a press on a refused control, whose guard keeps the
 * pointer going down from the tooltip.
 *
 * A pointer's focus comes in the task of its `mousedown`, by touch only after the release, so a
 * press counts for that one task. What was last behind the focused control is kept until the next
 * key or focus, because the caller's new state may come much later than the press that asked for it.
 */
export function trackPointer(): PointerTracker {
    let pressing = false;
    let byPointer = false;
    let handing = false;
    return {
        down() {
            pressing = true;
            byPointer = true;
            setTimeout(() => {
                pressing = false;
            }, 0);
        },
        key() {
            byPointer = false;
        },
        focused() {
            if (!handing) byPointer = pressing;
            return byPointer;
        },
        hand(el) {
            handing = true;
            el?.focus();
            handing = false;
        },
    };
}
