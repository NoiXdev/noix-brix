// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { TimelineDensity, TimelineItem } from './timelineItem';

export interface TimelineProps {
    /** The entries, in the order they are drawn. */
    items: TimelineItem[];
    /** `compact` draws one line per entry with a dot, no body and no day headings. */
    density?: TimelineDensity;
    /** Whether runs of one calendar day are drawn under a heading each. */
    groupByDay?: boolean;
    /** The element a day heading is drawn as. */
    dayHeadingAs?: 'div' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** The name of the one list drawn when there are no day headings. */
    label?: string;
    /** IANA zone the days are taken and the times worded in. Default: the runtime's. */
    timeZone?: string;
    /**
     * BCP 47 tag for the headings and the times. Default: the provided language, else the
     * document's `lang`, else the runtime's.
     */
    locale?: string;
    /** The moment "today" and the times are measured from. Default: the shared clock. */
    now?: Date | number | string;
    /** Whether older entries exist: draws "Load older activity". */
    hasMore?: boolean;
    /** Whether older entries are on their way: the button is disabled and busy. */
    loadingMore?: boolean;
    /** The button's words, in place of the label contract's. */
    loadMoreLabel?: string;
    /** Draws three skeleton entries instead of the items. */
    loading?: boolean;
    /** The ids of the open groups (`v-model:open-groups`). Left out, the timeline holds them. */
    openGroups?: Array<string | number>;
}

export interface TimelineEntryProps {
    /** The entry to draw. */
    item: TimelineItem;
    /** `compact` draws one line with a dot and no body. */
    density?: TimelineDensity;
    /** IANA zone the time is worded and its tooltip written in. Default: the runtime's. */
    timeZone?: string;
    /**
     * BCP 47 tag for the time. Default: the provided language, else the document's `lang`,
     * else the runtime's.
     */
    locale?: string;
    /** The moment the time is measured from. Left out, the shared clock supplies it. */
    now?: Date | number | string;
    /** Whether a day heading names the entry's day, which turns the time into the clock time. */
    grouped?: boolean;
    /** Whether a group is open. Left out, the entry holds it, from the item's `defaultOpen`. */
    open?: boolean;
}
