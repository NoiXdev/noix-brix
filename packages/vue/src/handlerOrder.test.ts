/**
 * The Vue package's one rule for handler order: where a consumer's listener and a part's own (or
 * the engine's) sit on the SAME element, the consumer's runs first. This suite pins it where it
 * already holds, names the parts that are exceptions, and fails when a family under
 * `src/components/` is in none of the lists, so a new family cannot break the rule unnoticed.
 *
 * How the order is read. A row dispatches a real DOM event and the consumer's handler asks, at the
 * moment it runs, whether the part's own effect has already happened (a synchronous, observable
 * one: an emitted model, `defaultPrevented` set by the part, a spied call). It must not have, and
 * it must have by the end. A part with no such effect is not given a row. A veto is read after the
 * render settles: the consumer calls `preventDefault()` and the own action either stops (`engine`,
 * where the engine reads `defaultPrevented`) or goes on (`none`, a part brix draws).
 *
 * jsdom has no real focus and no PointerEvent: the rows use the events the parts' own suites use,
 * and the sub trigger's effect (it focuses itself before it opens) reads `document.activeElement`.
 * Every measurement waits on a real timer after the mount, because Vue drops a synthetic event
 * dispatched in the render's own tick.
 */
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { provideLinkDoor } from './linkDoor';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, ref, type Component, type VNode } from 'vue';
import Checkbox from './components/checkbox/Checkbox.vue';
import CheckboxField from './components/checkbox/CheckboxField.vue';
import Switch from './components/switch/Switch.vue';
import SwitchField from './components/switch/SwitchField.vue';
import PinField from './components/pin-field/PinField.vue';
import NumericKeypad from './components/numeric-keypad/NumericKeypad.vue';
import LocationField from './components/location-field/LocationField.vue';
import { loadMap } from './components/location-map/loadMap';
import LocationMap from './components/location-map/LocationMap.vue';
import PointMap from './components/point-map/PointMap.vue';
import DurationField from './components/duration-field/DurationField.vue';
import CronField from './components/cron-field/CronField.vue';
import RecurrenceField from './components/recurrence-field/RecurrenceField.vue';
import MoneyField from './components/money-field/MoneyField.vue';
import IpField from './components/ip-field/IpField.vue';
import WebAddressField from './components/web-address-field/WebAddressField.vue';
import Label from './components/label/Label.vue';
import Rating from './components/rating/Rating.vue';
import Slider from './components/slider/Slider.vue';
import ChangeDiff from './components/change-diff/ChangeDiff.vue';
import LogViewer from './components/log-viewer/LogViewer.vue';
import DiffView from './components/diff-view/DiffView.vue';
import Timeline from './components/timeline/Timeline.vue';
import RadioGroup from './components/radio-group/RadioGroup.vue';
import Radio from './components/radio-group/Radio.vue';
import ChoiceCards from './components/radio-group/ChoiceCards.vue';
import SortableList from './components/sortable-list/SortableList.vue';
import Board from './components/board/Board.vue';
import DashboardGrid from './components/dashboard-grid/DashboardGrid.vue';
import KeyValueRows from './components/repeatable-rows/KeyValueRows.vue';
import Chip from './components/chip/Chip.vue';
import DescriptionList from './components/description-list/DescriptionList.vue';
import JsonViewer from './components/json-viewer/JsonViewer.vue';
import CopyButton from './components/copy/CopyButton.vue';
import CopyField from './components/copy/CopyField.vue';
import CodeSnippet from './components/copy/CodeSnippet.vue';
import DataTable from './components/data-table/DataTable.vue';
import RowActions from './components/row-actions/RowActions.vue';
import ContextMenu from './components/context-menu/ContextMenu.vue';
import AppearancePicker from './components/appearance-picker/AppearancePicker.vue';
import Select from './components/select/Select.vue';
import SelectContent from './components/select/SelectContent.vue';
import SelectField from './components/select/SelectField.vue';
import SelectItem from './components/select/SelectItem.vue';
import SelectTrigger from './components/select/SelectTrigger.vue';
import SelectValue from './components/select/SelectValue.vue';
import MenuContent from './components/menu/MenuContent.vue';
import MenuCheckboxItem from './components/menu/MenuCheckboxItem.vue';
import MenuItem from './components/menu/MenuItem.vue';
import MenuRadioGroup from './components/menu/MenuRadioGroup.vue';
import MenuRadioItem from './components/menu/MenuRadioItem.vue';
import MenuRoot from './components/menu/MenuRoot.vue';
import MenuSub from './components/menu/MenuSub.vue';
import MenuSubContent from './components/menu/MenuSubContent.vue';
import MenuSubTrigger from './components/menu/MenuSubTrigger.vue';
import MenuTrigger from './components/menu/MenuTrigger.vue';
import MorphSelect from './components/morph-select/MorphSelect.vue';
import Combobox from './components/combobox/Combobox.vue';
import SearchSelect from './components/search-select/SearchSelect.vue';
import MultiSelect from './components/multi-select/MultiSelect.vue';
import TagInput from './components/tag-input/TagInput.vue';
import RecipientField from './components/recipient-field/RecipientField.vue';
import TreeNav from './components/tree-nav/TreeNav.vue';
import SortableTree from './components/sortable-tree/SortableTree.vue';
import RuleBuilder from './components/rule-builder/RuleBuilder.vue';
import WorkflowBuilder from './components/workflow-builder/WorkflowBuilder.vue';
import TreeDiagram from './components/tree-diagram/TreeDiagram.vue';
import NetworkGraph from './components/network-graph/NetworkGraph.vue';
import TimeZoneSelect from './components/time-zone-select/TimeZoneSelect.vue';
import TimePicker from './components/time-picker/TimePicker.vue';
import DatePicker from './components/date-picker/DatePicker.vue';
import DateRangePicker from './components/date-range-picker/DateRangePicker.vue';
import DateTimePicker from './components/date-time-picker/DateTimePicker.vue';
import FileUpload from './components/file-upload/FileUpload.vue';
import Input from './components/input/Input.vue';
import QrCode from './components/qr-code/QrCode.vue';
import SearchField from './components/search-field/SearchField.vue';
import FilterBar from './components/filter-bar/FilterBar.vue';
import Textarea from './components/textarea/Textarea.vue';
import LimitedTextarea from './components/textarea/LimitedTextarea.vue';
import AddressField from './components/address-field/AddressField.vue';
import Callout from './components/callout/Callout.vue';
import Disclosure from './components/disclosure/Disclosure.vue';
import EmptyState from './components/empty-state/EmptyState.vue';
import Pagination from './components/pagination/Pagination.vue';
import Dropdown from './components/dropdown/Dropdown.vue';
import UserMenu from './components/user-menu/UserMenu.vue';
import PopoverPanel from './components/popover-panel/PopoverPanel.vue';
import RelativeTime from './components/relative-time/RelativeTime.vue';
import StatusDot from './components/status-dot/StatusDot.vue';
import PresenceChip from './components/presence/PresenceChip.vue';
import Prose from './components/prose/Prose.vue';
import ProseTable from './components/prose/ProseTable.vue';
import Tooltip from './components/tooltip/Tooltip.vue';
import Breadcrumbs from './components/breadcrumbs/Breadcrumbs.vue';
import Stepper from './components/stepper/Stepper.vue';
import TimerChip from './components/timer-chip/TimerChip.vue';
import StatTile from './components/stat-tile/StatTile.vue';
import Sparkline from './components/sparkline/Sparkline.vue';
import Spinner from './components/spinner/Spinner.vue';
import SegmentedBar from './components/segmented-bar/SegmentedBar.vue';
import PieChart from './components/pie-chart/PieChart.vue';
import SunburstChart from './components/treemap-chart/SunburstChart.vue';
import TreemapChart from './components/treemap-chart/TreemapChart.vue';
import RadarChart from './components/radar-chart/RadarChart.vue';
import SankeyChart from './components/sankey-chart/SankeyChart.vue';
import CalendarHeatmap from './components/heatmap/CalendarHeatmap.vue';
import MatrixHeatmap from './components/heatmap/MatrixHeatmap.vue';
import BoxPlot from './components/distribution-chart/BoxPlot.vue';
import Histogram from './components/distribution-chart/Histogram.vue';
import FunnelChart from './components/funnel-chart/FunnelChart.vue';
import WaterfallChart from './components/waterfall-chart/WaterfallChart.vue';
import TimelineRows from './components/timeline-rows/TimelineRows.vue';
import GanttChart from './components/gantt-chart/GanttChart.vue';
import Meter from './components/meter/Meter.vue';
import MeterList from './components/meter/MeterList.vue';
import ProgressBar from './components/progress-bar/ProgressBar.vue';
import DropArea from './components/drop-area/DropArea.vue';
import TaskList from './components/task-list/TaskList.vue';
import TaskTray from './components/task-list/TaskTray.vue';
import MessageList from './components/message-list/MessageList.vue';
import MessageListHead from './components/message-list/MessageListHead.vue';
import ChatMessage from './components/chat/ChatMessage.vue';
import ChatStream from './components/chat/ChatStream.vue';
import ConversationList from './components/chat/ConversationList.vue';
import MessageBody from './components/message-reader/MessageBody.vue';
import MessageHeader from './components/message-reader/MessageHeader.vue';
import SaveBar from './components/save-bar/SaveBar.vue';
import SettingsCard from './components/settings/SettingsCard.vue';
import SettingsRow from './components/settings/SettingsRow.vue';
import SettingsFigure from './components/settings/SettingsFigure.vue';
import SettingsList from './components/settings/SettingsList.vue';
import SettingsListItem from './components/settings/SettingsListItem.vue';
import SettingsBlock from './components/settings/SettingsBlock.vue';
import PageHeader from './components/page-header/PageHeader.vue';
import PanelStack from './components/panel-stack/PanelStack.vue';
import DetailLayout from './components/detail-layout/DetailLayout.vue';
import SectionNav from './components/section-nav/SectionNav.vue';
import SelectionBar from './components/selection-bar/SelectionBar.vue';
import TileGrid from './components/tile-grid/TileGrid.vue';
import CalendarView from './components/calendar-view/CalendarView.vue';
import AvailabilityGrid from './components/availability-grid/AvailabilityGrid.vue';
import MonthNavigator from './components/month-navigator/MonthNavigator.vue';
import ColourPicker from './components/colour-picker/ColourPicker.vue';
import IconPicker from './components/icon-picker/IconPicker.vue';
import NotificationList from './components/notification-list/NotificationList.vue';
import FilterCheckMenu from './components/filter-check-menu/FilterCheckMenu.vue';
import CommentComposer from './components/comments/CommentComposer.vue';
import ImageUpload from './components/image-upload/ImageUpload.vue';
import RichEditor from './components/rich-editor/RichEditor.vue';
import CodeEditor from './components/code-editor/CodeEditor.vue';
import BarChart from './components/chart/BarChart.vue';
import LineChart from './components/chart/LineChart.vue';
import ScatterChart from './components/chart/ScatterChart.vue';
import ComboChart from './components/chart/ComboChart.vue';
import StackedBarChart from './components/chart/StackedBarChart.vue';
import ToastHost from './components/toast/ToastHost.vue';
import Dialog from './components/dialog/Dialog.vue';
import DialogSurface from './components/dialog/DialogSurface.vue';
import ConfirmDialog from './components/confirm-dialog/ConfirmDialog.vue';
import ResultWindow from './components/result-window/ResultWindow.vue';
import ResultWindowTrigger from './components/result-window/ResultWindowTrigger.vue';
import AutoFillDialog from './components/autofill/AutoFillDialog.vue';
import { ImageCropDialog } from './components/image-crop-dialog';
import { toast } from '@noix-dev/brix-core';
import Badge from './components/badge/Badge.vue';
import BlockingScreen from './components/blocking-screen/BlockingScreen.vue';
import BuildStamp from './components/build-stamp/BuildStamp.vue';
import Button from './components/button/Button.vue';
import Card from './components/card/Card.vue';
import CardTitle from './components/card/CardTitle.vue';
import Box from './components/containers/Box.vue';
import Section from './components/containers/Section.vue';
import FilePreview from './components/file-preview/FilePreview.vue';
import FormField from './components/form-field/FormField.vue';
import FrameCentred from './components/frames/FrameCentred.vue';
import FrameInspector from './components/frames/FrameInspector.vue';
import FrameListDetail from './components/frames/FrameListDetail.vue';
import FrameSidebar from './components/frames/FrameSidebar.vue';
import FrameSplit from './components/frames/FrameSplit.vue';
import StarIcon from './components/icon/StarIcon.vue';
import Keycap from './components/keycap/Keycap.vue';
import RecordAvatar from './components/record-avatar/RecordAvatar.vue';
import IdleTimer from './components/session/IdleTimer.vue';
import SessionDialogs from './components/session/SessionDialogs.vue';
import Table from './components/table/Table.vue';
import NavItem from './components/nav/NavItem.vue';
import NavSidebar from './components/nav/NavSidebar.vue';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// A real chart cannot paint in jsdom: the canvas is stood in for, as the chart's own suite does.
vi.mock('vue-chartjs', () => ({
    Bar: { name: 'BarStub', props: ['data', 'options'], template: '<canvas />' },
    Line: { name: 'LineStub', props: ['data', 'options', 'plugins'], template: '<canvas />' },
    Scatter: {
        name: 'ScatterStub',
        props: ['data', 'options', 'plugins'],
        template: '<canvas />',
    },
}));

beforeAll(() => {
    // The chart reads these roles from the document; the code editor measures text with ranges.
    const roles = {
        '--card': '#ffffff',
        '--primary': '#336699',
        '--border': '#dddddd',
        '--muted-foreground': '#666666',
        '--series-1': '#010101',
        '--ring': '#0000aa',
    };
    for (const [name, value] of Object.entries(roles))
        document.documentElement.style.setProperty(name, value);
    const range = Range.prototype as unknown as Record<string, unknown>;
    // The tooltip's positioning layer asks for both observers, which jsdom lacks.
    class Observer {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    }
    const scope = globalThis as unknown as Record<string, unknown>;
    scope.ResizeObserver ??= Observer;
    scope.IntersectionObserver ??= Observer;
    // A changed value is cut to two lines only where a layout engine says so: say it for the
    // change diff's values and for nothing else, so its toggle is on the page.
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
        configurable: true,
        get(this: HTMLElement) {
            return this.dataset.slot === 'change-diff-values' ? 80 : 0;
        },
    });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
        configurable: true,
        get(this: HTMLElement) {
            return this.dataset.slot === 'change-diff-values' ? 40 : 0;
        },
    });
    range.getClientRects ??= () => [];
    range.getBoundingClientRect ??= () => new DOMRect();
});

const here = dirname(fileURLToPath(import.meta.url));

const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** How many times a row's stand-in clipboard has been written to. */
let copyWrites = 0;

/** What the parts under test report, reset for every row. */
const seen = { emitted: [] as string[] };

const options = [
    { id: 1, label: 'Alpha' },
    { id: 2, label: 'Beta' },
];

type Row = {
    family: string;
    part: string;
    mount: () => VNode;
    target: (root: Element) => Element;
    event: string;
    init?: FireInit;
    /**
     * `guard`: a part brix draws that stands down on a veto (`Label`'s double-click guard, a link
     * door's `navigate`, the data table's and the breadcrumbs' drop targets, the search select's
     * type-ahead on its trigger, the tile grid's presses, keys and drop targets, and the panel
     * stack's Escape).
     */
    veto?: 'engine' | 'none' | 'guard';
    /** Brings the part to the state the event needs (an open list); runs after the mount. */
    prepare?: (root: Element) => Promise<void> | void;
    /** Reads, synchronously, whether the part's own handler has already acted. */
    effect: (event: Event) => boolean;
    /** Reads, after the render has settled, whether the part's own action took place. */
    applied?: (root: Element) => boolean;
};

const probe = {
    calls: 0,
    atConsumer: undefined as unknown,
    prevent: false,
    effect: undefined as Row['effect'] | undefined,
};

function consumer(event: Event): void {
    probe.calls += 1;
    probe.atConsumer = probe.effect?.(event);
    if (probe.prevent) event.preventDefault();
}

const on = (event: string): Record<string, unknown> => ({
    [`on${event[0]!.toUpperCase()}${event.slice(1)}`]: consumer,
});
const onAll = (events: string[]): Record<string, unknown> => Object.assign({}, ...events.map(on));

/**
 * What a row's event is made with: a keyboard or mouse event's fields, and for a drag the
 * `dataTransfer` jsdom cannot construct, defined on the event as it is made.
 */
type FireInit = KeyboardEventInit & MouseEventInit & { dataTransfer?: unknown };

function fire(target: Element, event: string, init: FireInit = {}): Event {
    const { dataTransfer, ...fields } = init;
    const base = { bubbles: true, cancelable: true, ...fields };
    let made: Event;
    if (event.startsWith('key')) made = new KeyboardEvent(event, base);
    else if (event === 'blur' || event === 'focus')
        made = new FocusEvent(event, { ...base, bubbles: false });
    else if (event === 'input') made = new InputEvent(event, base);
    else if (event.startsWith('pointer') || event === 'click' || event.startsWith('mouse'))
        made = new MouseEvent(event, base);
    else made = new Event(event, base);
    if (dataTransfer !== undefined)
        Object.defineProperty(made, 'dataTransfer', { value: dataTransfer });
    target.dispatchEvent(made);
    return made;
}

const mounted: VueWrapper[] = [];
/** The wrapper of the row being measured, for an effect that reads a part's own state. */
let current: VueWrapper | undefined;
const clickSpy = vi
    .spyOn(HTMLInputElement.prototype, 'click')
    .mockImplementation(() => void (inputClicks += 1));
afterAll(() => clickSpy.mockRestore());
/** Counts the calls to `preventDefault`, for the part whose own action is one. */
let preventSpy: ReturnType<typeof vi.spyOn> | undefined;
const watchPrevent = () => {
    preventSpy?.mockRestore();
    preventSpy = vi.spyOn(Event.prototype, 'preventDefault');
};
/**
 * A menu row's own `pointerdown` only marks, in a ref of the engine's, that the press began on the
 * row; nothing reads it until the release. The mark is seen as it is written: the setter all refs
 * share is wrapped for the row, and a write of `true` from the engine's row module is the effect.
 * If the engine moves that code, the effect is never seen and the row fails, it does not pass.
 */
let pressMarked = false;
const refValue = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ref(false)), 'value')!;
/** Wraps the setter all refs share, and calls `seen` for a write of `true` from `module`. */
const watchRefWrite = (module: RegExp, seen: () => void) => {
    Object.defineProperty(Object.getPrototypeOf(ref(false)), 'value', {
        ...refValue,
        set(this: object, value: unknown) {
            if (value === true && module.test(new Error().stack ?? '')) seen();
            refValue.set!.call(this, value);
        },
    });
};
const watchPress = () => {
    pressMarked = false;
    watchRefWrite(/Menu[\\/]MenuItem\.js/, () => (pressMarked = true));
};
/**
 * A menu trigger's own click asks the menu root to open, which writes `true` into the root's open
 * state at once; the menu reports it a tick later. The write is the effect, seen as it happens,
 * in the same way and with the same failure mode as the row's press mark above.
 */
let openAsked = false;
const watchOpenAsked = () => {
    openAsked = false;
    watchRefWrite(/DropdownMenu[\\/]DropdownMenuRoot\.js/, () => (openAsked = true));
};

/**
 * A menu trigger's own `pointerdown` starts tracking the press: it listens on the document, in the
 * capture phase, for the press to end. That registration is the effect, read as it happens.
 */
let pressTracked = false;
let trackSpy: ReturnType<typeof vi.spyOn> | undefined;
const watchTrackedPress = () => {
    pressTracked = false;
    const original = Document.prototype.addEventListener;
    trackSpy = vi.spyOn(document, 'addEventListener').mockImplementation(function (
        this: Document,
        ...args: Parameters<typeof original>
    ) {
        if (args[0] === 'pointercancel' && args[2] === true) pressTracked = true;
        return original.apply(this, args);
    });
};
afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
    trackSpy?.mockRestore();
    trackSpy = undefined;
    Object.defineProperty(Object.getPrototypeOf(ref(false)), 'value', refValue);
    preventSpy?.mockRestore();
    preventSpy = undefined;
    toast.clear();
    mounted.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = '';
});

async function run(row: Row, prevent: boolean) {
    seen.emitted = [];
    inputClicks = 0;
    probe.calls = 0;
    probe.atConsumer = undefined;
    probe.prevent = prevent;
    probe.effect = row.effect;
    const wrapper = mount(defineComponent({ render: () => row.mount() }), {
        attachTo: document.body,
    });
    mounted.push(wrapper);
    current = wrapper;
    await flushPromises();
    await wait();
    await row.prepare?.(document.body);
    await wait();
    probe.calls = 0;
    seen.emitted = [];
    const target = row.target(document.body);
    const made = fire(target, row.event, row.init);
    const after = row.effect(made);
    await flushPromises();
    await wait();
    const settled = row.effect(made);
    const applied = row.applied?.(document.body);
    wrapper.unmount();
    mounted.pop();
    document.body.innerHTML = '';
    return { atConsumer: probe.atConsumer, after, settled, applied, calls: probe.calls };
}

const $ = (root: Element, selector: string): Element => {
    const found = root.querySelector(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
};
const typeInto = (root: Element, text: string): Element => {
    const input = $(root, 'input') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    return input;
};
const note = (what: string) => () => void seen.emitted.push(what);
const emittedAny = () => seen.emitted.length > 0;
/**
 * The text fields write the typed text into an inner ref and let a watcher emit it a tick later,
 * so the emit cannot be the effect read on the event itself: the ref can. (In a browser a real
 * event runs a microtask checkpoint between its listeners, so the emit lands between them too.)
 */
const fieldWritten = (field: Component) => () => {
    const inner = current!.findComponent(field).vm as unknown as {
        $: { setupState: { modelValue: unknown } };
    };
    return inner.$.setupState.modelValue !== '';
};
const typedInto = (selector: string, text: string) => (root: Element) => {
    const field = $(root, selector) as HTMLInputElement | HTMLTextAreaElement;
    field.value = text;
    return field;
};
const compose = (selector: string) => (root: Element) =>
    void $(root, selector).dispatchEvent(new Event('compositionstart', { bubbles: true }));
let chosen = false;
let inputClicks = 0;

const selectOf = (
    trigger: Record<string, unknown>,
    item: Record<string, unknown> = {},
    open = false,
) =>
    h(Select, { defaultOpen: open, 'onUpdate:modelValue': note('model') }, () => [
        h(SelectTrigger, trigger, () => h(SelectValue, { placeholder: 'Pick' })),
        h(SelectContent, null, () => h(SelectItem, { value: 'low', ...item }, () => 'Low')),
    ]);

const menuOf = (trigger: Record<string, unknown>, content: () => VNode[] = () => []) =>
    h(MenuRoot, { modal: false, 'onUpdate:open': note('open') }, () => [
        h(MenuTrigger, trigger, () => 'Open'),
        h(MenuContent, null, content),
    ]);

const menuRow = (part: Component, props: Record<string, unknown>) =>
    h(MenuRoot, { modal: false, defaultOpen: true }, () => [
        h(MenuTrigger, null, () => 'Open'),
        h(MenuContent, null, () =>
            part === MenuRadioItem
                ? h(MenuRadioGroup, { modelValue: 'other' }, () =>
                      h(part, { value: 'this', ...props }, () => 'Row'),
                  )
                : h(part, props, () => 'Row'),
        ),
    ]);

/**
 * The three menu rows, on the three events their engine part handles on the row itself. A row is
 * chosen synchronously by its own click handler (it emits `select`), and Enter chooses it by
 * clicking it. No veto: the engine reads no `defaultPrevented` there, so the row is still chosen
 * after a consumer's `preventDefault()`, where the React rows are not.
 */
const MENU_ROWS: Row[] = (
    [
        ['a menu item', MenuItem, 'menu-item'],
        ['a checkbox item', MenuCheckboxItem, 'menu-checkbox-item'],
        ['a radio item', MenuRadioItem, 'menu-radio-item'],
    ] as const
).flatMap(([part, component, slot]): Row[] => {
    const common = {
        family: 'menu',
        part,
        target: (root: Element) => $(root, `[data-slot="${slot}"]`),
        veto: 'none' as const,
    };
    const chosen = () => seen.emitted.includes('select');
    return [
        {
            ...common,
            mount: () => menuRow(component, { onSelect: note('select'), ...on('click') }),
            event: 'click',
            effect: chosen,
            applied: chosen,
        },
        {
            ...common,
            mount: () => menuRow(component, { onSelect: note('select'), ...on('keydown') }),
            event: 'keydown',
            init: { key: 'Enter' },
            effect: chosen,
            applied: chosen,
        },
        {
            ...common,
            mount: () => menuRow(component, on('pointerdown')),
            prepare: watchPress,
            event: 'pointerdown',
            effect: () => pressMarked,
            applied: () => pressMarked,
        },
    ];
});

/**
 * The families whose trigger is the menu engine's, over a brix element: the press opens the
 * menu by the click handler (it asks to open, synchronously), Enter by the key handler (which
 * prevents the key's default as it acts), and the pointer down only starts tracking the press.
 * The engine reads `defaultPrevented` in the click and key handlers, so a consumer's
 * `preventDefault()` keeps the menu shut there; nothing reads it on the pointer down.
 */
const MENU_TRIGGERS: Row[] = (
    [
        [
            'dropdown',
            (events: Record<string, unknown>) =>
                h(Dropdown, {
                    items: [{ kind: 'separator' }],
                    label: 'Actions',
                    'onUpdate:open': note('open'),
                    ...events,
                }),
        ],
        [
            'user-menu',
            (events: Record<string, unknown>) =>
                h(UserMenu, {
                    name: 'Ada Lovelace',
                    items: [],
                    'onUpdate:open': note('open'),
                    ...events,
                }),
        ],
    ] as const
).flatMap(([family, mountWith]): Row[] => {
    const common = {
        family,
        part: 'the trigger',
        target: (root: Element) => $(root, '[aria-haspopup="menu"]'),
    };
    return [
        {
            ...common,
            mount: () => mountWith(on('click')),
            prepare: watchOpenAsked,
            event: 'click',
            init: { button: 0 },
            effect: () => openAsked,
            applied: emittedAny,
            veto: 'engine',
        },
        {
            ...common,
            mount: () => mountWith(on('keydown')),
            event: 'keydown',
            init: { key: 'Enter' },
            effect: (event) => event.defaultPrevented,
            applied: emittedAny,
            veto: 'engine',
        },
        {
            ...common,
            mount: () => mountWith(on('pointerdown')),
            prepare: watchTrackedPress,
            event: 'pointerdown',
            init: { button: 0 },
            effect: () => pressTracked,
            applied: () => pressTracked,
            veto: 'none',
        },
    ];
});

/**
 * `PopoverPanel`'s trigger, used directly and through the four families that hand it a trigger.
 * The click handler asks the panel to open, synchronously (the shell's `update:open`); the engine
 * reads no `defaultPrevented` there, so a consumer's `preventDefault()` does not keep it shut.
 */
const panelAsked = () => current!.findComponent(PopoverPanel).emitted('update:open') !== undefined;
const POPOVER_TRIGGERS: Row[] = (
    [
        [
            'popover-panel',
            () =>
                h(PopoverPanel, null, {
                    trigger: () => h('button', { type: 'button', ...on('click') }, 'Open'),
                    panel: () => 'Panel',
                }),
        ],
        [
            'colour-picker',
            () => h(ColourPicker, { modelValue: '', label: 'Colour', ...on('click') }),
        ],
        [
            'icon-picker',
            () => h(IconPicker, { modelValue: '', label: 'Symbol', ...on('click') } as never),
        ],
        [
            'notification-list',
            () =>
                h(NotificationList, {
                    items: [],
                    filters: [{ key: 'all', label: 'All' }],
                    activeFilter: 'all',
                    ...on('click'),
                } as never),
        ],
        [
            'task-list',
            () =>
                h(TaskTray, {
                    items: [{ id: 'photos', name: 'Uploading photos', state: 'running' }],
                    ...on('click'),
                } as never),
        ],
        [
            'filter-check-menu',
            () =>
                h(FilterCheckMenu, {
                    modelValue: [],
                    label: 'Status',
                    options: [{ key: 'open', label: 'Open', values: ['open'] }],
                    ...on('click'),
                } as never),
        ],
    ] as const
).map(([family, mount]): Row => ({
    family,
    part: 'the trigger',
    mount,
    target: (root) => $(root, '[aria-haspopup="dialog"]'),
    event: 'click',
    init: { button: 0 },
    effect: panelAsked,
    applied: (root) => $(root, '[aria-haspopup="dialog"]').getAttribute('aria-expanded') === 'true',
    veto: 'none',
}));

/**
 * `Tooltip`'s trigger. Keyboard focus asks the tooltip to open, synchronously (the shell's
 * `update:open`), and the engine's focus handler reads no `defaultPrevented`, so a consumer's
 * `preventDefault()` does not keep it shut: the React twin, on the library's own contract, does.
 */
const TOOLTIP_TRIGGER: Row = {
    family: 'tooltip',
    part: 'the trigger',
    mount: () =>
        h(Tooltip, null, {
            trigger: () => h('button', { type: 'button', ...on('focus') }, 'Del'),
            content: () => 'Delete job',
        }),
    target: (root) => $(root, 'button'),
    event: 'focus',
    effect: () => current!.findComponent(Tooltip).emitted('update:open') !== undefined,
    applied: (root) => $(root, 'button').getAttribute('data-state') === 'instant-open',
    veto: 'none',
};

/**
 * `RelativeTime`'s `<time>`: the caller's attributes land on the element the tooltip anchors to, so
 * the family is `Tooltip`'s trigger row again. Keyboard focus asks the tooltip to open and the
 * engine's focus handler reads no `defaultPrevented`.
 */
const RELATIVE_TIME_TIME: Row = {
    family: 'relative-time',
    part: 'the time',
    mount: () => h(RelativeTime, { datetime: 0, now: 1000, ...on('focus') }),
    target: (root) => $(root, 'time'),
    event: 'focus',
    effect: () => current!.findComponent(Tooltip).emitted('update:open') !== undefined,
    applied: (root) => $(root, 'time').getAttribute('data-state') === 'instant-open',
    veto: 'none',
};

/**
 * `StatusDot`'s item with a title: the caller's attributes land on the element the tooltip anchors
 * to, so the family is `Tooltip`'s trigger row again. Keyboard focus asks the tooltip to open and
 * the engine's focus handler reads no `defaultPrevented`.
 */
const STATUS_DOT_ITEM: Row = {
    family: 'status-dot',
    part: 'the item with a title',
    mount: () => h(StatusDot, { label: 'Server', title: 'Checked now', ...on('focus') }),
    target: (root) => $(root, 'span'),
    event: 'focus',
    effect: () => current!.findComponent(Tooltip).emitted('update:open') !== undefined,
    applied: (root) => $(root, 'span').getAttribute('data-state') === 'instant-open',
    veto: 'none',
};

/**
 * `PresenceChip` with a title: the chip is the tooltip's trigger, as `StatusDot`'s titled item is,
 * and the caller's attributes land on it. `Avatar` and `AvatarGroup` have no listener of their
 * own; a consumer's listener on their root stands alone, and the chip without a title the same.
 */
const PRESENCE_CHIP_ITEM: Row = {
    family: 'presence',
    part: 'the chip with a title',
    mount: () => h(PresenceChip, { presence: 'busy', title: 'Set by hand', ...on('focus') }),
    target: (root) => $(root, 'span'),
    event: 'focus',
    effect: () => current!.findComponent(Tooltip).emitted('update:open') !== undefined,
    applied: (root) => $(root, 'span').getAttribute('data-state') === 'instant-open',
    veto: 'none',
};

/**
 * `ResultWindowTrigger` as the square: the button is its tooltip's trigger, and the caller's
 * attributes land on it. The full form has no tooltip and no listener of its own (`NO_OWN_EVENTS`).
 */
const RESULT_WINDOW_TRIGGER_SQUARE: Row = {
    family: 'result-window',
    part: 'the square trigger',
    mount: () => h(ResultWindowTrigger, { label: 'Search', compact: true, ...on('focus') }),
    target: (root) => $(root, 'button'),
    event: 'focus',
    effect: () => current!.findComponent(Tooltip).emitted('update:open') !== undefined,
    applied: (root) => $(root, 'button').getAttribute('data-state') === 'instant-open',
    veto: 'none',
};

/**
 * `StatTile` as a button: a tile with a `press` listener and no `to`. Its own click handler is
 * bound through `consumerFirst`, so a consumer's `click` runs before the `press` it emits, and the
 * emit happens after a consumer's `preventDefault()`.
 *
 * The link form (a tile with `to`) drawn by the application's `RouterLink`, or by a link door's
 * component, is not a row: the consumer's listeners fall through to that component, which (as
 * vue-router's does) may start the navigation before them, so a `preventDefault()` there may veto
 * nothing. That is the order `nav`'s `ENGINE_INTERNAL` entry measures against vue-router for
 * `NavItem`; the tile hands the router the same door (`useLinkDoor`) and so keeps the same order.
 * A door with `navigate` draws a plain anchor instead, and that form is a row (below).
 */
const STAT_TILE_BUTTON: Row = {
    family: 'stat-tile',
    part: 'the tile as a button',
    mount: () =>
        h(StatTile, { label: 'Open jobs', value: 23, onPress: note('press'), ...on('click') }),
    target: (root) => $(root, 'button'),
    event: 'click',
    effect: emittedAny,
    applied: emittedAny,
    veto: 'none',
};

/**
 * A link given the application's link door with `navigate` (no link component): the anchor is
 * plain, and the door's own click, bound through `consumerFirst`, hands a plain press to
 * `navigate` after the consumer's handler. That handler's `preventDefault()` is read by the door,
 * which then does not route (`guard`: a part brix draws that stands down on a veto). `NavItem`
 * and `StatTile` are the two families whose consumer listeners land on the link itself.
 */
const doorNavigated = { count: 0 };
const DoorHost = defineComponent({
    setup(_props, { slots }) {
        provideLinkDoor({
            navigate: () => {
                doorNavigated.count += 1;
            },
        });
        return () => slots.default?.();
    },
});
const navigatedAny = () => doorNavigated.count > 0;
const LINK_DOOR_ROWS: Row[] = [
    {
        family: 'nav',
        part: 'a row given a link door with navigate',
        mount: () => {
            doorNavigated.count = 0;
            return h(DoorHost, null, () =>
                h(NavItem, { to: '/bench', ...on('click') }, () => 'Bench'),
            );
        },
        target: (root) => $(root, '[data-slot="nav-item"]'),
        event: 'click',
        effect: navigatedAny,
        applied: navigatedAny,
        veto: 'guard',
    },
    {
        family: 'stat-tile',
        part: 'the tile as a link given a link door with navigate',
        mount: () => {
            doorNavigated.count = 0;
            return h(DoorHost, null, () =>
                h(StatTile, { label: 'Open jobs', value: 23, to: '/jobs', ...on('click') }),
            );
        },
        target: (root) => $(root, '[data-slot="stat-tile"]'),
        event: 'click',
        effect: navigatedAny,
        applied: navigatedAny,
        veto: 'guard',
    },
];

/**
 * A dialog's content, and the four families that draw one. The content's own keydown is the focus
 * scope's: at the panel's last stop, Tab is taken (`preventDefault()`) and the focus goes back to
 * the first stop. That call is the effect, seen as it is made from the engine's focus scope (the
 * same stack technique and failure mode as the press mark above), so a panel with one stop, where
 * the focus does not visibly move, is read the same way. The scope reads no `defaultPrevented`, so
 * a consumer's `preventDefault()` does not stop the loop. Escape is dismissed by the engine from a
 * window listener after the event has bubbled, and that one does read it: one row holds the veto.
 */
let scopeTook = false;
let tabFrom: HTMLElement | undefined;
const watchScopeTab = () => {
    scopeTook = false;
    preventSpy?.mockRestore();
    const original = Event.prototype.preventDefault;
    preventSpy = vi.spyOn(Event.prototype, 'preventDefault').mockImplementation(function (
        this: Event,
    ) {
        if (/FocusScope[\\/]FocusScope\.js/.test(new Error().stack ?? '')) scopeTook = true;
        return original.call(this);
    });
};
/** Puts the focus on the content's last stop, the one a Tab leaves from. */
const atLastStop = (root: Element) => {
    const content = $(root, '[data-dismissable-layer]');
    const stops = [
        ...content.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
    ];
    tabFrom = stops[stops.length - 1];
    tabFrom!.focus();
    watchScopeTab();
};
const DIALOG_CONTENTS: Row[] = (
    [
        [
            'dialog',
            'the content',
            () =>
                h(Dialog, { open: true, title: 'Dialog', ...on('keydown') }, () =>
                    h('button', 'Go'),
                ),
        ],
        [
            'dialog',
            'the surface',
            () =>
                h(DialogSurface, { open: true, label: 'Surface', ...on('keydown') }, () => [
                    h('button', 'One'),
                    h('button', 'Two'),
                ]),
        ],
        [
            'confirm-dialog',
            'the content',
            () => h(ConfirmDialog, { open: true, title: 'Remove the part?', ...on('keydown') }),
        ],
        [
            'result-window',
            'the content',
            () =>
                h(ResultWindow, {
                    open: true,
                    query: '',
                    sections: [
                        { key: 'jobs', heading: 'Jobs', rows: [{ id: 'j1', label: 'Wheel' }] },
                    ],
                    ...on('keydown'),
                } as never),
        ],
        [
            'autofill',
            'the content',
            () =>
                h(AutoFillDialog, {
                    open: true,
                    title: 'Take parts over',
                    entries: [{ value: 'chain', label: 'Chain' }],
                    cancelLabel: 'Cancel',
                    confirmLabel: () => 'Take over',
                    ...on('keydown'),
                } as never),
        ],
        [
            'image-crop-dialog',
            'the content',
            () => h(ImageCropDialog, { open: true, src: 'blob:frame', ...on('keydown') } as never),
        ],
    ] as const
).map(([family, part, mount]): Row => ({
    family,
    part: `${part} on Tab`,
    mount,
    prepare: atLastStop,
    target: () => tabFrom!,
    event: 'keydown',
    init: { key: 'Tab' },
    effect: () => scopeTook,
    applied: () => scopeTook,
    veto: 'none',
}));
// Escape on the content is claimed by the surface's own keydown, bound after the consumer's
// (`consumerFirst`), which stands down on a cancelled key as the engine's window listener does.
DIALOG_CONTENTS.push({
    family: 'dialog',
    part: 'the content on Escape',
    mount: () =>
        h(
            Dialog,
            { open: true, title: 'Dialog', 'onUpdate:open': note('open'), ...on('keydown') },
            () => h('button', 'Go'),
        ),
    target: (root) => $(root, '[data-dismissable-layer] button'),
    event: 'keydown',
    init: { key: 'Escape' },
    effect: emittedAny,
    applied: emittedAny,
    veto: 'engine',
});

/**
 * `PopoverPanel`'s panel, the same shape: its own keydown is the focus scope's, which loops Tab
 * inside the panel (no trap: the panel is non-modal) and reads no veto; Escape is claimed by the
 * shell's own keydown, bound after the consumer's (`consumerFirst`), which stands down on a
 * cancelled key as the engine's window listener does. The panel is opened by its trigger first.
 */
const panelOf = (events: Record<string, unknown>) =>
    h(
        PopoverPanel,
        { 'onUpdate:open': note('open'), ...events },
        {
            trigger: () => h('button', { type: 'button' }, 'Open'),
            panel: () => [h('button', 'One'), h('button', 'Two')],
        },
    );
const openPanel = async (root: Element) => {
    ($(root, '[aria-haspopup="dialog"]') as HTMLElement).click();
    await flushPromises();
    await wait();
    seen.emitted = [];
};
const PANEL_CONTENT: Row[] = [
    {
        family: 'popover-panel',
        part: 'the panel on Tab',
        mount: () => panelOf(on('keydown')),
        prepare: async (root) => {
            await openPanel(root);
            atLastStop(root);
        },
        target: () => tabFrom!,
        event: 'keydown',
        init: { key: 'Tab' },
        effect: () => scopeTook,
        applied: () => scopeTook,
        veto: 'none',
    },
    {
        family: 'popover-panel',
        part: 'the panel on Escape',
        mount: () => panelOf(on('keydown')),
        prepare: openPanel,
        target: (root) => $(root, '[data-slot="popover-panel"] button'),
        event: 'keydown',
        init: { key: 'Escape' },
        effect: emittedAny,
        applied: emittedAny,
        veto: 'engine',
    },
];

/**
 * The two list contents, select's and menu's: the consumer's keydown already sits before the own
 * key handler on the list, with only the engine's focus scope ahead of it. In the select the scope
 * neither traps nor loops, so it acts on nothing (Tab is prevented by the list's own handler,
 * after the consumer's); in a modal menu it traps, and acts on Tab alone.
 * Each row presses ArrowDown on the first option or row, and the own effect is the highlight moving
 * to the second. The select's handler reads no `defaultPrevented`; the menu's does. The select
 * row also pins that the consumer's handler runs once per key press: the engine registered it on
 * the list twice, until `SelectContent` guarded it.
 */
const second = (selector: string) => () =>
    document.activeElement === document.body.querySelectorAll(selector)[1];
const focusFirst = (selector: string) => (root: Element) =>
    ($(root, selector) as HTMLElement).focus();
const LIST_CONTENTS: Row[] = [
    {
        family: 'select',
        part: 'the list',
        mount: () =>
            h(Select, { defaultOpen: true }, () => [
                h(SelectTrigger, null, () => h(SelectValue, { placeholder: 'Pick' })),
                h(SelectContent, on('keydown'), () => [
                    h(SelectItem, { value: 'low' }, () => 'Low'),
                    h(SelectItem, { value: 'high' }, () => 'High'),
                ]),
            ]),
        prepare: focusFirst('[role="option"]'),
        target: (root) => $(root, '[role="option"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        // The list's handler prevents an arrow's default, synchronously, as it moves; the move
        // itself is on a timer.
        effect: (event) => event.defaultPrevented,
        applied: second('[role="option"]'),
        veto: 'none',
    },
    {
        family: 'menu',
        part: 'the panel',
        mount: () =>
            h(MenuRoot, { defaultOpen: true }, () => [
                h(MenuTrigger, null, () => 'Open'),
                h(MenuContent, on('keydown'), () => [
                    h(MenuItem, null, () => 'One'),
                    h(MenuItem, null, () => 'Two'),
                ]),
            ]),
        prepare: focusFirst('[role="menuitem"]'),
        target: (root) => $(root, '[role="menuitem"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: second('[role="menuitem"]'),
        applied: second('[role="menuitem"]'),
        veto: 'engine',
    },
];

const ROWS: Row[] = [
    {
        family: 'checkbox',
        part: 'the box',
        mount: () =>
            h(Checkbox, {
                modelValue: false,
                'onUpdate:modelValue': note('model'),
                ...on('click'),
            }),
        target: (root) => $(root, '[role="checkbox"]'),
        event: 'click',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'checkbox',
        part: "the field's box",
        mount: () =>
            h(CheckboxField, {
                label: 'Notify the customer',
                modelValue: false,
                'onUpdate:modelValue': note('model'),
                ...on('click'),
            }),
        target: (root) => $(root, '[role="checkbox"]'),
        event: 'click',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'duration-field',
        part: 'the input',
        mount: () => h(DurationField, { 'onUpdate:modelValue': note('model'), ...on('blur') }),
        prepare: (root) => void typeInto(root, '1:30'),
        target: (root) => $(root, 'input'),
        event: 'blur',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'cron-field',
        part: 'the input',
        mount: () => h(CronField, { 'onUpdate:modelValue': note('model'), ...on('input') }),
        prepare: (root) => {
            ($(root, 'input') as HTMLInputElement).value = '30 7 * * 1-5';
        },
        target: (root) => $(root, 'input'),
        event: 'input',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'money-field',
        part: 'the input',
        mount: () =>
            h(MoneyField, {
                currency: 'EUR',
                locale: 'de-DE',
                'onUpdate:modelValue': note('model'),
                ...on('blur'),
            }),
        prepare: (root) => void typeInto(root, '12,50'),
        target: (root) => $(root, 'input'),
        event: 'blur',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'ip-field',
        part: 'the input',
        mount: () => h(IpField, { 'onUpdate:modelValue': note('model'), ...on('blur') }),
        prepare: (root) => void typeInto(root, '192.0.2.1'),
        target: (root) => $(root, 'input'),
        event: 'blur',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'web-address-field',
        part: 'the input',
        mount: () => h(WebAddressField, { 'onUpdate:modelValue': note('model'), ...on('blur') }),
        prepare: (root) => void typeInto(root, 'example.com'),
        target: (root) => $(root, 'input'),
        event: 'blur',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'pin-field',
        part: 'the single input',
        mount: () =>
            h(PinField, {
                variant: 'single',
                length: 4,
                'onUpdate:modelValue': note('model'),
                ...on('input'),
            }),
        prepare: (root) => {
            ($(root, 'input') as HTMLInputElement).value = '4';
        },
        target: (root) => $(root, 'input'),
        event: 'input',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'switch',
        part: 'the track',
        mount: () =>
            h(Switch, { modelValue: false, 'onUpdate:modelValue': note('model'), ...on('click') }),
        target: (root) => $(root, '[role="switch"]'),
        event: 'click',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'switch',
        part: "the field's switch",
        mount: () =>
            h(SwitchField, {
                label: 'Text the customer',
                modelValue: false,
                'onUpdate:modelValue': note('model'),
                ...on('click'),
            }),
        target: (root) => $(root, '[role="switch"]'),
        event: 'click',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'select',
        part: 'the trigger',
        mount: () => selectOf(on('keydown')),
        target: (root) => $(root, '[role="combobox"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) => $(root, '[role="combobox"]').getAttribute('aria-expanded') === 'true',
        veto: 'engine',
    },
    {
        family: 'select',
        part: 'an item',
        mount: () => selectOf({}, on('click'), true),
        prepare: (root) => {
            // The item dispatches `select.select` on itself, synchronously, from the handler
            // that chooses it: that is the effect a consumer's handler can already see.
            chosen = false;
            $(root, '[role="option"]').addEventListener('select.select', () => (chosen = true));
        },
        target: (root) => $(root, '[role="option"]'),
        event: 'click',
        init: { detail: 0 },
        effect: () => chosen,
        applied: emittedAny,
        veto: 'engine',
    },
    {
        // The one-tag field hands every attribute to its `SelectTrigger`, so a consumer's keydown
        // runs where the trigger row above says, in the engine's order.
        family: 'select',
        part: 'the field trigger',
        mount: () =>
            h(SelectField, { options: [{ value: 'low', label: 'Low' }], ...on('keydown') }),
        target: (root) => $(root, '[role="combobox"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) => $(root, '[role="combobox"]').getAttribute('aria-expanded') === 'true',
        veto: 'engine',
    },
    {
        // The recurrence field hands every attribute but its class and style to its select's
        // trigger, so a consumer's keydown runs where the trigger row above says.
        family: 'recurrence-field',
        part: 'the trigger',
        mount: () => h(RecurrenceField, { start: '2027-01-18', modelValue: '', ...on('keydown') }),
        target: (root) => $(root, '[role="combobox"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) => $(root, '[role="combobox"]').getAttribute('aria-expanded') === 'true',
        veto: 'engine',
    },
    {
        family: 'menu',
        part: 'a direct trigger',
        mount: () => menuOf(on('keydown')),
        target: (root) => $(root, '[aria-haspopup="menu"]'),
        event: 'keydown',
        init: { key: 'Enter' },
        effect: (event) => event.defaultPrevented,
        applied: emittedAny,
        veto: 'engine',
    },
    {
        family: 'menu',
        part: 'the sub trigger',
        mount: () =>
            h(MenuRoot, { modal: false, defaultOpen: true }, () => [
                h(MenuTrigger, null, () => 'Open'),
                h(MenuContent, null, () => [
                    h(MenuSub, null, () => [
                        h(MenuSubTrigger, on('click'), () => 'More'),
                        h(MenuSubContent, null, () => h(MenuItem, null, () => 'Inner')),
                    ]),
                ]),
            ]),
        target: (root) => $(root, '[data-slot="menu-sub-trigger"]'),
        event: 'click',
        init: { button: 0 },
        // The handler focuses the row before it opens the sub-panel.
        effect: (event) => document.activeElement === event.target,
        applied: (root) =>
            $(root, '[data-slot="menu-sub-trigger"]').getAttribute('aria-expanded') === 'true',
        veto: 'engine',
    },
    {
        family: 'morph-select',
        part: 'the type trigger',
        mount: () =>
            h(MorphSelect, {
                modelValue: null,
                types: [{ value: 'x', label: 'X', search: async () => [] }],
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-testid="morph-type"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            $(root, '[data-testid="morph-type"]').getAttribute('aria-expanded') === 'true',
        veto: 'engine',
    },
    {
        family: 'combobox',
        part: 'the input',
        mount: () => h(Combobox, { modelValue: null, options, ...on('keydown') }),
        target: (root) => $(root, 'input'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) => $(root, 'input').getAttribute('aria-expanded') === 'true',
        veto: 'none',
    },
    {
        family: 'search-select',
        part: 'the trigger',
        mount: () => h(SearchSelect, { modelValue: null, options, ...on('keydown') } as never),
        target: (root) => $(root, '[data-testid="search-select-trigger"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            $(root, '[data-testid="search-select-trigger"]').getAttribute('aria-expanded') ===
            'true',
        veto: 'none',
    },
    {
        // Type-ahead: a printable key opens the list with the key as its term, and stands down
        // on the consumer's `preventDefault()`.
        family: 'search-select',
        part: 'the trigger, a printable key',
        mount: () => h(SearchSelect, { modelValue: null, options, ...on('keydown') } as never),
        target: (root) => $(root, '[data-testid="search-select-trigger"]'),
        event: 'keydown',
        init: { key: 'm' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            $(root, '[data-testid="search-select-trigger"]').getAttribute('aria-expanded') ===
            'true',
        veto: 'guard',
    },
    {
        family: 'multi-select',
        part: 'the input',
        mount: () =>
            h(MultiSelect, {
                modelValue: [],
                options: [{ value: 'a', label: 'Alpha' }],
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="multi-select-input"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            $(root, '[data-slot="multi-select-input"]').getAttribute('aria-expanded') === 'true',
        veto: 'none',
    },
    {
        family: 'time-zone-select',
        part: 'the trigger',
        mount: () =>
            h(TimeZoneSelect, {
                modelValue: null,
                zones: ['Europe/Berlin'],
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-testid="search-select-trigger"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            $(root, '[data-testid="search-select-trigger"]').getAttribute('aria-expanded') ===
            'true',
        veto: 'none',
    },
    {
        family: 'tag-input',
        part: 'the input',
        mount: () =>
            h(TagInput, {
                modelValue: [],
                suggestions: [{ value: 'warranty', label: 'warranty' }],
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="tag-input-input"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            $(root, '[data-slot="tag-input-input"]').getAttribute('aria-expanded') === 'true',
        veto: 'none',
    },
    {
        family: 'recipient-field',
        part: 'the input',
        mount: () =>
            h(RecipientField, {
                modelValue: [],
                suggestions: [{ name: 'Mara Linden', address: 'mara.linden@example.test' }],
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="recipient-field-input"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            $(root, '[data-slot="recipient-field-input"]').getAttribute('aria-expanded') === 'true',
        veto: 'none',
    },
    {
        family: 'time-picker',
        part: 'the input',
        mount: () =>
            h(TimePicker, { modelValue: '', 'onUpdate:modelValue': note('model'), ...on('input') }),
        target: (root) => {
            const input = $(root, 'input') as HTMLInputElement;
            input.value = '14:45';
            return input;
        },
        event: 'input',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'time-picker',
        part: 'the input',
        mount: () =>
            h(TimePicker, {
                modelValue: '14:30',
                'onUpdate:modelValue': note('model'),
                ...on('keydown'),
            }),
        target: (root) => {
            const input = $(root, 'input') as HTMLInputElement;
            input.value = '8';
            input.dispatchEvent(new Event('input'));
            return input;
        },
        event: 'keydown',
        init: { key: 'Enter' },
        effect: (event) => event.defaultPrevented,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'date-picker',
        part: 'the input',
        mount: () =>
            h(DatePicker, { modelValue: '', 'onUpdate:modelValue': note('model'), ...on('blur') }),
        prepare: (root) => void typeInto(root, '08.12.2026'),
        target: (root) => $(root, 'input'),
        event: 'blur',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'date-range-picker',
        part: 'the input',
        mount: () =>
            h(DateRangePicker, { from: '', to: '', 'onUpdate:from': note('from'), ...on('blur') }),
        prepare: (root) => void typeInto(root, '01.10.2026 – 31.10.2026'),
        target: (root) => $(root, 'input'),
        event: 'blur',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'date-time-picker',
        part: 'the input',
        mount: () =>
            h(DateTimePicker, {
                modelValue: '',
                'onUpdate:modelValue': note('model'),
                ...on('blur'),
            } as never),
        prepare: (root) => void typeInto(root, '05.11.2026 14:07'),
        target: (root) => $(root, 'input'),
        event: 'blur',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'file-upload',
        part: 'the dropzone',
        mount: () => h(FileUpload, { ...on('keydown') }),
        target: (root) => $(root, '[role="button"]'),
        event: 'keydown',
        init: { key: 'Enter' },
        effect: (event) => event.defaultPrevented,
        applied: () => inputClicks > 0,
        veto: 'none',
    },
    {
        family: 'rich-editor',
        part: 'the box, which cancels a dropped file',
        mount: () => h(RichEditor, { modelValue: '<p>Hi</p>', ...on('drop') }),
        target: (root) => $(root, '[data-slot="rich-editor"]'),
        event: 'drop',
        init: { dataTransfer: { types: ['Files'], items: [], files: [] } },
        effect: (event) => event.defaultPrevented,
    },
    {
        family: 'drop-area',
        part: 'the root',
        mount: () => h(DropArea, { ...on('dragover') }, () => h('p', 'Job #1042')),
        target: (root) => $(root, '[data-slot="drop-area"]'),
        event: 'dragover',
        init: { dataTransfer: { types: ['Files'], items: [], dropEffect: 'none' } },
        effect: (event) => event.defaultPrevented,
        applied: (root) => root.querySelector('[data-slot="drop-area-layer"]') !== null,
        veto: 'none',
    },
    {
        family: 'drop-area',
        part: 'the root',
        mount: () => h(DropArea, { ...on('dragenter') }, () => h('p', 'Job #1042')),
        target: (root) => $(root, '[data-slot="drop-area"]'),
        event: 'dragenter',
        init: { dataTransfer: { types: ['Files'], items: [], dropEffect: 'none' } },
        effect: (event) => event.defaultPrevented,
        applied: (root) => root.querySelector('[data-slot="drop-area-layer"]') !== null,
        veto: 'none',
    },
    {
        family: 'input',
        part: 'the input',
        mount: () =>
            h(Input, { modelValue: '', 'onUpdate:modelValue': note('model'), ...on('input') }),
        target: typedInto('input', 'Chain'),
        event: 'input',
        effect: fieldWritten(Input),
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'input',
        part: 'the input',
        mount: () =>
            h(Input, {
                modelValue: '',
                'onUpdate:modelValue': note('model'),
                onInput: note('input'),
                ...on('change'),
            }),
        prepare: compose('input'),
        target: typedInto('input', 'é'),
        event: 'change',
        // The own handler ends the composition by dispatching the input event the browser held back.
        effect: () => seen.emitted.includes('input'),
        applied: () => seen.emitted.includes('model'),
        veto: 'none',
    },
    {
        family: 'search-field',
        part: 'the input',
        mount: () =>
            h(SearchField, {
                modelValue: '',
                'onUpdate:modelValue': note('model'),
                ...on('input'),
            }),
        target: typedInto('input', 'Chain'),
        event: 'input',
        effect: fieldWritten(SearchField),
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'search-field',
        part: 'the input',
        mount: () =>
            h(SearchField, {
                modelValue: 'Chain',
                'onUpdate:modelValue': note('model'),
                ...on('keydown'),
            }),
        target: (root) => $(root, 'input'),
        event: 'keydown',
        init: { key: 'Escape' },
        effect: (event) => event.defaultPrevented,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'textarea',
        part: 'the textarea',
        mount: () =>
            h(Textarea, { modelValue: '', 'onUpdate:modelValue': note('model'), ...on('input') }),
        target: typedInto('textarea', 'Chain'),
        event: 'input',
        effect: fieldWritten(Textarea),
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'textarea',
        part: 'the textarea',
        mount: () =>
            h(Textarea, {
                modelValue: '',
                'onUpdate:modelValue': note('model'),
                onInput: note('input'),
                ...on('change'),
            }),
        prepare: compose('textarea'),
        target: typedInto('textarea', 'é'),
        event: 'change',
        // The own handler ends the composition by dispatching the input event the browser held back.
        effect: () => seen.emitted.includes('input'),
        applied: () => seen.emitted.includes('model'),
        veto: 'none',
    },
    {
        family: 'textarea',
        part: 'the limited textarea',
        mount: () =>
            h(LimitedTextarea, {
                modelValue: '',
                limit: 100,
                'onUpdate:modelValue': note('model'),
                ...on('input'),
            }),
        target: typedInto('textarea', 'Chain'),
        event: 'input',
        effect: fieldWritten(Textarea),
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'textarea',
        part: 'the limited textarea',
        mount: () =>
            h(LimitedTextarea, {
                modelValue: '',
                limit: 100,
                'onUpdate:modelValue': note('model'),
                onInput: note('input'),
                ...on('change'),
            }),
        prepare: compose('textarea'),
        target: typedInto('textarea', 'é'),
        event: 'change',
        // The own handler ends the composition by dispatching the input event the browser held back.
        effect: () => seen.emitted.includes('input'),
        applied: () => seen.emitted.includes('model'),
        veto: 'none',
    },
    {
        family: 'label',
        part: 'the label',
        mount: () => h(Label, on('mousedown'), () => 'Name'),
        // A second press of a double click: the own handler keeps the text from being selected.
        prepare: watchPrevent,
        target: (root) => $(root, 'label'),
        event: 'mousedown',
        init: { detail: 2 },
        effect: (event) => event.defaultPrevented,
        // The consumer's own `preventDefault()` is one call; a second one is the guard acting.
        applied: () => (preventSpy?.mock.calls.length ?? 0) > (probe.prevent ? 1 : 0),
        veto: 'guard',
    },
    {
        family: 'location-map',
        part: 'the map',
        mount: () => {
            // The map library reads its element's size, which the test document gives as nought;
            // given one, it lays its tiles, and a tile drawn is what makes the map ready.
            Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
                configurable: true,
                get: () => 400,
            });
            Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
                configurable: true,
                get: () => 256,
            });
            return h(LocationMap, {
                tileUrl: 'https://tiles.example/{z}/{x}/{y}.png',
                attribution: 'x',
                modelValue: { lat: 50.937531, lng: 6.960279 },
                'onUpdate:modelValue': note('model'),
                ...on('keydown'),
            });
        },
        prepare: async (root) => {
            await loadMap();
            await flushPromises();
            delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
            delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
            $(root, 'img.leaflet-tile').dispatchEvent(new Event('load'));
        },
        target: (root) => $(root, '[data-slot="location-map"]'),
        event: 'keydown',
        init: { key: 'ArrowUp' },
        effect: (event) => event.defaultPrevented,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'point-map',
        part: 'the map',
        mount: () => {
            // As the location map's row: a size lets the library lay its tiles.
            Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
                configurable: true,
                get: () => 400,
            });
            Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
                configurable: true,
                get: () => 256,
            });
            return h(PointMap, {
                tileUrl: 'https://tiles.example/{z}/{x}/{y}.png',
                attribution: 'x',
                points: [{ id: 'v1', label: 'Van 1', lat: 50.937531, lng: 6.960279 }],
                ...on('keydown'),
            });
        },
        prepare: async (root) => {
            await loadMap();
            await flushPromises();
            delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
            delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
            $(root, 'img.leaflet-tile').dispatchEvent(new Event('load'));
        },
        target: (root) => $(root, '[data-slot="point-map"]'),
        event: 'keydown',
        init: { key: 'ArrowUp' },
        effect: (event) => event.defaultPrevented,
        // The pan moves the library's map pane 80px down, as the view moves up.
        applied: (root) => /80px/.test(($(root, '.leaflet-map-pane') as HTMLElement).style.cssText),
        veto: 'none',
    },
    {
        family: 'rating',
        part: 'the slider',
        mount: () =>
            h(Rating, { modelValue: 2, 'onUpdate:modelValue': note('model'), ...on('keydown') }),
        target: (root) => $(root, '[role="slider"]'),
        event: 'keydown',
        init: { key: 'ArrowRight' },
        effect: (event) => event.defaultPrevented,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'radio-group',
        part: 'a radio',
        mount: () =>
            h(RadioGroup, { groupLabel: 'Group', 'onUpdate:modelValue': note('model') }, () =>
                h(Radio, { value: 'a', label: 'A', ...on('click') }),
            ),
        target: (root) => $(root, '[role="radio"]'),
        event: 'click',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'radio-group',
        part: 'a radio',
        mount: () =>
            h(RadioGroup, { groupLabel: 'Group', 'onUpdate:modelValue': note('model') }, () => [
                h(Radio, { value: 'a', label: 'A', ...on('keydown') }),
                h(Radio, { value: 'b', label: 'B' }),
            ]),
        target: (root) => $(root, '[role="radio"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'chat',
        part: "a message's own keys",
        mount: () =>
            h(ChatMessage, {
                message: {
                    key: 'm1',
                    author: { id: 'a', name: 'Mara Linden' },
                    date: '2026-12-18T08:00:00Z',
                    text: 'Chain',
                },
                ...on('keydown'),
            }),
        target: (root) => $(root, '[data-slot="chat-message"]'),
        event: 'keydown',
        init: { key: 'F10', shiftKey: true },
        effect: (event) => event.defaultPrevented,
        applied: () => document.querySelector('[data-testid="chat-copy-text"]') !== null,
        veto: 'none',
    },
    {
        family: 'chip',
        part: 'the toggle',
        mount: () => h(Chip, { label: 'Repairs', kind: 'toggle', ...on('click') }),
        target: (root) => $(root, '[data-slot="chip"]'),
        event: 'click',
        effect: () => current!.findComponent(Chip).emitted('update:pressed') !== undefined,
        applied: (root) => $(root, '[data-slot="chip"]').getAttribute('aria-pressed') === 'true',
        veto: 'none',
    },
    {
        family: 'copy',
        part: 'the button',
        mount: () => {
            copyWrites = 0;
            Object.defineProperty(navigator, 'clipboard', {
                configurable: true,
                value: {
                    writeText: () => {
                        copyWrites += 1;
                        return Promise.resolve();
                    },
                },
            });
            return h(CopyButton, { value: 'job 1042', label: 'Copy job link', ...on('click') });
        },
        target: (root) => $(root, '[data-slot="copy-button"]'),
        event: 'click',
        effect: () => copyWrites > 0,
        applied: (root) => $(root, '[data-slot="copy-status"]').textContent === 'Copied',
        veto: 'none',
    },
    {
        family: 'tile-grid',
        part: 'the root',
        mount: () =>
            h(TileGrid as Component, {
                rows: [{ id: 1, name: 'Bell' }],
                rowKey: (row: { id: number }) => row.id,
                rowLabel: (row: { name: string }) => row.name,
                onRowActivate: note('activated'),
                ...on('click'),
            }),
        target: (root) => $(root, '[data-slot="tile-grid-tile"]'),
        event: 'click',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'guard',
    },
    {
        family: 'tile-grid',
        part: 'the root',
        mount: () =>
            h(TileGrid as Component, {
                rows: [{ id: 1, name: 'Bell' }],
                rowKey: (row: { id: number }) => row.id,
                rowLabel: (row: { name: string }) => row.name,
                onRowActivate: note('activated'),
                ...on('keydown'),
            }),
        target: (root) => $(root, '[data-slot="tile-grid-tile"]'),
        event: 'keydown',
        init: { key: 'Enter' },
        effect: emittedAny,
        applied: emittedAny,
        veto: 'guard',
    },
    {
        family: 'tile-grid',
        part: 'the root',
        mount: () =>
            h(TileGrid as Component, {
                rows: [{ id: 1, name: 'Bell' }],
                rowKey: (row: { id: number }) => row.id,
                rowLabel: (row: { name: string }) => row.name,
                canDrop: () => true,
                ...on('dragover'),
            }),
        target: (root) => $(root, '[data-slot="tile-grid-tile"]'),
        event: 'dragover',
        init: { dataTransfer: { types: ['text/plain'], items: [], dropEffect: 'move' } },
        effect: (event) => event.defaultPrevented,
        applied: (root) => root.querySelector('[data-drop]') !== null,
        // The grid stands back for a drag something answered first, as the data table does.
        veto: 'guard',
    },
    {
        family: 'tile-grid',
        part: 'a box',
        mount: () =>
            h(TileGrid as Component, {
                rows: [{ id: 1, name: 'Bell' }],
                rowKey: (row: { id: number }) => row.id,
                rowLabel: (row: { name: string }) => row.name,
                selectedKeys: [],
                'onUpdate:selectedKeys': note('chosen'),
                ...on('click'),
            }),
        target: (root) => $(root, '[role="checkbox"]'),
        event: 'click',
        effect: emittedAny,
        applied: emittedAny,
        // The capture phase only holds the box and the link off, so the event is prevented already.
        veto: 'none',
    },
    {
        family: 'data-table',
        part: 'the root',
        mount: () =>
            h(
                DataTable as Component,
                {
                    columns: [{ key: 'name', label: 'Name' }],
                    rows: [{ id: 1, name: 'Ada' }],
                    rowKey: (row: { id: number }) => row.id,
                    visibleKeys: ['name'],
                    sort: null,
                    expandedKeys: [1],
                    'onUpdate:expandedKeys': note('collapsed'),
                    ...on('keydown'),
                },
                { 'cell:name': () => 'Ada', expanded: () => h('p', 'More') },
            ),
        target: (root) => $(root, '[data-testid="data-table"]'),
        event: 'keydown',
        init: { key: 'Escape' },
        effect: emittedAny,
        applied: emittedAny,
        veto: 'none',
    },
    {
        family: 'data-table',
        part: 'the root',
        mount: () =>
            h(
                DataTable as Component,
                {
                    columns: [{ key: 'name', label: 'Name' }],
                    rows: [{ id: 1, name: 'Ada' }],
                    rowKey: (row: { id: number }) => row.id,
                    visibleKeys: ['name'],
                    sort: null,
                    canDrop: () => true,
                    ...on('dragover'),
                },
                { 'cell:name': () => 'Ada' },
            ),
        target: (root) => $(root, '[data-testid="data-table-row"] td'),
        event: 'dragover',
        init: { dataTransfer: { types: ['text/plain'], items: [], dropEffect: 'move' } },
        effect: (event) => event.defaultPrevented,
        applied: (root) => root.querySelector('[data-drop-target]') !== null,
        // The table stands back for a drag something answered first, a consumer's `preventDefault()`
        // on the root included, so the innermost target wins: no row is marked or handed the drop.
        veto: 'guard',
    },
    {
        family: 'data-table',
        part: 'the root',
        mount: () =>
            h(
                DataTable as Component,
                {
                    columns: [{ key: 'name', label: 'Name' }],
                    rows: [{ id: 1, name: 'Ada' }],
                    rowKey: (row: { id: number }) => row.id,
                    visibleKeys: ['name'],
                    sort: null,
                    canDrop: () => true,
                    onRowDrop: note('dropped'),
                    ...on('drop'),
                },
                { 'cell:name': () => 'Ada' },
            ),
        prepare: (root) => {
            const cell = $(root, '[data-testid="data-table-row"] td');
            const enter = new Event('dragenter', { bubbles: true, cancelable: true });
            Object.defineProperty(enter, 'dataTransfer', {
                value: { types: [], dropEffect: 'move' },
            });
            cell.dispatchEvent(enter);
        },
        target: (root) => $(root, '[data-testid="data-table-row"] td'),
        event: 'drop',
        init: { dataTransfer: { types: ['text/plain'], items: [], dropEffect: 'move' } },
        effect: (event) => event.defaultPrevented,
        applied: emittedAny,
        // The table stands back for a drag something answered first, a consumer's `preventDefault()`
        // on the root included, so the innermost target wins: no row is marked or handed the drop.
        veto: 'guard',
    },
    {
        family: 'tree-nav',
        part: 'the root',
        mount: () =>
            h(TreeNav, {
                rows: [
                    { key: 'inbox', label: 'Inbox' },
                    { key: 'drafts', label: 'Drafts' },
                ],
                'aria-label': 'Front desk',
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="tree-nav-row"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            document.activeElement === root.querySelectorAll('[data-slot="tree-nav-row"]')[1],
        veto: 'none',
    },
    {
        family: 'tree-nav',
        part: 'the root',
        mount: () =>
            h(TreeNav, {
                rows: [{ key: 'inbox', label: 'Inbox' }],
                canDrop: () => true,
                'aria-label': 'Front desk',
                ...on('dragover'),
            } as never),
        target: (root) => $(root, '[data-slot="tree-nav-row"]'),
        event: 'dragover',
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            $(root, '[data-slot="tree-nav-row"]').className.includes('outline-dashed'),
        veto: 'none',
    },
    {
        family: 'sortable-tree',
        part: 'the root',
        mount: () =>
            h(SortableTree, {
                rows: [
                    { key: 'chains', label: 'Chains' },
                    { key: 'pads', label: 'Pads' },
                ],
                label: 'Part categories',
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="sortable-tree-row"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            document.activeElement === root.querySelectorAll('[data-slot="sortable-tree-row"]')[1],
        veto: 'none',
    },
    {
        family: 'panel-stack',
        part: 'the root',
        mount: () =>
            h(PanelStack, {
                panels: [{ id: 'ida', title: 'Note to Ida' }],
                portalTarget: null,
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="panel-stack-panel"]'),
        event: 'keydown',
        init: { key: 'Escape' },
        effect: (event) => event.defaultPrevented,
        applied: (root) => root.querySelector('[data-slot="panel-stack-bar"]') !== null,
        veto: 'guard',
    },
    {
        family: 'tree-diagram',
        part: 'the root',
        mount: () =>
            h(TreeDiagram, {
                nodes: [
                    { key: 'owner', label: 'Mara Lind' },
                    { key: 'bench', parentKey: 'owner', label: 'Repair bench' },
                ],
                label: 'Workshop people',
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="tree-diagram-node"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            document.activeElement === root.querySelectorAll('[data-slot="tree-diagram-node"]')[1],
        veto: 'none',
    },
    {
        family: 'network-graph',
        part: 'the root',
        mount: () =>
            h(NetworkGraph, {
                modelValue: {
                    version: 1,
                    nodes: [
                        { key: 'road', label: 'Road bike' },
                        { key: 'tube', label: 'Inner tube' },
                    ],
                    edges: [{ key: 'a', from: 'road', to: 'tube' }],
                    positions: { road: { x: 100, y: 100 }, tube: { x: 400, y: 100 } },
                },
                label: 'Parts map',
                fit: false,
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="network-graph-node"]'),
        event: 'keydown',
        init: { key: 'End' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            document.activeElement === root.querySelectorAll('[data-slot="network-graph-node"]')[1],
        veto: 'none',
    },
    {
        family: 'gantt-chart',
        part: 'the root',
        mount: () =>
            h(GanttChart, {
                tasks: [
                    {
                        key: 'order',
                        label: 'Order the frame',
                        start: '2026-12-01',
                        end: '2026-12-04',
                    },
                    {
                        key: 'fit',
                        label: 'Fit the groupset',
                        start: '2026-12-07',
                        end: '2026-12-09',
                    },
                ],
                label: 'Frame rebuild',
                today: '2026-12-01',
                ...on('keydown'),
            } as never),
        target: (root) => $(root, '[data-slot="gantt-chart-name"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
        effect: (event) => event.defaultPrevented,
        applied: (root) =>
            root.querySelectorAll('[data-slot="gantt-chart-name"]')[1]!.getAttribute('tabindex') ===
            '0',
        veto: 'none',
    },
    {
        family: 'breadcrumbs',
        part: 'the nav',
        mount: () =>
            h(Breadcrumbs, {
                items: [{ label: 'Customers', to: '/customers' }, { label: 'Job #1042' }],
                canDrop: () => true,
                ...on('dragover'),
            } as never),
        target: (root) => $(root, '[data-slot="breadcrumbs-link"]'),
        event: 'dragover',
        init: { dataTransfer: { types: ['text/plain'], items: [], dropEffect: 'move' } },
        effect: (event) => event.defaultPrevented,
        applied: (root) => root.querySelector('[data-drop-target]') !== null,
        // The trail stands back for a drag something answered first, a consumer's `preventDefault()`
        // on the nav included, so the innermost target wins: no crumb is marked or handed the drop.
        veto: 'guard',
    },
    {
        family: 'breadcrumbs',
        part: 'the nav',
        mount: () =>
            h(Breadcrumbs, {
                items: [{ label: 'Customers', to: '/customers' }, { label: 'Job #1042' }],
                canDrop: () => true,
                onCrumbDrop: note('dropped'),
                ...on('drop'),
            } as never),
        prepare: (root) => {
            const link = $(root, '[data-slot="breadcrumbs-link"]');
            const enter = new Event('dragenter', { bubbles: true, cancelable: true });
            Object.defineProperty(enter, 'dataTransfer', {
                value: { types: [], dropEffect: 'move' },
            });
            link.dispatchEvent(enter);
        },
        target: (root) => $(root, '[data-slot="breadcrumbs-link"]'),
        event: 'drop',
        init: { dataTransfer: { types: ['text/plain'], items: [], dropEffect: 'move' } },
        effect: (event) => event.defaultPrevented,
        applied: emittedAny,
        // The trail stands back for a drag something answered first, a consumer's `preventDefault()`
        // on the nav included, so the innermost target wins: no crumb is marked or handed the drop.
        veto: 'guard',
    },
    {
        family: 'context-menu',
        part: 'the target',
        mount: () =>
            h(
                ContextMenu,
                { actions: [{ label: 'Rename', handler: () => undefined }], ...on('contextmenu') },
                () => h('div', { 'data-testid': 'context-target' }, 'Front wheel'),
            ),
        target: (root) => $(root, '[data-testid="context-target"]'),
        event: 'contextmenu',
        effect: (event) => event.defaultPrevented,
        applied: () => document.querySelector('[data-slot="menu-content"]') !== null,
        veto: 'none',
    },
    {
        family: 'row-actions',
        part: 'the root',
        mount: () =>
            h(RowActions, {
                actions: [{ label: 'Edit', handler: () => undefined }],
                ...on('contextmenu'),
            }),
        target: (root) => $(root, '[data-slot="row-actions"]'),
        event: 'contextmenu',
        effect: (event) => event.defaultPrevented,
        applied: () => document.querySelector('[data-slot="menu-content"]') !== null,
        veto: 'none',
    },
    {
        family: 'appearance-picker',
        part: 'the popover layout',
        mount: () =>
            h(AppearancePicker, {
                layout: 'popover',
                themes: ['kingfisher'],
                storagePrefix: 'handler-order',
                ...on('keydown'),
            }),
        // An open panel is what an Escape closes, and closing hands the focus back to the trigger.
        prepare: (root) => void ($(root, 'button') as HTMLElement).click(),
        target: (root) => $(root, '[data-layout="popover"]'),
        event: 'keydown',
        init: { key: 'Escape' },
        effect: () => document.activeElement?.getAttribute('data-testid') === 'appearance-trigger',
        applied: (root) => root.querySelector('[data-testid="appearance-panel"]') === null,
        veto: 'none',
    },
    ...MENU_ROWS,
    ...MENU_TRIGGERS,
    ...POPOVER_TRIGGERS,
    TOOLTIP_TRIGGER,
    RELATIVE_TIME_TIME,
    STATUS_DOT_ITEM,
    PRESENCE_CHIP_ITEM,
    RESULT_WINDOW_TRIGGER_SQUARE,
    STAT_TILE_BUTTON,
    ...LINK_DOOR_ROWS,
    ...DIALOG_CONTENTS,
    ...PANEL_CONTENT,
    ...LIST_CONTENTS,
    {
        family: 'nav',
        part: 'a row in a drawer that closes on navigation',
        mount: () =>
            h(
                NavSidebar,
                {
                    drawer: true,
                    open: true,
                    closeOnNavigate: true,
                    'aria-label': 'Workshop',
                    'onUpdate:open': note('open'),
                },
                { default: () => h(NavItem, { to: '/bench', ...on('click') }, () => 'Bench') },
            ),
        target: (root) => $(root, '[data-slot="nav-item"]'),
        event: 'click',
        effect: emittedAny,
        applied: emittedAny,
        veto: 'engine',
    },
];

type AncestorRow = {
    family: string;
    part: string;
    mount: () => VNode;
    /** The element that acts on the event: it is not the element the consumer's listener lands on. */
    acting: (root: Element) => Element;
    event: string;
    init?: KeyboardEventInit & MouseEventInit;
};

/** A line chart's one series, for its rows below. */
const line = { id: 'bench', label: 'On the bench', values: [1, 2] };

const ANCESTOR_ROWS: AncestorRow[] = [
    {
        // jsdom has no matchMedia, so the bar is in its folded form and draws the Filter button.
        family: 'filter-bar',
        part: 'the Filter button',
        mount: () => h(FilterBar, { label: 'Filter jobs', ...on('click') }),
        acting: (root) => $(root, '[data-slot="filter-bar-fold"]'),
        event: 'click',
    },
    {
        family: 'filter-bar',
        part: 'Reset',
        mount: () =>
            h(
                FilterBar,
                { label: 'Filter jobs', ...on('click') },
                { active: () => h('span', 'pill') },
            ),
        acting: (root) => $(root, '[data-slot="filter-bar-reset"]'),
        event: 'click',
    },
    {
        family: 'address-field',
        part: 'the edit button',
        mount: () => h(AddressField, { modelValue: null, ...on('click') }),
        acting: (root) => $(root, 'button'),
        event: 'click',
    },
    {
        family: 'breadcrumbs',
        part: 'the more button',
        mount: () =>
            h(Breadcrumbs, {
                items: [
                    { label: 'Workshop', to: '/' },
                    { label: 'Customers', to: '/customers' },
                    { label: 'Mara Linden', to: '/customers/1' },
                    { label: 'Job #1042' },
                ],
                maxItems: 2,
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="breadcrumbs-more"]'),
        event: 'click',
    },
    {
        family: 'card',
        part: "the title's link given a link door with navigate",
        mount: () =>
            h(DoorHost, null, () =>
                h(Card, { to: '/jobs', ...on('click') }, () => h(CardTitle, () => 'Jobs')),
            ),
        acting: (root) => $(root, '[data-slot="card-link"]'),
        event: 'click',
    },
    {
        family: 'timer-chip',
        part: 'the stop button',
        mount: () =>
            h(TimerChip, {
                state: 'running',
                startedAt: 0,
                onStop: () => undefined,
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="timer-chip-stop"]'),
        event: 'click',
    },
    {
        family: 'stepper',
        part: "a step's button",
        mount: () =>
            h(Stepper, {
                steps: [
                    { label: 'Customer', state: 'done' },
                    { label: 'Quote', state: 'current' },
                ],
                onStepSelect: () => undefined,
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="stepper-label"]'),
        event: 'click',
    },
    {
        family: 'pagination',
        part: 'the next button',
        mount: () =>
            h(Pagination, { currentPage: 2, lastPage: 3, total: 30, perPage: 10, ...on('click') }),
        acting: (root) => [...root.querySelectorAll('[data-slot="pagination"] button')].at(-1)!,
        event: 'click',
    },
    {
        family: 'comments',
        part: 'the composer send button',
        mount: () => h(CommentComposer, { modelValue: 'Hi', ...on('click') }),
        acting: (root) => $(root, '[data-slot="comment-composer"] button'),
        event: 'click',
    },
    {
        family: 'image-upload',
        part: 'the dropzone',
        mount: () =>
            h(ImageUpload, {
                previewUrl: null,
                recropUrl: null,
                hasFile: false,
                convertPdf: async (file: File) => file,
                ...on('click'),
            }),
        acting: (root) => $(root, '[role="button"]'),
        event: 'click',
    },
    {
        family: 'chip',
        part: 'the remove button',
        mount: () => h(Chip, { label: 'road bike', kind: 'removable', ...on('click') }),
        acting: (root) => $(root, '[data-slot="chip-remove"]'),
        event: 'click',
    },
    {
        family: 'location-field',
        part: 'the Clear button',
        mount: () =>
            h(LocationField, {
                'aria-label': 'Pick-up point',
                modelValue: { lat: 1, lng: 2 },
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="location-field"] button'),
        event: 'click',
    },
    {
        family: 'numeric-keypad',
        part: 'a key',
        mount: () => h(NumericKeypad, { modelValue: '', ...on('click') }),
        acting: (root) => $(root, '[data-key="7"]'),
        event: 'click',
    },
    {
        family: 'radio-group',
        part: 'an option',
        mount: () =>
            h(RadioGroup, {
                options: [{ value: 'a', label: 'A' }],
                groupLabel: 'Group',
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="radio-option"]'),
        event: 'click',
    },
    {
        family: 'radio-group',
        part: 'a card',
        mount: () =>
            h(ChoiceCards, {
                options: [{ value: 'a', label: 'A' }],
                groupLabel: 'Group',
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="choice-card"]'),
        event: 'click',
    },
    {
        family: 'board',
        part: 'a card',
        mount: () =>
            h(Board, {
                columns: [{ id: 'bench', title: 'On the bench' }],
                cards: [{ id: '1042', columnId: 'bench', label: '#1042' }],
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="board-card"]'),
        event: 'click',
    },
    {
        family: 'repeatable-rows',
        part: 'the add button',
        mount: () => h(KeyValueRows, { modelValue: [], ...on('click') }),
        acting: (root) => $(root, '[data-slot="repeatable-rows-add"] button'),
        event: 'click',
    },
    {
        family: 'rule-builder',
        part: 'Add a rule',
        mount: () =>
            h(RuleBuilder, {
                fields: [{ key: 'job.note', label: 'Note', type: 'text' }],
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="rule-builder-add-rule"]'),
        event: 'click',
    },
    {
        family: 'workflow-builder',
        part: 'a row',
        mount: () =>
            h(WorkflowBuilder, {
                modelValue: {
                    version: 1,
                    trigger: null,
                    steps: [{ key: 'w', kind: 'wait', settings: {} }],
                },
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="workflow-row"][data-key="w"]'),
        event: 'click',
    },
    {
        family: 'sortable-list',
        part: 'a handle',
        mount: () =>
            h(SortableList, {
                items: [{ id: 'lube', label: 'Lube chain' }],
                label: 'Checklist',
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="sortable-list-handle"]'),
        event: 'click',
    },
    {
        family: 'dashboard-grid',
        part: 'a move handle',
        mount: () =>
            h(DashboardGrid, {
                modelValue: [
                    { id: 'bench', label: 'On the bench', x: 0, y: 0, w: 3, h: 2 },
                    { id: 'ready', label: 'Ready for pick-up', x: 3, y: 0, w: 3, h: 2 },
                ],
                label: 'Workshop overview',
                editing: true,
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="dashboard-grid-move"]'),
        event: 'click',
    },
    {
        family: 'change-diff',
        part: 'the show more button',
        mount: () =>
            h(ChangeDiff, {
                changes: [{ field: 'Work done', before: 'a long text', after: 'a longer text' }],
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="change-diff-toggle"]'),
        event: 'click',
    },
    {
        family: 'log-viewer',
        part: 'the log',
        mount: () => h(LogViewer, { lines: ['Read 412 rows'], label: 'Log', ...on('keydown') }),
        acting: (root) => $(root, '[data-slot="log-viewer-log"]'),
        event: 'keydown',
        init: { key: 'Home' },
    },
    {
        family: 'diff-view',
        part: 'a fold row',
        mount: () =>
            h(DiffView, {
                before: ['a', ...Array.from({ length: 20 }, (_, i) => `line ${i}`), 'b'].join('\n'),
                after: ['A', ...Array.from({ length: 20 }, (_, i) => `line ${i}`), 'B'].join('\n'),
                label: 'Changes',
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="diff-view-fold"]'),
        event: 'click',
    },
    {
        family: 'timeline',
        part: 'the load-more button',
        mount: () =>
            h(Timeline, {
                items: [{ id: 1, at: 0, text: 'started work' }],
                hasMore: true,
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="timeline-more"] button'),
        event: 'click',
    },
    {
        family: 'copy',
        part: "the field's reveal toggle",
        mount: () => h(CopyField, { value: 'wk_test_4f9a', masked: true, ...on('click') }),
        acting: (root) => $(root, '[data-slot="copy-field-reveal"]'),
        event: 'click',
    },
    {
        family: 'copy',
        part: "the snippet's copy button",
        mount: () => h(CodeSnippet, { code: 'workshop-labels print', ...on('click') }),
        acting: (root) => $(root, '[data-slot="copy-button"]'),
        event: 'click',
    },
    {
        family: 'rating',
        part: 'a star',
        mount: () => h(Rating, { modelValue: 2, ...on('click') }),
        acting: (root) => $(root, '[data-star="3"]'),
        event: 'click',
    },
    {
        family: 'slider',
        part: 'a thumb',
        mount: () => h(Slider, { modelValue: 30, 'aria-label': 'Spare tubes', ...on('keydown') }),
        acting: (root) => $(root, '[data-slot="slider-thumb"]'),
        event: 'keydown',
        init: { key: 'ArrowRight' },
    },
    {
        family: 'slider',
        part: 'the number field',
        mount: () =>
            h(Slider, {
                modelValue: 4,
                min: 2,
                max: 8,
                editable: true,
                'aria-label': 'Tyre pressure',
                ...on('keydown'),
            }),
        acting: (root) => $(root, '[data-slot="slider-field-input"]'),
        event: 'keydown',
        init: { key: 'ArrowUp' },
    },
    {
        family: 'rich-editor',
        part: 'a toolbar button',
        mount: () => h(RichEditor, { modelValue: '<p>Hi</p>', ...on('click') }),
        acting: (root) => $(root, '[data-slot="rich-editor"] button'),
        event: 'click',
    },
    {
        family: 'code-editor',
        part: 'the editing surface',
        mount: () => h(CodeEditor, { modelValue: 'a', ...on('click') }),
        acting: (root) => $(root, '.cm-content'),
        event: 'click',
    },
    {
        family: 'chart',
        part: 'the canvas',
        mount: () => h(BarChart, { labels: ['a'], values: [1], ...on('click') }),
        acting: (root) => $(root, 'canvas'),
        event: 'click',
    },
    {
        family: 'chart',
        part: "the line chart's plot",
        mount: () =>
            h(LineChart, { label: 'L', timestamps: [0, 1], series: [line], ...on('keydown') }),
        acting: (root) => $(root, '[data-slot="line-chart-plot"]'),
        event: 'keydown',
        init: { key: 'ArrowRight' },
    },
    {
        family: 'chart',
        part: "the line chart's legend button",
        mount: () =>
            h(LineChart, { label: 'L', timestamps: [0, 1], series: [line], ...on('click') }),
        acting: (root) => $(root, '[data-slot="line-chart-series"]'),
        event: 'click',
    },
    {
        family: 'chart',
        part: "the scatter chart's plot",
        mount: () =>
            h(ScatterChart, {
                label: 'S',
                xLabel: 'X',
                yLabel: 'Y',
                series: [{ id: 's', label: 'S', points: [{ x: 1, y: 1 }] }],
                ...on('keydown'),
            }),
        acting: (root) => $(root, '[data-slot="scatter-chart-plot"]'),
        event: 'keydown',
        init: { key: 'ArrowRight' },
    },
    {
        family: 'chart',
        part: "the scatter chart's legend button",
        mount: () =>
            h(ScatterChart, {
                label: 'S',
                xLabel: 'X',
                yLabel: 'Y',
                series: [{ id: 's', label: 'S', points: [{ x: 1, y: 1 }] }],
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="scatter-chart-series"]'),
        event: 'click',
    },
    {
        family: 'chart',
        part: "the stacked chart's plot",
        mount: () =>
            h(StackedBarChart, {
                labels: ['a', 'b'],
                datasets: [{ label: 'S', values: [1, 2] }],
                tooltip: 'column',
                label: 'S',
                ...on('keydown'),
            }),
        acting: (root) => $(root, '[data-slot="stacked-bar-chart-plot"]'),
        event: 'keydown',
        init: { key: 'ArrowRight' },
    },
    {
        family: 'chart',
        part: "the combo chart's plot",
        mount: () =>
            h(ComboChart, {
                label: 'C',
                labels: ['a', 'b'],
                bars: [{ id: 'b', label: 'B', values: [1, 2] }],
                lines: [{ id: 'l', label: 'L', values: [2, 1], role: '--series-1' }],
                ...on('keydown'),
            }),
        acting: (root) => $(root, '[data-slot="combo-chart-plot"]'),
        event: 'keydown',
        init: { key: 'ArrowRight' },
    },
    {
        family: 'chart',
        part: "the combo chart's legend button",
        mount: () =>
            h(ComboChart, {
                label: 'C',
                labels: ['a'],
                bars: [{ id: 'b', label: 'B', values: [1] }],
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="combo-chart-series"]'),
        event: 'click',
    },
    {
        family: 'callout',
        part: 'the dismiss control',
        mount: () => h(Callout, { dismissible: true, ...on('click') }),
        acting: (root) => $(root, '[data-slot="callout-dismiss"]'),
        event: 'click',
    },
    {
        family: 'disclosure',
        part: "the summary button's click",
        mount: () => h(Disclosure, { summary: 'Parts used', ...on('click') }),
        acting: (root) => $(root, '[data-slot="disclosure-trigger"]'),
        event: 'click',
    },
    {
        family: 'empty-state',
        part: "the retry button's click",
        mount: () => h(EmptyState, { variant: 'error', onRetry: () => {}, ...on('click') }),
        acting: (root) => $(root, '[data-slot="empty-state-actions"] button'),
        event: 'click',
    },
    {
        family: 'message-list',
        part: "the listbox's keys",
        mount: () =>
            h(MessageList, {
                label: 'Workshop',
                messages: [
                    {
                        key: 'm1',
                        sender: 'Mara Linden',
                        subject: 'Chain',
                        date: '2026-12-18T08:00:00Z',
                    },
                ],
                ...on('keydown'),
            }),
        acting: (root) => $(root, '[data-slot="message-list"] [role="listbox"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
    },
    {
        family: 'message-list',
        part: "the head's clear button",
        mount: () =>
            h(MessageListHead, {
                messages: [
                    {
                        key: 'm1',
                        sender: 'Mara Linden',
                        subject: 'Chain',
                        date: '2026-12-18T08:00:00Z',
                    },
                ],
                selected: ['m1'],
                ...on('click'),
            }),
        acting: (root) =>
            $(root, '[data-slot="message-list-head"] [aria-label="Clear the selection"]'),
        event: 'click',
    },
    {
        family: 'chat',
        part: "the conversation list's keys",
        mount: () =>
            h(ConversationList, {
                label: 'Chats',
                conversations: [{ key: 'c1', name: 'Workshop team', kind: 'room' }],
                ...on('keydown'),
            }),
        acting: (root) => $(root, '[data-slot="conversation-list"] [role="listbox"]'),
        event: 'keydown',
        init: { key: 'ArrowDown' },
    },
    {
        family: 'chat',
        part: "the stream's keys",
        mount: () =>
            h(ChatStream, {
                label: 'Messages',
                messages: [
                    {
                        key: 'm1',
                        author: { id: 'a', name: 'Mara Linden' },
                        date: '2026-12-18T08:00:00Z',
                        text: 'Chain',
                    },
                    {
                        key: 'm2',
                        author: { id: 'a', name: 'Mara Linden' },
                        date: '2026-12-18T08:01:00Z',
                        text: 'Fixed',
                    },
                ],
                ...on('keydown'),
            }),
        acting: (root) => $(root, '[data-slot="chat-message"][data-chat-key="m2"]'),
        event: 'keydown',
        init: { key: 'ArrowUp' },
    },
    {
        family: 'message-reader',
        part: "the header's recipient toggle",
        mount: () =>
            h(MessageHeader, {
                subject: 'Chain',
                from: { name: 'Mara Linden', address: 'mara@spokeworks.example' },
                to: [
                    { address: 'a@spokeworks.example' },
                    { address: 'b@spokeworks.example' },
                    { address: 'c@spokeworks.example' },
                    { address: 'd@spokeworks.example' },
                ],
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-slot="message-header-more"]'),
        event: 'click',
    },
    {
        family: 'message-reader',
        part: "the body's Show them button",
        mount: () =>
            h(MessageBody, {
                html: '<img src="https://spokeworks.example/a.jpg" alt="Chain">',
                ...on('click'),
            }),
        acting: (root) => $(root, '[data-remote="show"]'),
        event: 'click',
    },
    {
        family: 'toast',
        part: 'a toast inside the viewport',
        mount: () => {
            toast.success('Saved');
            return h(ToastHost, { ...on('click') });
        },
        acting: (root) => $(root, '[data-testid="toast-host"] [data-toast-id]'),
        event: 'click',
    },
];

/** The element whose own Vue listener for `event` is the consumer's handler. */
function hostsOf(root: Element, event: string): Element[] {
    const key = `on${event[0]!.toUpperCase()}${event.slice(1)}`;
    return [...root.querySelectorAll('*')].filter((el) => {
        const symbol = Object.getOwnPropertySymbols(el).find((s) => s.description === '_vei');
        const invoker = symbol
            ? (el as unknown as Record<symbol, Record<string, { value: unknown }>>)[symbol]?.[key]
            : undefined;
        const value = invoker?.value;
        return value === consumer || (Array.isArray(value) && value.includes(consumer));
    });
}

const hostOf = (root: Element, event: string) => hostsOf(root, event)[0];

const NO_OWN_EVENTS = [
    'click',
    'dblclick',
    'keydown',
    'keyup',
    'pointerdown',
    'pointerup',
    'pointermove',
    'mousedown',
    'contextmenu',
    'input',
    'change',
    'focus',
    'blur',
    'error',
    'load',
];

/**
 * Mounts a part with the consumer's listener on every event in `NO_OWN_EVENTS`, and returns where
 * each listener landed: the elements that hold it and how many listeners each holds for that event.
 * It uses a plain app, not the test utilities' wrapper, which adds listeners of its own.
 */
async function landing(
    mountOne: () => VNode,
): Promise<{ event: string; tag: string; listeners: number; alone: boolean }[]> {
    const container = document.createElement('div');
    document.body.append(container);
    const seenOn = new Map<Element, Map<string, number>>();
    const original = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (
        this: EventTarget,
        type: string,
        ...rest: never[]
    ) {
        if (this instanceof Element) {
            const counts = seenOn.get(this) ?? new Map<string, number>();
            counts.set(type, (counts.get(type) ?? 0) + 1);
            seenOn.set(this, counts);
        }
        return (original as (...args: unknown[]) => void).call(this, type, ...rest);
    } as typeof original;
    const app = createApp({ render: () => mountOne() });
    try {
        app.mount(container);
        await wait();
    } finally {
        EventTarget.prototype.addEventListener = original;
    }
    const found = [];
    for (const event of NO_OWN_EVENTS) {
        for (const host of hostsOf(document.body, event)) {
            const key = `on${event[0]!.toUpperCase()}${event.slice(1)}`;
            const symbol = Object.getOwnPropertySymbols(host).find(
                (x) => x.description === '_vei',
            )!;
            const invoker = (host as unknown as Record<symbol, Record<string, { value: unknown }>>)[
                symbol
            ]![key]!;
            const listeners = seenOn.get(host)?.get(event) ?? 0;
            found.push({
                event,
                tag: host.tagName.toLowerCase(),
                listeners,
                alone: invoker.value === consumer && listeners === 1,
            });
        }
    }
    app.unmount();
    container.remove();
    return found;
}

// ---------------------------------------------------------------------------------------------
// The four lists. A family's directory under `src/components/` has to be in `ROWS` (a part of it
// has a row above) or in one of these four. Each list is pinned by name below, so adding a
// family to one is a visible edit to this file. A fifth, `GUARD_FIRST`, names a part whose
// guard runs ahead of the consumer on purpose; it holds no family on its own, because the part is
// in one of the four as well. A sixth, `DOCUMENT_LEVEL`, names the families whose listener on the
// document runs ahead of every consumer listener; it holds no family on its own either.
// ---------------------------------------------------------------------------------------------

/** Exception A: the consumer's listener lands on an ancestor of the element that acts. */
const ANCESTOR: Record<string, string> = {
    'address-field': 'The edit button acts; a consumer listener lands on the root grid around it.',
    breadcrumbs:
        "The more button acts, a press on it runs the trigger's own first; a consumer listener lands on the nav around the list.",
    callout: 'The dismiss control acts; a consumer listener lands on the callout around it.',
    card: "The title's link acts; a consumer listener lands on the card around it.",
    disclosure: 'The summary button acts; a consumer listener lands on the root around it.',
    'empty-state':
        'The built-in reset and retry buttons act; a consumer listener lands on the block around them.',
    chat: "The conversation list's listbox and its rows, and the stream's messages and their controls, act; a consumer listener lands on the list's or the stream's root around them. A message drawn alone runs its own keys after the consumer's (in the rows above).",
    'message-reader':
        "The header's toggle and its action buttons, and the body's banner buttons, act; a consumer listener lands on the header's or the body's root around them, never on the frame.",
    'message-list':
        "The listbox's keydown and the rows' click and dblclick act; a consumer listener lands on the root around them. The head's box and its clear button act; on a head drawn apart, a consumer listener lands on the head's root around them.",
    'filter-bar':
        "The folded bar's Filter button, Reset and the pills' remove buttons act; a consumer listener lands on the bar's root or on the active filters' root around them. The count has no listener of its own.",
    chart: "The canvas takes the chart library's listeners, and the line chart's plot and legend buttons and the stacked chart's plot box their own; a consumer listener lands on the wrapping div.",
    'code-editor':
        "The editing surface takes the editor library's listeners; a consumer listener lands on the root.",
    'change-diff':
        'The show more button acts; a consumer listener lands on the root around the rows.',
    'radio-group':
        'An option or a card acts; a consumer listener lands on the group around the options.',
    'diff-view':
        'The fold rows, Show all and the layout switch act; a consumer listener lands on the root around them.',
    'log-viewer':
        "The log's own scroll and key listeners, and the toolbar's controls, act; a consumer listener lands on the root around them.",
    chip: 'The remove button acts; a consumer listener lands on the chip around it.',
    copy: "The field's reveal toggle and the snippet's copy button act; a consumer listener lands on the field or the snippet around them.",
    comments: "The composer's send button acts; a consumer listener lands on the composer's root.",
    'data-table':
        "A row click and a row key (own listeners on private rows) act on the row; a right-click and the menu key on a row with no menu of the table's own go to `rowContextmenu`, preventing nothing; a consumer listener lands on the table's root.",
    'image-upload':
        'The dropzone inside acts; a consumer listener lands on the root around the dropzone.',
    nav: 'Each row acts; a consumer listener lands on the column around the rows.',
    pagination: 'The page buttons act; a consumer listener lands on the root around them.',
    'location-field':
        'The Clear, locate and map buttons act; a consumer listener lands on the group around them.',
    'numeric-keypad': 'Each key acts; a consumer listener lands on the group around the keys.',
    'pin-field':
        'Each box acts; a consumer listener lands on the group around the boxes. With variant single the one input takes it, and has a row above. With confirm the second row takes none.',
    rating: 'A star acts; a consumer listener on the root is an ancestor of the stars.',
    slider: "A thumb and the control row act, through the slider engine's listeners and the slider's own capture-phase ones on the row, and the number field acts through its own; a consumer listener lands on the root around them.",
    'rich-editor':
        'The toolbar buttons and the editing surface act; a consumer listener lands on the root.',
    'segmented-choice':
        'Each option acts; a consumer listener lands on the group around the options.',
    board: "A card and the collapse buttons act, a card's handle also by a pointer drag, whose engine listens on the window and, on the root, prevents a held finger's contextmenu and a dragging finger's touchmove without stopping them; a consumer listener lands on the root around the columns.",
    'repeatable-rows':
        "The add, remove and reorder buttons and the caller's controls act, a reorder button also by a pointer drag, whose engine listens on the window and, on the group, prevents a held finger's contextmenu and a dragging finger's touchmove without stopping them; a consumer listener lands on the group around the rows.",
    'rule-builder':
        'Add a rule, Add a group, the remove buttons and every shipped field of a rule act; a consumer listener lands on the root around them.',
    'workflow-builder':
        "A row, its handle and its buttons, a block, the head's buttons and every shipped field of the side panel act, a handle also by a pointer drag, whose engine listens on the window and, on the outline, prevents a held finger's contextmenu and a dragging finger's touchmove without stopping them; a consumer listener lands on the root around them.",
    'sortable-list':
        "A handle and the move buttons act, a handle also by a pointer drag, whose engine listens on the window and, on the root, prevents a held finger's contextmenu and a dragging finger's touchmove without stopping them; a consumer listener lands on the root around the list; a `SortableGroup`'s root is an ancestor of its lists, and its engine prevents a held finger's contextmenu and a dragging finger's touchmove there without stopping them.",
    'dashboard-grid':
        "A move handle and a resize handle act, each also by a pointer drag, whose engine listens on the window and, on the root, prevents a held finger's contextmenu and a dragging finger's touchmove without stopping them; a consumer listener lands on the root around the grid.",
    'split-button': 'The two buttons act; a consumer listener lands on the group around them.',
    stepper:
        "A step's button acts, a press on it runs the button's own first; a consumer listener lands on the list around the steps.",
    tabs: "A tab acts, and the list's capture-phase keydown, pointerdown and mousedown and its focusout only note the change's source and the key, which the change it makes cancels; a link of a link bar is drawn by the router's link; a consumer listener lands on the root around the list.",
    timeline:
        "The load-more button and a group's toggle act; a consumer listener lands on the root around the lists.",
    'timer-chip':
        "A control's button acts, a press on the stop button runs the button's own first; a consumer listener lands on the root around the chip. While `stopping`, stop and pause or resume refuse the press in the capture phase, as a busy button does, and it goes no further, so the root's listener does not hear it.",
    toast: "A toast's own controls act; a consumer listener lands on the viewport around the toasts.",
    'update-notice':
        "The notice's buttons act; a consumer listener lands on the notice around them.",
};

/** Exception B: runs the consumer first, and still acts after the consumer's `preventDefault()`. */
const KEEPS_ACTING: Record<string, string> = {
    checkbox:
        'The engine does not read defaultPrevented on a press; the React twin vetoes, this one toggles.',
    switch: 'The engine does not read defaultPrevented on a press; the React twin vetoes, this one toggles.',
};

/** Exception C: engine internals that are not brought under the rule. */
const ENGINE_INTERNAL: Record<string, string> = {
    dialog: "The content's capture-phase pointerdown, focus and blur listeners are the dismissable layer's flag setters; they stay the engine's and run before a consumer's capture listener of the same name. The content's keydown runs the consumer first (rows above), and so do the four families that draw one.",
    menu: "The panel's capture-phase pointerdown, focus and blur listeners are the dismissable layer's flag setters, and its keydown starts with the focus scope's, which in a modal menu prevents Tab's default ahead of a consumer's handler whenever Tab would leave the panel (the panel itself holding the focus, or the last tabbable element inside it), the default the menu's own handler prevents on Tab anyway; both stay the engine's. The menu's own key handler runs after the consumer's (row above), and a sub-panel's scope never traps.",
    nav: "A NavItem with `to`, alone or in NavSidebar's slot, in an application that registers a RouterLink (or gives a link door a component, which takes the consumer's listeners the same way and whose own order is its own): the consumer's listeners fall through to the RouterLink, which draws the anchor with its own click handler ahead of them. Measured against vue-router 4.6.5: the router starts the navigation first and calls preventDefault(), then the consumer's click handler runs, and its preventDefault() vetoes nothing. Bringing it under the rule would mean drawing the anchor through the router's custom slot and restating the active classes the router writes; not done. With no router the row is a plain anchor with no listener of its own, except where a link door's navigate routes the press (row above) and in a drawer that closes on navigation, where its own click runs after the consumer's (row above); a listener given to NavSidebar itself lands on the column (ancestor list).",
    'popover-panel':
        "The panel's capture-phase pointerdown, focus and blur listeners are the dismissable layer's flag setters; they stay the engine's and run before a consumer's capture listener of the same name. The panel's keydown runs the consumer first (rows above).",
    select: "The list's capture-phase pointerdown, focus and blur listeners are the dismissable layer's flag setters and stay the engine's; and the item-aligned list never hands its listeners to a child, so its keydown is consumer-first in effect only, the engine's own order (row above), with the consumer's handler guarded to run once per event.",
};

/**
 * Exception D: a guard of the part's own that runs before the consumer's listener and swallows
 * the event it refuses. A handler that ran first could not be told the event was refused.
 */
const GUARD_FIRST: Record<string, string> = {
    button: "While `loading`, and while disabled with a `disabledReason`, the same capture-phase listeners refuse the click, the middle click, Enter, Space, ArrowDown, ArrowUp and the pointer going down, ahead of the consumer's listener for the same event, capture or bubble; Tab and Escape pass. Neither busy nor given a reason, it has no listener of its own.",
};

/**
 * Exception E: a listener on the document, in the capture phase, so it runs before any listener
 * a consumer can give the part. It holds no family on its own: each is in `ROWS` as well. All of
 * them are core's (`rowMenu.ts`), one copy shared by both packages, and they are on the document
 * only while a part needs them.
 */
const DOCUMENT_LEVEL: Record<string, string> = {
    'row-actions':
        "While a row menu is open, a capture-phase contextmenu listener finds the target under the press (the modal menu made the page inert, so the press reaches the root element) and switches or moves the menu; it prevents the browser's menu before a consumer's listener on the target runs. While any target is registered or a watch is held, capture-phase pointerdown and keydown listeners note a secondary press and the selection at that moment, and forget it on any other press or key; they prevent nothing.",
    'context-menu':
        "The same two as row-actions: a target is registered with core's registry, and the open menu is the row actions' menu.",
    'data-table':
        "The same two as row-actions: each body row with actions is registered with core's registry, and the open menu is the row actions' menu. A drag of rows adds capture-phase dragend and drop listeners that let the faded rows go, and a drop mark a capture-phase dragend listener that lets the mark go; they prevent nothing. While the table is mounted it also holds a press watch (`watchMenuPresses`), so the capture-phase pointerdown and keydown listeners stay on the document with no row menu; they prevent nothing.",
    'sortable-tree':
        "The same two as row-actions: each row is registered with core's registry while it has a menu, and the open menu is the row actions' menu. While a row is carried by the keyboard, core's carry guard listens for Escape on the window in the capture phase; a pointer drag's listeners are the pointer engine's, on the window.",
    'tree-diagram':
        "While a node is carried by the keyboard, core's carry guard listens for Escape on the window in the capture phase; a pointer drag's listeners are the pointer engine's, on the window, and the open menu is the row actions' menu.",
    'network-graph': "The open menu is the row actions' menu; the graph itself adds none.",
    'tree-nav':
        "The same two as row-actions: each row is registered with core's registry while the tree has actions, and the open menu is the row actions' menu. A drag adds a document dragend listener, which prevents nothing.",
};

/** No own handler on any element a consumer's listener reaches (measured below). */
const NO_OWN_HANDLER: Record<string, string> = {
    'availability-grid':
        "The root is a bare div: a consumer listener lands there alone. The toolbar's buttons, the handles' keydown and pointerdown, the band's and the edges' pointerdown, a row's click (which calls the `onSlotPress` prop, written `@slot-press`, where it is given), a block button's click, keydown and focus (which call the `onBlockPress` prop, written `@block-press`, where it is given), a phone's bar's click, pointerdown, pointerup, pointercancel and pointerleave (the tap's slop and the pressed ring), the day columns' grid keydown and their cells' click and focus, a day entry's and a day list row's click and keydown, the \"+n\" button's keydown and its panel's list keydown, and the retry button's click are on internal elements no consumer listener reaches; a drag's own listeners are the pointer engine's, on the window.",
    badge: 'One span with no listener; a consumer listener is its only one.',
    'blocking-screen':
        "The page form's root has no listener of its own. The overlay's hold (core's blockDocument) listens on window, and on the layer only after the consumer's listeners are bound.",
    'build-stamp': 'One paragraph with no listener.',
    button: 'A bare primitive element: no listener of its own, unless it is busy or disabled with a reason (GUARD_FIRST).',
    'calendar-view':
        "The root is a bare div: a consumer listener lands there alone. The grid's keydown, the day cells' focus, the month cells' click and the event buttons' click and keydown are on internal elements no consumer listener reaches. An event link's own click is the link door's, on an internal element no consumer listener reaches. In the compact presentation the strip's keydown, its days' click and the rows' click and keydown are on internal elements as well.",
    meter: 'A div with a head and a track, or a list of them, and no listener of its own; a consumer listener lands on the root.',
    'progress-bar':
        'A bar, a head and a status line with no listener of its own; a consumer listener lands on the root.',
    'task-list':
        "TaskList: a list root with no listener of its own for a consumer's events; the actions' handlers are on their buttons inside it. The root's pointerenter, pointerleave, focusin and focusout only hold the clearing timers and note the focused action, and act on nothing a consumer could veto. TaskTray's trigger is a popover trigger, a row above.",
    'month-navigator':
        "The root is a bare div: a consumer listener lands there alone. The chevrons' click, the grid's keydown and the days' and week numbers' click and focus are on internal elements no consumer listener reaches.",
    containers: 'Box and Section are bare divs: no listener of their own.',
    'description-list':
        'The root is a bare div: no listener of its own. The copy buttons inside it are the copy family, which is measured there.',
    'detail-layout':
        "Two divs around the slots; a consumer's listener lands on the root, which has none of its own.",
    'file-preview': 'A div around an image whose own listener is on the image, not on the root.',
    'form-field': "A div around the field: no listener of its own; the field is the consumer's.",
    frames: 'The three frames are bare divs: no listener of their own.',
    'json-viewer':
        "The root is a bare div: no listener of its own. The fold buttons inside the region and the toolbar's field and buttons are private, and the copy buttons are the copy family, which is measured there.",
    icon: "Thirty svg wrappers that bind the caller's attributes last and own no listener.",
    keycap: 'A span of kbd elements: no listener of its own.',
    'page-header':
        "Divs, a heading and a link drawn through the door; a consumer's listener lands on the wrapper, which has none of its own.",
    prose: 'A bare div around the content, and a bare div around a table: no listener of its own.',
    'qr-code':
        'One span around an svg, a skeleton or a sentence: no listener of its own, in any state.',
    'record-avatar':
        'A div with an image or initials: no listener on the element a consumer reaches.',
    'save-bar':
        "A wrapper around the status and the buttons; a consumer's listener lands on the root, which has none of its own (Discard's is on its button).",
    'result-window':
        "The trigger is a native button with no listener of its own. The window's content runs the consumer first (rows above).",
    session:
        'The idle timer is a bare div. The dialogs are two Dialog parts in a fragment root, so a consumer listener lands on no element (Vue warns): there is no same-element order to keep.',
    'segmented-bar': 'A bar and a legend with no listener; a consumer listener lands on the root.',
    'distribution-chart':
        "Each root is a bare group: a consumer listener lands there alone. The marks' focus and pointerenter, their group's keydown, focusout, pointerdown and pointerleave, the Chart and Table choice and the retry button are on internal elements no consumer listener reaches.",
    'funnel-chart':
        "The root is a bare group: a consumer listener lands there alone. The steps' focus, pointerenter and click, their group's keydown, focusout, pointerdown and pointerleave, the Chart and Table choice and the retry button are on internal elements no consumer listener reaches.",
    'waterfall-chart':
        "The root is a bare group: a consumer listener lands there alone. The steps' focus and pointerenter, their group's keydown, focusout, pointerdown and pointerleave, the Chart and Table choice and the retry button are on internal elements no consumer listener reaches.",
    heatmap:
        "Each root is a bare group: a consumer listener lands there alone. The cells' focus, pointerenter and click, their grid's keydown, focusout, pointerdown and pointerleave, the Chart and Table choice, the table's buttons and the retry button are on internal elements no consumer listener reaches.",
    'sankey-chart':
        "The root is a bare group: a consumer listener lands there alone. The nodes' focus, pointerenter and click, their group's keydown, focusout, pointerdown and pointerleave, the Chart and Table choice and the retry button are on internal elements no consumer listener reaches.",
    'pie-chart':
        "The root is a bare group: a consumer listener lands there alone. The slices' focus, pointerenter and click, their group's keydown, focusout, pointerdown and pointerleave, the Chart and Table choice and the retry button are on internal elements no consumer listener reaches.",
    'treemap-chart':
        "Each root is a bare group: a consumer listener lands there alone. The tiles' and the arcs' focus, pointerenter and click, their group's keydown, focusout, pointerdown and pointerleave, the trail's and the centre's buttons, the Chart and Table choice and the retry button are on internal elements no consumer listener reaches.",
    'radar-chart':
        "The root is a bare group: a consumer listener lands there alone. The axes' focus and pointerenter, their group's keydown, focusout and pointerleave, the legend's buttons, the Chart and Table choice and the retry button are on internal elements no consumer listener reaches.",
    'timeline-rows':
        "The root is a bare div: a consumer listener lands there alone. The blocks' keydown, keyup, focus, focusout, pointerdown, click and dblclick are on internal buttons no consumer listener reaches, and their hit areas' pointerdown, click and dblclick on internal spans beside them; the pointer engine guards the box inside the root, and a drag's and a carry's own listeners are on the window.",
    'selection-bar':
        "The root is a bare div: a consumer listener lands there alone. The bar's own Escape is on the group inside it, which takes that key before the root hears it, and its buttons, links and menus are private.",
    'section-nav':
        "A consumer's listener lands on the nav, which has none of its own: the links' and the narrow trigger's are inside it.",
    settings:
        "A row, a card, a figure, a list, its items and a block around the slots; a consumer's listener lands on the root of each, which has none of its own.",
    sparkline: 'One svg with no listener of its own; a consumer listener is its only one.',
    spinner: 'One svg, or a status span around it and its words: no listener of its own on either.',
    table: "The table's parts are bare table elements: no listener of their own.",
};

// ---------------------------------------------------------------------------------------------
// What is already consumer-first.
// ---------------------------------------------------------------------------------------------

describe("where a consumer's handler already runs first", () => {
    for (const row of ROWS) {
        it(`${row.family}: ${row.part}, ${row.event}`, async () => {
            const plain = await run(row, false);
            expect(plain.calls).toBe(1);
            // The own effect had not happened when the consumer's handler ran, and has by the end.
            expect(plain.atConsumer).toBe(false);
            expect(plain.after).toBe(true);

            if (row.veto === undefined) return;
            expect(row.applied).toBeDefined();
            // The own action takes place without a veto, so a vetoed run that shows it did not is
            // not a selector that never sees it.
            expect(plain.applied).toBe(true);
            const vetoed = await run(row, true);
            expect(vetoed.calls).toBe(1);
            expect(vetoed.atConsumer).toBe(false);
            // `engine`: the engine reads defaultPrevented and the own action stops. `guard`: the
            // part's own guard stands down. `none`: it acts.
            expect(vetoed.applied).toBe(row.veto === 'none');
        });
    }
});

function actingExists(row: AncestorRow): boolean {
    try {
        row.acting(document.body);
        return true;
    } catch {
        return false;
    }
}

describe("where the consumer's listener lands on an ancestor of the part that acts", () => {
    for (const row of ANCESTOR_ROWS) {
        it(`${row.family}: ${row.part}, ${row.event}`, async () => {
            expect(Object.keys(ANCESTOR)).toContain(row.family);
            probe.calls = 0;
            probe.effect = undefined;
            probe.prevent = false;
            // The consumer's element holds no other listener for the event: the only listener
            // the part's own code put there, if any, would be counted beside the consumer's.
            const placed = (await landing(row.mount)).filter((found) => found.event === row.event);
            expect(placed.length).toBeGreaterThan(0);
            expect(placed.filter((found) => !found.alone)).toEqual([]);
            const wrapper = mount(defineComponent({ render: () => row.mount() }), {
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await flushPromises();
            // The editors build their surface after the mount, so the part that acts is waited for
            // on a real timer (a frame poll never fires in a hidden pane).
            for (let waited = 0; waited < 5000 && !actingExists(row); waited += 25) await wait(25);
            // Vue drops an event dispatched in the render's own tick, so the part that acts is
            // given a moment even when it was there at once.
            await wait();
            const host = hostOf(document.body, row.event)!;
            const acting = row.acting(document.body);
            expect(host).toBeDefined();
            // The part that acts is a descendant of the consumer's element, so the platform's own
            // order applies: the part first, then the consumer. Nothing the consumer does can veto
            // what the part already did.
            expect(host).not.toBe(acting);
            expect(host.contains(acting)).toBe(true);
            fire(acting, row.event, row.init);
            expect(probe.calls).toBe(1);
        });
    }
});

describe('where a part keeps acting after a veto', () => {
    it.each(Object.keys(KEEPS_ACTING))('%s has a row that asserts it', (family) => {
        expect(ROWS.some((row) => row.family === family && row.veto === 'none')).toBe(true);
    });
});

describe('where an engine internal is not brought under the rule', () => {
    // vue-router's RouterLink, as 4.6.5 draws it: an anchor whose own click handler navigates
    // unless the event was already prevented, then prevents it; the attributes it is given fall
    // through after its own props, so a consumer's click handler lands behind its own.
    const RouterLinkStandIn = defineComponent({
        name: 'RouterLink',
        props: { to: { type: String, required: true } },
        setup(props, { slots }) {
            return () =>
                h(
                    'a',
                    {
                        href: props.to,
                        onClick: (event: MouseEvent) => {
                            if (event.defaultPrevented) return;
                            event.preventDefault();
                            routerLog.push('router');
                        },
                    },
                    slots.default?.(),
                );
        },
    });
    const routerLog: string[] = [];

    it("nav: a lone row's RouterLink navigates before the consumer's click handler, which cannot veto it", async () => {
        expect(Object.keys(ENGINE_INTERNAL)).toContain('nav');
        for (const prevent of [false, true]) {
            routerLog.length = 0;
            const wrapper = mount(
                defineComponent({
                    render: () =>
                        h(
                            NavItem,
                            {
                                to: '/bench',
                                onClick: (event: Event) => {
                                    routerLog.push(`consumer, prevented ${event.defaultPrevented}`);
                                    if (prevent) event.preventDefault();
                                },
                            },
                            () => 'Bench',
                        ),
                }),
                {
                    global: { components: { RouterLink: RouterLinkStandIn } },
                    attachTo: document.body,
                },
            );
            await new Promise((resolve) => setTimeout(resolve, 10));
            wrapper
                .get('a')
                .element.dispatchEvent(
                    new MouseEvent('click', { bubbles: true, cancelable: true }),
                );
            expect(routerLog).toEqual(['router', 'consumer, prevented true']);
            wrapper.unmount();
        }
    });
});

describe('where a part has no own handler', () => {
    const mounts: Record<string, Record<string, () => VNode>> = {
        badge: { badge: () => h(Badge, onAll(NO_OWN_EVENTS), () => 'x') },
        'blocking-screen': {
            page: () => h(BlockingScreen, { title: 'Back shortly', ...onAll(NO_OWN_EVENTS) }),
        },
        'build-stamp': { stamp: () => h(BuildStamp, onAll(NO_OWN_EVENTS)) },
        button: { button: () => h(Button, onAll(NO_OWN_EVENTS), () => 'x') },
        'description-list': {
            list: () =>
                h(DescriptionList, {
                    items: [{ label: 'Customer', value: 'Mara Linden' }],
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'json-viewer': {
            viewer: () =>
                h(JsonViewer, {
                    value: { job: 1042, customer: { name: 'Mara Linden' } },
                    label: 'Job payload',
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        containers: {
            box: () => h(Box, onAll(NO_OWN_EVENTS), () => 'x'),
            section: () => h(Section, onAll(NO_OWN_EVENTS), () => 'x'),
        },
        'detail-layout': { layout: () => h(DetailLayout, onAll(NO_OWN_EVENTS), () => 'x') },
        'file-preview': {
            preview: () =>
                h(FilePreview, { previewUrl: 'x.png', hasFile: true, ...onAll(NO_OWN_EVENTS) }),
        },
        'form-field': {
            field: () =>
                h(
                    FormField,
                    { label: 'L', ...onAll(NO_OWN_EVENTS) },
                    { default: () => h('input') },
                ),
        },
        frames: {
            centred: () => h(FrameCentred, onAll(NO_OWN_EVENTS), () => 'x'),
            inspector: () =>
                h(FrameInspector, { panelTitle: 'Part', ...onAll(NO_OWN_EVENTS) }, () => 'x'),
            'list-detail': () =>
                h(FrameListDetail, { listLabel: 'Jobs', ...onAll(NO_OWN_EVENTS) }, () => 'x'),
            sidebar: () => h(FrameSidebar, onAll(NO_OWN_EVENTS), () => 'x'),
            split: () => h(FrameSplit, onAll(NO_OWN_EVENTS), { form: () => 'x' }),
        },
        icon: { star: () => h(StarIcon, onAll(NO_OWN_EVENTS)) },
        keycap: { keycap: () => h(Keycap, { keys: ['a'], ...onAll(NO_OWN_EVENTS) }) },
        'page-header': { header: () => h(PageHeader, { title: 'x', ...onAll(NO_OWN_EVENTS) }) },
        prose: {
            prose: () => h(Prose, onAll(NO_OWN_EVENTS), () => h('p', 'x')),
            'prose-table': () => h(ProseTable, onAll(NO_OWN_EVENTS), () => h('table')),
        },
        'qr-code': {
            code: () =>
                h(QrCode, {
                    value: 'https://example.test/pair',
                    label: 'Code for the workshop app',
                    ...onAll(NO_OWN_EVENTS),
                }),
            loading: () => h(QrCode, { value: '', label: 'x', ...onAll(NO_OWN_EVENTS) }),
        },
        'record-avatar': {
            avatar: () => h(RecordAvatar, { initials: 'AB', ...onAll(NO_OWN_EVENTS) }),
        },
        'selection-bar': {
            bar: () =>
                h(
                    SelectionBar,
                    { count: 3, ...onAll(NO_OWN_EVENTS) },
                    { default: () => 'Toolbar' },
                ),
        },
        'save-bar': { bar: () => h(SaveBar, { state: 'dirty', ...onAll(NO_OWN_EVENTS) }) },
        'result-window': {
            trigger: () =>
                h(ResultWindowTrigger, { label: 'Search', keys: ['K'], ...onAll(NO_OWN_EVENTS) }),
        },
        session: { idle: () => h(IdleTimer, { remainingMs: 1000, ...onAll(NO_OWN_EVENTS) }) },
        'availability-grid': {
            grid: () =>
                h(AvailabilityGrid, {
                    rows: [{ id: 'a', name: 'Jonas Weber' }],
                    date: '2026-12-09',
                    timeZone: 'UTC',
                    draft: { start: '2026-12-09T10:00:00Z', end: '2026-12-09T11:00:00Z' },
                    layout: 'full',
                    ...onAll(NO_OWN_EVENTS),
                }),
            phone: () =>
                h(AvailabilityGrid, {
                    rows: [
                        {
                            id: 'a',
                            name: 'Jonas Weber',
                            blocks: [
                                { start: '2026-12-09T10:00:00Z', end: '2026-12-09T11:00:00Z' },
                            ],
                        },
                    ],
                    date: '2026-12-09',
                    timeZone: 'UTC',
                    layout: 'compact',
                    onBlockPress: () => {},
                    ...onAll(NO_OWN_EVENTS),
                }),
            days: () =>
                h(AvailabilityGrid, {
                    rows: [
                        {
                            id: 'a',
                            name: 'Jonas Weber',
                            blocks: [
                                { start: '2026-12-09T10:00:00Z', end: '2026-12-09T11:00:00Z' },
                            ],
                        },
                    ],
                    date: '2026-12-09',
                    timeZone: 'UTC',
                    layout: 'full',
                    scale: 'days',
                    onBlockPress: () => {},
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'calendar-view': {
            month: () =>
                h(CalendarView, {
                    events: [{ id: 1, title: 'Wheel build', start: '2026-12-09T11:30:00Z' }],
                    date: '2026-12-09',
                    timeZone: 'UTC',
                    ...onAll(NO_OWN_EVENTS),
                }),
            compact: () =>
                h(CalendarView, {
                    events: [{ id: 1, title: 'Wheel build', start: '2026-12-09T11:30:00Z' }],
                    date: '2026-12-09',
                    timeZone: 'UTC',
                    layout: 'compact',
                    ...onAll(NO_OWN_EVENTS),
                }),
            links: () =>
                h(CalendarView, {
                    events: [{ id: 1, title: 'Wheel build', start: '2026-12-09T11:30:00Z' }],
                    date: '2026-12-09',
                    timeZone: 'UTC',
                    eventHref: () => '#w-1042',
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'month-navigator': {
            month: () =>
                h(MonthNavigator, {
                    date: '2026-12-09',
                    now: '2026-12-09T10:00:00Z',
                    timeZone: 'UTC',
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'progress-bar': {
            'progress-bar': () =>
                h(ProgressBar, { value: 31, label: 'Photos', ...onAll(NO_OWN_EVENTS) }),
        },
        'task-list': {
            'task-list': () =>
                h(TaskList, {
                    items: [{ id: 'photos', name: 'Uploading photos', state: 'running' }],
                    onCancel: () => undefined,
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        meter: {
            meter: () =>
                h(Meter, { value: 14, max: 40, label: 'Inner tubes', ...onAll(NO_OWN_EVENTS) }),
            'meter-list': () =>
                h(MeterList, {
                    items: [{ id: 'early', label: '08:00 to 12:00', value: 41 }],
                    label: 'Saturday opening hours',
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'timeline-rows': {
            rows: () =>
                h(TimelineRows, {
                    rows: [
                        {
                            id: 'bench-1',
                            label: 'Bench 1',
                            window: { start: '09:00', end: '15:00' },
                        },
                    ],
                    blocks: [
                        {
                            id: 'truing',
                            rowId: 'bench-1',
                            start: '09:00',
                            end: '10:00',
                            title: 'Wheel truing',
                        },
                    ],
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'distribution-chart': {
            box: () =>
                h(BoxPlot, {
                    label: 'Time on the bench',
                    groups: [{ id: 'brakes', label: 'Brakes', values: [1, 2, 3] }],
                    ...onAll(NO_OWN_EVENTS),
                }),
            histogram: () =>
                h(Histogram, {
                    label: 'Bill amounts',
                    values: [12, 18, 22],
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'funnel-chart': {
            funnel: () =>
                h(FunnelChart, {
                    label: 'From quote to paid',
                    steps: [{ id: 'quoted', label: 'Quotes sent', value: 220 }],
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'waterfall-chart': {
            waterfall: () =>
                h(WaterfallChart, {
                    label: 'Bill for job 2417',
                    steps: [{ id: 'labour', label: 'Labour', value: 180 }],
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        heatmap: {
            calendar: () =>
                h(CalendarHeatmap, {
                    label: 'Jobs finished',
                    days: { '2026-12-07': 5 },
                    start: '2026-12-07',
                    end: '2026-12-13',
                    ...onAll(NO_OWN_EVENTS),
                }),
            matrix: () =>
                h(MatrixHeatmap, {
                    label: 'Bikes checked in',
                    rows: [{ id: 'mon', label: 'Monday' }],
                    columns: [{ id: '9', label: '09' }],
                    values: [3],
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'pie-chart': {
            pie: () =>
                h(PieChart, {
                    slices: [{ id: 'brakes', label: 'Brakes', value: 28 }],
                    label: 'Jobs by type',
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'treemap-chart': {
            treemap: () =>
                h(TreemapChart, {
                    root: {
                        id: 'stock',
                        label: 'Stock',
                        children: [{ id: 'pads', label: 'Pads', value: 4 }],
                    },
                    label: 'Stock value',
                    ...onAll(NO_OWN_EVENTS),
                }),
            sunburst: () =>
                h(SunburstChart, {
                    root: {
                        id: 'stock',
                        label: 'Stock',
                        children: [{ id: 'pads', label: 'Pads', value: 4 }],
                    },
                    label: 'Stock value',
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'radar-chart': {
            radar: () =>
                h(RadarChart, {
                    axes: [
                        { id: 'brakes', label: 'Brakes' },
                        { id: 'gears', label: 'Gears' },
                        { id: 'tyres', label: 'Tyres' },
                    ],
                    series: [{ id: 'after', label: 'After', values: [5, 4, 5] }],
                    label: 'Bench check',
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'sankey-chart': {
            sankey: () =>
                h(SankeyChart, {
                    nodes: [
                        { id: 'shelf', label: 'Shelf' },
                        { id: 'bike', label: 'Bike' },
                    ],
                    links: [{ from: 'shelf', to: 'bike', value: 4 }],
                    label: 'Where the parts went',
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'segmented-bar': {
            bar: () =>
                h(SegmentedBar, {
                    segments: [{ id: 'repair', label: 'Repair', value: 1 }],
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        'section-nav': {
            nav: () =>
                h(SectionNav, {
                    sections: [{ id: 'brakes', label: 'Brakes' }],
                    ...onAll(NO_OWN_EVENTS),
                }),
        },
        settings: {
            row: () => h(SettingsRow, { label: 'x', ...onAll(NO_OWN_EVENTS) }, () => 'x'),
            card: () => h(SettingsCard, { title: 'x', ...onAll(NO_OWN_EVENTS) }),
            figure: () => h(SettingsFigure, { ...onAll(NO_OWN_EVENTS) }, () => '3'),
            list: () => h(SettingsList, { ...onAll(NO_OWN_EVENTS) }, () => 'x'),
            item: () => h(SettingsListItem, { title: 'x', ...onAll(NO_OWN_EVENTS) }),
            block: () => h(SettingsBlock, { ...onAll(NO_OWN_EVENTS) }, () => 'x'),
        },
        sparkline: { sparkline: () => h(Sparkline, { values: [1, 2], ...onAll(NO_OWN_EVENTS) }) },
        spinner: {
            alone: () => h(Spinner, onAll(NO_OWN_EVENTS)),
            worded: () => h(Spinner, onAll(NO_OWN_EVENTS), () => 'Saving'),
        },
        table: { table: () => h(Table, onAll(NO_OWN_EVENTS), () => 'x') },
    };

    it('measures every family in the list, and no other', () => {
        expect(Object.keys(mounts).sort()).toEqual(Object.keys(NO_OWN_HANDLER).sort());
    });

    for (const [family, parts] of Object.entries(mounts)) {
        it(`${family}: a consumer's listener stands alone on the element it reaches`, async () => {
            for (const mountOne of Object.values(parts)) {
                const found = await landing(mountOne);
                expect(found.length).toBeGreaterThan(0);
                expect(found.filter((f) => !f.alone)).toEqual([]);
            }
        });
    }

    it('session: the dialogs render a fragment, so a listener lands on no element', async () => {
        // The control: the same probe finds a listener on a part known to take one, so an empty
        // answer below is the part's, not a probe that has stopped seeing Vue's listener field.
        const control = await landing(() =>
            h(IdleTimer, { remainingMs: 1000, ...onAll(NO_OWN_EVENTS) }),
        );
        expect(control.length).toBeGreaterThan(0);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const found = await landing(() =>
            h(SessionDialogs, {
                phase: 'warning',
                remainingMs: 1000,
                reason: null,
                ...onAll(NO_OWN_EVENTS),
            }),
        );
        warn.mockRestore();
        expect(found).toEqual([]);
    });

    it('icon: no icon of the family draws a listener', () => {
        const dir = join(here, 'components/icon');
        const vues = readdirSync(dir).filter((name) => name.endsWith('.vue'));
        expect(vues.length).toBeGreaterThan(20);
        for (const name of vues) {
            expect(readFileSync(join(dir, name), 'utf8'), name).not.toMatch(/\s@[a-z]|\sv-on/);
        }
    });
});

describe('where a guard runs first', () => {
    it("button: a busy button's guard refuses an event before the consumer's listener for it", async () => {
        expect(Object.keys(GUARD_FIRST)).toContain('button');
        const order: string[] = [];
        const both = (name: string) => ({
            [`on${name}`]: (event: Event) =>
                order.push(`${event.type} ${(event as KeyboardEvent).key ?? ''}`.trim()),
            [`on${name}Capture`]: (event: Event) =>
                order.push(`capture ${event.type} ${(event as KeyboardEvent).key ?? ''}`.trim()),
        });
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Button,
                        {
                            loading: true,
                            ...both('Click'),
                            ...both('Auxclick'),
                            ...both('Keydown'),
                            ...both('Pointerdown'),
                        },
                        () => 'Save job',
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        const el = wrapper.get('button').element;
        const press = fire(el, 'click');
        el.dispatchEvent(
            new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
        );
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Tab', 'Escape']) {
            el.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
            );
        }
        // By design and not consumer-first: only the keys the guard lets through reach the
        // consumer, in the usual order.
        expect(order).toEqual([
            'capture keydown Tab',
            'keydown Tab',
            'capture keydown Escape',
            'keydown Escape',
        ]);
        expect(press.defaultPrevented).toBe(true);
    });

    it("button: a reason's guard refuses an event before the consumer's listener for it", async () => {
        expect(GUARD_FIRST.button).toContain('disabledReason');
        const order: string[] = [];
        const both = (name: string) => ({
            [`on${name}`]: (event: Event) =>
                order.push(`${event.type} ${(event as KeyboardEvent).key ?? ''}`.trim()),
            [`on${name}Capture`]: (event: Event) =>
                order.push(`capture ${event.type} ${(event as KeyboardEvent).key ?? ''}`.trim()),
        });
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        Button,
                        {
                            disabledReason: 'The job is closed.',
                            'data-testid': 'reasoned',
                            ...both('Click'),
                            ...both('Auxclick'),
                            ...both('Keydown'),
                            ...both('Pointerdown'),
                        },
                        () => 'Save job',
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        const el = wrapper.get('[data-testid="reasoned"]').element;
        const press = fire(el, 'click');
        el.dispatchEvent(
            new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
        );
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Tab', 'Escape']) {
            el.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
            );
        }
        expect(order).toEqual([
            'capture keydown Tab',
            'keydown Tab',
            'capture keydown Escape',
            'keydown Escape',
        ]);
        expect(press.defaultPrevented).toBe(true);
    });
});

describe('where a listener sits on the document', () => {
    it("context-menu: with the menu open, the document's capture listener prevents before the consumer's", async () => {
        expect(Object.keys(DOCUMENT_LEVEL)).toContain('context-menu');
        let seen: boolean | null = null;
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(ContextMenu, { actions: [{ label: 'Rename', handler: () => {} }] }, () =>
                        h(
                            'div',
                            {
                                tabindex: 0,
                                'data-testid': 'target',
                                onContextmenu: (event: Event) => {
                                    seen = event.defaultPrevented;
                                },
                            },
                            'Front wheel',
                        ),
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await wait();
        const el = wrapper.get('[data-testid="target"]').element;
        el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        await wait();
        // Closed, the consumer's listener runs first (ROWS) and sees nothing prevented.
        expect(seen).toBe(false);
        el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        expect(seen).toBe(true);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
});

// ---------------------------------------------------------------------------------------------
// The catch for a new family, and the lists pinned by name.
// ---------------------------------------------------------------------------------------------

describe('the families', () => {
    it('every family under src/components is in a list', () => {
        const families = readdirSync(join(here, 'components')).filter((name) =>
            statSync(join(here, 'components', name)).isDirectory(),
        );
        expect(families.length).toBeGreaterThan(50);
        const known = new Set([
            ...ROWS.map((row) => row.family),
            ...ANCESTOR_ROWS.map((row) => row.family),
            ...Object.keys(ANCESTOR),
            ...Object.keys(KEEPS_ACTING),
            ...Object.keys(ENGINE_INTERNAL),
            ...Object.keys(NO_OWN_HANDLER),
        ]);
        // A new family has to be put in one of the four lists, or given rows, on purpose.
        expect(families.filter((family) => !known.has(family))).toEqual([]);
    });

    it('names no family that has no directory', () => {
        const families = new Set(
            readdirSync(join(here, 'components')).filter((name) =>
                statSync(join(here, 'components', name)).isDirectory(),
            ),
        );
        const named = [
            ...ROWS.map((row) => row.family),
            ...Object.keys(ANCESTOR),
            ...Object.keys(KEEPS_ACTING),
            ...Object.keys(ENGINE_INTERNAL),
            ...Object.keys(NO_OWN_HANDLER),
        ];
        expect(named.filter((family) => !families.has(family))).toEqual([]);
    });

    it('the list of parts that run the consumer first is exactly this', () => {
        expect(ROWS.map((row) => `${row.family}: ${row.part}, ${row.event}`)).toEqual([
            'checkbox: the box, click',
            "checkbox: the field's box, click",
            'duration-field: the input, blur',
            'cron-field: the input, input',
            'money-field: the input, blur',
            'ip-field: the input, blur',
            'web-address-field: the input, blur',
            'pin-field: the single input, input',
            'switch: the track, click',
            "switch: the field's switch, click",
            'select: the trigger, keydown',
            'select: an item, click',
            'select: the field trigger, keydown',
            'recurrence-field: the trigger, keydown',
            'menu: a direct trigger, keydown',
            'menu: the sub trigger, click',
            'morph-select: the type trigger, keydown',
            'combobox: the input, keydown',
            'search-select: the trigger, keydown',
            'search-select: the trigger, a printable key, keydown',
            'multi-select: the input, keydown',
            'time-zone-select: the trigger, keydown',
            'tag-input: the input, keydown',
            'recipient-field: the input, keydown',
            'time-picker: the input, input',
            'time-picker: the input, keydown',
            'date-picker: the input, blur',
            'date-range-picker: the input, blur',
            'date-time-picker: the input, blur',
            'file-upload: the dropzone, keydown',
            'rich-editor: the box, which cancels a dropped file, drop',
            'drop-area: the root, dragover',
            'drop-area: the root, dragenter',
            'input: the input, input',
            'input: the input, change',
            'search-field: the input, input',
            'search-field: the input, keydown',
            'textarea: the textarea, input',
            'textarea: the textarea, change',
            'textarea: the limited textarea, input',
            'textarea: the limited textarea, change',
            'label: the label, mousedown',
            'location-map: the map, keydown',
            'point-map: the map, keydown',
            'rating: the slider, keydown',
            'radio-group: a radio, click',
            'radio-group: a radio, keydown',
            "chat: a message's own keys, keydown",
            'chip: the toggle, click',
            'copy: the button, click',
            'tile-grid: the root, click',
            'tile-grid: the root, keydown',
            'tile-grid: the root, dragover',
            'tile-grid: a box, click',
            'data-table: the root, keydown',
            'data-table: the root, dragover',
            'data-table: the root, drop',
            'tree-nav: the root, keydown',
            'tree-nav: the root, dragover',
            'sortable-tree: the root, keydown',
            'panel-stack: the root, keydown',
            'tree-diagram: the root, keydown',
            'network-graph: the root, keydown',
            'gantt-chart: the root, keydown',
            'breadcrumbs: the nav, dragover',
            'breadcrumbs: the nav, drop',
            'context-menu: the target, contextmenu',
            'row-actions: the root, contextmenu',
            'appearance-picker: the popover layout, keydown',
            'menu: a menu item, click',
            'menu: a menu item, keydown',
            'menu: a menu item, pointerdown',
            'menu: a checkbox item, click',
            'menu: a checkbox item, keydown',
            'menu: a checkbox item, pointerdown',
            'menu: a radio item, click',
            'menu: a radio item, keydown',
            'menu: a radio item, pointerdown',
            'dropdown: the trigger, click',
            'dropdown: the trigger, keydown',
            'dropdown: the trigger, pointerdown',
            'user-menu: the trigger, click',
            'user-menu: the trigger, keydown',
            'user-menu: the trigger, pointerdown',
            'popover-panel: the trigger, click',
            'colour-picker: the trigger, click',
            'icon-picker: the trigger, click',
            'notification-list: the trigger, click',
            'task-list: the trigger, click',
            'filter-check-menu: the trigger, click',
            'tooltip: the trigger, focus',
            'relative-time: the time, focus',
            'status-dot: the item with a title, focus',
            'presence: the chip with a title, focus',
            'result-window: the square trigger, focus',
            'stat-tile: the tile as a button, click',
            'nav: a row given a link door with navigate, click',
            'stat-tile: the tile as a link given a link door with navigate, click',
            'dialog: the content on Tab, keydown',
            'dialog: the surface on Tab, keydown',
            'confirm-dialog: the content on Tab, keydown',
            'result-window: the content on Tab, keydown',
            'autofill: the content on Tab, keydown',
            'image-crop-dialog: the content on Tab, keydown',
            'dialog: the content on Escape, keydown',
            'popover-panel: the panel on Tab, keydown',
            'popover-panel: the panel on Escape, keydown',
            'select: the list, keydown',
            'menu: the panel, keydown',
            'nav: a row in a drawer that closes on navigation, click',
        ]);
    });

    it('the ancestor list is exactly this', () => {
        expect(Object.keys(ANCESTOR).sort()).toEqual([
            'address-field',
            'board',
            'breadcrumbs',
            'callout',
            'card',
            'change-diff',
            'chart',
            'chat',
            'chip',
            'code-editor',
            'comments',
            'copy',
            'dashboard-grid',
            'data-table',
            'diff-view',
            'disclosure',
            'empty-state',
            'filter-bar',
            'image-upload',
            'location-field',
            'log-viewer',
            'message-list',
            'message-reader',
            'nav',
            'numeric-keypad',
            'pagination',
            'pin-field',
            'radio-group',
            'rating',
            'repeatable-rows',
            'rich-editor',
            'rule-builder',
            'segmented-choice',
            'slider',
            'sortable-list',
            'split-button',
            'stepper',
            'tabs',
            'timeline',
            'timer-chip',
            'toast',
            'update-notice',
            'workflow-builder',
        ]);
    });

    it('the list of parts that keep acting after a veto is exactly this', () => {
        expect(Object.keys(KEEPS_ACTING).sort()).toEqual(['checkbox', 'switch']);
    });

    it('the list of engine internals is exactly this', () => {
        expect(Object.keys(ENGINE_INTERNAL).sort()).toEqual([
            'dialog',
            'menu',
            'nav',
            'popover-panel',
            'select',
        ]);
    });

    it('the list of guards that run first is exactly this', () => {
        expect(Object.keys(GUARD_FIRST).sort()).toEqual(['button']);
    });

    it('the list of document-level listeners is exactly this', () => {
        expect(Object.keys(DOCUMENT_LEVEL).sort()).toEqual([
            'context-menu',
            'data-table',
            'network-graph',
            'row-actions',
            'sortable-tree',
            'tree-diagram',
            'tree-nav',
        ]);
        // It holds no family on its own: each is in ROWS or in one of the four lists as well.
        const listed = new Set([...ROWS.map((row) => row.family), ...Object.keys(ANCESTOR)]);
        expect(Object.keys(DOCUMENT_LEVEL).filter((family) => !listed.has(family))).toEqual([]);
    });

    it('the list of parts with no own handler is exactly this', () => {
        expect(Object.keys(NO_OWN_HANDLER).sort()).toEqual([
            'availability-grid',
            'badge',
            'blocking-screen',
            'build-stamp',
            'button',
            'calendar-view',
            'containers',
            'description-list',
            'detail-layout',
            'distribution-chart',
            'file-preview',
            'form-field',
            'frames',
            'funnel-chart',
            'heatmap',
            'icon',
            'json-viewer',
            'keycap',
            'meter',
            'month-navigator',
            'page-header',
            'pie-chart',
            'progress-bar',
            'prose',
            'qr-code',
            'radar-chart',
            'record-avatar',
            'result-window',
            'sankey-chart',
            'save-bar',
            'section-nav',
            'segmented-bar',
            'selection-bar',
            'session',
            'settings',
            'sparkline',
            'spinner',
            'table',
            'task-list',
            'timeline-rows',
            'treemap-chart',
            'waterfall-chart',
        ]);
    });
});
