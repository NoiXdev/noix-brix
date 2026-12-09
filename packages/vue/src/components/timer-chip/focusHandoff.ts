/** The chip's controls a focus can rest on: the start button, the one pause and resume toggle, stop. */
export type TimerControl = 'start' | 'toggle' | 'stop';

/** Which control an element is, by its `data-slot`; `null` for anything else in the chip. */
export function timerControlOf(el: Element | null): TimerControl | null {
    const slot = el?.getAttribute('data-slot');
    if (slot === 'timer-chip-start') return 'start';
    if (slot === 'timer-chip-pause' || slot === 'timer-chip-resume') return 'toggle';
    if (slot === 'timer-chip-stop') return 'stop';
    return null;
}

/**
 * Where the focus goes when the control it rested on has gone: stop hands it to start (the chip
 * went idle) or to the toggle, start to the toggle or stop (the chip runs), and the toggle to stop
 * or start (a pause given without a resume, or the reverse). `undefined` when none is drawn.
 */
export function timerSuccessor(root: Element, gone: TimerControl): HTMLElement | undefined {
    const find = (...slots: string[]) =>
        slots
            .map((slot) => root.querySelector<HTMLElement>(`[data-slot="timer-chip-${slot}"]`))
            .find((el) => el !== null) ?? undefined;
    if (gone === 'stop') return find('start', 'pause', 'resume');
    if (gone === 'start') return find('pause', 'resume', 'stop');
    return find('stop', 'start');
}
