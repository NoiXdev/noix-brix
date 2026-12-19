import { CALENDAR_MARK, CALENDAR_MARK_TIME } from './calendarClasses';

/** What the mark draws. */
export interface CalendarMarkProps {
    /** The range, as a block prints its time. */
    time: string;
    /** The words under it. */
    label: string;
    /** The mark's place in its column, in pixels. */
    top: number;
    height: number;
}

/**
 * A range of empty time being marked for a new event, in its day column: the range in bold over
 * "New event". Hidden from assistive technology; the caller hears the range from `onRangeSelect`.
 * Private to the family.
 */
export function CalendarMark({ time, label, top, height }: CalendarMarkProps) {
    return (
        <div
            aria-hidden="true"
            data-slot="calendar-view-mark"
            className={CALENDAR_MARK}
            style={{ top: `${top}px`, height: `${height}px` }}
        >
            <b className={CALENDAR_MARK_TIME}>{time}</b>
            {label}
        </div>
    );
}
