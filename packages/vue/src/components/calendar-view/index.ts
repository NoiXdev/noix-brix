export { default as CalendarView } from './CalendarView.vue';
export type {
    CalendarDayKind,
    CalendarDayScope,
    CalendarEvent,
    CalendarEventChange,
    CalendarEventKind,
    CalendarEventScope,
    CalendarLayout,
    CalendarLayoutName,
    CalendarRange,
    CalendarRangeSelect,
    CalendarViewName,
} from './calendarEvent';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
