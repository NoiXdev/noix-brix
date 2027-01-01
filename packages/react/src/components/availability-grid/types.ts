import type { AvailabilityAccess, AvailabilityBlockKind, Presence } from '@noix-dev/brix-core';
import type { AvailabilityTone } from './availabilityGridClasses';
import type { StateTone } from '../badge';

/** A span of busy time in a row; the caller's data, read and never changed. */
export interface AvailabilityBlock {
    /** The caller's own key for the block, handed back with a press; the grid draws nothing of it. */
    id?: string;
    /** An instant: an ISO string with an offset, or epoch ms. */
    start: string | number;
    /** An instant, exclusive. */
    end: string | number;
    /** `busy` (the default), `tentative` (a dashed edge over a hatch) or `out-of-office`. */
    kind?: AvailabilityBlockKind;
    /** Drawn where the block is wide enough and read in the row's cell. Written as text. */
    title?: string;
    /**
     * A second line under the title in the hours, where the title is drawn; read after it in the
     * block's words and tooltip, and written after it in a day's "+n" list. Written as text.
     */
    detail?: string;
    /**
     * A state tone in place of the neutral default: the block is the tone's dot fill under its
     * gated foreground. In the hours a consumer's `{ wash, ink }` pair or a colour is drawn on an
     * opaque plate of its 10% wash over the card, under the pair's ink or the colour's derived
     * ink, outlined in the pair's wash or the colour's mark, its title where it fits. Where nothing
     * is written on it (a phone's bar, a day's entry) it keeps its solid fill.
     */
    tone?: AvailabilityTone;
}

/**
 * A span a row is closed for, the caller's data: a hatched band in the row's background, under its
 * blocks and the range. It is not a block: it does not make the row busy over a range, is never
 * marked as an overlap, and a press on it creates nothing.
 */
export interface AvailabilityClosure {
    /** An instant: an ISO string with an offset, or epoch ms. */
    start: string | number;
    /** An instant, exclusive. */
    end: string | number;
    /** Read in the band's tooltip and the row's cell; never printed on the band. Written as text. */
    label?: string;
}

/** One person or resource the grid draws as a row; the caller's data, read and never changed. */
export interface AvailabilityRow {
    id: string;
    /** The row's name: printed, and its header for a screen reader. Written as text. */
    name: string;
    /** The line under the name: a role, a place. */
    secondary?: string;
    /** `person` (the default) draws the round avatar, `resource` the record avatar's square face. */
    kind?: 'person' | 'resource';
    /** The face's picture. */
    src?: string | null;
    /** Replaces the initials derived from `name`. */
    initials?: string;
    /** A person's presence: the avatar's badge and a word in the row's name. */
    presence?: Presence;
    /** `shown` (the default), or why the row draws no blocks: `no-permission`, `loading`, `error`. */
    access?: AvailabilityAccess;
    /** The busy time, in any order. */
    blocks?: readonly AvailabilityBlock[];
    /** The spans the row works; time outside them is drawn as `--muted`. None draws none. */
    workingHours?: readonly { start: string | number; end: string | number }[];
    /** The spans the row is closed for, drawn as hatched bands under its blocks. */
    closures?: readonly AvailabilityClosure[];
    /**
     * Marks on the row's days, a notice say: in the day columns a 6px dot in a day's foot strip, on
     * a phone the shown day's dot after the name. Each label is read in the day's words, shown in
     * the dot's tooltip and listed in the day's "+n" list. The hours draw none.
     */
    dayMarks?: readonly AvailabilityDayMark[];
    /**
     * Whether the row's empty time and its days take a press, true by default. `false` is for a row
     * that is no resource, such as one that marks the days with a notice: they call no `onSlotPress`
     * and place no range, a free day says nothing after its name, and the day columns' tab stop does
     * not start there. Its blocks are pressed as before.
     */
    pressable?: boolean;
}

/**
 * A mark on one of a row's days, the caller's data, read and never changed. A day with several
 * draws one dot in the most urgent tone of theirs (danger, warning, info, success, neutral) and
 * says every label in the order given.
 */
export interface AvailabilityDayMark {
    /** 'YYYY-MM-DD', in the grid's `timeZone`. */
    day: string;
    /** What the mark says: read in the day's words and its tooltip. Written as text. */
    label: string;
    /** One of the five state tones; `info` when not given. */
    tone?: StateTone;
}

/** The proposed meeting: two instants, ISO strings with the zone's offset when the grid writes them. */
export interface AvailabilityDraft {
    start: string | number;
    end: string | number;
}

/** The caller's computed suggestion, drawn dashed with "Use this time". */
export interface AvailabilitySuggestion extends AvailabilityDraft {
    /** Replaces "Everyone free" in the toolbar's line. */
    label?: string;
}

/** What the `row` slot is given. */
export interface AvailabilityRowScope {
    row: AvailabilityRow;
}

/** What a press on a block says: the row it is in and the block, both as the caller gave them. */
export interface AvailabilityBlockPress {
    row: AvailabilityRow;
    block: AvailabilityBlock;
}
