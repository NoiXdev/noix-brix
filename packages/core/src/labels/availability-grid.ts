// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    calendarViewNextDay,
    calendarViewPreviousDay,
    calendarViewTodayLabel,
    presenceAvailable,
    presenceAway,
    presenceBusy,
    presenceDoNotDisturb,
    presenceMeeting,
    presenceUnknown,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const availabilityGrid = {
    calendarViewTodayLabel,
    calendarViewPreviousDay,
    calendarViewNextDay,
    presenceAvailable,
    presenceBusy,
    presenceMeeting,
    presenceAway,
    presenceDoNotDisturb,
    presenceUnknown,
    availabilityGridCaption: 'Free and busy time, {days}, times in {zone}',
    availabilityGridCaptionDays: 'Free and busy time, {days}',
    availabilityGridZone: 'Times in {zone}',
    availabilityGridPeople: 'People and resources',
    availabilityGridTimes: 'Free and busy time',
    availabilityGridBusy: 'Busy',
    availabilityGridTentative: 'Tentative',
    availabilityGridOutOfOffice: 'Out of office',
    availabilityGridWorkingHours: 'Working hours',
    availabilityGridSpan: '{what} {start} to {end}',
    availabilityGridOnDay: '{day}: {span}',
    availabilityGridNoPermission: 'No permission to see this calendar',
    availabilityGridLoading: 'Loading this calendar',
    availabilityGridError: 'This calendar could not be loaded.',
    availabilityGridRetry: 'Try again',
    availabilityGridSummary: '{free} free, {busy} busy, {tentative} tentative, {hidden} not shown',
    availabilityGridStatus: '{start} to {end}: {summary}',
    availabilityGridDraft: 'Proposed meeting',
    availabilityGridTime: 'Meeting time',
    availabilityGridLength: 'Meeting length',
    availabilityGridTimeValue: '{start} to {end}, {day}',
    availabilityGridLengthValue: 'Length {duration}, until {end}',
    availabilityGridSuggested: 'Everyone free',
    availabilityGridSuggestion: '{label}: {start} to {end}',
    availabilityGridUseSuggestion: 'Use this time',
    availabilityGridEarlier: 'Earlier',
    availabilityGridLater: 'Later',
    availabilityGridShorter: 'Shorter',
    availabilityGridLonger: 'Longer',
    availabilityGridBusyInDraft: 'Busy during the proposed meeting',
    availabilityGridTentativeInDraft: 'Tentative during the proposed meeting',
    availabilityGridFreeInDraft: 'Free during the proposed meeting',
    availabilityGridEmptyTitle: 'No one added yet',
    availabilityGridEmptyText: 'Add people or resources to see when they are free.',
} satisfies Partial<UiLabels>;

/** The labels the availability grid family reads, with their English defaults. */
export const AVAILABILITY_GRID_LABELS = Object.freeze(availabilityGrid);

/** The availability grid family's labels. */
export type AvailabilityGridLabels = typeof AVAILABILITY_GRID_LABELS;
