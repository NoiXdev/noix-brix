import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive, ref } from 'vue';
import { stateToneDotClasses } from '../badge';
import {
    METER_BAR_FILL,
    METER_BAR_FILL_DEFAULT,
    METER_BAR_TRACK,
    METER_BAR_TRACK_SM,
} from '../meter/meterBarClasses';
import { PROGRESS_BAR_SWEEP } from '../progress-bar/progressBarClasses';
import TaskTray from './TaskTray.vue';
import type { TaskItem } from './tasks';
import { TASK_TRAY_BAR, TASK_TRAY_FAILED } from './taskListClasses';

const photos: TaskItem = {
    id: 'photos',
    name: 'Uploading photos for job 1042',
    state: 'running',
    pausable: true,
};
const catalogue: TaskItem = {
    id: 'catalogue',
    name: 'Importing the parts catalogue',
    state: 'running',
};
const queued: TaskItem = { id: 'backup', name: 'Backing up the job archive', state: 'queued' };
const invoices: TaskItem = {
    id: 'invoices',
    name: 'Exporting the March invoices',
    state: 'failed',
    error: 'The archive refused the file.',
};
const RUNNING = [photos, catalogue, queued];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

function draw(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(TaskTray, {
        props: { items: RUNNING, ...props },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const slot = (name: string) => document.body.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const trigger = () => slot('task-tray-trigger');
const panel = () => slot('popover-panel');
const tokens = (...strings: string[]) => new Set(strings.join(' ').split(/\s+/).filter(Boolean));
const classes = (el: Element | null) => new Set(el?.classList ?? []);

async function openTray(): Promise<void> {
    trigger()!.click();
    await flushPromises();
}

describe('TaskTray', () => {
    it('draws the trigger only with tasks, or with persistent', () => {
        draw({ items: [] });
        expect(trigger()).toBeNull();
        draw({ items: [], persistent: true });
        expect(slot('task-tray-summary')!.textContent).toBe('Nothing running.');
    });

    it('writes the default summary from the items', () => {
        draw();
        expect(slot('task-tray-summary')!.textContent).toBe('3 running');
    });

    it("the caller's summary over it", () => {
        draw({ summary: 'Photos for 3 jobs uploading' });
        expect(slot('task-tray-summary')!.textContent).toBe('Photos for 3 jobs uploading');
    });

    it('names the trigger by the summary and the failure count', () => {
        draw({ items: [...RUNNING, invoices] });
        expect(trigger()!.getAttribute('aria-label')).toBe('3 running, 1 failed');
        expect(slot('task-tray-failed')!.getAttribute('aria-hidden')).toBe('true');
        expect(slot('task-tray-bar')!.getAttribute('aria-hidden')).toBe('true');
        expect(slot('task-tray-bar')!.getAttribute('role')).toBeNull();
    });

    it('draws the failure count as the solid badge', () => {
        draw({ items: [...RUNNING, invoices] });
        const badge = slot('task-tray-failed')!;
        expect(badge.textContent).toBe('1 failed');
        expect(classes(badge)).toEqual(tokens(TASK_TRAY_FAILED));
        // Stage 22, D-3 A: the solid destructive fill's own ink, never the page's.
        expect(classes(badge)).toContain('text-destructive-foreground');
        expect(classes(badge)).not.toContain('text-background');
    });

    it("draws the summary bar from summaryValue, indeterminate without it, full in the outcome's tone when nothing is left", async () => {
        const wrapper = draw({ summaryValue: 0.38 });
        expect(slot('task-tray-fill')!.style.width).toBe('38%');
        expect(classes(slot('task-tray-fill'))).toEqual(
            tokens(METER_BAR_FILL, METER_BAR_FILL_DEFAULT),
        );
        await wrapper.setProps({ summaryValue: undefined });
        expect(classes(slot('task-tray-fill'))).toEqual(
            tokens(PROGRESS_BAR_SWEEP, METER_BAR_FILL_DEFAULT),
        );
        const done = (item: TaskItem): TaskItem => ({ ...item, state: 'done' });
        await wrapper.setProps({ items: RUNNING.map(done) });
        expect(slot('task-tray-fill')!.style.width).toBe('100%');
        expect(classes(slot('task-tray-fill'))).toContain(stateToneDotClasses.success);
        expect(slot('task-tray-summary')!.textContent).toBe('All tasks finished');
        await wrapper.setProps({
            items: [...RUNNING.map(done).slice(1), { ...done(photos), tone: 'warning' }],
        });
        expect(classes(slot('task-tray-fill'))).toContain(stateToneDotClasses.warning);
        await wrapper.setProps({ items: [...RUNNING.map(done), invoices] });
        expect(classes(slot('task-tray-fill'))).toContain(stateToneDotClasses.danger);
    });

    it('takes the shared bar strings as the page wrote them', () => {
        expect(METER_BAR_TRACK).toBe('relative block h-2 overflow-hidden rounded-full bg-muted');
        expect(METER_BAR_TRACK_SM).toBe('h-1');
        expect(METER_BAR_FILL).toBe('block h-full min-w-1 rounded-full');
        expect(PROGRESS_BAR_SWEEP).toBe(
            'animate-table-progress absolute inset-y-0 left-0 w-1/3 rounded-full motion-reduce:translate-x-full motion-reduce:animate-none',
        );
        draw({ summaryValue: 0.5 });
        expect(classes(slot('task-tray-bar'))).toEqual(
            tokens('relative block overflow-hidden rounded-full bg-muted h-1', TASK_TRAY_BAR),
        );
    });

    it('opens the list above the trigger, aligned to its end', async () => {
        draw();
        await openTray();
        expect(panel()!.getAttribute('data-side')).toBe('top');
        expect(panel()!.getAttribute('data-align')).toBe('end');
        expect(trigger()!.getAttribute('aria-expanded')).toBe('true');
        expect(
            panel()!.querySelector('[data-slot="task-tray"] [data-slot="task-list"]'),
        ).not.toBeNull();
    });

    it("passes the list's props and only the listened events", async () => {
        const cancelled: string[] = [];
        draw({ label: 'Workshop tasks' }, { onCancel: (id: string) => cancelled.push(id) });
        await openTray();
        expect(panel()!.querySelector('[data-slot="task-list-title"]')!.textContent).toContain(
            'Workshop tasks',
        );
        const labels = [...panel()!.querySelectorAll('[data-slot="task-list-action"]')].map((b) =>
            b.getAttribute('aria-label'),
        );
        expect(labels).toEqual(['Cancel', 'Cancel', 'Cancel']);
        (panel()!.querySelector('[data-slot="task-list-action"]') as HTMLElement).click();
        expect(cancelled).toEqual(['photos']);
    });

    it('moves focus with the arrows inside the panel, wrapping', async () => {
        draw({}, { onCancel: () => undefined });
        await openTray();
        const tray = slot('task-tray')!;
        const actions = [...tray.querySelectorAll<HTMLElement>('[data-slot="task-list-action"]')];
        actions[0]!.focus();
        tray.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        expect(document.activeElement).toBe(actions[1]);
        actions[0]!.focus();
        tray.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        expect(document.activeElement).toBe(actions[2]);
    });

    it('closes on Escape and returns focus to the trigger', async () => {
        draw({}, { onCancel: () => undefined });
        await openTray();
        const action = slot('task-list-action')!;
        action.focus();
        action.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('announces outcomes outside the panel only while it is shut', async () => {
        const wrapper = draw();
        const status = () => slot('task-tray-status')!;
        expect(status().getAttribute('role')).toBe('status');
        expect(status().textContent).toBe('');
        await wrapper.setProps({ items: [{ ...photos, state: 'failed' }, catalogue, queued] });
        expect(status().textContent).toBe('Uploading photos for job 1042 failed');
        await openTray();
        expect(panel()!.contains(status())).toBe(false);
        await wrapper.setProps({
            items: [{ ...photos, state: 'failed' }, { ...catalogue, state: 'done' }, queued],
        });
        expect(status().textContent).toBe('');
    });

    it('closes the panel when the trigger goes away', async () => {
        const open = ref(false);
        const items = ref<TaskItem[]>(RUNNING);
        const Host = defineComponent({
            setup: () => () =>
                h(TaskTray, {
                    items: items.value,
                    open: open.value,
                    'onUpdate:open': (value: boolean) => (open.value = value),
                }),
        });
        mounted.push(mount(Host, { attachTo: document.body }) as never);
        await openTray();
        expect(open.value).toBe(true);
        items.value = [];
        await flushPromises();
        expect(open.value).toBe(false);
        expect(panel()).toBeNull();
    });

    it('clears a done task after clearDoneAfter while the panel is shut', async () => {
        vi.useFakeTimers();
        const onRemove = vi.fn();
        const wrapper = draw({ clearDoneAfter: 5000 }, { onRemove });
        await wrapper.setProps({ items: [{ ...photos, state: 'done' }, catalogue, queued] });
        expect(panel()).toBeNull();
        vi.advanceTimersByTime(4999);
        expect(onRemove).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(onRemove.mock.calls).toEqual([['photos']]);
    });

    it('holds the timers while the pointer or focus is in the open panel, and resumes on close', async () => {
        // Only the timers are faked: Vue drops a DOM event stamped before its listener was
        // attached, which a frozen clock makes every event.
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const onRemove = vi.fn();
        draw(
            { items: [{ ...photos, state: 'done' }, catalogue], clearDoneAfter: 5000 },
            { onRemove, onCancel: () => undefined },
        );
        await openTray();
        const action = slot('task-list-action')!;
        action.blur();
        action.focus();
        vi.advanceTimersByTime(60_000);
        expect(onRemove).not.toHaveBeenCalled();
        action.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        expect(panel()).toBeNull();
        vi.advanceTimersByTime(1000);
        expect(onRemove).not.toHaveBeenCalled();
        vi.advanceTimersByTime(4000);
        expect(onRemove).toHaveBeenCalledWith('photos');
    });

    it('notices a task changed in place, and forgets an outcome when the list empties', async () => {
        const items = reactive<TaskItem[]>([{ ...photos }, { ...catalogue }]);
        draw({ items, persistent: true });
        const status = () => slot('task-tray-status')!.textContent;
        items[0]!.state = 'failed';
        await nextTick();
        expect(status()).toBe('Uploading photos for job 1042 failed');
        items.splice(0, 2);
        await nextTick();
        items.push({ ...queued });
        await nextTick();
        expect(status()).toBe('');
    });

    it("leaves the arrows to a field the caller puts in the panel's head", async () => {
        mounted.push(
            mount(TaskTray, {
                props: { items: RUNNING },
                attrs: { onCancel: () => undefined },
                slots: { 'head-action': () => h('input', { 'data-testid': 'filter' }) },
                attachTo: document.body,
            }),
        );
        await openTray();
        const field = document.querySelector<HTMLInputElement>('[data-testid="filter"]')!;
        field.focus();
        const event = new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
        });
        field.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(field);
    });

    it("keeps the arrows on a checkbox the caller puts in the panel's head", async () => {
        mounted.push(
            mount(TaskTray, {
                props: { items: RUNNING },
                attrs: { onCancel: () => undefined },
                slots: {
                    'head-action': () => h('input', { type: 'checkbox', 'data-testid': 'only' }),
                },
                attachTo: document.body,
            }),
        );
        await openTray();
        const box = document.querySelector<HTMLInputElement>('[data-testid="only"]')!;
        box.focus();
        const event = new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
        });
        box.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).not.toBe(box);
    });

    it('lands attributes on the trigger', () => {
        draw({}, { id: 'tray', class: 'ms-auto', 'data-bench': 'one' });
        expect(trigger()!.id).toBe('tray');
        expect(trigger()!.dataset.bench).toBe('one');
        expect(classes(trigger())).toContain('ms-auto');
        expect(trigger()!.getAttribute('type')).toBe('button');
    });
});
