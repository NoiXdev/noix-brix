import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick, type Component, type VNodeChild } from 'vue';
import { normalise, splitTopLevel } from '../../tokens/src/css';

// The chart library draws on a canvas jsdom has no context for; the legend is the component's own.
vi.mock('vue-chartjs', async () => {
    const { h: draw } = await import('vue');
    return {
        Line: {
            name: 'LineStub',
            props: ['data', 'options', 'plugins'],
            render: () => draw('canvas'),
        },
    };
});
import { CalendarView } from './components/calendar-view';
import { DashboardGrid } from './components/dashboard-grid';
import { MonthNavigator } from './components/month-navigator';
import { NumericKeypad } from './components/numeric-keypad';
import { TreeNav, TreeNavSection } from './components/tree-nav';
import { LineChart } from './components/chart';
import { DatePicker, UntilDatePicker } from './components/date-picker';
import { DateRangePicker } from './components/date-range-picker';
import { DateTimePicker } from './components/date-time-picker';
import { Slider } from './components/slider';
import RichEditorFieldMenu from './components/rich-editor/RichEditorFieldMenu.vue';
import {
    Button,
    Checkbox,
    CheckboxField,
    Chip,
    ChoiceCards,
    ColourPicker,
    Combobox,
    CopyButton,
    CopyField,
    DataTable,
    FilterBar,
    FormField,
    IconPicker,
    Input,
    Label,
    MenuCheckboxItem,
    MenuContent,
    MenuItem,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    MultiSelect,
    NavSidebar,
    NotificationList,
    PinField,
    RadioGroup,
    PanelStack,
    SelectionBar,
    RowActions,
    SearchField,
    SearchSelect,
    SegmentedChoice,
    SplitButton,
    Switch,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    SwitchField,
    Tabs,
    TagInput,
    TaskList,
    TaskTray,
    RecipientField,
    RepeatableRows,
    ResultWindowTrigger,
    Textarea,
    TileGrid,
    TimePicker,
    TimerChip,
    UserMenu,
} from './index';

/**
 * The touch size reaches a part through a selector in the tokens package's `control-size.css`
 * (ADR 0027), so a renamed slot or a wrapper put between a slot and the element a structural
 * step names drops the size with no other test failing. This suite renders the parts under the
 * attribute and asserts which rules land on which element: on the control, and, where a
 * selector could also catch a neighbour (the search select's clear button, a time picker's clock
 * button, a split button's two parts), on that neighbour too. The React package's `controlSize.test.tsx` holds the same expectations.
 */
const css = normalise(
    readFileSync(resolve(import.meta.dirname, '../../tokens/src/control-size.css'), 'utf8'),
);
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, prelude, body]) => ({
    selectors: splitTopLevel(prelude!.trim()),
    properties: body!
        .split(';')
        .map((declaration) => declaration.split(':')[0]!.trim())
        .filter((name) => name.length > 0),
}));

/**
 * Every property a rule of the stylesheet declares for `el`. It proves that a rule's selector
 * matches the element, not the computed cascade: which value wins is the specificity checks'.
 */
function declared(el: Element): Set<string> {
    const found = new Set<string>();
    for (const rule of rules) {
        if (rule.selectors.some((selector) => el.matches(selector))) {
            for (const property of rule.properties) found.add(property);
        }
    }
    return found;
}

const mounted: VueWrapper[] = [];
afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = '';
});

/** Mount `render` inside an element that carries the touch size, attached to the document. */
function touch(render: () => VNodeChild): HTMLElement {
    const host = document.createElement('div');
    host.setAttribute('data-brix-control-size', 'touch');
    document.body.append(host);
    const wrapper = mount({ render } as Component, { attachTo: host });
    mounted.push(wrapper);
    return host;
}

const one = (root: ParentNode, selector: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(selector);
    expect(found, selector).not.toBeNull();
    return found!;
};

/** The size attribute, and any density attributes beside it, on the document root. */
async function onRoot(attributes: Record<string, string>, run: () => Promise<void>): Promise<void> {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(attributes)) root.setAttribute(name, value);
    try {
        await run();
    } finally {
        for (const name of Object.keys(attributes)) root.removeAttribute(name);
    }
}

const TOUCH = { 'data-brix-control-size': 'touch' };

/** A date field mounted to the body with its calendar opened, which portals to the body. */
async function openCalendar(component: Component, props: Record<string, unknown>) {
    const wrapper = mount(component, { props, attachTo: document.body });
    mounted.push(wrapper);
    one(wrapper.element, '[data-testid="date-field-open"]').click();
    await flushPromises();
    const panel = one(document.body, '[data-testid="date-picker-panel"]');
    // Drawn outside the field: only a rule from the document root reaches it.
    expect(wrapper.element.contains(panel)).toBe(false);
    return panel;
}

/** The rule that lets a day in the phone sheet take the sheet's seventh rather than 48px. */
const SHEET_DAY =
    "[data-brix-control-size='touch'] [data-slot='calendar-panel'][data-layout='sheet'] [data-slot='calendar-day']";

/**
 * The calendar's parts and the exact rules each takes; the cells and the day's text take none.
 * The panel holds seven 48px days in a popover and keeps its full width in the phone sheet.
 */
function expectCalendar(panel: HTMLElement, footer: number, layout: 'one' | 'two' | 'sheet'): void {
    expect(panel.getAttribute('data-slot')).toBe('calendar-panel');
    expect(panel.getAttribute('data-layout')).toBe(layout);
    expect(declared(panel)).toEqual(new Set(layout === 'sheet' ? [] : ['min-width']));
    const days = panel.querySelectorAll('[data-slot="calendar-day"]');
    expect(days.length).toBeGreaterThanOrEqual(28);
    for (const day of days) {
        expect(declared(day)).toEqual(new Set(['min-width', 'min-height', 'font-size']));
        expect(day.matches(SHEET_DAY)).toBe(layout === 'sheet');
        expect(day.textContent).toMatch(/^\d+$/);
        for (const inner of day.querySelectorAll('*')) expect(declared(inner).size).toBe(0);
    }
    for (const cell of panel.querySelectorAll('td'))
        expect(declared(cell).size, cell.outerHTML).toBe(0);
    const navs = panel.querySelectorAll('[data-slot="calendar-nav"]');
    expect(navs).toHaveLength(2);
    for (const nav of navs) expect(declared(nav)).toEqual(new Set(['min-width', 'min-height']));
    for (const select of panel.querySelectorAll('[data-slot="calendar-select"]'))
        expect(declared(select)).toEqual(new Set(['min-height', 'font-size']));
    const buttons = panel.querySelectorAll('[data-slot="calendar-footer-button"]');
    expect(buttons).toHaveLength(footer);
    for (const button of buttons)
        expect(declared(button)).toEqual(new Set(['min-height', 'font-size']));
}

const JOINED_DATE_BOX = new Set([
    'min-height',
    'border-radius',
    'font-size',
    'border-start-end-radius',
    'border-end-end-radius',
]);
const UNTIL_PART = new Set([
    'min-height',
    'font-size',
    'border-start-start-radius',
    'border-end-start-radius',
    'border-start-end-radius',
    'border-end-end-radius',
]);

/** An until picker in both states: the date box and the toggle joined, the label and the toggle. */
function expectUntil(root: ParentNode): void {
    const [open, ended] = root.querySelectorAll('[data-slot="until-date-picker"]');
    expect(declared(one(open!, '[data-slot="date-picker"] > div'))).toEqual(JOINED_DATE_BOX);
    expect(declared(one(open!, '[data-slot="until-date-picker-toggle"]'))).toEqual(UNTIL_PART);
    expect(declared(one(ended!, '[data-slot="until-date-picker-label"]'))).toEqual(UNTIL_PART);
    expect(declared(one(ended!, '[data-slot="until-date-picker-toggle"]'))).toEqual(UNTIL_PART);
}

const untilPickers = () => [
    h(UntilDatePicker, { modelValue: '2026-12-10', openEnd: false, 'aria-label': 'Return by' }),
    h(UntilDatePicker, { modelValue: '', openEnd: true, 'aria-label': 'Hire until' }),
];

const MECHANICS = [
    { value: 'mara', label: 'Mara Linden' },
    { value: 'pavel', label: 'Pavel Idris' },
];
const TAGS = [
    { value: 'wheel-truing', label: 'wheel-truing' },
    { value: 'wheel-build', label: 'wheel-build' },
];
const RECIPIENTS = [
    { name: 'Mara Linden', address: 'mara.linden@example.test', avatar: { initials: 'ML' } },
    { name: 'Riders club', address: 'riders@example.test', group: { count: 12 } },
];
const FIELD_BOX = new Set(['min-height', 'border-radius', 'font-size']);
const LIST_ROW = new Set(['min-height', 'font-size', 'padding-block']);
const PIN_BOX = new Set([
    'min-height',
    'border-radius',
    'font-size',
    'padding-inline',
    'min-width',
]);

/** The list fields, the search field, a folded filter bar and a confirming PinField. */
const fields = () => [
    h(MultiSelect, { modelValue: ['mara'], options: MECHANICS, 'aria-label': 'Mechanics' }),
    h(TagInput, { modelValue: ['warranty'], suggestions: TAGS, 'aria-label': 'Job tags' }),
    h(RecipientField, {
        modelValue: [
            {
                name: 'Hannah Voss',
                address: 'hannah.voss@example.test',
                avatar: { initials: 'HV' },
            },
            { name: 'Workshop team', address: 'team@example.test', group: { count: 4 } },
        ],
        suggestions: RECIPIENTS,
        'aria-label': 'To',
    }),
    h(SearchField, { modelValue: 'brake', label: 'Search jobs' }),
    h(FilterBar, { label: 'Filter jobs', activeCount: 1 }, { search: () => 'Search' }),
    h(PinField, { modelValue: '12', label: 'Locker', confirm: true }),
];

/**
 * The boxes and buttons of `fields()`, then the rows of both lists, opened in place: the panels
 * are drawn inside the field, not portalled, so a subtree's attribute reaches them as well.
 */
async function expectFields(root: HTMLElement): Promise<void> {
    for (const slot of ['multi-select-box', 'tag-input-box', 'recipient-field-box', 'search-field'])
        expect(declared(one(root, `[data-slot="${slot}"]`)), slot).toEqual(FIELD_BOX);
    for (const slot of [
        'multi-select-input',
        'tag-input-input',
        'recipient-field-input',
        'search-field-input',
    ])
        expect(declared(one(root, `[data-slot="${slot}"]`)).size, slot).toBe(0);
    expect(declared(one(root, '[data-slot="search-field-clear"]'))).toEqual(
        new Set(['min-width', 'min-height']),
    );
    const fold = one(root, '[data-slot="filter-bar-fold"]');
    expect(declared(fold)).toEqual(
        new Set(['min-height', 'font-size', 'padding-inline', 'border-radius']),
    );
    expect(declared(one(fold, 'svg')).size).toBe(0);
    // The second row's boxes take exactly what the first row's take.
    const pin = one(root, '[data-slot="pin-field-repeat"]').closest('[data-slot="form-field"]')!;
    const first = pin.querySelectorAll(':scope > [role="group"] > [data-slot="input"]');
    const second = pin.querySelectorAll(
        '[data-slot="pin-field-repeat"] > [role="group"] > [data-slot="input"]',
    );
    expect(second).toHaveLength(first.length);
    for (const box of [...first, ...second]) expect(declared(box), box.outerHTML).toEqual(PIN_BOX);

    one(root, '[data-slot="multi-select-input"]').click();
    await nextTick();
    const rows = root.querySelectorAll('[data-slot="multi-select-option"]');
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(declared(row)).toEqual(LIST_ROW);
    const tags = one(root, '[data-slot="tag-input"]');
    const input = one(tags, '[data-slot="tag-input-input"]') as HTMLInputElement;
    input.value = 'wh';
    input.dispatchEvent(new Event('input'));
    await nextTick();
    const suggestions = tags.querySelectorAll('[data-slot="tag-input-suggestion"]');
    expect(suggestions).toHaveLength(2);
    for (const row of suggestions) expect(declared(row)).toEqual(LIST_ROW);

    // A recipient chip: the removable chip's 48px and its cap, its 28px face, a group's 18px glyph,
    // the 32px remove button; and the suggestion rows with their 34px faces.
    const recipients = one(root, '[data-slot="recipient-field"]');
    const chips = recipients.querySelectorAll('[data-slot="recipient-field-chip"]');
    expect(chips).toHaveLength(2);
    for (const chip of chips)
        expect(declared(chip)).toEqual(
            new Set([
                'min-height',
                'gap',
                'padding-inline',
                'font-size',
                'line-height',
                'max-width',
            ]),
        );
    expect(declared(one(chips[0]!, '[data-slot="record-avatar"]'))).toEqual(
        new Set(['width', 'height', 'font-size', 'margin-inline-start']),
    );
    expect(declared(one(chips[1]!, '[data-slot="recipient-field-group-glyph"]'))).toEqual(
        new Set(['width', 'height', 'margin-inline-start']),
    );
    for (const button of recipients.querySelectorAll('[data-slot="recipient-field-remove"]'))
        expect(declared(button)).toEqual(new Set(['min-width', 'min-height', 'margin-inline-end']));
    const to = one(recipients, '[data-slot="recipient-field-input"]') as HTMLInputElement;
    to.value = 'r';
    to.dispatchEvent(new Event('input'));
    await nextTick();
    const offered = recipients.querySelectorAll('[data-slot="recipient-field-suggestion"]');
    expect(offered).toHaveLength(2);
    for (const row of offered) {
        expect(declared(row)).toEqual(LIST_ROW);
        expect(declared(row.firstElementChild!)).toEqual(new Set(['width', 'height', 'font-size']));
    }
}

/** A time picker's box, its input 16px in and clear of the clock, and the clock 48 wide. */
function expectTimeField(root: ParentNode): void {
    const box = one(root, 'div[data-slot="input"]');
    expect(declared(box)).toEqual(new Set(['min-height', 'border-radius', 'font-size']));
    expect(declared(one(box, ':scope > input'))).toEqual(
        new Set(['font-size', 'padding-left', 'padding-right']),
    );
    expect(declared(one(box, ':scope > [data-slot="time-picker-trigger"]'))).toEqual(
        new Set(['min-width']),
    );
}

/** A time picker mounted to the body with its list opened, which portals to the body. */
async function openTimes(props: Record<string, unknown>) {
    const wrapper = mount(TimePicker, { props, attachTo: document.body });
    mounted.push(wrapper);
    one(wrapper.element, '[data-slot="time-picker-trigger"]').click();
    await flushPromises();
    const panel = one(document.body, '[data-slot="popover-panel"]');
    // Drawn outside the field: only a rule from the document root reaches it.
    expect(wrapper.element.contains(panel)).toBe(false);
    return panel;
}

/** Both columns' rows take the row rule; the columns and their headings take nothing. */
function expectTimes(panel: HTMLElement): void {
    const rows = panel.querySelectorAll('[role="option"]');
    // 24 hours and the minutes at the default 15-minute step.
    expect(rows).toHaveLength(28);
    for (const row of rows) {
        expect(row.getAttribute('data-slot')).toBe('time-picker-option');
        expect(declared(row)).toEqual(new Set(['min-height', 'font-size']));
    }
    for (const list of panel.querySelectorAll('[role="listbox"]'))
        expect(declared(list).size).toBe(0);
    for (const heading of panel.querySelectorAll('p')) expect(declared(heading).size).toBe(0);
}

/** With a footer the columns make room for it, and its two buttons take the touch size. */
function expectFooter(panel: HTMLElement): void {
    const buttons = panel.querySelectorAll('[data-slot="time-picker-footer-button"]');
    expect(Array.from(buttons, (one) => one.textContent!.trim())).toEqual(['Clear', 'Done']);
    for (const button of buttons)
        expect(declared(button)).toEqual(
            new Set(['min-width', 'min-height', 'border-radius', 'font-size']),
        );
    const lists = panel.querySelectorAll('[role="listbox"]');
    expect(lists).toHaveLength(2);
    for (const list of lists) expect(declared(list)).toEqual(new Set(['max-height']));
}

const NavIcon = () => h('svg', { 'data-testid': 'nav-glyph' });
const NAV_ROW = new Set(['min-height', 'gap', 'padding-inline', 'font-size']);
const NESTED_ROW = [
    "[data-brix-control-size='touch'] [data-slot='nav-group-kids'] [data-slot='nav-item']",
    "[data-brix-control-size='touch'] [data-slot='nav-group-kids'] [data-slot='nav-group-trigger']",
];
const RAIL_CELL = [
    "[data-brix-control-size='touch'] [data-rail] [data-slot='nav-item']",
    "[data-brix-control-size='touch'] [data-rail] [data-slot='nav-group-trigger']",
];
const isNested = (row: Element) => NESTED_ROW.some((selector) => row.matches(selector));
const isRailCell = (row: Element) => RAIL_CELL.some((selector) => row.matches(selector));

/** A section holding an open group (its current page inside) and a plain row, all with glyphs. */
const WORKSHOP = [
    {
        section: 'Workshop',
        children: [
            {
                label: 'Repair jobs',
                icon: NavIcon,
                children: [
                    { label: 'On the bench', to: '/bench' },
                    { label: 'Waiting for parts', to: '/waiting' },
                ],
            },
            { label: 'Customers', to: '/customers', icon: NavIcon },
        ],
    },
];

/** A column, or a rail, with the user menu's row trigger in its footer. */
const navColumn = (collapsed: boolean) =>
    h(
        NavSidebar,
        { items: WORKSHOP, current: '/bench', collapsed, 'aria-label': 'Workshop' },
        {
            footer: () =>
                h(UserMenu, {
                    name: 'Mara Linden',
                    secondary: 'Front desk',
                    items: [{ id: 'help', label: 'Help' }],
                    trigger: collapsed ? 'avatar' : 'row',
                }),
        },
    );

/**
 * The column's rows at 48px, the group's children 44px, the glyphs, the section's header and
 * title, and the row trigger of the user menu; or, in the rail, the 60px column and its cells.
 */
function expectNav(root: ParentNode, rail: boolean): void {
    const column = one(root, '[data-slot="nav-sidebar-column"]');
    expect(declared(column)).toEqual(new Set(rail ? ['width', 'padding-inline'] : []));
    // A framed rail's scroller takes the column's gutter back as its own padding.
    expect(declared(one(column, '[data-slot="nav-sidebar"]'))).toEqual(
        new Set(rail ? ['margin-inline', 'padding-inline'] : []),
    );
    const rows = column.querySelectorAll('[data-slot="nav-item"], [data-slot="nav-group-trigger"]');
    expect(rows.length).toBeGreaterThanOrEqual(rail ? 2 : 4);
    for (const row of rows) {
        expect(declared(row), row.outerHTML).toEqual(
            rail ? new Set([...NAV_ROW, 'min-width']) : NAV_ROW,
        );
        expect(isRailCell(row)).toBe(rail);
        const nested = row.closest('[data-slot="nav-group-kids"]') !== null;
        expect(isNested(row)).toBe(nested);
    }
    if (!rail) {
        const kids = column.querySelectorAll('[data-slot="nav-group-kids"] [data-slot="nav-item"]');
        expect(kids).toHaveLength(2);
        for (const kid of kids) expect(isNested(kid)).toBe(true);
        expect(declared(one(column, '[data-slot="nav-group-chevron"]'))).toEqual(
            new Set(['width', 'height']),
        );
        expect(declared(one(column, '[data-slot="nav-section-header"]'))).toEqual(
            new Set(['padding']),
        );
        expect(declared(one(column, '[data-slot="nav-section-title"]'))).toEqual(
            new Set(['font-size']),
        );
    }
    const icons = column.querySelectorAll('[data-slot="nav-icon"]');
    expect(icons.length).toBeGreaterThanOrEqual(2);
    for (const icon of icons) {
        expect(declared(icon)).toEqual(new Set(['width', 'height']));
        expect(declared(one(icon, ':scope > svg'))).toEqual(new Set(['width', 'height']));
    }
    const trigger = one(column, '[data-slot="user-menu-trigger"]');
    expect(trigger.getAttribute('data-trigger')).toBe(rail ? 'avatar' : 'row');
    expect(declared(trigger)).toEqual(
        rail
            ? new Set(['display', 'place-items', 'min-width', 'min-height'])
            : new Set(['min-height']),
    );
    // The avatar inside either trigger keeps its own size.
    expect(declared(one(trigger, '[data-slot="record-avatar"]')).size).toBe(0);
}

/** A crowded day ("+2 more"), a multi-day bar and an all-day one, and timed blocks in a week. */
const CALENDAR_EVENTS = [
    { id: 'service', title: 'Brake service', start: '2026-12-09T09:00:00Z', tone: 'success' },
    {
        id: 'wheel',
        title: 'Wheel truing',
        start: '2026-12-09T10:30:00Z',
        end: '2026-12-09T11:00:00Z',
        tone: 'warning',
    },
    { id: 'pump', title: 'Pump check', start: '2026-12-09T12:30:00Z' },
    { id: 'chain', title: 'Chain swap', start: '2026-12-09T14:00:00Z' },
    {
        id: 'week',
        title: 'Spring check week',
        start: '2026-12-07',
        end: '2026-12-10',
        allDay: true,
        tone: 'info',
    },
    { id: 'visit', title: 'Supplier visit', start: '2026-12-11', allDay: true },
    { id: 'pick-up', title: 'Pick-up #1042', start: '2026-12-15T16:30:00Z' },
] as const;
const calendar = (view: 'month' | 'week' | 'agenda') =>
    h(CalendarView, {
        events: CALENDAR_EVENTS as never,
        now: '2026-12-09T08:00:00Z',
        timeZone: 'UTC',
        locale: 'en-GB',
        date: '2026-12-09',
        view,
        hours: [8, 16],
    });
const EVENT_ROW = new Set(['min-height', 'font-size', 'line-height', 'gap']);
const EVENT_BAR = new Set(['min-height', 'font-size', 'line-height']);

/**
 * A month: every day cell's three slots, the rows, the bars, their dots and "+n more"; a week: its
 * blocks at a 32px floor, and its columns and all-day bars as they were; the agenda's rows as they
 * were.
 */
function expectCalendarView(root: ParentNode, view: 'month' | 'week' | 'agenda'): void {
    const days = root.querySelectorAll('[data-slot="calendar-view-day"]');
    if (view !== 'agenda') expect(days.length).toBeGreaterThanOrEqual(7);
    for (const day of days) expect(declared(day).size).toBe(0);
    // The month's day cells are subgrids of their week row, which takes the touch lanes.
    const weeks = root.querySelectorAll('[data-slot="calendar-view-week"]');
    if (view === 'month') expect(weeks.length).toBeGreaterThanOrEqual(4);
    for (const week of weeks)
        expect(declared(week)).toEqual(
            new Set(view === 'month' ? ['grid-template-rows', '--brix-calendar-lane'] : []),
        );
    const kinds = (kind: string) =>
        root.querySelectorAll(`[data-slot="calendar-view-event"][data-kind="${kind}"]`);
    if (view !== 'week') expect(declared(one(root, '[data-slot="calendar-view"]')).size).toBe(0);
    if (view === 'month') {
        expect(kinds('timed').length).toBeGreaterThanOrEqual(2);
        for (const row of kinds('timed')) {
            expect(declared(row)).toEqual(EVENT_ROW);
            expect(declared(one(row, ':scope > span:first-child'))).toEqual(
                new Set(['width', 'height']),
            );
            expect(declared(one(row, ':scope > span:last-child')).size).toBe(0);
        }
        expect(kinds('bar').length).toBeGreaterThanOrEqual(2);
        for (const bar of kinds('bar')) expect(declared(bar)).toEqual(EVENT_BAR);
        expect(declared(one(root, '[data-slot="calendar-view-more"]'))).toEqual(
            new Set([...EVENT_BAR, 'display', 'align-items']),
        );
    }
    if (view === 'week') {
        expect(kinds('block').length).toBeGreaterThanOrEqual(2);
        for (const block of kinds('block'))
            expect(declared(block)).toEqual(new Set(['min-height']));
        // The all-day bars take the month's size, in lanes the week's own property sets.
        expect(declared(one(root, '[data-slot="calendar-view"]'))).toEqual(
            new Set(['--brix-calendar-lane']),
        );
        expect(kinds('bar').length).toBeGreaterThanOrEqual(1);
        for (const bar of kinds('bar')) expect(declared(bar)).toEqual(EVENT_BAR);
        const titles = root.querySelectorAll('[data-slot="calendar-view-run-on"]');
        expect(titles.length).toBeGreaterThanOrEqual(1);
        for (const title of titles)
            expect(declared(title)).toEqual(new Set(['margin-top', 'font-size', 'line-height']));
    }
    if (view === 'agenda') {
        expect(kinds('agenda').length).toBeGreaterThanOrEqual(2);
        for (const row of kinds('agenda')) expect(declared(row).size).toBe(0);
    }
}

/**
 * The compact presentation (stage 12): a strip day's height, its weekday's type, its number's
 * circle and type, a day row's height and type, and the row's time; the rest take nothing.
 */
function expectCalendarCompact(root: ParentNode): void {
    expect(one(root, '[data-slot="calendar-view"]').getAttribute('data-layout')).toBe('compact');
    const days = root.querySelectorAll('[data-slot="calendar-view-strip-day"]');
    expect(days).toHaveLength(7);
    for (const day of days) {
        expect(declared(day)).toEqual(new Set(['min-height']));
        expect(declared(one(day, ':scope > span:first-child'))).toEqual(
            new Set(['font-size', 'line-height']),
        );
        expect(declared(one(day, ':scope > span:nth-child(2)'))).toEqual(
            new Set(['width', 'height', 'font-size']),
        );
        expect(declared(one(day, ':scope > span:nth-child(3)')).size).toBe(0);
    }
    expect(declared(one(root, '[data-slot="calendar-view-strip"]')).size).toBe(0);
    expect(declared(one(root, '[data-slot="calendar-view-day-list"]')).size).toBe(0);
    const rows = root.querySelectorAll('[data-slot="calendar-view-event"][data-kind="day"]');
    expect(rows.length).toBeGreaterThanOrEqual(1);
    for (const row of rows) {
        expect(declared(row)).toEqual(new Set(['min-height', 'font-size']));
        expect(declared(one(row, ':scope > span:nth-child(2)')).size).toBe(0);
        expect(declared(one(row, ':scope > span:nth-child(3)'))).toEqual(new Set(['font-size']));
    }
}

const JOB_COLUMNS = [
    { key: 'tag', label: 'Tag', sortable: true },
    { key: 'job', label: 'Job', sortable: true },
    { key: 'bay', label: 'Bay' },
];
const JOB_ROWS = [
    { tag: 'W-1043', job: 'New chain', bay: '2' },
    { tag: 'W-1044', job: 'Tyre change', bay: '1' },
];
const jobTable = () =>
    h(
        DataTable,
        {
            columns: JOB_COLUMNS,
            rows: JOB_ROWS,
            // The table hands its rows over untyped; these rows are the job rows above.
            rowKey: (row: unknown) => (row as (typeof JOB_ROWS)[number]).tag,
            rowLabel: (row: unknown) => (row as (typeof JOB_ROWS)[number]).tag,
            rowActions: () => [{ label: 'Reorder', handler: () => undefined }],
            sort: null,
        },
        {
            'cell:tag': ({ row }: { row: { tag: string } }) => row.tag,
            'cell:job': ({ row }: { row: { job: string } }) => row.job,
            'cell:bay': ({ row }: { row: { bay: string } }) => row.bay,
        },
    );
const KEBAB = new Set([
    'display',
    'place-items',
    'min-width',
    'min-height',
    'padding',
    'border-radius',
]);

/** The sort heads at 48, every kebab 48 x 48 with its glyph, and only the actions cell unpadded. */
function expectTable(root: ParentNode): void {
    const sorts = root.querySelectorAll('[data-slot="data-table-sort"]');
    expect(sorts).toHaveLength(2);
    for (const sort of sorts) expect(declared(sort)).toEqual(new Set(['min-height']));
    for (const head of root.querySelectorAll('[data-slot="table-head"]'))
        expect(declared(head).size).toBe(0);
    const kebabs = root.querySelectorAll('[data-slot="row-actions-trigger"]');
    expect(kebabs).toHaveLength(2);
    for (const kebab of kebabs) expect(declared(kebab)).toEqual(new Set([...KEBAB, 'font-size']));
    const cells = root.querySelectorAll('[data-slot="table-cell"]');
    expect(cells).toHaveLength(8);
    for (const cell of cells)
        expect(declared(cell)).toEqual(
            new Set(cell.hasAttribute('data-actions-cell') ? ['padding-block'] : []),
        );
}

const SEARCH_CLEAR = new Set([
    'min-height',
    'font-size',
    'top',
    'bottom',
    'right',
    'translate',
    'display',
    'place-items',
    'min-width',
    'height',
    'border-radius',
]);

/** The clear button 48 wide over the trigger's end, its glyph and the chevron's 20px, the room. */
function expectSearchClear(clear: Element, trigger: Element, inField: boolean): void {
    expect(clear.getAttribute('data-slot')).toBe('search-select-clear');
    expect(declared(clear)).toEqual(SEARCH_CLEAR);
    expect(
        clear.matches(
            "[data-brix-control-size='touch'] [data-brix-page-shape] [data-slot='form-section'] [data-slot='form-field'] [data-slot='search-select'][data-slot] > [data-slot='search-select-clear']",
        ),
    ).toBe(inField);
    expect(declared(one(clear, ':scope > svg'))).toEqual(new Set(['width', 'height']));
    const spans = trigger.querySelectorAll(':scope > span');
    const value = [...spans].find(
        (span) => !span.hasAttribute('data-slot') && span !== spans[spans.length - 1],
    );
    expect(value?.textContent).toBe('Chain');
    expect(declared(value!)).toEqual(new Set(['padding-right']));
    expect(declared(one(trigger, ':scope > span:last-child > svg'))).toEqual(
        new Set(['width', 'height']),
    );
}

const HOUR = 3_600_000;
const START = Date.parse('2026-12-09T13:00:00Z');
const workshopChart = () =>
    h(LineChart, {
        label: 'Bikes in the workshop',
        timestamps: [START, START + HOUR, START + 2 * HOUR],
        series: [
            { id: 'bench', label: 'On the bench', values: [6, 7, 8] },
            { id: 'parts', label: 'Waiting for parts', values: [5, 4, 4] },
        ],
        locale: 'en-GB',
        timeZone: 'UTC',
    });
/** The roles the chart reads off the document as it paints, there only while `run` runs. */
async function withChartRoles(run: () => void | Promise<void>): Promise<void> {
    const roles = {
        '--card': '#ffffff',
        '--border': '#dddddd',
        '--muted-foreground': '#666666',
        '--series-1': '#010101',
        '--series-2': '#020202',
    };
    const style = document.documentElement.style;
    for (const [name, value] of Object.entries(roles)) style.setProperty(name, value);
    try {
        await run();
    } finally {
        for (const name of Object.keys(roles)) style.removeProperty(name);
    }
}
const filterBar = () =>
    h(
        FilterBar,
        { label: 'Filter jobs', activeCount: 1 },
        {
            search: () => 'Search',
            active: () => h('span', 'Brakes'),
            count: () => '12 jobs',
        },
    );
const colourPicker = () =>
    h(ColourPicker, { modelValue: '#0f766e', label: 'Frame colour', mixable: true });

/** The legend's buttons and their lines, Reset and the count beside it. */
function expectLegendAndReset(root: ParentNode): void {
    const legend = root.querySelectorAll('[data-slot="line-chart-series"]');
    expect(legend).toHaveLength(2);
    for (const button of legend) {
        expect(declared(button)).toEqual(
            new Set(['min-height', 'gap', 'padding-inline', 'border-radius', 'font-size']),
        );
        expect(declared(one(button, ':scope > svg'))).toEqual(new Set(['width', 'height']));
    }
    expect(declared(one(root, '[data-slot="filter-bar-reset"]'))).toEqual(
        new Set(['display', 'align-items', 'min-height', 'padding-inline', 'font-size']),
    );
    expect(declared(one(root, '[data-slot="filter-bar-status"]'))).toEqual(new Set(['font-size']));
}

/** Opens a mixable colour picker's panel and its custom row, outside the picker. */
async function openCustomRow(within: Element): Promise<HTMLElement> {
    one(within, '[data-slot="input"] > button').click();
    await flushPromises();
    const panel = one(document.body, '[data-slot="popover-panel"]');
    expect(within.contains(panel)).toBe(false);
    const disclosure = one(panel, 'button[aria-controls]');
    if (disclosure.getAttribute('aria-expanded') !== 'true') {
        disclosure.click();
        await flushPromises();
    }
    return panel;
}

/** The mix well 48 x 48, its system picker, its 56px row, the divider and the hex field. */
function expectWell(panel: Element): void {
    const well = one(panel, '[data-slot="colour-picker-well"]');
    expect(declared(well)).toEqual(new Set(['min-width', 'min-height']));
    expect(declared(one(well, ':scope > input[type="color"]'))).toEqual(
        new Set(['width', 'height']),
    );
    expect(declared(well.parentElement!)).toEqual(
        new Set(['min-height', 'gap', 'padding', 'border-radius']),
    );
    expect(declared(well.nextElementSibling!)).toEqual(new Set(['height']));
    expect(declared(one(well.parentElement!, ':scope > input[type="text"]'))).toEqual(
        new Set(['font-size']),
    );
    // The disclosure above the row keeps its size: the page draws it as it is.
    expect(declared(one(panel, 'button[aria-controls]')).size).toBe(0);
}

/** The range picker's presets, at the time picker option's 48px and 18px. */
function expectPresets(within: ParentNode): void {
    const presets = within.querySelectorAll('[data-slot="date-range-picker-preset"]');
    expect(presets.length).toBeGreaterThanOrEqual(3);
    for (const preset of presets)
        expect(declared(preset)).toEqual(new Set(['min-height', 'font-size']));
}

/** The trailing hint or tag, last before the chevron, keeps the clear button's 54px after it. */
function expectTrailRoom(root: ParentNode, slot: string): void {
    const trigger = one(root, '[role="combobox"]');
    one(root, '[data-slot="search-select-clear"]');
    const trail = one(trigger, `[data-slot="${slot}"]`);
    // The chevron's span is the trigger's last child in both packages; the trail sits before it.
    expect(trail.nextElementSibling).toBe(trigger.lastElementChild);
    expect(declared(trail)).toEqual(new Set(['margin-right']));
    // The value then keeps no room of its own: the trail holds it.
    for (const span of trigger.querySelectorAll(':scope > span:not([data-slot])'))
        expect(declared(span).has('padding-right')).toBe(false);
}

/**
 * The notification list's parts and the exact rules each takes: the bell, its glyph and its
 * marker; in the
 * panel the head (it wraps), the chips, the mark-all button, "Try again", a row's open button, its
 * actions and their glyphs, an expandable row's chevron, and the after section's heading. The row,
 * its text, the region and its content, and the head's own action take none.
 */
function expectNotificationList(trigger: Element, panel: Element): void {
    expect(declared(trigger)).toEqual(new Set(['min-width', 'min-height']));
    expect(declared(one(trigger, ':scope > svg'))).toEqual(new Set(['width', 'height']));
    expect(declared(one(trigger, '[data-slot="notification-list-marker"]'))).toEqual(
        new Set(['left', 'bottom']),
    );
    expect(declared(panel.firstElementChild!)).toEqual(new Set(['flex-wrap']));
    const chips = panel.querySelectorAll('[data-slot="notification-chip"]');
    expect(chips).toHaveLength(2);
    for (const chip of chips)
        expect(declared(chip)).toEqual(
            new Set(['min-height', 'gap', 'padding-inline', 'font-size']),
        );
    expect(declared(one(panel, '[data-testid="notification-read-all"]'))).toEqual(
        new Set(['display', 'align-items', 'min-height', 'padding-inline', 'font-size']),
    );
    expect(declared(one(panel, '[data-testid="notification-head-link"]')).size).toBe(0);
    expect(declared(one(panel, '[data-slot="notification-retry"]'))).toEqual(
        new Set([
            'display',
            'align-items',
            'min-height',
            'padding-inline',
            'font-size',
            'vertical-align',
        ]),
    );
    expect(declared(one(panel, '[data-testid="notification-status"]')).size).toBe(0);
    const rows = panel.querySelectorAll('[data-slot="notification-row"]');
    expect(rows).toHaveLength(2);
    for (const row of rows) {
        expect(declared(row).size).toBe(0);
        const [open, ...actions] = [...row.querySelectorAll(':scope > button')];
        expect(declared(open!)).toEqual(new Set(['min-height', 'padding']));
        expect(actions).toHaveLength(2);
        for (const action of actions) {
            expect(declared(action)).toEqual(new Set(['min-width', 'min-height', 'padding']));
            expect(declared(one(action, ':scope > svg'))).toEqual(new Set(['width', 'height']));
        }
    }
    const chevron = one(panel, '[data-slot="notification-chevron"]');
    expect(declared(chevron).size).toBe(0);
    expect(declared(one(chevron, ':scope > svg'))).toEqual(new Set(['width', 'height']));
    const region = one(panel, '[data-slot="notification-details"]');
    expect(declared(region).size).toBe(0);
    expect(declared(one(region, 'a')).size).toBe(0);
    const after = one(panel, '[data-slot="notification-list-after"]');
    expect(declared(after).size).toBe(0);
    expect(declared(one(after, ':scope > h3'))).toEqual(new Set(['font-size']));
    expect(declared(one(after, 'a')).size).toBe(0);
}

const NOTIFICATIONS = [
    { id: 'n1', title: '3 jobs are waiting for parts', readAt: null, expandable: true },
    { id: 'n2', title: 'Wheel truing on job #1046 is done', readAt: '2026-12-01T09:00:00Z' },
];
const NOTIFICATION_FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'unread', label: 'Unread', count: 1 },
];

/** A dashboard grid in edit mode: the widget's strip row, the strip, both handles and a control. */
function expectDashboardGrid(root: HTMLElement): void {
    expect(declared(one(root, '[data-slot="dashboard-grid-item"]'))).toEqual(
        new Set(['grid-template-rows']),
    );
    expect(declared(one(root, '[data-slot="dashboard-grid-strip"]'))).toEqual(
        new Set(['height', 'border-radius']),
    );
    const box = new Set(['min-width', 'min-height', 'border-radius']);
    expect(declared(one(root, '[data-slot="dashboard-grid-move"]'))).toEqual(box);
    expect(declared(one(root, '[data-slot="dashboard-grid-chrome"] > button'))).toEqual(box);
    expect(declared(one(root, '[data-slot="dashboard-grid-resize"]'))).toEqual(
        new Set([...box, 'inset-inline-end', 'bottom']),
    );
    for (const glyph of [
        '[data-slot="dashboard-grid-move"] svg',
        '[data-slot="dashboard-grid-chrome"] svg',
        '[data-slot="dashboard-grid-resize"] svg',
    ])
        expect(declared(one(root, glyph)), glyph).toEqual(new Set(['width', 'height']));
    expect(declared(one(root, '[data-slot="dashboard-grid-content"]')).size).toBe(0);
}

describe('the touch size reaches', () => {
    it('nothing without the attribute', () => {
        const wrapper = mount(Button, { attachTo: document.body, slots: { default: 'Book' } });
        mounted.push(wrapper);
        expect([...declared(wrapper.element)]).toEqual([]);
    });

    it('a button, and makes an icon button square', () => {
        const host = touch(() => [
            h(Button, null, () => 'Book'),
            h(Button, { size: 'icon-sm', 'aria-label': 'Remove' }, () => 'x'),
        ]);
        const [text, icon] = host.querySelectorAll('[data-slot="button"]');
        expect(declared(text!)).toEqual(
            new Set(['min-height', 'gap', 'padding-inline', 'border-radius', 'font-size']),
        );
        expect(declared(icon!).has('min-width')).toBe(true);
        expect(declared(text!).has('min-width')).toBe(false);
        // A minimum, never a fixed size: a larger button (`size="xl"`, a consumer's `h-14`) stays larger.
        for (const button of [text!, icon!]) {
            expect(declared(button).has('height')).toBe(false);
            expect(declared(button).has('width')).toBe(false);
        }
    });

    it('an input, a textarea and a label', () => {
        const host = touch(() => [
            h(Label, { for: 'n' }, () => 'Name'),
            h(Input, { id: 'n' }),
            h(Textarea, { 'aria-label': 'Notes' }),
        ]);
        expect(declared(one(host, 'input'))).toEqual(
            new Set(['min-height', 'border-radius', 'font-size', 'padding-inline']),
        );
        expect(declared(one(host, 'textarea'))).toEqual(
            new Set(['min-height', 'padding', 'border-radius', 'font-size']),
        );
        expect(declared(one(host, 'label')).has('font-size')).toBe(true);
    });

    it("a select's trigger", () => {
        const host = touch(() =>
            h(Select, { defaultValue: '28' }, () =>
                h(SelectTrigger, { 'aria-label': 'Wheel size' }, () => h(SelectValue)),
            ),
        );
        expect(declared(one(host, '[data-slot="select-trigger"]'))).toEqual(
            new Set(['min-height', 'border-radius', 'font-size', 'padding-inline-start']),
        );
    });

    it("a search select's trigger, its clear button, its value's room and its rows", async () => {
        const host = touch(() =>
            h(SearchSelect, {
                modelValue: 'chain',
                clearable: true,
                options: [
                    { value: 'chain', label: 'Chain' },
                    { value: 'tube', label: 'Inner tube' },
                ],
            }),
        );
        const trigger = one(host, '[role="combobox"]');
        expect(declared(trigger)).toEqual(
            new Set(['min-height', 'font-size', 'padding-inline', 'border-radius']),
        );
        const clear = one(host, '[data-slot="search-select"] > button[aria-label]');
        expectSearchClear(clear, trigger, false);

        trigger.click();
        await nextTick();
        const row = one(host, '[role="option"]');
        expect(declared(row)).toEqual(new Set(['min-height', 'font-size', 'padding-block']));
    });

    it("a search select's sm trigger takes the touch size and its clear button's place", () => {
        const host = touch(() =>
            h(SearchSelect, {
                modelValue: 'chain',
                clearable: true,
                size: 'sm',
                options: [
                    { value: 'chain', label: 'Chain' },
                    { value: 'tube', label: 'Inner tube' },
                ],
            }),
        );
        const trigger = one(host, '[role="combobox"]');
        // The 28px string is a utility; the touch rules are unlayered, so they lift it to 48px.
        expect(trigger.getAttribute('data-size')).toBe('sm');
        expect(trigger.classList).toContain('h-7');
        expect(declared(trigger)).toEqual(
            new Set(['min-height', 'font-size', 'padding-inline', 'border-radius']),
        );
        // The clear button's touch place (42px in from the end) replaces `right-[26px]`, and the
        // chevron takes its 20px, so the button sits clear of the 16px padding and the glyph.
        const clear = one(host, '[data-slot="search-select"] > button[aria-label]');
        expect(clear.classList).toContain('right-[26px]');
        expectSearchClear(clear, trigger, false);
    });

    it("a date picker's box, its input and its two buttons", () => {
        const host = touch(() =>
            h(DatePicker, { modelValue: '2026-12-10', 'aria-label': 'Drop-off' }),
        );
        const box = one(host, '[data-slot="date-picker"] > div');
        expect(declared(box)).toEqual(new Set(['min-height', 'border-radius', 'font-size']));
        expect(declared(one(box, 'input'))).toEqual(new Set(['padding-inline', 'font-size']));
        const buttons = box.querySelectorAll(':scope > button');
        expect(buttons).toHaveLength(2);
        for (const button of buttons)
            expect(declared(button)).toEqual(new Set(['min-width', 'height', 'align-self']));
    });

    it("a time picker's box, whose input takes the box's type and clears the clock", () => {
        const host = touch(() => h(TimePicker, { modelValue: '16:30', label: 'Pickup' }));
        expectTimeField(host);
    });

    it("a PinField's boxes in both modes, and no Input in a field", () => {
        const host = touch(() => [
            h(PinField, { modelValue: '12', label: 'Locker' }),
            h(PinField, { modelValue: '12', label: 'Readout', interactive: false }),
            h(PinField, { modelValue: '12', label: 'One input', variant: 'single' }),
            h(PinField, { modelValue: '12', label: 'Twice', confirm: true }),
        ]);
        const boxes = host.querySelectorAll('[data-slot="form-field"] [data-slot="input"]');
        expect(boxes.length).toBeGreaterThanOrEqual(12);
        for (const box of boxes) {
            expect(declared(box).has('min-width'), box.outerHTML).toBe(true);
            expect(declared(box).has('min-height')).toBe(true);
        }
        const input = touch(() =>
            h('div', { 'data-slot': 'form-field' }, [h(Input, { 'aria-label': 'Plain' })]),
        );
        expect(declared(one(input, 'input')).has('min-width')).toBe(false);
    });

    it('a toggle chip and a removable one, not a static one; the resting edge only at rest', () => {
        const host = touch(() => [
            h(Chip, { label: 'Fact' }),
            h(Chip, { label: 'Road bike', kind: 'removable' }),
            h(Chip, { label: 'Repairs', kind: 'toggle', pressed: false }),
            h(Chip, { label: 'Service', kind: 'toggle', pressed: true }),
        ]);
        const [fact, removable, resting, pressed] = host.querySelectorAll('[data-slot="chip"]');
        expect(declared(fact!).has('min-height')).toBe(false);
        expect(declared(removable!).has('min-height')).toBe(true);
        expect(declared(resting!).has('border-color')).toBe(true);
        expect(declared(pressed!).has('min-height')).toBe(true);
        expect(declared(pressed!).has('border-color')).toBe(false);
        expect(declared(one(removable!, '[data-slot="chip-remove"]'))).toEqual(
            new Set(['min-width', 'min-height', 'margin-inline-end']),
        );
    });

    it("a SwitchField's row, its switch and the thumb in both states", async () => {
        const host = touch(() => [
            h(SwitchField, { label: 'Text me', modelValue: false }),
            h(SwitchField, { label: 'Call me', modelValue: true }),
        ]);
        const rows = host.querySelectorAll('[data-slot="switch-field"]');
        for (const row of rows) {
            expect(declared(row).has('min-height')).toBe(true);
            const control = one(row, '[role="switch"]');
            expect(declared(control)).toEqual(new Set(['width', 'height', 'margin-top']));
            expect(declared(one(control, 'span'))).toEqual(
                new Set(['width', 'height', 'translate']),
            );
            expect(declared(one(row, 'label')).has('line-height')).toBe(true);
        }
        const on = one(rows[1]!, '[role="switch"]');
        expect(on.getAttribute('data-state')).toBe('checked');
    });

    it("a CheckboxField's row, its box and its lines", () => {
        const host = touch(() =>
            h(CheckboxField, {
                label: 'Notify the customer',
                description: 'Sends an email',
                disabledReason: 'No email on file',
                modelValue: true,
            }),
        );
        const row = one(host, '[data-slot="checkbox-field"]');
        expect(declared(row)).toEqual(
            new Set(['min-height', 'align-content', 'column-gap', 'font-size']),
        );
        expect(declared(one(row, '[data-slot="checkbox"]'))).toEqual(
            new Set(['min-width', 'min-height', 'border-radius']),
        );
        expect(declared(one(row, 'label'))).toEqual(new Set(['line-height']));
        for (const slot of ['checkbox-field-description', 'checkbox-field-reason'])
            expect(declared(one(row, `[data-slot="${slot}"]`)), slot).toEqual(
                new Set(['font-size']),
            );
    });

    it("a radio option's row and its circle", () => {
        const host = touch(() =>
            h(RadioGroup, {
                modelValue: 'sms',
                groupLabel: 'Contact',
                options: [
                    { value: 'sms', label: 'Text message' },
                    { value: 'phone', label: 'Phone call' },
                ],
            }),
        );
        expect(declared(one(host, '[data-slot="radio-option"]')).has('min-height')).toBe(true);
        expect(declared(one(host, '[data-slot="radio-indicator"]'))).toEqual(
            new Set(['width', 'height']),
        );
    });

    it('a tab', () => {
        const host = touch(() =>
            h(Tabs, {
                modelValue: 'jobs',
                listLabel: 'Workshop',
                items: [
                    { value: 'jobs', label: 'Repair jobs' },
                    { value: 'parts', label: 'Parts' },
                ],
            }),
        );
        for (const trigger of host.querySelectorAll('[data-slot="tabs-trigger"]')) {
            expect(declared(trigger)).toEqual(
                new Set(['min-height', 'padding-inline', 'font-size']),
            );
        }
    });

    it('a split button as one control: both parts, the arrow square, the join square', () => {
        const host = touch(() => [
            h(SplitButton, {
                testid: 'ready',
                primary: { value: 'ready', label: 'Mark ready' },
                items: [{ value: 'part', label: 'Order a part' }],
            }),
            h(SplitButton, {
                testid: 'alone',
                primary: { value: 'ready', label: 'Mark ready' },
                items: [],
            }),
        ]);
        const [joined, alone] = host.querySelectorAll('[data-slot="split-button"]');
        const main = one(joined!, ':scope > [data-slot="button"]');
        const arrow = one(joined!, ':scope > [data-slot="split-button-trigger"]');
        expect(declared(main).has('min-height')).toBe(true);
        for (const corner of ['border-start-end-radius', 'border-end-end-radius'])
            expect(declared(main).has(corner), corner).toBe(true);
        expect(declared(arrow)).toEqual(
            new Set([
                'min-height',
                'min-width',
                'padding-inline',
                'border-start-start-radius',
                'border-end-start-radius',
                'border-start-end-radius',
                'border-end-end-radius',
            ]),
        );
        // Without a menu the main part is the whole control and keeps all four corners.
        const lone = one(alone!, ':scope > [data-slot="button"]');
        expect(declared(lone).has('border-start-end-radius')).toBe(false);
    });

    it('a checkbox at 28px and its glyph', () => {
        const host = touch(() => h(Checkbox, { modelValue: true, 'aria-label': 'Test ride' }));
        const box = one(host, '[data-slot="checkbox"]');
        expect(declared(box)).toEqual(new Set(['min-width', 'min-height', 'border-radius']));
        expect(declared(one(box, '[data-slot="checkbox-indicator"] svg'))).toEqual(
            new Set(['width', 'height']),
        );
    });

    it('a switch outside a SwitchField, and its thumb in both states', () => {
        const host = touch(() => [
            h(Switch, { modelValue: false, 'aria-label': 'Express' }),
            h(Switch, { modelValue: true, 'aria-label': 'Courier' }),
        ]);
        const [off, on] = host.querySelectorAll('[data-slot="switch"]');
        for (const control of [off!, on!]) {
            expect(declared(control)).toEqual(new Set(['width', 'height']));
            expect(declared(one(control, '[data-slot="switch-thumb"]'))).toEqual(
                new Set(['width', 'height', 'translate']),
            );
        }
        expect(one(on!, '[data-slot="switch-thumb"]').getAttribute('data-state')).toBe('checked');
    });

    it("a segmented choice's track and options", () => {
        const host = touch(() =>
            h(SegmentedChoice, {
                modelValue: '28',
                groupLabel: 'Wheel size',
                options: [
                    { value: '26', label: '26 inch' },
                    { value: '28', label: '28 inch' },
                ],
            }),
        );
        expect(declared(one(host, '[data-slot="segmented-choice"]'))).toEqual(
            new Set(['min-height']),
        );
        for (const option of host.querySelectorAll('[data-slot="segmented-choice-option"]'))
            expect(declared(option)).toEqual(new Set(['min-height', 'padding', 'font-size']));
    });

    it("a combobox's box, its clear button and its rows", async () => {
        const host = touch(() =>
            h(Combobox, {
                modelValue: 1,
                label: 'Customer',
                options: [
                    { id: 1, label: 'Ines Carvalho' },
                    { id: 2, label: 'Tomas Weber' },
                ],
            }),
        );
        const field = one(host, '[data-slot="combobox-field"]');
        expect(declared(field)).toEqual(
            new Set(['min-height', 'padding-inline', 'border-radius', 'font-size']),
        );
        expect(declared(one(field, '[data-slot="combobox-clear"]'))).toEqual(
            new Set(['min-width', 'align-self', 'margin-block', 'margin-inline-end']),
        );
        one(field, 'input').click();
        await nextTick();
        expect(declared(one(host, '[data-slot="combobox-option"]'))).toEqual(
            new Set(['min-height', 'padding-block', 'font-size']),
        );
    });

    it('a choice card, its circle by the radio slots', () => {
        const host = touch(() =>
            h(ChoiceCards, {
                modelValue: 'sms',
                groupLabel: 'Contact',
                options: [
                    { value: 'sms', label: 'Text message', description: 'When it is ready' },
                    { value: 'phone', label: 'Phone call' },
                ],
            }),
        );
        const card = one(host, '[data-slot="choice-card"]');
        expect(declared(card)).toEqual(new Set(['min-height', 'font-size']));
        expect(declared(one(card, '[data-slot="radio-indicator"]'))).toEqual(
            new Set(['width', 'height']),
        );
        expect(declared(one(card, '[data-slot="radio-description"]'))).toEqual(
            new Set(['font-size']),
        );
    });

    it("a copy button in both looks, and a copy field's box and its two buttons", () => {
        const host = touch(() => [
            h(CopyButton, { value: 'J-1042', label: 'Copy job number', labelled: true }),
            h(CopyField, {
                value: 'https://workshop.example.test',
                label: 'Copy link',
                masked: true,
            }),
        ]);
        const [labelled, ...icons] = host.querySelectorAll('[data-slot="copy-button"]');
        expect(declared(labelled!)).toEqual(
            new Set(['min-height', 'gap', 'padding-inline', 'border-radius', 'font-size']),
        );
        for (const icon of icons) expect(declared(icon).has('min-width')).toBe(true);
        expect(declared(one(host, '[data-slot="copy-field-reveal"]')).has('min-width')).toBe(true);
        expect(declared(one(host, '[data-slot="copy-field-box"]'))).toEqual(
            new Set(['min-height', 'border-radius']),
        );
    });

    it("a colour picker's and an icon picker's trigger, and a time picker's clock by its own slot", () => {
        const host = touch(() => [
            h(ColourPicker, { modelValue: '#0f766e', label: 'Frame colour' }),
            h(IconPicker, { modelValue: '', label: 'Job symbol' }),
            h(TimePicker, { modelValue: '16:30', label: 'Pickup' }),
        ]);
        const [colour, icon, time] = host.querySelectorAll('[data-slot="form-field"]');
        for (const field of [colour!, icon!]) {
            expect(declared(one(field, '[data-slot="input"] > button'))).toEqual(
                new Set(['height', 'align-self', 'padding-inline', 'font-size']),
            );
        }
        // The clock takes its own rule and none of the trigger rule above: the box holds an input.
        const clock = one(time!, '[data-slot="input"] > button');
        expect(clock.getAttribute('data-slot')).toBe('time-picker-trigger');
        expect([...declared(clock)]).toEqual(['min-width']);
    });

    it("a field's hint", () => {
        const host = touch(() =>
            h(
                FormField,
                { label: 'Frame size', hint: 'As printed on the frame' },
                {
                    default: ({ attrs }: { attrs: Record<string, unknown> }) => h(Input, attrs),
                },
            ),
        );
        expect(declared(one(host, '[data-slot="form-field-hint"]'))).toEqual(
            new Set(['font-size']),
        );
    });

    it("a field's label and the value at the end of its line", () => {
        const host = touch(() =>
            h(FormField, { label: 'Spare tubes' }, { 'label-end': () => '25' }),
        );
        expect(declared(one(host, '[data-slot="label"]'))).toEqual(new Set(['font-size']));
        expect(declared(one(host, '[data-slot="form-field-label-end"]'))).toEqual(
            new Set(['font-size']),
        );
    });

    it("a slider's row, its thumb's size and its type", () => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe(): void {}
                unobserve(): void {}
                disconnect(): void {}
            },
        );
        try {
            const host = touch(() => h(Slider, { modelValue: 4, 'aria-label': 'Spare tubes' }));
            expect(declared(one(host, '[data-slot="slider"]'))).toEqual(
                new Set(['--brix-slider-thumb', '--brix-slider-track']),
            );
            expect(declared(one(host, '[data-slot="slider-control"]'))).toEqual(
                new Set(['min-height']),
            );
            expect(declared(one(host, '[data-slot="slider-value"]'))).toEqual(
                new Set(['font-size']),
            );
            expect(declared(one(host, '[data-slot="slider-bounds"]'))).toEqual(
                new Set(['height', 'font-size', 'line-height']),
            );
            const editable = touch(() =>
                h(Slider, { modelValue: 4, editable: true, 'aria-label': 'Tyre pressure' }),
            );
            expect(declared(one(editable, '[data-slot="slider-field"]'))).toEqual(
                new Set(['min-height', 'border-radius', 'font-size', 'padding-inline']),
            );
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("a select's rows and the menu's four row kinds, through a touch root", async () => {
        document.documentElement.setAttribute('data-brix-control-size', 'touch');
        const rows = (slots: string[]) => {
            for (const slot of slots) {
                expect(declared(one(document.body, `[data-slot="${slot}"]`)), slot).toEqual(
                    new Set(['min-height', 'font-size']),
                );
            }
        };
        try {
            const list = mount(
                {
                    render: () =>
                        h(Select, { defaultOpen: true }, () => [
                            h(SelectTrigger, { 'aria-label': 'Wheel' }, () => h(SelectValue)),
                            h(SelectContent, null, () => [
                                h(SelectItem, { value: 'front' }, () => 'Front wheel'),
                            ]),
                        ]),
                },
                { attachTo: document.body },
            );
            await flushPromises();
            rows(['select-item']);
            list.unmount();
            mounted.push(
                mount(
                    {
                        render: () =>
                            h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                                h(MenuTrigger, null, () => 'Job actions'),
                                h(MenuContent, null, () => [
                                    h(MenuItem, null, () => 'Mark as ready'),
                                    h(MenuCheckboxItem, { modelValue: true }, () => 'Express'),
                                    h(MenuRadioGroup, { modelValue: 'bench' }, () => [
                                        h(MenuRadioItem, { value: 'bench' }, () => 'Bench'),
                                    ]),
                                    h(MenuSub, null, () => [
                                        h(MenuSubTrigger, null, () => 'Move to'),
                                        h(MenuSubContent, null, () =>
                                            h(MenuItem, null, () => 'Shelf'),
                                        ),
                                    ]),
                                ]),
                            ]),
                    },
                    { attachTo: document.body },
                ),
            );
            await flushPromises();
            rows(['menu-item', 'menu-checkbox-item', 'menu-radio-item', 'menu-sub-trigger']);
        } finally {
            document.documentElement.removeAttribute('data-brix-control-size');
        }
    });

    it('the date-time and the date-range boxes, as the date box', () => {
        const host = touch(() => [
            h(DateTimePicker, { modelValue: '2026-12-10T14:30:00Z', 'aria-label': 'Pickup' }),
            h(DateRangePicker, { from: '2026-12-10', to: '2026-12-14', 'aria-label': 'Booking' }),
        ]);
        for (const slot of ['date-time-picker', 'date-range-picker']) {
            const box = one(host, `[data-slot="${slot}"] > div`);
            expect(declared(box), slot).toEqual(
                new Set(['min-height', 'border-radius', 'font-size']),
            );
            expect(declared(one(box, 'input'))).toEqual(new Set(['padding-inline', 'font-size']));
        }
    });

    it("a radio option's lines, a chip's glyphs and a SwitchField's description", () => {
        const host = touch(() => [
            h(RadioGroup, {
                modelValue: 'sms',
                groupLabel: 'Contact',
                options: [
                    { value: 'sms', label: 'Text message', description: 'When it is ready' },
                    { value: 'post', label: 'Post', disabled: true, reason: 'No address yet' },
                ],
            }),
            h(
                Chip,
                { label: 'Road bike', kind: 'toggle', pressed: false },
                { icon: () => h('svg') },
            ),
            h(Chip, { label: 'Frame', kind: 'removable', locked: true }),
            h(SwitchField, { label: 'Text me', description: 'Once a day', modelValue: false }),
        ]);
        expect(declared(one(host, '[data-slot="radio-dot"]'))).toEqual(
            new Set(['width', 'height']),
        );
        expect(declared(one(host, '[data-slot="radio-label"]'))).toEqual(new Set(['line-height']));
        for (const slot of ['radio-description', 'radio-reason', 'switch-field-description'])
            expect(declared(one(host, `[data-slot="${slot}"]`)), slot).toEqual(
                new Set(['font-size']),
            );
        expect(declared(one(host, '[data-slot="chip-icon"]')).size).toBe(0);
        expect(declared(one(host, '[data-slot="chip-lock"]'))).toEqual(
            new Set(['width', 'height']),
        );
        expect(declared(one(host, '[data-slot="chip-icon"] svg'))).toEqual(
            new Set(['width', 'height']),
        );
    });
    it("the calendar's days, month buttons, selects and footer buttons in its popover, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            const panel = await openCalendar(DatePicker, {
                modelValue: '2026-12-10',
                'aria-label': 'Drop-off',
            });
            expect(panel.querySelectorAll('[data-slot="calendar-select"]')).toHaveLength(2);
            expectCalendar(panel, 2, 'one');
        });
    });

    it("the range picker's one month at the touch size, opened through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            const panel = await openCalendar(DateRangePicker, {
                from: '2026-12-10',
                to: '2026-12-14',
                'aria-label': 'Booking',
            });
            expect(panel.querySelectorAll('table')).toHaveLength(1);
            expectCalendar(panel, 1, 'one');
        });
    });

    // Two months at the touch size only when the root takes the size while the calendar is open
    // (the range picker reads it as it opens); the rule for that width is held all the same.
    it("the two-month calendar's parts, its header spacers as its month buttons, and none of its spacer cells", async () => {
        const panel = await openCalendar(DateRangePicker, {
            from: '2026-12-10',
            to: '2026-12-14',
            'aria-label': 'Booking',
        });
        await onRoot(TOUCH, async () => {
            const cells = panel.querySelectorAll('td[aria-hidden="true"]');
            expect(cells.length).toBeGreaterThan(0);
            for (const cell of cells) expect(declared(cell).size).toBe(0);
            // One spacer a header, where the other month's button would be: as wide as that button.
            const spacers = panel.querySelectorAll('[data-slot="calendar-nav-spacer"]');
            expect(spacers).toHaveLength(2);
            for (const spacer of spacers)
                expect(declared(spacer)).toEqual(new Set(['min-width', 'min-height']));
            expectCalendar(panel, 1, 'two');
        });
    });

    it("the calendar's parts in the phone sheet, through a touch root", async () => {
        vi.stubGlobal('matchMedia', (media: string) => ({
            matches: true,
            media,
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => false,
        }));
        try {
            await onRoot(TOUCH, async () => {
                const panel = await openCalendar(DatePicker, {
                    modelValue: '2026-12-10',
                    'aria-label': 'Drop-off',
                });
                expect(panel.closest('[data-testid="date-field-sheet"]')).not.toBeNull();
                expectCalendar(panel, 2, 'sheet');
            });
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("an until picker's date box, open-end label and toggle, with the join square", () => {
        expectUntil(touch(untilPickers));
        // A date picker of its own keeps all four corners.
        const alone = touch(() => h(DatePicker, { modelValue: '', 'aria-label': 'Drop-off' }));
        expect(
            declared(one(alone, '[data-slot="date-picker"] > div')).has('border-start-end-radius'),
        ).toBe(false);
    });

    it("the list fields, a search field, a folded filter bar and a PinField's second row", async () => {
        await expectFields(touch(fields));
    });

    for (const density of ['compact', 'dense']) {
        it(`those fields beside both densities at ${density}`, async () => {
            await onRoot(
                {
                    ...TOUCH,
                    'data-brix-table-density': density,
                    'data-brix-page-density': density,
                },
                async () => {
                    const page = mount(
                        {
                            render: () =>
                                h('div', { 'data-brix-page-shape': '' }, [
                                    h('div', { 'data-slot': 'form-section' }, [
                                        h('div', { 'data-slot': 'form-field' }, fields()),
                                    ]),
                                ]),
                        } as Component,
                        { attachTo: document.body },
                    );
                    mounted.push(page);
                    await expectFields(page.element as HTMLElement);
                },
            );
        });
    }

    it("a time picker's hour and minute rows in its popover, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            expectTimes(await openTimes({ modelValue: '16:30', label: 'Pickup' }));
        });
    });

    // Fails if: a footer button loses its slot, or the columns keep their height above it, at touch.
    it("a time picker's footer buttons and the columns above them, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            expectFooter(await openTimes({ modelValue: '16:30', label: 'Pickup', footer: true }));
        });
    });

    for (const density of ['compact', 'dense']) {
        it(`the time picker beside both densities at ${density}`, async () => {
            await onRoot(
                {
                    ...TOUCH,
                    'data-brix-table-density': density,
                    'data-brix-page-density': density,
                },
                async () => {
                    const page = mount(
                        {
                            render: () =>
                                h('div', { 'data-brix-page-shape': '' }, [
                                    h('div', { 'data-slot': 'form-section' }, [
                                        h(TimePicker, { modelValue: '16:30', label: 'Pickup' }),
                                    ]),
                                ]),
                        } as Component,
                        { attachTo: document.body },
                    );
                    mounted.push(page);
                    expectTimeField(page.element);
                    expectTimes(await openTimes({ modelValue: '09:00', label: 'Drop-off' }));
                },
            );
        });
    }

    for (const density of ['compact', 'dense']) {
        it(`the calendar and the until picker beside both densities at ${density}`, async () => {
            await onRoot(
                {
                    ...TOUCH,
                    'data-brix-table-density': density,
                    'data-brix-page-density': density,
                },
                async () => {
                    const page = mount(
                        {
                            render: () =>
                                h('div', { 'data-brix-page-shape': '' }, [
                                    h('div', { 'data-slot': 'form-section' }, [
                                        h('div', { 'data-slot': 'form-field' }, untilPickers()),
                                    ]),
                                ]),
                        } as Component,
                        { attachTo: document.body },
                    );
                    mounted.push(page);
                    expectUntil(page.element);
                    const panel = await openCalendar(DatePicker, {
                        modelValue: '2026-12-10',
                        'aria-label': 'Drop-off',
                    });
                    expectCalendar(panel, 2, 'one');
                },
            );
        });
    }

    it("the navigation's rows, nested rows, glyphs and section, and the user menu's row trigger", () => {
        expectNav(
            touch(() => navColumn(false)),
            false,
        );
    });

    it("the tree navigation's rows, nested rows, glyphs and heading, and its rail cells", () => {
        const tree = (collapsed: boolean) => () =>
            h(NavSidebar, { collapsed, 'aria-label': 'Mail' }, () =>
                h(TreeNavSection, { title: 'Front desk', collapsible: true }, () =>
                    h(TreeNav, {
                        rows: [
                            { key: 'inbox', label: 'Inbox', icon: NavIcon, count: 2 },
                            { key: 'suppliers', label: 'Suppliers', icon: NavIcon },
                            { key: 'tyres', parentKey: 'suppliers', label: 'Tyres' },
                        ],
                        open: ['suppliers'],
                    }),
                ),
            );
        const column = touch(tree(false));
        const rows = column.querySelectorAll('[data-slot="tree-nav-row"]');
        expect(rows).toHaveLength(3);
        for (const row of rows) {
            const nested = row.closest('[data-slot="tree-nav-group"]') !== null;
            expect(declared(row)).toEqual(NAV_ROW);
            expect(
                row.matches(
                    "[data-brix-control-size='touch'] [data-slot='tree-nav-group'] [data-slot='tree-nav-row']",
                ),
            ).toBe(nested);
        }
        for (const icon of column.querySelectorAll('[data-slot="tree-nav-icon"]')) {
            expect(declared(icon)).toEqual(new Set(['width', 'height']));
            expect(declared(one(icon, ':scope > svg'))).toEqual(new Set(['width', 'height']));
        }
        expect(declared(one(column, '[data-slot="tree-nav-toggle"]'))).toEqual(
            new Set(['width', 'height']),
        );
        // A leaf's spacer keeps the toggle's box, so the names still line up.
        expect(declared(one(column, '[data-slot="tree-nav-toggle-spacer"]'))).toEqual(
            new Set(['width', 'height']),
        );
        expect(declared(one(column, '[data-slot="tree-nav-section-head"]'))).toEqual(
            new Set(['padding']),
        );
        expect(declared(one(column, '[data-slot="tree-nav-section-title"]'))).toEqual(
            new Set(['font-size']),
        );
        // The count is read, not pressed, and keeps its size.
        expect(declared(one(column, '[data-slot="tree-nav-count"]')).size).toBe(0);

        const rail = touch(tree(true));
        const cells = rail.querySelectorAll('[data-slot="tree-nav-row"]');
        expect(cells).toHaveLength(2);
        for (const cell of cells) {
            expect(declared(cell)).toEqual(new Set([...NAV_ROW, 'min-width']));
        }
    });

    it('the rail at 60px, its 48 x 48 cells, and the avatar trigger', () => {
        expectNav(
            touch(() => navColumn(true)),
            true,
        );
    });

    it('a rail with no footer, whose <nav> is the column and its own scroller', () => {
        const host = touch(() =>
            h(NavSidebar, {
                items: WORKSHOP,
                current: '/bench',
                collapsed: true,
                'aria-label': 'Workshop',
            }),
        );
        expect(host.querySelector('[data-slot="nav-sidebar-column"]')).toBeNull();
        const column = one(host, '[data-slot="nav-sidebar"]');
        expect(column.hasAttribute('data-rail')).toBe(true);
        expect(declared(column)).toEqual(new Set(['width', 'padding-inline']));
        const rows = column.querySelectorAll(
            '[data-slot="nav-item"], [data-slot="nav-group-trigger"]',
        );
        expect(rows.length).toBeGreaterThanOrEqual(2);
        for (const row of rows) expect(declared(row)).toEqual(new Set([...NAV_ROW, 'min-width']));
    });

    it("a rail group's flyout rows and the user menu's rows, portalled, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            const wrapper = mount(() => navColumn(true), { attachTo: document.body });
            mounted.push(wrapper);
            one(wrapper.element, '[data-slot="nav-group-trigger"]').click();
            await flushPromises();
            await new Promise((resolve) => setTimeout(resolve, 0));
            await flushPromises();
            const panel = one(document.body, '[data-slot="nav-flyout"]');
            // Drawn outside the column: only a rule from the document root reaches it.
            expect(wrapper.element.contains(panel)).toBe(false);
            const rows = panel.querySelectorAll('[data-slot="nav-item"]');
            expect(rows).toHaveLength(2);
            for (const row of rows) {
                // A flyout row is a column row: 48px, not a rail cell and not a nested row.
                expect(declared(row)).toEqual(NAV_ROW);
                expect(isRailCell(row) || isNested(row)).toBe(false);
            }
            one(wrapper.element, '[data-slot="user-menu-trigger"]').click();
            await flushPromises();
            const menu = one(document.body, '[data-slot="menu-content"]');
            expect(wrapper.element.contains(menu)).toBe(false);
            expect(declared(one(menu, '[data-slot="menu-item"]'))).toEqual(
                new Set(['min-height', 'font-size']),
            );
        });
    });

    for (const density of ['compact', 'dense']) {
        it(`the navigation and the user menu beside both densities at ${density}`, async () => {
            await onRoot(
                {
                    ...TOUCH,
                    'data-brix-table-density': density,
                    'data-brix-page-density': density,
                },
                async () => {
                    for (const rail of [false, true]) {
                        const page = mount(
                            {
                                render: () =>
                                    h('div', { 'data-brix-page-shape': '' }, [navColumn(rail)]),
                            } as Component,
                            { attachTo: document.body },
                        );
                        mounted.push(page);
                        expectNav(page.element, rail);
                    }
                },
            );
        });
    }

    it("the calendar view's month, week and agenda", () => {
        for (const view of ['month', 'week', 'agenda'] as const)
            expectCalendarView(
                touch(() => calendar(view)),
                view,
            );
    });

    it("the calendar view's work week and day take the week's lane and blocks", () => {
        for (const view of ['workweek', 'day'] as const) {
            const root = touch(() =>
                h(CalendarView, {
                    events: CALENDAR_EVENTS as never,
                    now: '2026-12-09T08:00:00Z',
                    timeZone: 'UTC',
                    locale: 'en-GB',
                    date: '2026-12-09',
                    view,
                    hours: [8, 16],
                }),
            );
            expect(declared(one(root, '[data-slot="calendar-view"]'))).toEqual(
                new Set(['--brix-calendar-lane']),
            );
            for (const block of root.querySelectorAll(
                '[data-slot="calendar-view-event"][data-kind="block"]',
            ))
                expect(declared(block)).toEqual(new Set(['min-height']));
        }
    });

    it("hides an inactive event's grip and grows the active one's zone to 24px", () => {
        const root = touch(() =>
            h(CalendarView, {
                events: CALENDAR_EVENTS as never,
                now: '2026-12-09T08:00:00Z',
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                view: 'week',
                hours: [8, 16],
                editable: true,
            }),
        );
        const grips = root.querySelectorAll('[data-slot="calendar-view-grip"]');
        expect(grips.length).toBeGreaterThan(0);
        for (const grip of grips) {
            expect(declared(grip)).toEqual(
                new Set(['display', 'bottom', 'height', 'align-items', 'padding-top']),
            );
            expect(declared(grip.firstElementChild!)).toEqual(new Set(['width', 'height']));
        }
        const block = grips[0]!.closest('[data-slot="calendar-view-event"]')!;
        block.setAttribute('data-active', '');
        expect(declared(grips[0]!)).toEqual(
            new Set(['bottom', 'height', 'align-items', 'padding-top']),
        );
    });

    it('grows a two-line month to six 2.125rem lanes', () => {
        const root = touch(() =>
            h(CalendarView, {
                events: CALENDAR_EVENTS as never,
                now: '2026-12-09T08:00:00Z',
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                eventLines: 2,
            }),
        );
        expect(one(root, '[data-slot="calendar-view"]').getAttribute('data-lines')).toBe('2');
        const days = root.querySelectorAll('[data-slot="calendar-view-day"]');
        expect(days.length).toBeGreaterThanOrEqual(28);
        for (const day of days) expect(declared(day).size).toBe(0);
        const weeks = root.querySelectorAll('[data-slot="calendar-view-week"]');
        expect(weeks.length).toBeGreaterThanOrEqual(4);
        for (const week of weeks)
            expect(declared(week)).toEqual(new Set(['grid-template-rows', '--brix-calendar-lane']));
        const rows = root.querySelectorAll(
            '[data-slot="calendar-view-event"][data-kind="timed"][data-lines="2"]',
        );
        expect(rows.length).toBeGreaterThanOrEqual(2);
        for (const row of rows) {
            expect(declared(row)).toEqual(new Set([...EVENT_ROW, 'row-gap']));
            expect(declared(one(row, ':scope > span:last-child'))).toEqual(new Set(['font-size']));
        }
        for (const bar of root.querySelectorAll(
            '[data-slot="calendar-view-event"][data-kind="bar"]',
        ))
            expect(declared(bar)).toEqual(EVENT_BAR);
    });

    it("the calendar view's compact strip and day list", () => {
        expectCalendarCompact(
            touch(() =>
                h(CalendarView, {
                    events: CALENDAR_EVENTS as never,
                    now: '2026-12-09T08:00:00Z',
                    timeZone: 'UTC',
                    locale: 'en-GB',
                    date: '2026-12-09',
                    layout: 'compact',
                }),
            ),
        );
    });

    it("the month navigator's days, chevrons, week numbers, marks and width", () => {
        const root = touch(() =>
            h(MonthNavigator, {
                now: '2026-12-09T08:00:00Z',
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                weekNumbers: true,
                marks: [{ day: '2026-12-10' }],
                onWeekSelect: () => {},
            }),
        );
        const navigator = one(root, '[data-slot="month-navigator"]');
        expect(declared(navigator)).toEqual(new Set(['max-width']));
        expect(declared(one(root, '[data-slot="month-navigator-week-col"]'))).toEqual(
            new Set(['width']),
        );
        const days = root.querySelectorAll('[data-slot="month-navigator-day"]');
        expect(days).toHaveLength(42);
        for (const day of days) expect(declared(day)).toEqual(new Set(['min-height', 'font-size']));
        for (const nav of root.querySelectorAll('[data-slot="month-navigator-nav"]'))
            expect(declared(nav)).toEqual(new Set(['min-width', 'min-height']));
        const weeks = root.querySelectorAll('[data-slot="month-navigator-week"]');
        expect(weeks).toHaveLength(6);
        for (const week of weeks)
            expect(declared(week)).toEqual(new Set(['min-height', 'font-size']));
        expect(declared(one(root, '[data-slot="month-navigator-mark"]'))).toEqual(
            new Set(['bottom', 'width', 'height']),
        );
        expect(declared(one(root, '[data-slot="month-navigator-title"]'))).toEqual(
            new Set(['font-size']),
        );
        expect(declared(one(root, '[data-slot="month-navigator-number"]'))).toEqual(
            new Set(['top']),
        );
    });

    it("a dashboard grid's edit strip, its two handles, a control in the strip and their glyphs", () => {
        const root = touch(() =>
            h(
                DashboardGrid,
                {
                    modelValue: [{ id: 'bench', label: 'On the bench', x: 0, y: 0, w: 3, h: 2 }],
                    label: 'Workshop overview',
                    editing: true,
                },
                {
                    chrome: () =>
                        h('button', { type: 'button', 'aria-label': 'Remove' }, [h('svg')]),
                },
            ),
        );
        expectDashboardGrid(root);
    });

    it("the numeric keypad's grid, its keys, OK's word, the backspace glyph and an action", () => {
        const root = touch(() => h(NumericKeypad, { modelValue: '24' }));
        expect(declared(one(root, '[data-slot="numeric-keypad"]'))).toEqual(
            new Set(['grid-template-columns', 'gap']),
        );
        const keys = root.querySelectorAll('[data-slot="numeric-keypad-key"]');
        expect(keys).toHaveLength(12);
        for (const key of keys)
            expect(declared(key)).toEqual(
                new Set(['min-width', 'min-height', 'border-radius', 'font-size']),
            );
        expect(declared(one(root, '[data-key="backspace"] > svg'))).toEqual(
            new Set(['width', 'height']),
        );
        const action = touch(() =>
            h(NumericKeypad, { modelValue: '24' }, { action: () => h(Button, () => 'Start') }),
        );
        const start = one(action, '[data-slot="numeric-keypad-action"] > [data-slot="button"]');
        expect(declared(start)).toContain('min-height');
        expect(declared(start)).toContain('font-size');
    });

    it('a search trigger, its glyph and its keycaps', () => {
        const root = touch(() =>
            h(ResultWindowTrigger, { label: 'Search', keys: ['Ctrl', 'K'], compact: true }),
        );
        const trigger = one(root, '[data-slot="result-window-trigger"]');
        expect(declared(trigger)).toEqual(
            new Set(['--brix-result-window-square', 'min-height', 'border-radius', 'font-size']),
        );
        expect(declared(trigger.querySelector('svg')!)).toEqual(new Set(['width', 'height']));
        for (const cap of trigger.querySelectorAll('[data-slot="keycap"]'))
            expect(declared(cap)).toEqual(new Set(['display']));
        // The class strings read the property the size sets, as its size and its least size.
        for (const read of ['size', 'min-w', 'min-h'])
            expect(trigger.className).toContain(
                `data-compact:${read}-[var(--brix-result-window-square,2rem)]`,
            );
    });

    it("a timer chip's box, its dot, its controls and their glyphs, and the start button", () => {
        const noop = () => undefined;
        const BOX = [
            'height',
            'min-height',
            'gap',
            'padding-inline',
            'border-radius',
            'font-size',
            'line-height',
        ];
        const GLYPH = new Set(['width', 'height']);
        const CONTROL = new Set(['min-width', 'min-height', 'border-radius']);
        const root = touch(() =>
            h(TimerChip, {
                state: 'running',
                startedAt: 0,
                stopping: true,
                onPause: noop,
                onStop: noop,
            }),
        );
        expect(declared(one(root, '[role="timer"]'))).toEqual(
            new Set([...BOX, 'padding-inline-end']),
        );
        expect(declared(one(root, '[data-slot="timer-chip-dot"]'))).toEqual(GLYPH);
        for (const name of ['pause', 'stop']) {
            const control = one(root, `[data-slot="timer-chip-${name}"]`);
            expect(declared(control)).toEqual(CONTROL);
            expect(declared(one(control, 'svg'))).toEqual(GLYPH);
        }
        expect(one(root, '[data-slot="spinner"]').parentElement).toBe(
            one(root, '[data-slot="timer-chip-stop"]'),
        );
        const paused = touch(() => h(TimerChip, { state: 'paused', elapsed: 1000 }));
        expect(declared(one(paused, '[role="timer"]'))).toEqual(new Set(BOX));
        expect(declared(one(paused, '[role="timer"] > svg'))).toEqual(GLYPH);
        const idle = touch(() => h(TimerChip, { state: 'idle', onStart: noop }));
        const start = one(idle, '[data-slot="timer-chip-start"]');
        expect(declared(start)).toEqual(new Set(BOX));
        expect(declared(one(start, 'svg'))).toEqual(GLYPH);
    });

    it("a repeatable rows' tracks, its handle, its move pair and its remove button", () => {
        const root = touch(() =>
            h(
                RepeatableRows,
                {
                    modelValue: [{ name: 'Chain' }, { name: 'Inner tube' }],
                    columns: [
                        { key: 'name', label: 'Part' },
                        { key: 'qty', label: 'Quantity', width: '6rem' },
                    ],
                    create: () => ({ name: '' }),
                    reorder: true,
                    moveButtons: true,
                },
                {
                    row: ({ field }: { field: (key: string) => Record<string, string> }) => [
                        h(Input, field('name')),
                        h(Input, field('qty')),
                    ],
                },
            ),
        );
        const rows = one(root, '[data-slot="repeatable-rows"]');
        expect(declared(rows)).toEqual(
            new Set([
                '--brix-rows-handle',
                '--brix-rows-move',
                '--brix-rows-remove',
                '--brix-rows-number',
                '--brix-rows-cell-label',
                '--brix-rows-message',
            ]),
        );
        for (const pair of root.querySelectorAll('[data-slot="repeatable-rows-move"]'))
            expect(declared(pair)).toEqual(new Set(['min-height']));
        const buttons = root.querySelectorAll(
            '[data-slot="repeatable-rows-handle"] button, [data-slot="repeatable-rows-move"] button, [data-slot="repeatable-rows-remove"] button',
        );
        expect(buttons).toHaveLength(8);
        for (const button of buttons) {
            expect(declared(button)).toContain('min-width');
            expect(declared(button)).toContain('min-height');
            expect(declared(one(button, 'svg'))).not.toContain('width');
        }
        const head = one(root, '[data-slot="repeatable-rows-head"]');
        expect(head.style.gridTemplateColumns).toBe(
            one(root, '[data-slot="repeatable-rows-row"]').style.gridTemplateColumns,
        );
    });

    it('the rows of a crowded day\'s "+n more" panel, portalled, through a touch root', async () => {
        await onRoot(TOUCH, async () => {
            const wrapper = mount(() => calendar('month'), { attachTo: document.body });
            mounted.push(wrapper);
            one(wrapper.element, '[data-slot="calendar-view-more"]').click();
            await flushPromises();
            const panel = one(document.body, '[data-slot="popover-panel"]');
            // Drawn outside the calendar: only a rule from the document root reaches it.
            expect(wrapper.element.contains(panel)).toBe(false);
            const rows = panel.querySelectorAll('[data-slot="calendar-view-event"]');
            expect(rows.length).toBeGreaterThanOrEqual(4);
            for (const row of rows) expect(declared(row)).toEqual(EVENT_ROW);
        });
    });

    for (const density of ['compact', 'dense']) {
        it(`the calendar view beside both densities at ${density}`, async () => {
            await onRoot(
                {
                    ...TOUCH,
                    'data-brix-table-density': density,
                    'data-brix-page-density': density,
                },
                async () => {
                    for (const view of ['month', 'week', 'agenda'] as const) {
                        const page = mount(
                            {
                                render: () =>
                                    h('div', { 'data-brix-page-shape': '' }, [calendar(view)]),
                            } as Component,
                            { attachTo: document.body },
                        );
                        mounted.push(page);
                        expectCalendarView(page.element, view);
                        page.unmount();
                    }
                },
            );
        });
    }
    it("a data table's sort heads, its row kebabs and their cells", () => {
        expectTable(touch(jobTable));
    });

    it("a column head's hint: its button 48 x 48, and the gap a sortable head keeps for it", () => {
        const root = touch(() =>
            h(
                DataTable as Component,
                {
                    columns: [
                        { ...JOB_COLUMNS[0], hint: 'The tag on the bike' },
                        JOB_COLUMNS[1],
                        { ...JOB_COLUMNS[2], hint: 'The bench the bike is on' },
                    ],
                    rows: JOB_ROWS,
                    rowKey: (row: unknown) => (row as (typeof JOB_ROWS)[number]).tag,
                    sort: null,
                },
                {
                    'cell:tag': ({ row }: { row: { tag: string } }) => row.tag,
                    'cell:job': ({ row }: { row: { job: string } }) => row.job,
                    'cell:bay': ({ row }: { row: { bay: string } }) => row.bay,
                },
            ),
        );
        const hints = root.querySelectorAll('[data-slot="data-table-hint"]');
        expect(hints).toHaveLength(2);
        for (const hint of hints)
            expect(declared(hint)).toEqual(new Set(['min-width', 'min-height']));
        const gaps = root.querySelectorAll('[data-slot="data-table-hint-gap"]');
        expect(gaps).toHaveLength(1);
        expect(declared(gaps[0]!)).toEqual(new Set(['min-width']));
        for (const sort of root.querySelectorAll('[data-slot="data-table-sort"]'))
            expect(declared(sort)).toEqual(new Set(['min-height']));
    });

    it("a data table's cards: the box, the kebab, a caret, the select-all row, the sort control and the column menu", () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: true,
                media,
                addEventListener: () => undefined,
                removeEventListener: () => undefined,
            })),
        );
        try {
            const root = touch(() =>
                h(
                    DataTable,
                    {
                        columns: JOB_COLUMNS.map((c) => ({ ...c, sortable: true })),
                        rows: JOB_ROWS,
                        rowKey: (row: unknown) => (row as (typeof JOB_ROWS)[number]).tag,
                        rowActions: () => [{ label: 'Reorder', handler: () => undefined }],
                        selectedKeys: [],
                        sort: null,
                        cardsBelow: '(min-width: 0px)',
                    },
                    {
                        'cell:tag': ({ row }: { row: { tag: string } }) => row.tag,
                        'cell:job': ({ row }: { row: { job: string } }) => row.job,
                        'cell:bay': ({ row }: { row: { bay: string } }) => row.bay,
                        expanded: () => 'Parts',
                    },
                ),
            );
            const card = one(root, '[data-slot="data-table-card"]');
            expect(declared(card).size).toBe(0);
            expect(declared(one(card, '[data-slot="data-table-card-head"]'))).toEqual(
                new Set(['min-height']),
            );
            expect(declared(one(card, '[data-slot="data-table-card-select"]'))).toEqual(
                new Set(['display', 'place-items', 'min-width', 'min-height', 'margin']),
            );
            expect(declared(one(card, '[data-slot="checkbox"]'))).toEqual(
                new Set(['min-width', 'min-height', 'border-radius']),
            );
            expect(declared(one(card, '[data-slot="row-actions-trigger"]'))).toEqual(
                new Set([...KEBAB, 'margin-block', 'margin-inline-end']),
            );
            expect(declared(one(card, '[data-slot="data-table-card-caret"] > button'))).toEqual(
                new Set(['min-width', 'min-height', 'margin-block', 'margin-inline']),
            );
            expect(declared(one(root, '[data-slot="data-table-select-all"]'))).toEqual(
                new Set(['min-height']),
            );
            const sort = one(root, '[data-testid="data-table-sort-control"]');
            expect(sort.getAttribute('data-slot')).toBe('button');
            expect(declared(sort).has('min-height')).toBe(true);
            const columnsTrigger = one(root, '[data-slot="column-menu-trigger"]');
            expect(declared(columnsTrigger)).toEqual(
                new Set(['min-width', 'min-height', 'padding', 'border-radius']),
            );
            expect(declared(one(columnsTrigger, 'svg'))).toEqual(new Set(['width', 'height']));
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("a row-actions list's kebab, and the row menu, portalled, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            const wrapper = mount(
                () =>
                    h(
                        RowActions,
                        { actions: [{ label: 'Reorder', handler: () => undefined }] },
                        { default: () => 'Courier bike' },
                    ),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            const kebab = one(wrapper.element, '[data-slot="row-actions-trigger"]');
            // Outside a table the kebab takes the size and keeps its own glyph.
            expect(declared(kebab)).toEqual(KEBAB);
            expect(wrapper.element.getAttribute('data-slot')).toBe('row-actions');
            expect(declared(wrapper.element).size).toBe(0);
            kebab.click();
            await flushPromises();
            const menu = one(document.body, '[data-slot="menu-content"]');
            expect(wrapper.element.contains(menu)).toBe(false);
            expect(declared(one(menu, '[data-slot="menu-item"]'))).toEqual(
                new Set(['min-height', 'font-size']),
            );
        });
    });

    for (const density of ['compact', 'dense']) {
        it(`a data table beside both densities at ${density}`, async () => {
            await onRoot(
                {
                    ...TOUCH,
                    'data-brix-table-density': density,
                    'data-brix-page-density': density,
                },
                async () => {
                    const page = mount(
                        {
                            render: () => h('div', { 'data-brix-page-shape': '' }, [jobTable()]),
                        } as Component,
                        { attachTo: document.body },
                    );
                    mounted.push(page);
                    expectTable(page.element);
                    // Density sets the cell's padding and, dense, the kebab's type; the touch
                    // rules that win are the ones the stylesheet suite ranks above density's.
                    const cell = one(page.element, '[data-actions-cell]');
                    expect(
                        cell.matches(
                            "[data-brix-control-size='touch'] [data-slot='table-cell'][data-actions-cell]",
                        ),
                    ).toBe(true);
                    expect(
                        cell.matches(
                            `[data-brix-table-density='${density}'] [data-slot='table-cell']`,
                        ),
                    ).toBe(true);
                },
            );
        });
    }

    it("a search select's value without a clear button keeps no room for one", () => {
        const host = touch(() =>
            h(SearchSelect, {
                modelValue: 'chain',
                clearable: false,
                options: [{ value: 'chain', label: 'Chain' }],
            }),
        );
        const trigger = one(host, '[role="combobox"]');
        expect(host.querySelector('[data-slot="search-select-clear"]')).toBeNull();
        for (const span of trigger.querySelectorAll(':scope > span:not(:last-child)'))
            expect(declared(span).size).toBe(0);
    });

    for (const density of ['compact', 'dense']) {
        it(`a search select's clear button in a form field beside both densities at ${density}`, async () => {
            await onRoot(
                {
                    ...TOUCH,
                    'data-brix-table-density': density,
                    'data-brix-page-density': density,
                },
                async () => {
                    const page = mount(
                        {
                            render: () =>
                                h('div', { 'data-brix-page-shape': '' }, [
                                    h('div', { 'data-slot': 'form-section' }, [
                                        h('div', { 'data-slot': 'form-field' }, [
                                            h(SearchSelect, {
                                                modelValue: 'chain',
                                                clearable: true,
                                                options: [{ value: 'chain', label: 'Chain' }],
                                            }),
                                        ]),
                                    ]),
                                ]),
                        } as Component,
                        { attachTo: document.body },
                    );
                    mounted.push(page);
                    const clear = one(page.element, '[data-slot="search-select-clear"]');
                    // Density's field height lands on it; the twin's `height: auto` outranks it.
                    expect(
                        clear.matches(
                            `[data-brix-page-density='${density}'] [data-brix-page-shape] [data-slot='form-section'] [data-slot='form-field'] [data-slot='search-select'] > button`,
                        ),
                    ).toBe(true);
                    expectSearchClear(clear, one(page.element, '[role="combobox"]'), true);
                },
            );
        });
    }

    it("a line chart's legend, and a filter bar's Reset and its count", async () => {
        await withChartRoles(() =>
            expectLegendAndReset(touch(() => [workshopChart(), filterBar()])),
        );
    });

    it("a colour picker's mix well and its custom row, portalled, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            const wrapper = mount(colourPicker, { attachTo: document.body });
            mounted.push(wrapper);
            expectWell(await openCustomRow(wrapper.element));
        });
    });

    it("a range picker's presets, portalled, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            await openCalendar(DateRangePicker, {
                from: '2026-12-10',
                to: '2026-12-14',
                'aria-label': 'Booking',
            });
            expectPresets(document.body);
        });
    });

    for (const density of ['compact', 'dense']) {
        it(`the legend, Reset, the mix well and the presets beside both densities at ${density}`, async () => {
            await withChartRoles(() =>
                onRoot(
                    {
                        ...TOUCH,
                        'data-brix-table-density': density,
                        'data-brix-page-density': density,
                    },
                    async () => {
                        const field = (child: VNodeChild) =>
                            h('div', { 'data-slot': 'form-section' }, [
                                h('div', { 'data-slot': 'form-field' }, [child]),
                            ]);
                        const page = mount(
                            {
                                render: () =>
                                    h('div', { 'data-brix-page-shape': '' }, [
                                        workshopChart(),
                                        filterBar(),
                                        // The picker draws its own form field, given a label.
                                        h(
                                            'div',
                                            {
                                                'data-slot': 'form-section',
                                                'data-testid': 'colour',
                                            },
                                            [colourPicker()],
                                        ),
                                        field(
                                            h(DateRangePicker, {
                                                from: '2026-12-10',
                                                to: '2026-12-14',
                                                'aria-label': 'Booking',
                                            }),
                                        ),
                                    ]),
                            } as Component,
                            { attachTo: document.body },
                        );
                        mounted.push(page);
                        expectLegendAndReset(page.element);
                        const picker = one(page.element, '[data-testid="colour"]');
                        expectWell(await openCustomRow(picker));
                        one(page.element, '[data-testid="date-field-open"]').click();
                        await flushPromises();
                        expectPresets(document.body);
                    },
                ),
            );
        });
    }

    const hinted = () =>
        h(SearchSelect, {
            modelValue: 'chain',
            hintInTrigger: true,
            options: [{ value: 'chain', label: 'Chain', hint: '12 in stock' }],
        });
    const gone = () =>
        h(SearchSelect, {
            modelValue: 'tube',
            selectedLabel: 'Inner tube',
            selectedUnavailable: true,
            options: [{ value: 'chain', label: 'Chain' }],
        });

    it("a search select's trailing hint, clear of its clear button", () => {
        expectTrailRoom(touch(hinted), 'search-select-trigger-hint');
    });

    it("a search select's unavailable tag, clear of its clear button", () => {
        expectTrailRoom(touch(gone), 'search-select-unavailable');
    });

    for (const density of ['compact', 'dense']) {
        it(`a search select's trail beside both densities at ${density}`, async () => {
            await onRoot(
                {
                    ...TOUCH,
                    'data-brix-table-density': density,
                    'data-brix-page-density': density,
                },
                async () => {
                    const page = mount(
                        {
                            render: () =>
                                h('div', { 'data-brix-page-shape': '' }, [
                                    h('div', { 'data-slot': 'form-section' }, [
                                        h(
                                            'div',
                                            { 'data-slot': 'form-field', 'data-testid': 'hint' },
                                            [hinted()],
                                        ),
                                        h(
                                            'div',
                                            { 'data-slot': 'form-field', 'data-testid': 'gone' },
                                            [gone()],
                                        ),
                                    ]),
                                ]),
                        } as Component,
                        { attachTo: document.body },
                    );
                    mounted.push(page);
                    expectTrailRoom(
                        one(page.element, '[data-testid="hint"]'),
                        'search-select-trigger-hint',
                    );
                    expectTrailRoom(
                        one(page.element, '[data-testid="gone"]'),
                        'search-select-unavailable',
                    );
                },
            );
        });
    }
});

describe('the touch size reaches the notification list', () => {
    it("its bell, and its panel's parts, portalled, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            const wrapper = mount(NotificationList, {
                props: {
                    items: NOTIFICATIONS,
                    filters: NOTIFICATION_FILTERS,
                    activeFilter: 'all',
                    error: true,
                    onRetry: () => undefined,
                    unreadable: true,
                    dismissible: true,
                    expanded: ['n1'],
                    afterLabel: 'Other workshops',
                    marker: 'new messages from the workshop',
                },
                slots: {
                    row: ({ item }: { item: { title: string } }) => h('span', item.title),
                    details: () => h('a', { href: '#parts' }, 'Job #1042'),
                    after: () => h('a', { href: '#harbour' }, 'Harbour Road workshop'),
                    'head-action': () =>
                        h(
                            'a',
                            { href: '#settings', 'data-testid': 'notification-head-link' },
                            'Settings',
                        ),
                } as never,
                attachTo: document.body,
            });
            mounted.push(wrapper);
            const trigger = one(document.body, '[data-slot="notification-list-trigger"]');
            trigger.click();
            await flushPromises();
            const panel = one(document.body, '[data-slot="popover-panel"]');
            expect(trigger.contains(panel)).toBe(false);
            expectNotificationList(trigger, panel);
        });
    });
});

/**
 * The task list's parts and the exact rules each takes: the root's type, a row's padding, the
 * name, the readout, the bar's second line and the error, a row action and its glyph, the head's
 * actions and a group's Show all. The head, a row's bar and the group heading take none.
 */
function expectTaskList(root: Element): void {
    const list = one(root, '[data-slot="task-list"]');
    expect(declared(list)).toEqual(new Set(['font-size']));
    expect(declared(one(list, '[data-slot="task-list-head"]')).size).toBe(0);
    const heads = list.querySelectorAll('[data-slot="task-list-head-action"]');
    expect(heads).toHaveLength(2);
    for (const head of heads)
        expect(declared(head)).toEqual(
            new Set(['display', 'align-items', 'min-height', 'padding-inline', 'font-size']),
        );
    expect(declared(one(list, '[data-slot="task-list-group-heading"]')).size).toBe(0);
    expect(declared(one(list, '[data-slot="task-list-group-more"]'))).toEqual(
        new Set(['display', 'align-items', 'min-height', 'padding-inline', 'font-size']),
    );
    for (const item of list.querySelectorAll('[data-slot="task-list-item"]'))
        expect(declared(item)).toEqual(new Set(['padding-block']));
    expect(declared(one(list, '[data-slot="task-list-name"]'))).toEqual(new Set(['font-size']));
    for (const read of ['task-list-readout', 'progress-bar-detail', 'task-list-error'])
        expect(declared(one(list, `[data-slot="${read}"]`)), read).toEqual(new Set(['font-size']));
    expect(declared(one(list, '[data-slot="progress-bar"]')).size).toBe(0);
    const actions = list.querySelectorAll('[data-slot="task-list-action"]');
    expect(actions.length).toBeGreaterThan(0);
    for (const action of actions) {
        expect(declared(action)).toEqual(new Set(['min-width', 'min-height', 'border-radius']));
        expect(declared(one(action, ':scope > svg'))).toEqual(new Set(['width', 'height']));
    }
}

/** The tray's trigger takes the touch rules; its glyph, summary, bar and badge take none. */
function expectTaskTrayTrigger(root: Element): void {
    const trigger = one(root, '[data-slot="task-tray-trigger"]');
    expect(declared(trigger)).toEqual(
        new Set(['min-height', 'padding-inline', 'font-size', 'border-radius']),
    );
    for (const part of ['task-tray-summary', 'task-tray-bar', 'task-tray-failed'])
        expect(declared(one(trigger, `[data-slot="${part}"]`)).size, part).toBe(0);
}

const TASKS = [
    {
        id: 'photos',
        name: 'Uploading photos for job 1042',
        state: 'running' as const,
        value: 9.6,
        max: 31,
        readout: '9.6 MB of 31 MB',
        detail: 'rear-hub-close-up.jpg',
        pausable: true,
    },
    {
        id: 'invoices',
        name: 'Exporting the March invoices',
        state: 'failed' as const,
        error: 'The archive refused the file.',
    },
    ...Array.from({ length: 6 }, (_, at) => ({
        id: `backup${at}`,
        name: `Backing up archive ${at}`,
        state: 'done' as const,
        value: 100,
    })),
];

describe('the touch size reaches the task list', () => {
    it('its rows, actions, head actions and Show all', () => {
        const noop = () => undefined;
        expectTaskList(
            touch(() =>
                h(TaskList, {
                    items: TASKS,
                    grouped: true,
                    onCancel: noop,
                    onPause: noop,
                    onRetry: noop,
                    onOpen: noop,
                    onRemove: noop,
                    onCancelAll: noop,
                    onClearFinished: noop,
                }),
            ),
        );
    });
    it("the tray's trigger, and none of its parts", () => {
        const root = touch(() => h(TaskTray, { items: TASKS }));
        expectTaskTrayTrigger(root);
    });
});

describe('the touch size reaches the rich editor', () => {
    it("the Field menu's trigger and its rows, portalled, through a touch root", async () => {
        await onRoot(TOUCH, async () => {
            // A stand-in for the running editor: closing the menu hands it the focus, and nothing else.
            const editor = { isDestroyed: false, commands: { focus: () => true } } as unknown;
            const wrapper = mount(
                () =>
                    h(RichEditorFieldMenu, {
                        editor: editor as never,
                        inCode: false,
                        fields: [{ token: 'bike', label: 'Bike', group: 'Job' }],
                        toolClass: '',
                    }),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            const button = one(
                wrapper.element.parentElement!,
                '[data-testid="rich-editor-fields"]',
            );
            expect(button.getAttribute('data-slot')).toBe('button');
            expect(declared(button)).toEqual(
                new Set(['min-height', 'gap', 'padding-inline', 'border-radius', 'font-size']),
            );
            button.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
            );
            await flushPromises();
            const menu = one(document.body, '[data-testid="rich-editor-fields-menu"]');
            expect(declared(one(menu, '[data-slot="menu-item"]'))).toEqual(
                new Set(['min-height', 'font-size']),
            );
        });
    });
});

describe('the touch size reaches the selection bar', () => {
    it("its place, its count and its buttons, which are the button's own size", () => {
        const root = touch(() =>
            h(
                SelectionBar,
                { count: 3, actions: [{ label: 'Print', handler: () => {} }] },
                { default: () => h('input') },
            ),
        );
        expect(declared(one(root, '[data-slot="selection-bar-toolbar"]'))).toEqual(
            new Set(['min-height']),
        );
        expect(declared(one(root, '[data-slot="selection-bar-selection-count"]'))).toEqual(
            new Set(['font-size']),
        );
        for (const button of root.querySelectorAll('[role="group"] button')) {
            expect(button.getAttribute('data-slot')).toBe('button');
        }
    });
});

describe('the touch size reaches the tile grid', () => {
    it("a tile's plate, its menu button and its two lines", () => {
        const root = touch(() =>
            h(
                TileGrid as Component,
                {
                    rows: [{ id: 1, name: 'Bell' }],
                    rowKey: (row: { id: number }) => row.id,
                    rowLabel: (row: { name: string }) => row.name,
                    selectedKeys: [],
                    rowActions: () => [{ label: 'Print', handler: () => {} }],
                },
                { secondary: () => '1 MB' },
            ),
        );
        expect(declared(one(root, '[data-slot="tile-grid-plate"]'))).toEqual(
            new Set([
                'inset-inline-start',
                'top',
                'min-width',
                'min-height',
                'padding',
                'border-radius',
                'background-clip',
            ]),
        );
        expect(declared(one(root, '[data-slot="tile-grid-menu"]'))).toEqual(
            new Set(['min-width', 'min-height', 'margin-block', 'margin-inline-end', 'font-size']),
        );
        for (const line of ['title', 'secondary']) {
            expect(declared(one(root, `[data-slot="tile-grid-${line}"]`))).toEqual(
                new Set(['font-size']),
            );
        }
        expect(declared(one(root, '[data-slot="checkbox"]')).size).toBeGreaterThan(0);
    });
});

describe('the touch size reaches the panel stack', () => {
    const panels = [
        { id: 'ida', title: 'Note to Ida' },
        { id: 'otto', title: 'Note to Otto' },
    ];
    it('its header, its bars and the lengths it folds by', async () => {
        touch(() =>
            h(
                PanelStack,
                { panels, minimised: ['ida'], portalTarget: null },
                { panel: () => h('input') },
            ),
        );
        await flushPromises();
        const at = (part: string) => one(document.body, `[data-slot="panel-stack${part}"]`);
        expect(declared(at(''))).toEqual(
            new Set(['--brix-panel-stack-bar-min', '--brix-panel-stack-more']),
        );
        expect(declared(at('-head'))).toEqual(new Set(['padding-block']));
        expect(declared(at('-title'))).toEqual(new Set(['font-size']));
        expect(declared(at('-bar'))).toEqual(new Set(['height', 'width']));
        expect(declared(at('-bar-name'))).toEqual(new Set(['min-height', 'font-size']));
        for (const button of at('-head').querySelectorAll('button')) {
            expect(button.getAttribute('data-slot')).toBe('button');
        }
    });
});
