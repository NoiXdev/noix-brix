// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { close } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const session = {
    close,
    idleTimerPrefix: 'Signing out in',
    idleTimerTitle: 'Sign-out after inactivity',
    idleTimerMinutes: 'min',
    idleTimerSeconds: 's',
    warningTitle: 'Signing out soon',
    warningText:
        'Your session is about to end because of inactivity. Unsaved changes will be lost.',
    warningLogout: 'Sign out now',
    warningStay: 'Stay signed in',
    endedTitle: 'Signed out',
    endedIdle: 'Your session ended because of inactivity. Sign in again to continue.',
    endedExpired: 'Your session has expired. Sign in again to continue.',
    endedElsewhere: 'You were signed out in another window. Sign in again to continue.',
    endedSignIn: 'Sign in again',
    endedSignOut: 'Sign out',
    endedAgainTitle: 'You are signed in again',
    endedAgainText: 'Everything on the page is as you left it.',
    warningChecking: 'Checking whether you are still signed in…',
    warningCheckFailed: 'The session could not be checked. It is checked again shortly.',
} satisfies Partial<UiLabels>;

/** The labels the session family reads, with their English defaults. */
export const SESSION_LABELS = Object.freeze(session);

/** The session family's labels. */
export type SessionLabels = typeof SESSION_LABELS;
