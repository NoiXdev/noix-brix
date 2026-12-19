// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    presenceAvailable,
    presenceAway,
    presenceBusy,
    presenceDoNotDisturb,
    presenceHidden,
    presenceMeeting,
    presenceUnknown,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const presence = {
    presenceAvailable,
    presenceBusy,
    presenceMeeting,
    presenceAway,
    presenceDoNotDisturb,
    presenceUnknown,
    presenceHidden,
    presenceUntil: 'until {time}',
    presenceManual: 'set by hand',
    presenceName: '{name}, {state}',
    avatarGroupMore: '+{count}',
    avatarGroupSummary: '{names} and {count} more',
} satisfies Partial<UiLabels>;

/** The labels the presence family reads, with their English defaults. */
export const PRESENCE_LABELS = Object.freeze(presence);

/** The presence family's labels. */
export type PresenceLabels = typeof PRESENCE_LABELS;
