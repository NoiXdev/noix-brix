// The Gantt chart's maths: calendar dates as 'YYYY-MM-DD', counted as whole days in UTC, with no
// zone arithmetic anywhere but `ganttToday`. A task's end is inclusive. Durations, lags, pushes and
// the keys' steps count working days: the calendar's open weekdays less its closed dates.

import { zonedDay } from './calendarView';

/** The four scales of the time axis, from the widest day to the narrowest. */
export type GanttScale = 'day' | 'week' | 'month' | 'quarter';

/** The scales in order, the widest first: what the zoom steps through. */
export const GANTT_SCALES: readonly GanttScale[] = Object.freeze([
    'day',
    'week',
    'month',
    'quarter',
]);

/** The kind of a dependency: finish to start, start to start, finish to finish, start to finish. */
export type GanttLinkKind = 'FS' | 'SS' | 'FF' | 'SF';

/** A dependency on a predecessor: its key, its kind (`FS` when unset) and a lag in working days. */
export interface GanttLink {
    key: string;
    kind?: GanttLinkKind;
    /** Working days between the two ends; negative for a lead. 0 when unset. */
    lag?: number;
}

/** A dependency with every field read: the kind set and the lag a whole number. */
export interface GanttResolvedLink {
    key: string;
    kind: GanttLinkKind;
    lag: number;
}

/** What the maths reads of a task: the shape both component packages extend. */
export interface GanttTaskLike {
    key: string;
    /** The task it is drawn under; none, `null` or a key no task has: a top task. */
    parentKey?: string | null;
    label: string;
    /** Its first day, 'YYYY-MM-DD'; none: not planned. */
    start?: string;
    /** Its last day, inclusive; a milestone ignores it. Unset or before `start`: one day. */
    end?: string;
    /** How much is done, 0 to 1. A phase's is its children's, weighted by working days. */
    progress?: number;
    /** Drawn at `start` as a diamond; moves, never resizes, takes no children. */
    milestone?: boolean;
    /** Its predecessors; a key alone is finish to start with no lag. */
    dependsOn?: readonly (string | GanttLink)[];
    /** The planned dates, drawn under the bar. */
    baseline?: { start: string; end?: string };
    /**
     * Focusable, selectable and openable; never carried, moved, linked or a drop target. On a phase,
     * every task under it is the same, and draws the lock.
     */
    readonly?: boolean;
    /**
     * Focusable and heard; not selected or opened, and never edited. On a phase, every task under
     * it is the same, and is drawn disabled.
     */
    disabled?: boolean;
}

/** The days that count: the open weekdays (0 Sunday to 6 Saturday) less the closed dates. */
export interface GanttCalendar {
    workWeek?: readonly number[];
    closed?: readonly string[] | ((date: string) => boolean);
}

/** Monday to Friday. */
export const GANTT_WORK_WEEK: readonly number[] = Object.freeze([1, 2, 3, 4, 5]);

/** A task's place in day numbers (days since 1970-01-01 in UTC), both ends inclusive. */
export interface GanttPlace {
    start: number;
    end: number;
}

const DAY_MS = 86_400_000;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The day number of a 'YYYY-MM-DD' date, or `null` when it does not read as a real date. */
export function ganttDayNumber(date: unknown): number | null {
    if (typeof date !== 'string') return null;
    const match = DATE.exec(date);
    if (match === null) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const ms = Date.UTC(year, month - 1, day);
    const back = new Date(ms);
    if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1) return null;
    if (back.getUTCDate() !== day) return null;
    return Math.round(ms / DAY_MS);
}

/** The 'YYYY-MM-DD' date of a day number. */
export function ganttDate(day: number): string {
    return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** The weekday of a day number, 0 Sunday to 6 Saturday. */
export function ganttWeekday(day: number): number {
    // 1970-01-01 was a Thursday.
    return (((day + 4) % 7) + 7) % 7;
}

/** Today in `timeZone` (the runtime's when unset), as 'YYYY-MM-DD'. */
export function ganttToday(timeZone?: string, now: number = Date.now()): string {
    return zonedDay(now, timeZone);
}

/** A reader of which days count, built once from a calendar. */
export interface GanttDays {
    /** Whether the day is open: an open weekday that is not closed. */
    open(day: number): boolean;
    /** Whether the day is closed by date (not merely a weekend). */
    closed(day: number): boolean;
}

/** The calendar as the maths reads it; a work week with no open day falls back to Monday to Friday. */
export function ganttDays(calendar: GanttCalendar = {}): GanttDays {
    const given = (calendar.workWeek ?? GANTT_WORK_WEEK).filter(
        (day) => Number.isInteger(day) && day >= 0 && day <= 6,
    );
    const week = new Set(given.length > 0 ? given : GANTT_WORK_WEEK);
    const closedBy = calendar.closed;
    const list =
        typeof closedBy === 'function'
            ? null
            : new Set((closedBy ?? []).map(ganttDayNumber).filter((day) => day !== null));
    const closed = (day: number): boolean => {
        if (typeof closedBy === 'function') {
            try {
                return closedBy(ganttDate(day)) === true;
            } catch {
                return false;
            }
        }
        return list!.has(day);
    };
    return {
        closed,
        open: (day) => week.has(ganttWeekday(day)) && !closed(day),
    };
}

/** Never more than this many days walked looking for an open one: a calendar that is all shut. */
const WALK_LIMIT = 3660;

/** The first open day on or after `day` (`direction` 1) or on or before it (-1). */
export function ganttOpenDay(day: number, days: GanttDays, direction: 1 | -1 = 1): number {
    for (let at = day, i = 0; i < WALK_LIMIT; at += direction, i += 1) {
        if (days.open(at)) return at;
    }
    return day;
}

/** How many open days lie from `start` to `end`, both inclusive; 0 when `end` is before `start`. */
export function ganttWorkDayCount(start: number, end: number, days: GanttDays): number {
    let count = 0;
    for (let at = start; at <= end && at - start < WALK_LIMIT * 10; at += 1) {
        if (days.open(at)) count += 1;
    }
    return count;
}

/**
 * The working days from `start` to `end`, both 'YYYY-MM-DD' and inclusive; 0 when either does not
 * read or `end` is before `start`.
 */
export function ganttWorkDays(start: string, end: string, calendar: GanttCalendar = {}): number {
    const from = ganttDayNumber(start);
    const to = ganttDayNumber(end);
    if (from === null || to === null) return 0;
    return ganttWorkDayCount(from, to, ganttDays(calendar));
}

/**
 * The day `count` open days after `day` (before it when negative). From a closed day the count
 * starts at the next open day in that direction, so a count of 0 is the nearest open day on or
 * after `day` (on or before it when `direction` is -1).
 */
export function ganttShiftDays(
    day: number,
    count: number,
    days: GanttDays,
    direction: 1 | -1 = count < 0 ? -1 : 1,
): number {
    let at = ganttOpenDay(day, days, direction);
    const step = count < 0 ? -1 : 1;
    for (let left = Math.abs(Math.trunc(count)); left > 0; left -= 1) {
        at = ganttOpenDay(at + step, days, step);
    }
    return at;
}

/** `date` moved by `count` working days, as 'YYYY-MM-DD'; `date` itself when it does not read. */
export function ganttAddWorkDays(
    date: string,
    count: number,
    calendar: GanttCalendar = {},
): string {
    const day = ganttDayNumber(date);
    if (day === null) return date;
    return ganttDate(ganttShiftDays(day, count, ganttDays(calendar)));
}

/** The width of a day at each scale, in px. */
export function ganttScaleWidth(scale: GanttScale): number {
    switch (scale) {
        case 'week':
            return 12;
        case 'month':
            return 4;
        case 'quarter':
            return 1.5;
        default:
            return 28;
    }
}

/**
 * What a change snaps to: a pointer to a day, or to a week at the quarter scale; the keys always
 * step a working day.
 */
export function ganttSnap(scale: GanttScale, by: 'pointer' | 'key' = 'pointer'): 'day' | 'week' {
    return by === 'pointer' && scale === 'quarter' ? 'week' : 'day';
}

/** The scale one step narrower (`by` 1, zooming out) or wider (-1), clamped at the ends. */
export function ganttZoom(scale: GanttScale, by: 1 | -1): GanttScale {
    const at = Math.max(0, GANTT_SCALES.indexOf(scale));
    return GANTT_SCALES[Math.max(0, Math.min(GANTT_SCALES.length - 1, at + by))]!;
}

/** Whether `scale` is one of the four scales. */
export function isGanttScale(scale: unknown): scale is GanttScale {
    return typeof scale === 'string' && (GANTT_SCALES as readonly string[]).includes(scale);
}

/** A task's dependencies with their kind and lag read; a malformed entry is left out. */
export function ganttLinks(task: GanttTaskLike): GanttResolvedLink[] {
    const out: GanttResolvedLink[] = [];
    for (const entry of task.dependsOn ?? []) {
        if (typeof entry === 'string') {
            if (entry !== '' && entry !== task.key) out.push({ key: entry, kind: 'FS', lag: 0 });
            continue;
        }
        if (entry === null || typeof entry !== 'object' || typeof entry.key !== 'string') continue;
        if (entry.key === '' || entry.key === task.key) continue;
        const kind =
            entry.kind === 'SS' || entry.kind === 'FF' || entry.kind === 'SF' ? entry.kind : 'FS';
        const lag = Number.isFinite(entry.lag) ? Math.trunc(entry.lag!) : 0;
        out.push({ key: entry.key, kind, lag });
    }
    return out;
}

/** Each task's children keys in the order given; a parent that names no task is no parent. */
function childrenMap(tasks: readonly GanttTaskLike[]): Map<string | null, string[]> {
    const keys = new Set(tasks.map((task) => task.key));
    const parentOf = new Map<string, string | null>();
    for (const task of tasks) {
        const parent = task.parentKey ?? null;
        parentOf.set(
            task.key,
            parent !== null && keys.has(parent) && parent !== task.key ? parent : null,
        );
    }
    // A cycle in the parents is broken at its first task, which becomes a top task.
    for (const task of tasks) {
        const seen = new Set<string>([task.key]);
        let at = parentOf.get(task.key) ?? null;
        while (at !== null) {
            if (seen.has(at)) {
                parentOf.set(task.key, null);
                break;
            }
            seen.add(at);
            at = parentOf.get(at) ?? null;
        }
    }
    const children = new Map<string | null, string[]>();
    for (const task of tasks) {
        const parent = parentOf.get(task.key) ?? null;
        const list = children.get(parent) ?? [];
        if (!list.includes(task.key)) list.push(task.key);
        children.set(parent, list);
    }
    return children;
}

/** Whether a task is a phase: some task is drawn under it, and it is not a milestone. */
export function ganttPhases(tasks: readonly GanttTaskLike[]): Set<string> {
    const children = childrenMap(tasks);
    const out = new Set<string>();
    for (const task of tasks) {
        if (task.milestone !== true && (children.get(task.key)?.length ?? 0) > 0) out.add(task.key);
    }
    return out;
}

/** Every key under `key`, its children's children included, not `key` itself. */
export function ganttDescendants(tasks: readonly GanttTaskLike[], key: string): Set<string> {
    const children = childrenMap(tasks);
    const out = new Set<string>();
    const stack = [...(children.get(key) ?? [])];
    while (stack.length > 0) {
        const at = stack.pop()!;
        if (out.has(at)) continue;
        out.add(at);
        stack.push(...(children.get(at) ?? []));
    }
    return out;
}

/** A leaf task's own place from its dates, or `null` when it is not planned. */
export function ganttOwnPlace(task: GanttTaskLike): GanttPlace | null {
    const start = ganttDayNumber(task.start);
    if (start === null) return null;
    if (task.milestone === true) return { start, end: start };
    const end = ganttDayNumber(task.end);
    return { start, end: end === null || end < start ? start : end };
}

/**
 * Where every task is: a leaf's (and a milestone's) from its dates, a phase's from its first
 * child's start to its last child's end, worked out from the leaves up. A task not planned, and a
 * phase with no planned child, has none. `override` replaces the dates of the leaves it names.
 */
export function ganttPlaces(
    tasks: readonly GanttTaskLike[],
    override?: ReadonlyMap<string, GanttPlace>,
): Map<string, GanttPlace> {
    const children = childrenMap(tasks);
    const phases = ganttPhases(tasks);
    const byKey = new Map(tasks.map((task) => [task.key, task]));
    const out = new Map<string, GanttPlace>();
    const visit = (key: string, depth: number): GanttPlace | null => {
        if (out.has(key)) return out.get(key)!;
        const task = byKey.get(key);
        if (task === undefined || depth > tasks.length) return null;
        let place: GanttPlace | null;
        if (phases.has(key)) {
            place = null;
            for (const child of children.get(key) ?? []) {
                const at = visit(child, depth + 1);
                if (at === null) continue;
                place =
                    place === null
                        ? { ...at }
                        : {
                              start: Math.min(place.start, at.start),
                              end: Math.max(place.end, at.end),
                          };
            }
        } else {
            place = override?.get(key) ?? ganttOwnPlace(task);
        }
        if (place !== null) out.set(key, place);
        return place;
    };
    for (const task of tasks) visit(task.key, 0);
    return out;
}

/** A progress clamped to 0..1, or 0 when it does not read. */
export function ganttClampProgress(progress: unknown): number {
    return typeof progress === 'number' && Number.isFinite(progress)
        ? Math.max(0, Math.min(1, progress))
        : 0;
}

/**
 * Every task's progress, 0 to 1: a leaf's own, a phase's its children's weighted by their working
 * days (a milestone weighs one day).
 */
export function ganttProgress(
    tasks: readonly GanttTaskLike[],
    calendar: GanttCalendar = {},
    places: ReadonlyMap<string, GanttPlace> = ganttPlaces(tasks),
): Map<string, number> {
    const days = ganttDays(calendar);
    const children = childrenMap(tasks);
    const phases = ganttPhases(tasks);
    const byKey = new Map(tasks.map((task) => [task.key, task]));
    const out = new Map<string, number>();
    const weightOf = (key: string): number => {
        const place = places.get(key);
        if (place === undefined) return 0;
        if (byKey.get(key)?.milestone === true) return 1;
        return Math.max(1, ganttWorkDayCount(place.start, place.end, days));
    };
    const visit = (key: string, depth: number): number => {
        if (out.has(key)) return out.get(key)!;
        const task = byKey.get(key);
        if (task === undefined || depth > tasks.length) return 0;
        let value: number;
        if (phases.has(key)) {
            let weight = 0;
            let done = 0;
            for (const child of children.get(key) ?? []) {
                const share = visit(child, depth + 1);
                const own = phases.has(child) ? leafWeight(child) : weightOf(child);
                weight += own;
                done += own * share;
            }
            value = weight > 0 ? done / weight : 0;
        } else {
            value = ganttClampProgress(task.progress);
        }
        out.set(key, value);
        return value;
    };
    const leafWeight = (key: string): number => {
        let sum = 0;
        for (const child of children.get(key) ?? []) {
            sum += phases.has(child) ? leafWeight(child) : weightOf(child);
        }
        return sum;
    };
    for (const task of tasks) visit(task.key, 0);
    return out;
}

/**
 * The days a range shows: the given one where both ends read (widened to hold every place), else
 * the tasks' span with a week either side (a given start or end widened to any task beyond it),
 * else four weeks from a given start (or up to a given end), else the four weeks round `today`. With no tasks, no range and no `today` it reads the
 * clock, unless `today` is `null`, which says the day is not known yet (a server's render): the
 * range then starts on day 0 until the caller knows today.
 */
export function ganttRange(
    places: Iterable<GanttPlace>,
    given?: { start?: string; end?: string },
    today?: string | null,
): GanttPlace {
    const start = ganttDayNumber(given?.start);
    const end = ganttDayNumber(given?.end);
    let min = Infinity;
    let max = -Infinity;
    for (const place of places) {
        min = Math.min(min, place.start);
        max = Math.max(max, place.end);
    }
    if (start !== null && end !== null && end >= start) {
        return { start: Math.min(start, min), end: Math.max(end, max) };
    }
    if (min === Infinity) {
        if (start !== null) return { start, end: start + 27 };
        if (end !== null) return { start: end - 27, end };
        const centre =
            ganttDayNumber(today) ?? (today === null ? 0 : Math.floor(Date.now() / DAY_MS));
        return { start: centre - 7, end: centre + 20 };
    }
    // One end given: the other is the tasks' with a week to spare, and the given end widens to
    // take any task beyond it.
    const first = start === null ? min - 7 : Math.min(start, min);
    const last = end === null ? max + 7 : Math.max(end, max);
    return { start: first, end: Math.max(last, first) };
}

/**
 * A test of whether `a` and `b` are in one branch: one is the other, or under it. A link between
 * them holds nothing, because the phase follows its own tasks. Built once per call over the tasks;
 * each test walks the `parentKey` chains, so it costs the depth of the plan, not its size.
 */
function branchTest(tasks: readonly GanttTaskLike[]): (a: string, b: string) => boolean {
    const parentOf = new Map(tasks.map((task) => [task.key, task.parentKey ?? null]));
    const isAncestor = (above: string, key: string): boolean => {
        const seen = new Set<string>();
        let at = parentOf.get(key) ?? null;
        while (at !== null && !seen.has(at)) {
            if (at === above) return true;
            seen.add(at);
            at = parentOf.get(at) ?? null;
        }
        return false;
    };
    return (a, b) => a === b || isAncestor(a, b) || isAncestor(b, a);
}

/**
 * A test of whether a task may not be moved: it is `readonly` or `disabled`, or a phase above it is
 * (a read-only phase is never moved, so neither is anything under it). Answers the locked key, the
 * task's own or the nearest locked phase's, or `null`.
 */
function lockTest(tasks: readonly GanttTaskLike[]): (key: string) => string | null {
    const byKey = new Map(tasks.map((task) => [task.key, task]));
    return (key) => {
        const seen = new Set<string>();
        let at: string | null = key;
        while (at !== null && !seen.has(at)) {
            seen.add(at);
            const task = byKey.get(at);
            if (task === undefined) return null;
            if (task.readonly === true || task.disabled === true) return at;
            at = task.parentKey ?? null;
        }
        return null;
    };
}

/**
 * Why a task may not be moved: the key of the task that locks it, the task's own when it is
 * `readonly` or `disabled`, else the nearest phase above it that is, or `null` when it may be moved.
 * A read-only phase is never moved, so neither is anything under it. Each call builds its lookup
 * again: to ask for many tasks, as a loop over the rows does, build one with `ganttLocks`.
 */
export function ganttLocked(tasks: readonly GanttTaskLike[], key: string): string | null {
    return lockTest(tasks)(key);
}

/**
 * `ganttLocked` for every task of one list: a lookup built once, to ask for each row in a render.
 * It reads each task's `readonly` and `disabled` when it is asked, and knows the tasks the list held
 * when it was built, so a family builds it again when the list changes.
 */
export function ganttLocks(tasks: readonly GanttTaskLike[]): (key: string) => string | null {
    return lockTest(tasks);
}

/** Each task's leaves: a phase's tasks that are not phases themselves, or the task itself. */
function leavesOf(
    tasks: readonly GanttTaskLike[],
    phases: ReadonlySet<string>,
    key: string,
): string[] {
    return phases.has(key)
        ? [...ganttDescendants(tasks, key)].filter((each) => !phases.has(each))
        : [key];
}

/** One link of the successor graph: the successor leaf it reaches and the link it comes from. */
export interface GanttEdge {
    /** The successor leaf. */
    key: string;
    link: GanttResolvedLink;
    /** The task that holds the link (a phase or a leaf), and the predecessor it names. */
    from: string;
    to: string;
}

/**
 * The successor graph the push, the loop check and the critical path share: every link from a task
 * or a phase to a task or a phase, with each phase expanded to its leaves on both sides, keyed by
 * the predecessor leaf. A phase that depends on a task makes each of its tasks a successor of it,
 * and a task that depends on a phase is a successor of each of that phase's tasks. A link inside one
 * branch (a phase on its own task, a task on itself) is no edge: it holds nothing, so it never
 * freezes a carry as a loop would.
 */
export function ganttLeafGraph(tasks: readonly GanttTaskLike[]): Map<string, GanttEdge[]> {
    const phases = ganttPhases(tasks);
    const keys = new Set(tasks.map((task) => task.key));
    const sameBranch = branchTest(tasks);
    const graph = new Map<string, GanttEdge[]>();
    for (const task of tasks) {
        for (const link of ganttLinks(task)) {
            if (!keys.has(link.key) || sameBranch(link.key, task.key)) continue;
            for (const before of leavesOf(tasks, phases, link.key)) {
                for (const after of leavesOf(tasks, phases, task.key)) {
                    if (before === after) continue;
                    const list = graph.get(before) ?? [];
                    list.push({ key: after, link, from: link.key, to: task.key });
                    graph.set(before, list);
                }
            }
        }
    }
    return graph;
}

/** The path from any of `starts` to any of `goals` along the graph, or `null`. */
function pathIn(
    graph: ReadonlyMap<string, GanttEdge[]>,
    starts: readonly string[],
    goals: ReadonlySet<string>,
): string[] | null {
    const back = new Map<string, string | null>();
    const queue: string[] = [];
    for (const start of starts) {
        if (back.has(start)) continue;
        back.set(start, null);
        queue.push(start);
    }
    while (queue.length > 0) {
        const at = queue.shift()!;
        if (goals.has(at)) {
            const path = [at];
            let step = back.get(at) ?? null;
            while (step !== null) {
                path.unshift(step);
                step = back.get(step) ?? null;
            }
            return path;
        }
        for (const edge of graph.get(at) ?? []) {
            if (back.has(edge.key)) continue;
            back.set(edge.key, at);
            queue.push(edge.key);
        }
    }
    return null;
}

/** Whether the links already hold a loop. */
function hasLoop(graph: ReadonlyMap<string, GanttEdge[]>): boolean {
    const state = new Map<string, 1 | 2>();
    const visit = (key: string): boolean => {
        const at = state.get(key);
        if (at === 1) return true;
        if (at === 2) return false;
        state.set(key, 1);
        for (const edge of graph.get(key) ?? []) if (visit(edge.key)) return true;
        state.set(key, 2);
        return false;
    };
    for (const key of graph.keys()) if (visit(key)) return true;
    return false;
}

function loopIn(
    tasks: readonly GanttTaskLike[],
    graph: ReadonlyMap<string, GanttEdge[]>,
    phases: ReadonlySet<string>,
    from: string,
    to: string,
): string[] | null {
    if (from === to) return [from];
    if (ganttDescendants(tasks, from).has(to) || ganttDescendants(tasks, to).has(from)) {
        return [to, from];
    }
    // `to` would come after `from`: a loop when a leaf of `to` already reaches a leaf of `from`.
    const path = pathIn(graph, leavesOf(tasks, phases, to), new Set(leavesOf(tasks, phases, from)));
    if (path === null) return null;
    if (path[0] !== to) path.unshift(to);
    if (path[path.length - 1] !== from) path.push(from);
    return path;
}

/**
 * The loop a new link would close, or `null`: the keys from `to` round to `from` when `to` (which
 * would come after `from`) is already before it, `[from]` for a task linked to itself. A link to or
 * from a phase's own branch counts as a loop too, because a phase follows its tasks, and a loop
 * through a phase's tasks is found on the successor graph (`ganttLeafGraph`).
 */
export function ganttLoop(
    tasks: readonly GanttTaskLike[],
    from: string,
    to: string,
): string[] | null {
    return loopIn(tasks, ganttLeafGraph(tasks), ganttPhases(tasks), from, to);
}

/** The earliest start a link allows its successor, whose own length is `length` open days. */
function earliestStart(
    link: GanttResolvedLink,
    before: GanttPlace,
    length: number,
    days: GanttDays,
): number {
    // A finish to start link counts its lag from the first open day after the predecessor ends;
    // the others from the predecessor's own end or start.
    const direction: 1 | -1 = link.lag < 0 ? -1 : 1;
    switch (link.kind) {
        case 'SS':
            return ganttShiftDays(before.start, link.lag, days, direction);
        case 'FF':
            return ganttShiftDays(
                ganttShiftDays(before.end, link.lag, days, direction),
                -(Math.max(1, length) - 1),
                days,
                -1,
            );
        case 'SF':
            // The successor ends on the open day before the predecessor starts: the ends are
            // inclusive, so finishing "at" a start is finishing the day before it.
            return ganttShiftDays(
                ganttOpenDay(ganttShiftDays(before.start, link.lag, days, direction) - 1, days, -1),
                -(Math.max(1, length) - 1),
                days,
                -1,
            );
        default:
            return ganttShiftDays(ganttOpenDay(before.end + 1, days), link.lag, days, direction);
    }
}

/** A task's length in open days, at least one. */
function lengthOf(place: GanttPlace, days: GanttDays): number {
    return Math.max(1, ganttWorkDayCount(place.start, place.end, days));
}

/** `place` moved to start on the open day `start`, keeping its length in open days. */
export function ganttMoveTo(place: GanttPlace, start: number, days: GanttDays): GanttPlace {
    const first = ganttOpenDay(start, days);
    const length = lengthOf(place, days);
    if (place.start === place.end) return { start: first, end: first };
    return { start: first, end: ganttShiftDays(first, length - 1, days) };
}

/** One successor a change moves: where it goes and where it was. */
export interface GanttPushed {
    key: string;
    start: string;
    end: string;
    from: { start: string; end: string };
}

/** The working days from `from` to `to`, negative when `to` is earlier. */
function workShift(from: number, to: number, days: GanttDays): number {
    if (to === from) return 0;
    return to > from
        ? ganttWorkDayCount(from + 1, to, days)
        : -ganttWorkDayCount(to, from - 1, days);
}

/**
 * The successors a change pushes forward, in the order they were pushed: every task whose link
 * would no longer hold with the `changed` places is moved later, as little as the link allows and
 * keeping its length in working days, and its own successors after it; nothing is ever pulled
 * earlier. A phase with links of its own is moved whole, every task under it by the same working
 * days. The keys in `changed` are fixed: the push never moves them (a carry clamps them to their own
 * links first, `ganttLinkFloor`). `null` when the links hold a loop.
 */
export function ganttPush(
    tasks: readonly GanttTaskLike[],
    changed: ReadonlyMap<string, GanttPlace>,
    calendar: GanttCalendar = {},
): GanttPushed[] | null {
    const graph = ganttLeafGraph(tasks);
    if (hasLoop(graph)) return null;
    const days = ganttDays(calendar);
    const phases = ganttPhases(tasks);
    const home = ganttPlaces(tasks);
    const fixed = new Set(changed.keys());
    const sameBranch = branchTest(tasks);
    const places = ganttPlaces(tasks, changed);
    const pushed = new Map<string, GanttPlace>();
    const children = childrenMap(tasks);
    const parents = new Map<string, string | null>();
    for (const [parent, kids] of children) for (const kid of kids) parents.set(kid, parent);
    const linksOf = new Map(tasks.map((task) => [task.key, ganttLinks(task)]));
    const leavesOfPhase = new Map<string, string[]>();
    for (const phase of phases) leavesOfPhase.set(phase, leavesOf(tasks, phases, phase));
    // Who holds a link to a task: the tasks to look at again once it moves.
    const holders = new Map<string, string[]>();
    for (const task of tasks) {
        for (const link of linksOf.get(task.key)!) {
            const list = holders.get(link.key) ?? [];
            list.push(task.key);
            holders.set(link.key, list);
        }
    }
    // A rank in the successor graph's order, so that a task is looked at after what it follows: a
    // leaf by its place in a depth-first order of the graph, a phase just before its first leaf.
    const rank = new Map<string, number>();
    {
        const done = new Set<string>();
        const post: string[] = [];
        const visit = (key: string) => {
            if (done.has(key)) return;
            done.add(key);
            for (const edge of graph.get(key) ?? []) visit(edge.key);
            post.push(key);
        };
        for (const task of tasks) if (!phases.has(task.key)) visit(task.key);
        post.reverse().forEach((key, index) => rank.set(key, index * 2 + 1));
        for (const [phase, leaves] of leavesOfPhase) {
            let first = Infinity;
            for (const leaf of leaves) first = Math.min(first, rank.get(leaf) ?? Infinity);
            let depth = 0;
            for (let at = parents.get(phase) ?? null; at !== null; at = parents.get(at) ?? null) {
                depth += 1;
            }
            // An outer phase before an inner one that shares its first leaf.
            rank.set(phase, (Number.isFinite(first) ? first - 1 : 0) + depth / (tasks.length + 1));
        }
    }
    // A queue of the tasks to look at, lowest rank first.
    const heap: string[] = [];
    const queued = new Set<string>();
    const less = (a: string, b: string) => rank.get(a)! < rank.get(b)!;
    const enqueue = (key: string) => {
        if (queued.has(key) || (linksOf.get(key)?.length ?? 0) === 0) return;
        queued.add(key);
        heap.push(key);
        for (let at = heap.length - 1; at > 0;) {
            const up = (at - 1) >> 1;
            if (!less(heap[at]!, heap[up]!)) break;
            [heap[at], heap[up]] = [heap[up]!, heap[at]!];
            at = up;
        }
    };
    const dequeue = (): string => {
        const top = heap[0]!;
        const last = heap.pop()!;
        if (heap.length > 0) {
            heap[0] = last;
            for (let at = 0; ;) {
                const left = at * 2 + 1;
                const right = left + 1;
                let low = at;
                if (left < heap.length && less(heap[left]!, heap[low]!)) low = left;
                if (right < heap.length && less(heap[right]!, heap[low]!)) low = right;
                if (low === at) break;
                [heap[at], heap[low]] = [heap[low]!, heap[at]!];
                at = low;
            }
        }
        queued.delete(top);
        return top;
    };
    // A phase's place is its children's span, read again after a task under it moved.
    const respan = (key: string) => {
        let place: GanttPlace | null = null;
        for (const child of children.get(key) ?? []) {
            const at = places.get(child);
            if (at === undefined) continue;
            place =
                place === null
                    ? { ...at }
                    : { start: Math.min(place.start, at.start), end: Math.max(place.end, at.end) };
        }
        if (place === null) places.delete(key);
        else places.set(key, place);
    };
    const move = (key: string, next: GanttPlace) => {
        places.set(key, next);
        pushed.set(key, next);
        for (const holder of holders.get(key) ?? []) enqueue(holder);
        for (let at = parents.get(key) ?? null; at !== null; at = parents.get(at) ?? null) {
            respan(at);
            enqueue(at);
            for (const holder of holders.get(at) ?? []) enqueue(holder);
        }
    };
    for (const task of tasks) enqueue(task.key);
    // Each look can only move tasks later, so the queue empties; the count is a guard.
    for (let looks = 0; heap.length > 0; looks += 1) {
        if (looks > (tasks.length * 4 + 4) * Math.max(1, tasks.length)) return null;
        const key = dequeue();
        const place = places.get(key);
        if (place === undefined) continue;
        const length = lengthOf(place, days);
        let wanted = place.start;
        for (const link of linksOf.get(key)!) {
            const before = places.get(link.key);
            if (before === undefined || sameBranch(link.key, key)) continue;
            wanted = Math.max(wanted, earliestStart(link, before, length, days));
        }
        if (wanted <= place.start) continue;
        if (phases.has(key)) {
            const shift = workShift(place.start, ganttOpenDay(wanted, days), days);
            for (const leaf of leavesOfPhase.get(key)!) {
                const at = places.get(leaf);
                if (at === undefined || fixed.has(leaf)) continue;
                move(leaf, ganttMoveTo(at, ganttShiftDays(at.start, shift, days), days));
            }
        } else if (!fixed.has(key)) {
            move(key, ganttMoveTo(place, wanted, days));
        }
    }
    const out: GanttPushed[] = [];
    for (const [key, place] of pushed) {
        const was = home.get(key);
        if (was === undefined) continue;
        if (was.start === place.start && was.end === place.end) continue;
        out.push({
            key,
            start: ganttDate(place.start),
            end: ganttDate(place.end),
            from: { start: ganttDate(was.start), end: ganttDate(was.end) },
        });
    }
    return out;
}

/** The earliest start and end a task's links allow, `-Infinity` where none holds it. */
export interface GanttFloor {
    start: number;
    end: number;
}

/**
 * How early a task may be placed by its own links and its phases' links, read against `places`
 * (the drawn places, `ganttPlaces` when unset): finish to start and start to start hold its start,
 * finish to finish and start to finish its end. A phase's links hold the start of every task under
 * it; its end-holding links hold the phase's span, which `ganttMoveDates` reads (`phaseEndNeed`). A
 * link from inside the task's own branch, or the phase's, holds nothing, because it moves with it.
 */
export function ganttLinkFloor(
    tasks: readonly GanttTaskLike[],
    key: string,
    calendar: GanttCalendar = {},
    places: ReadonlyMap<string, GanttPlace> = ganttPlaces(tasks),
): GanttFloor {
    const days = ganttDays(calendar);
    const byKey = new Map(tasks.map((task) => [task.key, task]));
    const inside = ganttDescendants(tasks, key);
    const sameBranch = branchTest(tasks);
    const floor: GanttFloor = { start: -Infinity, end: -Infinity };
    const read = (holder: GanttTaskLike, own: boolean) => {
        for (const link of ganttLinks(holder)) {
            if (link.key === key || inside.has(link.key)) continue;
            if (sameBranch(holder.key, link.key)) continue;
            const before = places.get(link.key);
            if (before === undefined) continue;
            const direction: 1 | -1 = link.lag < 0 ? -1 : 1;
            if (link.kind === 'FS' || link.kind === 'SS') {
                floor.start = Math.max(floor.start, earliestStart(link, before, 1, days));
            } else if (own) {
                const end =
                    link.kind === 'FF'
                        ? ganttShiftDays(before.end, link.lag, days, direction)
                        : ganttOpenDay(
                              ganttShiftDays(before.start, link.lag, days, direction) - 1,
                              days,
                              -1,
                          );
                floor.end = Math.max(floor.end, end);
            }
        }
    };
    const task = byKey.get(key);
    if (task !== undefined) read(task, true);
    // The phases above it: their start-holding links hold every task under them.
    const seen = new Set<string>([key]);
    let parent = task?.parentKey ?? null;
    while (parent !== null && byKey.has(parent) && !seen.has(parent)) {
        seen.add(parent);
        read(byKey.get(parent)!, false);
        parent = byKey.get(parent)!.parentKey ?? null;
    }
    return floor;
}

/**
 * The working days a phase's end-holding links (finish to finish, start to finish) ask `key` to move
 * later: the links of `key` itself when it is a phase, and of every phase above it, read against
 * `at` (the places as drawn). A link is held when a task of that phase outside `key`'s branch
 * already reaches the end it asks for; otherwise `key` makes up the shortfall from its own end (a
 * phase's: its span's). 0 when they hold.
 */
function phaseEndNeed(
    tasks: readonly GanttTaskLike[],
    key: string,
    phases: ReadonlySet<string>,
    at: ReadonlyMap<string, GanttPlace>,
    days: GanttDays,
): number {
    const byKey = new Map(tasks.map((task) => [task.key, task]));
    const sameBranch = branchTest(tasks);
    const ownEnd = at.get(key)?.end;
    if (ownEnd === undefined) return 0;
    let need = 0;
    const seen = new Set<string>();
    let holder: string | null = phases.has(key) ? key : (byKey.get(key)?.parentKey ?? null);
    while (holder !== null && byKey.has(holder) && !seen.has(holder)) {
        seen.add(holder);
        if (phases.has(holder)) {
            // The end the rest of the phase already reaches, without `key`'s branch.
            let others = -Infinity;
            for (const leaf of leavesOf(tasks, phases, holder)) {
                if (sameBranch(key, leaf)) continue;
                const leafAt = at.get(leaf);
                if (leafAt !== undefined) others = Math.max(others, leafAt.end);
            }
            for (const link of ganttLinks(byKey.get(holder)!)) {
                if (link.kind !== 'FF' && link.kind !== 'SF') continue;
                if (sameBranch(holder, link.key) || sameBranch(key, link.key)) continue;
                const before = at.get(link.key);
                if (before === undefined) continue;
                const direction: 1 | -1 = link.lag < 0 ? -1 : 1;
                const end =
                    link.kind === 'FF'
                        ? ganttShiftDays(before.end, link.lag, days, direction)
                        : ganttOpenDay(
                              ganttShiftDays(before.start, link.lag, days, direction) - 1,
                              days,
                              -1,
                          );
                if (others >= end || ownEnd >= end) continue;
                need = Math.max(need, workShift(ownEnd, ganttOpenDay(end, days), days));
            }
        }
        holder = byKey.get(holder)?.parentKey ?? null;
    }
    return need;
}

/** How a dates change is drawn, worked out by `ganttMoveDates`. */
export interface GanttMoved {
    /** The carried task's place after the clamps (a phase: its span). */
    place: GanttPlace;
    /** Every leaf it moves: its own (a phase's tasks) and the successors it pushes. */
    places: Map<string, GanttPlace>;
    /** The successors it pushes, in the order they were pushed. */
    pushed: GanttPushed[];
    /** Held at its own links (`'link'`) rather than placed where it was asked to go. */
    clamped?: 'link';
    /**
     * The place cannot be drawn: it, or a task it pushes, would leave `limits` (`'start'`,
     * `'end'`), or it would push a task that is locked (`'locked'`, with its key in `locked`), or the
     * links hold a loop (`'loop'`). The caller keeps the last place that could be.
     */
    refused?: 'start' | 'end' | 'locked' | 'loop';
    locked?: string;
}

/** The options of `ganttMoveDates`. */
export interface GanttMoveOptions {
    /** `'push'` (the default) holds the links: the task is clamped at them and pushes after them. */
    scheduling?: 'push' | 'free';
    /** The first and last day a task may take. */
    limits?: { start: number; end: number };
}

/**
 * Where a dates change of `key` to `place` puts every task: a phase moves each task under it by the
 * same working days; with `scheduling` `'push'` the task is first clamped to the earliest place its
 * own links (and its phases' links) allow, then its successors are pushed (`ganttPush`, with the
 * moved tasks fixed). A place that would take the task or a pushed task outside `limits`, or move a
 * locked task (`readonly` or `disabled`, or under such a phase: the task itself, one it pushes, or
 * one under a phase it carries; `ganttLocked`), is refused, and so is any place while the links loop.
 */
export function ganttMoveDates(
    tasks: readonly GanttTaskLike[],
    key: string,
    place: GanttPlace,
    part: GanttPart = 'dates',
    calendar: GanttCalendar = {},
    options: GanttMoveOptions = {},
): GanttMoved {
    const lockedOf = lockTest(tasks);
    const lockedSelf = lockedOf(key);
    if (lockedSelf !== null) {
        return { place, places: new Map(), pushed: [], refused: 'locked', locked: lockedSelf };
    }
    const days = ganttDays(calendar);
    const phases = ganttPhases(tasks);
    const home = ganttPlaces(tasks);
    const limits = options.limits ?? { start: -Infinity, end: Infinity };
    const push = options.scheduling !== 'free';
    const isPhase = phases.has(key);
    const own = (at: GanttPlace): Map<string, GanttPlace> => {
        const out = new Map<string, GanttPlace>();
        if (!isPhase) {
            out.set(key, at);
            return out;
        }
        const was = home.get(key);
        if (was === undefined) return out;
        const shift = workShift(was.start, at.start, days);
        for (const leaf of leavesOf(tasks, phases, key)) {
            const leafHome = home.get(leaf);
            if (leafHome === undefined) continue;
            out.set(leaf, ganttMoveTo(leafHome, ganttShiftDays(leafHome.start, shift, days), days));
        }
        return out;
    };
    let next = place;
    let clamped: 'link' | undefined;
    if (push) {
        if (hasLoop(ganttLeafGraph(tasks))) {
            return { place, places: new Map(), pushed: [], refused: 'loop' };
        }
        // Held at its own links: later by the working days the tightest link asks for.
        let need = 0;
        let needEnd = 0;
        const drawn = own(next);
        const at = ganttPlaces(tasks, drawn);
        for (const [leaf, leafPlace] of drawn) {
            const floor = ganttLinkFloor(tasks, leaf, calendar, at);
            if (floor.start > leafPlace.start && part !== 'end') {
                need = Math.max(
                    need,
                    workShift(leafPlace.start, ganttOpenDay(floor.start, days), days),
                );
            }
            if (floor.end > leafPlace.end) {
                needEnd = Math.max(
                    needEnd,
                    workShift(leafPlace.end, ganttOpenDay(floor.end, days), days),
                );
            }
        }
        // A phase's own finish to finish and start to finish links hold its span's end.
        if (part !== 'start')
            needEnd = Math.max(needEnd, phaseEndNeed(tasks, key, phases, at, days));
        if (part === 'end') {
            if (needEnd > 0) {
                next = { start: next.start, end: ganttShiftDays(next.end, needEnd, days) };
                clamped = 'link';
            }
        } else if (part === 'start') {
            if (need > 0) {
                const start = Math.min(ganttShiftDays(next.start, need, days), next.end);
                next = { start, end: next.end };
                clamped = 'link';
            }
        } else if (need > 0 || needEnd > 0) {
            const by = Math.max(need, needEnd);
            const start = ganttShiftDays(next.start, by, days);
            next = isPhase
                ? { start, end: ganttShiftDays(next.end, by, days) }
                : ganttMoveTo(next, start, days);
            clamped = 'link';
        }
    }
    const places = own(next);
    // A phase moves every task under it, so a locked task under it refuses the move.
    if (isPhase) {
        for (const [leaf, leafPlace] of places) {
            const was = home.get(leaf);
            if (was !== undefined && (was.start !== leafPlace.start || was.end !== leafPlace.end)) {
                const locked = lockedOf(leaf);
                if (locked !== null) {
                    return { place: next, places, pushed: [], refused: 'locked', locked };
                }
            }
        }
    }
    // A phase's place is its tasks' span where they are drawn.
    const spanOf = (at: GanttPlace): GanttPlace => {
        if (!isPhase || places.size === 0) return at;
        let start = Infinity;
        let end = -Infinity;
        for (const leafPlace of places.values()) {
            start = Math.min(start, leafPlace.start);
            end = Math.max(end, leafPlace.end);
        }
        return { start, end };
    };
    next = spanOf(next);
    const outside = (at: GanttPlace): 'start' | 'end' | undefined =>
        at.start < limits.start ? 'start' : at.end > limits.end ? 'end' : undefined;
    for (const leafPlace of places.values()) {
        const out = outside(leafPlace);
        if (out !== undefined) return { place: next, places, pushed: [], refused: out };
    }
    if (!push) return { place: next, places, pushed: [], ...(clamped ? { clamped } : {}) };
    const pushed = ganttPush(tasks, places, calendar);
    if (pushed === null) return { place: next, places, pushed: [], refused: 'loop' };
    for (const each of pushed) {
        const locked = lockedOf(each.key);
        if (locked !== null) {
            return { place: next, places, pushed: [], refused: 'locked', locked };
        }
        const at = { start: ganttDayNumber(each.start)!, end: ganttDayNumber(each.end)! };
        const out = outside(at);
        if (out !== undefined) return { place: next, places, pushed: [], refused: out };
        places.set(each.key, at);
    }
    return { place: next, places, pushed, ...(clamped ? { clamped } : {}) };
}

/** A dates or progress change as the families hand it to their `change` answer. */
export interface GanttChange {
    key: string;
    part: GanttPart | 'progress';
    start: string;
    end: string;
    progress: number;
    by: 'pointer' | 'key';
    from: { start: string; end: string; progress: number };
    pushed: GanttPushed[];
}

/**
 * The change a dates drop asks for: the carried task's dates (a phase's span) and every other task
 * it moved, a phase's own tasks first and then the successors it pushed, so the caller can write
 * every date it moved.
 */
export function ganttDatesChange(
    tasks: readonly GanttTaskLike[],
    key: string,
    part: GanttPart,
    moved: Pick<GanttMoved, 'place' | 'places' | 'pushed'>,
    by: 'pointer' | 'key',
): GanttChange {
    const home = ganttPlaces(tasks);
    const was = home.get(key) ?? moved.place;
    const task = tasks.find((each) => each.key === key);
    const progress = ganttClampProgress(task?.progress);
    const pushedKeys = new Set(moved.pushed.map((each) => each.key));
    const own: GanttPushed[] = [];
    if (ganttPhases(tasks).has(key)) {
        const order = new Map(tasks.map((each, index) => [each.key, index]));
        const children = [...moved.places].sort(
            ([a], [b]) => (order.get(a) ?? 0) - (order.get(b) ?? 0),
        );
        for (const [child, at] of children) {
            if (pushedKeys.has(child)) continue;
            const before = home.get(child);
            if (before === undefined || (before.start === at.start && before.end === at.end))
                continue;
            own.push({
                key: child,
                start: ganttDate(at.start),
                end: ganttDate(at.end),
                from: { start: ganttDate(before.start), end: ganttDate(before.end) },
            });
        }
    }
    return {
        key,
        part,
        start: ganttDate(moved.place.start),
        end: ganttDate(moved.place.end),
        progress,
        by,
        from: { start: ganttDate(was.start), end: ganttDate(was.end), progress },
        pushed: [...own, ...moved.pushed],
    };
}

/** What a new or changed link does to the plan, worked out by `ganttLinkPush`. */
export interface GanttLinkPushed {
    /** The successors it pushes, in the order they were pushed. */
    pushed: GanttPushed[];
    /**
     * The link cannot be made as it stands: a task it pushes would leave `limits` (`'start'`,
     * `'end'`) or is locked (`'locked'`, with its key in `locked`), or it would close a loop
     * (`'loop'`), the checks `ganttMoveDates` makes.
     */
    refused?: 'start' | 'end' | 'locked' | 'loop';
    locked?: string;
}

/**
 * The successors a new or changed link pushes, read as if the link were in place: `ganttPush` over
 * the tasks with `to`'s dependencies set (`ganttWithLink`), refused as `ganttMoveDates` refuses a
 * place: when a pushed task is locked (`readonly` or `disabled`), would leave `limits`, or the link
 * loops.
 */
export function ganttLinkPush(
    tasks: readonly GanttTaskLike[],
    from: string,
    to: string,
    link: { kind: GanttLinkKind; lag: number },
    calendar: GanttCalendar = {},
    options: { limits?: { start: number; end: number } } = {},
): GanttLinkPushed {
    const next = tasks.map((task) =>
        task.key === to
            ? { ...task, dependsOn: ganttWithLink(task.dependsOn, { key: from, ...link }, 'add') }
            : task,
    );
    const pushed = ganttPush(next, new Map(), calendar);
    if (pushed === null) return { pushed: [], refused: 'loop' };
    const limits = options.limits ?? { start: -Infinity, end: Infinity };
    const lockedOf = lockTest(tasks);
    for (const each of pushed) {
        const locked = lockedOf(each.key);
        if (locked !== null) return { pushed: [], refused: 'locked', locked };
        const start = ganttDayNumber(each.start)!;
        const end = ganttDayNumber(each.end)!;
        if (start < limits.start) return { pushed: [], refused: 'start' };
        if (end > limits.end) return { pushed: [], refused: 'end' };
    }
    return { pushed };
}

/** The forward and backward pass over the drawn dates: what is critical and how much slack each has. */
export interface GanttSchedule {
    /** The tasks on the critical path: no slack before the plan's last day. */
    critical: Set<string>;
    /** Each leaf's slack in working days. */
    slack: Map<string, number>;
    /** The plan's last day, or `null` when nothing is planned. */
    end: number | null;
}

/**
 * The critical path over the tasks as they are drawn: a leaf's late finish is the latest its
 * successors allow (the plan's last day when it has none), and a leaf with no working day of slack
 * between its end and its late finish is critical. A phase is critical when one of its tasks is.
 * The links are read on the successor graph `ganttPush` reads; a loop leaves nothing critical.
 */
export function ganttSchedule(
    tasks: readonly GanttTaskLike[],
    calendar: GanttCalendar = {},
    places: ReadonlyMap<string, GanttPlace> = ganttPlaces(tasks),
): GanttSchedule {
    const days = ganttDays(calendar);
    const phases = ganttPhases(tasks);
    const leaves = tasks.filter((task) => !phases.has(task.key) && places.has(task.key));
    let end: number | null = null;
    for (const task of leaves) end = Math.max(end ?? -Infinity, places.get(task.key)!.end);
    const slack = new Map<string, number>();
    const critical = new Set<string>();
    if (end === null) return { critical, slack, end };
    // Successor links by predecessor leaf, each phase expanded to its leaves (`ganttLeafGraph`).
    const graph = ganttLeafGraph(tasks);
    if (hasLoop(graph)) return { critical, slack, end };
    const lateFinish = new Map<string, number>();
    const visiting = new Set<string>();
    const late = (key: string): number => {
        if (lateFinish.has(key)) return lateFinish.get(key)!;
        const place = places.get(key)!;
        if (visiting.has(key)) return place.end;
        visiting.add(key);
        let finish = end!;
        for (const { key: after, link } of graph.get(key) ?? []) {
            const next = places.get(after);
            if (next === undefined) continue;
            const nextLate = late(after);
            const nextLateStart = ganttShiftDays(nextLate, -(lengthOf(next, days) - 1), days, -1);
            let bound: number;
            switch (link.kind) {
                case 'SS':
                    bound = ganttShiftDays(
                        ganttShiftDays(nextLateStart, -link.lag, days, -1),
                        lengthOf(place, days) - 1,
                        days,
                    );
                    break;
                case 'FF':
                    bound = ganttShiftDays(nextLate, -link.lag, days, -1);
                    break;
                case 'SF':
                    // The successor ends the open day before this one starts.
                    bound = ganttShiftDays(
                        ganttShiftDays(ganttOpenDay(nextLate + 1, days), -link.lag, days, -1),
                        lengthOf(place, days) - 1,
                        days,
                    );
                    break;
                default:
                    bound = ganttShiftDays(nextLateStart - 1, -link.lag, days, -1);
            }
            finish = Math.min(finish, bound);
        }
        visiting.delete(key);
        lateFinish.set(key, finish);
        return finish;
    };
    for (const task of leaves) {
        const place = places.get(task.key)!;
        const finish = late(task.key);
        const free = finish <= place.end ? 0 : ganttWorkDayCount(place.end + 1, finish, days);
        slack.set(task.key, free);
        if (free === 0) critical.add(task.key);
    }
    for (const phase of phases) {
        if ([...ganttDescendants(tasks, phase)].some((key) => critical.has(key)))
            critical.add(phase);
    }
    return { critical, slack, end };
}

/** A point of a connector, in px from the time's inline start and the body's top. */
export interface GanttPoint {
    x: number;
    y: number;
}

/** Where a bar is drawn, in px: its inline start and end and its row's index. */
export interface GanttBox {
    start: number;
    end: number;
    row: number;
}

/** How far a connector leaves a bar before it turns, in px. */
export const GANTT_ROUTE_STUB = 8;

/**
 * A connector's elbows, from the predecessor's end (finish) or start to the successor's start or
 * end, orthogonal, measured from the inline start so a right-to-left chart mirrors them. It leaves
 * the bar by a stub, turns down (or up) to the line between the rows when it has to come back,
 * runs across, and enters the successor's anchor from outside. `rowHeight` is a row's height and
 * the anchors sit at each row's middle.
 */
export function ganttRoute(
    from: GanttBox,
    to: GanttBox,
    kind: GanttLinkKind,
    rowHeight: number,
): GanttPoint[] {
    const fromEnd = kind === 'FS' || kind === 'FF';
    const toEnd = kind === 'FF' || kind === 'SF';
    const ax = fromEnd ? from.end : from.start;
    const bx = toEnd ? to.end : to.start;
    const ay = from.row * rowHeight + rowHeight / 2;
    const by = to.row * rowHeight + rowHeight / 2;
    const out = fromEnd ? 1 : -1;
    const into = toEnd ? 1 : -1;
    const stubA = ax + out * GANTT_ROUTE_STUB;
    const stubB = bx + into * GANTT_ROUTE_STUB;
    // Straight across when the two stubs face each other and nothing is in the way.
    const direct =
        out === 1 && into === -1
            ? stubA <= stubB
            : out === -1 && into === 1
              ? stubA >= stubB
              : false;
    if (direct || (out === into && ay !== by)) {
        const x =
            out === into ? (out === 1 ? Math.max(stubA, stubB) : Math.min(stubA, stubB)) : stubA;
        return [
            { x: ax, y: ay },
            { x, y: ay },
            { x, y: by },
            { x: bx, y: by },
        ];
    }
    // Back the other way: down to the line between the rows, across, and in.
    const between = by > ay ? to.row * rowHeight : (to.row + 1) * rowHeight;
    return [
        { x: ax, y: ay },
        { x: stubA, y: ay },
        { x: stubA, y: between },
        { x: stubB, y: between },
        { x: stubB, y: by },
        { x: bx, y: by },
    ];
}

/** A route as an svg path's `d`, in the order its points are given. */
export function ganttRoutePath(points: readonly GanttPoint[]): string {
    return points
        .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`)
        .join(' ');
}

/** What a key does to a carry of dates, a progress or a target, or `null` for any other key. */
export type GanttCarryKey =
    | 'back'
    | 'forward'
    | 'back-end'
    | 'forward-end'
    | 'week-back'
    | 'week-forward'
    | 'first'
    | 'last'
    | 'up'
    | 'down';

/**
 * A carry key from a keydown: ArrowLeft and ArrowRight in the reading direction, Shift with them
 * for the end, PageUp and PageDown, Home and End, ArrowUp and ArrowDown. A key with Alt, Ctrl or
 * Meta is the browser's (`null`).
 */
export function ganttCarryKey(
    event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>,
    rtl: boolean,
): GanttCarryKey | null {
    if (event.altKey || event.ctrlKey || event.metaKey) return null;
    const left = rtl ? 'forward' : 'back';
    const right = rtl ? 'back' : 'forward';
    switch (event.key) {
        case 'ArrowLeft':
            return event.shiftKey ? `${left}-end` : left;
        case 'ArrowRight':
            return event.shiftKey ? `${right}-end` : right;
        case 'PageUp':
            return 'week-back';
        case 'PageDown':
            return 'week-forward';
        case 'Home':
            return 'first';
        case 'End':
            return 'last';
        case 'ArrowUp':
            return 'up';
        case 'ArrowDown':
            return 'down';
        default:
            return null;
    }
}

/** Which part of a task a dates carry moves: the whole task, or one end. */
export type GanttPart = 'dates' | 'start' | 'end';

/** Where a dates carry stops: why it did not go further, when it did not. */
export interface GanttDatesStep {
    place: GanttPlace;
    /** The bound the step was held at, when it was: the plan's first or last day. */
    clamped?: 'start' | 'end';
}

/**
 * Where a dates carry goes for `key`: the whole task moves a working day, a week (five working
 * days of a Monday-to-Friday week; seven calendar days rounded to the next open day otherwise) or
 * to the first and last place `limits` allow, keeping its length in working days; `part` `'start'`
 * or `'end'` (or a `-end` key) moves one end alone, never past the other (a task keeps one working
 * day). Every place lands on open days and inside `limits`. A milestone moves its one day.
 */
export function ganttDatesStep(
    place: GanttPlace,
    key: GanttCarryKey,
    part: GanttPart,
    calendar: GanttCalendar = {},
    limits: { start: number; end: number } = { start: -Infinity, end: Infinity },
    milestone = false,
): GanttDatesStep {
    const days = ganttDays(calendar);
    const edge: GanttPart = key.endsWith('-end') ? 'end' : part;
    const forward = key === 'forward' || key === 'forward-end' || key === 'week-forward';
    const week = key === 'week-back' || key === 'week-forward';
    const lo = Number.isFinite(limits.start) ? ganttOpenDay(limits.start, days) : -Infinity;
    const hi = Number.isFinite(limits.end) ? ganttOpenDay(limits.end, days, -1) : Infinity;
    const shift = (day: number): number => {
        if (week) return ganttOpenDay(day + (forward ? 7 : -7), days, forward ? 1 : -1);
        return ganttShiftDays(day, forward ? 1 : -1, days);
    };
    const length = lengthOf(place, days);
    if (key === 'up' || key === 'down') return { place };
    if (edge === 'dates' || milestone) {
        let start: number;
        if (key === 'first') start = lo;
        else if (key === 'last')
            start = hi === Infinity ? place.start : ganttShiftDays(hi, -(length - 1), days, -1);
        else start = shift(place.start);
        if (!Number.isFinite(start)) return { place };
        let clamped: 'start' | 'end' | undefined;
        if (start < lo) {
            start = lo;
            clamped = 'start';
        }
        let next = milestone ? { start, end: start } : ganttMoveTo(place, start, days);
        if (next.end > hi) {
            next = milestone
                ? { start: hi, end: hi }
                : ganttMoveTo(place, ganttShiftDays(hi, -(length - 1), days, -1), days);
            clamped = 'end';
        }
        if (next.start < lo) {
            next = { start: lo, end: Math.max(lo, next.end) };
            clamped = 'start';
        }
        return clamped === undefined ? { place: next } : { place: next, clamped };
    }
    if (edge === 'start') {
        let start =
            key === 'first'
                ? lo
                : key === 'last'
                  ? ganttOpenDay(place.end, days, -1)
                  : shift(place.start);
        let clamped: 'start' | 'end' | undefined;
        if (start < lo) {
            start = lo;
            clamped = 'start';
        }
        if (!Number.isFinite(start)) return { place };
        start = Math.min(start, ganttOpenDay(place.end, days, -1));
        return { place: { start, end: place.end }, ...(clamped ? { clamped } : {}) };
    }
    let end =
        key === 'last' ? hi : key === 'first' ? ganttOpenDay(place.start, days) : shift(place.end);
    let clamped: 'start' | 'end' | undefined;
    if (end > hi) {
        end = hi;
        clamped = 'end';
    }
    if (!Number.isFinite(end)) return { place };
    end = Math.max(end, ganttOpenDay(place.start, days));
    return { place: { start: place.start, end }, ...(clamped ? { clamped } : {}) };
}

/**
 * A progress carry's next value: ArrowLeft and ArrowRight by 5% in the reading direction, PageUp
 * and PageDown by 25%, Home 0 and End 1, snapped to 5% and clamped.
 */
export function ganttProgressStep(progress: number, key: GanttCarryKey): number {
    const at = Math.round(ganttClampProgress(progress) * 20);
    let next = at;
    switch (key) {
        case 'back':
        case 'back-end':
            next = at - 1;
            break;
        case 'forward':
        case 'forward-end':
            next = at + 1;
            break;
        case 'week-back':
            next = at - 5;
            break;
        case 'week-forward':
            next = at + 5;
            break;
        case 'first':
            next = 0;
            break;
        case 'last':
            next = 20;
            break;
        default:
            return ganttClampProgress(progress);
    }
    return Math.max(0, Math.min(20, next)) / 20;
}

/** A pointer's progress over a bar, snapped to 5%. */
export function ganttProgressAt(share: number): number {
    return Math.max(0, Math.min(20, Math.round(ganttClampProgress(share) * 20))) / 20;
}

/**
 * The day a pointer is over, snapped: a day at the day, week and month scales, and at the quarter
 * scale the nearest week's first open day, its week starting on `weekStart` (0 Sunday to 6
 * Saturday, Monday when unset). `offset` is px from the time's inline start.
 */
export function ganttDayAt(
    offset: number,
    rangeStart: number,
    scale: GanttScale,
    weekStart = 1,
    calendar: GanttCalendar = {},
): number {
    const day = rangeStart + Math.floor(offset / ganttScaleWidth(scale));
    if (ganttSnap(scale) === 'day') return day;
    const back = (ganttWeekday(day) - weekStart + 7) % 7;
    const first = back <= 3 ? day - back : day + (7 - back);
    return ganttOpenDay(first, ganttDays(calendar));
}

/** The link a link carry or a pointer would make, and the kind its two ends give. */
export function ganttLinkKind(fromEnd: 'start' | 'end', toEnd: 'start' | 'end'): GanttLinkKind {
    if (fromEnd === 'end') return toEnd === 'start' ? 'FS' : 'FF';
    return toEnd === 'start' ? 'SS' : 'SF';
}

/** The ends of a link's kind: which end of the predecessor and of the successor it joins. */
export function ganttLinkEnds(kind: GanttLinkKind): { from: 'start' | 'end'; to: 'start' | 'end' } {
    return {
        from: kind === 'FS' || kind === 'FF' ? 'end' : 'start',
        to: kind === 'FF' || kind === 'SF' ? 'end' : 'start',
    };
}

/**
 * The tasks a link carry from `from` may land on, in `order` (the drawn rows): every other task
 * that is planned, not read-only or disabled, and not one the link would loop through.
 */
export function ganttLinkTargets(
    tasks: readonly GanttTaskLike[],
    from: string,
    order: readonly string[],
): { key: string; loop: boolean }[] {
    const byKey = new Map(tasks.map((task) => [task.key, task]));
    const planned = ganttPlaces(tasks);
    const phases = ganttPhases(tasks);
    const graph = ganttLeafGraph(tasks);
    const out: { key: string; loop: boolean }[] = [];
    const already = new Set(
        tasks
            .filter((task) => ganttLinks(task).some((link) => link.key === from))
            .map((task) => task.key),
    );
    for (const key of order) {
        if (key === from || already.has(key)) continue;
        const task = byKey.get(key);
        if (task === undefined || task.readonly === true || task.disabled === true) continue;
        if (!planned.has(key) || phases.has(key)) continue;
        out.push({ key, loop: loopIn(tasks, graph, phases, from, key) !== null });
    }
    return out;
}

/** The facts a row's name is made of, worked out by the family. */
export interface GanttWordsFacts {
    start?: string;
    end?: string;
    /** The working days the task spans. */
    workDays?: number;
    progress?: number;
    assignee?: string;
    /** Working days the end is after its baseline's (negative: before). */
    baselineDelta?: number;
    critical?: boolean;
    locked?: boolean;
}

/** The labels a row's name reads, with their English defaults in `GANTT_CHART_LABELS`. */
export interface GanttWordsLabels {
    ganttChartTask: string;
    ganttChartMilestone: string;
    ganttChartWorkDays: string;
    ganttChartDone: string;
    ganttChartNotPlanned: string;
    ganttChartLater: string;
    ganttChartEarlier: string;
    ganttChartOnCritical: string;
    ganttChartLocked: string;
}

function fill(template: string, values: Record<string, string | number>): string {
    return template.replace(/\{(\w+)\}/g, (match, key: string) =>
        Object.hasOwn(values, key) ? String(values[key]) : match,
    );
}

/**
 * A row's name: what its bar shows, in words. "Wait for delivery, 9 to 16 December, working
 * days: 6, 60% done, Mara Linden, …". A task with no dates says it is not planned; a milestone says
 * its one date. Each part is left out when its fact is.
 */
export function ganttWords(
    task: Pick<GanttTaskLike, 'label' | 'milestone'>,
    facts: GanttWordsFacts,
    labels: GanttWordsLabels,
): string {
    const parts: string[] = [];
    if (facts.start === undefined) {
        parts.push(task.label, labels.ganttChartNotPlanned);
    } else if (task.milestone === true) {
        parts.push(fill(labels.ganttChartMilestone, { label: task.label, date: facts.start }));
    } else {
        parts.push(
            fill(labels.ganttChartTask, {
                label: task.label,
                start: facts.start,
                end: facts.end ?? facts.start,
            }),
        );
        if (facts.workDays !== undefined) {
            parts.push(fill(labels.ganttChartWorkDays, { count: facts.workDays }));
        }
    }
    if (facts.progress !== undefined && task.milestone !== true) {
        parts.push(fill(labels.ganttChartDone, { percent: Math.round(facts.progress * 100) }));
    }
    if (facts.assignee !== undefined && facts.assignee !== '') parts.push(facts.assignee);
    if (facts.baselineDelta !== undefined && facts.baselineDelta !== 0) {
        parts.push(
            fill(facts.baselineDelta > 0 ? labels.ganttChartLater : labels.ganttChartEarlier, {
                count: Math.abs(facts.baselineDelta),
            }),
        );
    }
    if (facts.critical === true) parts.push(labels.ganttChartOnCritical);
    if (facts.locked === true) parts.push(labels.ganttChartLocked);
    return parts.join(', ');
}

/** The labels a dependency's sentence reads. */
export interface GanttLinkWordsLabels {
    ganttChartLagDays: string;
    ganttChartFinishToStart: string;
    ganttChartStartToStart: string;
    ganttChartFinishToFinish: string;
    ganttChartStartToFinish: string;
}

/**
 * A dependency in words: "After Order chains and cassettes finishes", and with a lag its working
 * days after a comma.
 */
export function ganttLinkWords(
    link: GanttResolvedLink,
    predecessor: string,
    labels: GanttLinkWordsLabels,
): string {
    const template =
        link.kind === 'SS'
            ? labels.ganttChartStartToStart
            : link.kind === 'FF'
              ? labels.ganttChartFinishToFinish
              : link.kind === 'SF'
                ? labels.ganttChartStartToFinish
                : labels.ganttChartFinishToStart;
    const sentence = fill(template, { label: predecessor });
    if (link.lag === 0) return sentence;
    return `${sentence}, ${fill(labels.ganttChartLagDays, { count: link.lag })}`;
}

/** A task's dependencies with a new link set (`add`, `change`) or taken out (`remove`). */
export function ganttWithLink(
    dependsOn: readonly (string | GanttLink)[] | undefined,
    link: GanttLink,
    action: 'add' | 'change' | 'remove',
): GanttLink[] {
    const rest = (dependsOn ?? [])
        .map((entry) => (typeof entry === 'string' ? { key: entry } : entry))
        .filter((entry) => entry.key !== link.key);
    return action === 'remove' ? rest : [...rest, link];
}
