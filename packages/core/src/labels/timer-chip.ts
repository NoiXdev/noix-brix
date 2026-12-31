// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const timerChip = {
    timerChipRunning: 'Timer running on {label} since {time}',
    timerChipRunningUnnamed: 'Timer running since {time}',
    timerChipPausedName: 'Timer paused on {label}',
    timerChipPausedUnnamed: 'Timer paused',
    timerChipPausedWord: 'Paused',
    timerChipStart: 'Start timer',
    timerChipPause: 'Pause the timer',
    timerChipPauseFor: 'Pause the timer for {label}',
    timerChipResume: 'Resume the timer',
    timerChipResumeFor: 'Resume the timer for {label}',
    timerChipStop: 'Stop the timer',
    timerChipStopFor: 'Stop the timer for {label}',
    timerChipStopping: 'Stopping…',
    timerChipAnnounceRunning: 'Timer running',
    timerChipAnnouncePaused: 'Timer paused',
    timerChipAnnounceStopped: 'Timer stopped',
} satisfies Partial<UiLabels>;

/** The labels the timer chip family reads, with their English defaults. */
export const TIMER_CHIP_LABELS = Object.freeze(timerChip);

/** The timer chip family's labels. */
export type TimerChipLabels = typeof TIMER_CHIP_LABELS;
