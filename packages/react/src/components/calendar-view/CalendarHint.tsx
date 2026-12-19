import { Keycap } from '../keycap';
import { CALENDAR_HINT, CALENDAR_HINT_GROUP } from './calendarClasses';

/** The words of the hint bar. */
export interface CalendarHintLabels {
    move: string;
    day: string;
    end: string;
    drop: string;
    cancel: string;
    space: string;
}

/**
 * The keys of a keyboard carry, drawn under the grid while an event is carried: Up and Down move
 * it a step, Left and Right a day, Shift with Up or Down changes its end, Space drops it and
 * Escape puts it back. Hidden from assistive technology, which hears the instructions instead.
 * Private to the family.
 */
export function CalendarHint({ labels }: { labels: CalendarHintLabels }) {
    return (
        <div aria-hidden="true" data-slot="calendar-view-hint" className={CALENDAR_HINT}>
            <span className={CALENDAR_HINT_GROUP}>
                <Keycap keys={['↑']} />
                <Keycap keys={['↓']} />
                {labels.move}
            </span>
            <span>·</span>
            <span className={CALENDAR_HINT_GROUP}>
                <Keycap keys={['←']} />
                <Keycap keys={['→']} />
                {labels.day}
            </span>
            <span>·</span>
            <span className={CALENDAR_HINT_GROUP}>
                <Keycap keys={['Shift']} />
                <Keycap keys={['↑']} />
                <Keycap keys={['↓']} />
                {labels.end}
            </span>
            <span>·</span>
            <span className={CALENDAR_HINT_GROUP}>
                <Keycap keys={[labels.space]} />
                {labels.drop}
            </span>
            <span>·</span>
            <span className={CALENDAR_HINT_GROUP}>
                <Keycap keys={['Esc']} />
                {labels.cancel}
            </span>
        </div>
    );
}
