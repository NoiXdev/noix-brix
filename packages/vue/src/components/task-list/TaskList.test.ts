import { mount } from '@vue/test-utils';
import { nextTick, reactive } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stateToneDotClasses } from '../badge';
import TaskList from './TaskList.vue';
import type { TaskGroup } from '@noix-dev/brix-core';
import type { TaskItem } from './tasks';

const photos: TaskItem = {
    id: 'photos',
    name: 'Uploading photos for job 1042',
    state: 'running',
    value: 9.6,
    max: 31,
    readout: '9.6 MB of 31 MB',
    detail: 'rear-hub-close-up.jpg',
    kind: 'upload',
    pausable: true,
};
const catalogue: TaskItem = {
    id: 'catalogue',
    name: 'Importing the parts catalogue',
    state: 'running',
};
const invoices: TaskItem = {
    id: 'invoices',
    name: 'Exporting the March invoices',
    state: 'failed',
    value: 19.8,
    max: 31,
    readout: '19.8 MB of 31 MB',
    error: 'The archive refused the file.',
};
const backup: TaskItem = {
    id: 'backup',
    name: 'Backing up the job archive',
    state: 'done',
    value: 100,
};

const ALL = {
    onCancel: () => {},
    onPause: () => {},
    onResume: () => {},
    onRetry: () => {},
    onOpen: () => {},
    onRemove: () => {},
};

const draw = (props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) =>
    mount(TaskList, {
        props: { items: [photos, catalogue, invoices, backup], ...props },
        attrs: { ...ALL, ...attrs },
        attachTo: document.body,
    });
type Drawn = ReturnType<typeof draw>;
const rows = (w: Drawn) => w.findAll('[data-slot="task-list-item"]');
const row = (w: Drawn, at: number) => rows(w)[at]!;
const labelsOf = (w: Drawn, at: number) =>
    row(w, at)
        .findAll('[data-slot="task-list-action"]')
        .map((b) => b.attributes('aria-label'));

afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('TaskList', () => {
    it("draws a row's four lines in order", () => {
        const w = draw();
        const main = row(w, 0).find('[data-slot="task-list-name"]').element.parentElement!;
        expect([...main.children].map((el) => el.getAttribute('data-slot'))).toEqual([
            'task-list-name',
            'task-list-readout',
            'progress-bar',
        ]);
        expect(row(w, 0).find('[data-slot="task-list-name"]').attributes('title')).toBe(
            photos.name,
        );
        expect(row(w, 0).find('[data-slot="task-list-readout"]').attributes('aria-hidden')).toBe(
            'true',
        );
        expect(row(w, 0).find('[data-slot="progress-bar-detail"]').text()).toBe(
            'rear-hub-close-up.jpg',
        );
        expect(row(w, 2).find('[data-slot="task-list-error"]').text()).toBe(invoices.error);
        expect(row(w, 2).find('[data-slot="progress-bar-detail"]').exists()).toBe(false);
    });

    it('leads the readout with the state word and keeps a part on one line', () => {
        const w = draw({
            items: [
                { ...photos, state: 'paused', value: 9.6, max: 20, readout: '9.6 MB of 20 MB' },
                invoices,
                photos,
            ],
        });
        const readout = row(w, 0).find('[data-slot="task-list-readout"]');
        expect(readout.text()).toBe('Paused · 9.6 MB of 20 MB');
        expect(readout.findAll('.whitespace-nowrap')).toHaveLength(2);
        expect(row(w, 1).find('[data-slot="task-list-state"]').classes()).toContain(
            'text-destructive',
        );
        expect(row(w, 2).find('[data-slot="task-list-state"]').exists()).toBe(false);
    });

    it("names each row's bar by the task's name and leads its value text with the state word", () => {
        const w = draw();
        const track = row(w, 2).find('[data-slot="progress-bar-track"]');
        expect(track.attributes('aria-labelledby')).toBe(
            row(w, 2).find('[data-slot="task-list-name"]').attributes('id'),
        );
        expect(track.attributes('aria-valuetext')).toBe('Failed, 19.8 MB of 31 MB');
    });

    it('draws a queued task as an empty determinate track', () => {
        const w = draw({ items: [{ ...catalogue, state: 'queued' }] });
        const track = w.find('[data-slot="progress-bar-track"]');
        expect(track.attributes('aria-valuenow')).toBe('0');
        expect(w.find('[data-slot="progress-bar-fill"]').exists()).toBe(false);
    });

    it("tones each state's bar, and a task's own tone wins", () => {
        const fill = (item: TaskItem) =>
            draw({ items: [{ ...item, value: 50 }] })
                .find('[data-slot="progress-bar-fill"]')
                .classes();
        expect(fill({ ...photos })).toContain('bg-primary');
        expect(fill({ ...photos, state: 'paused' })).toContain(stateToneDotClasses.neutral);
        expect(fill(backup)).toContain(stateToneDotClasses.success);
        expect(fill(invoices)).toContain(stateToneDotClasses.danger);
        expect(fill({ ...backup, tone: 'warning' })).toContain(stateToneDotClasses.warning);
    });

    it('draws an action only for a listener and only in its states', () => {
        const states = [
            ['queued', false, ['Cancel']],
            ['running', false, ['Cancel']],
            ['running', true, ['Pause', 'Cancel']],
            ['paused', true, ['Resume', 'Cancel']],
            ['done', false, ['Open', 'Remove from list']],
            ['failed', false, ['Try again', 'Remove from list']],
            ['cancelled', false, ['Try again', 'Remove from list']],
        ] as const;
        for (const [state, pausable, expected] of states) {
            const w = draw({ items: [{ ...catalogue, state, pausable }] });
            expect(labelsOf(w, 0), state).toEqual(expected);
            w.unmount();
        }
        const bare = mount(TaskList, {
            props: { items: [photos, backup] },
            attrs: { onRemove: () => {} },
        });
        expect(
            bare.findAll('[data-slot="task-list-action"]').map((b) => b.attributes('aria-label')),
        ).toEqual(['Remove from list']);
    });

    it("describes each action by the task's name", () => {
        const w = draw();
        const name = row(w, 0).find('[data-slot="task-list-name"]').attributes('id');
        for (const button of row(w, 0).findAll('[data-slot="task-list-action"]')) {
            expect(button.attributes('aria-describedby')).toBe(name);
            expect(button.attributes('title')).toBe(button.attributes('aria-label'));
            expect(button.attributes('type')).toBe('button');
        }
    });

    it("emits the action with the task's id", async () => {
        const onPause = vi.fn();
        const w = draw({}, { onPause });
        await row(w, 0).find('[data-slot="task-list-action"]').trigger('click');
        expect(onPause).toHaveBeenCalledWith('photos');
    });

    it('draws Cancel all and Clear finished only while each has something to act on', async () => {
        const head = (w: Drawn) =>
            w.findAll('[data-slot="task-list-head-action"]').map((b) => b.text());
        const listeners = { onCancelAll: vi.fn(), onClearFinished: vi.fn() };
        const w = draw({}, listeners);
        expect(head(w)).toEqual(['Cancel all', 'Clear finished']);
        await w.setProps({ items: [backup] });
        expect(head(w)).toEqual(['Clear finished']);
        await w.setProps({ items: [photos] });
        expect(head(w)).toEqual(['Cancel all']);
        expect(head(draw())).toEqual([]);
    });

    it("keeps focus on a row's button when Pause becomes Resume", async () => {
        const w = draw();
        const pause = row(w, 0).find('[data-slot="task-list-action"]').element as HTMLElement;
        pause.focus();
        await w.setProps({ items: [{ ...photos, state: 'paused' }, catalogue, invoices, backup] });
        expect(document.activeElement).toBe(pause);
        expect(pause.getAttribute('aria-label')).toBe('Resume');
    });

    it("moves focus to the next row's first action when a row leaves, else the previous, else the list", async () => {
        const w = draw();
        (row(w, 1).find('[data-slot="task-list-action"]').element as HTMLElement).focus();
        await w.setProps({ items: [photos, invoices, backup] });
        await nextTick();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Try again');
        (row(w, 2).find('[data-slot="task-list-action"]').element as HTMLElement).focus();
        await w.setProps({ items: [photos, invoices] });
        await nextTick();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Try again');
        await w.setProps({ items: [] });
        await nextTick();
        expect(document.activeElement).toBe(w.find('[data-slot="task-list"]').element);
    });

    it('groups by state in a fixed order, failed first, and caps each group', () => {
        const many = (state: TaskItem['state'], count: number, prefix: string) =>
            Array.from({ length: count }, (_, at) => ({
                id: `${prefix}${at}`,
                name: `${prefix} ${at}`,
                state,
            }));
        const w = draw({
            grouped: true,
            items: [
                ...many('running', 2, 'r'),
                ...many('failed', 2, 'f'),
                ...many('queued', 214, 'q'),
                ...many('done', 38, 'd'),
            ],
        });
        const headings = w.findAll('[data-slot="task-list-group-heading"]').map((h) => h.text());
        expect(headings).toEqual([
            'Needs attention, 2',
            'Running, 2',
            'Waiting, 214',
            'Finished, 38',
        ]);
        expect(rows(w)).toHaveLength(2 + 2 + 5 + 5);
        expect(w.findAll('[data-slot="task-list-group-more"]').map((b) => b.text())).toEqual([
            'Show all 214',
            'Show all 38',
        ]);
    });

    it('shows a group in full and back through v-model:expanded', async () => {
        const items = Array.from({ length: 7 }, (_, at) => ({
            id: `q${at}`,
            name: `Queued ${at}`,
            state: 'queued' as const,
        }));
        const w = draw({
            grouped: true,
            items,
            'onUpdate:expanded': (value: TaskGroup[]) => w.setProps({ expanded: value }),
        });
        await w.find('[data-slot="task-list-group-more"]').trigger('click');
        expect(w.emitted('update:expanded')![0]).toEqual([['waiting']]);
        expect(rows(w)).toHaveLength(7);
        expect(w.find('[data-slot="task-list-group-more"]').text()).toBe('Show fewer');
    });

    it("names each group's list by its heading, with the count", () => {
        const w = draw({ grouped: true });
        for (const group of w.findAll('[data-slot="task-list-group"]')) {
            const heading = group.find('h3');
            expect(group.find('ul').attributes('aria-labelledby')).toBe(heading.attributes('id'));
            // The name reads "Needs attention, 2", not the two run together.
            expect(heading.find('.sr-only').text()).toBe(',');
        }
        expect(w.find('[data-slot="task-list"] > div:last-child').classes()).toContain(
            'overflow-y-auto',
        );
    });

    it('makes the group heading sticky only inside the scrolling region', () => {
        const w = draw({ grouped: true });
        const heading = w.find('[data-slot="task-list-group-heading"]');
        expect(heading.classes()).toEqual(expect.arrayContaining(['sticky', 'top-0', 'z-10']));
        expect(heading.element.closest('.overflow-y-auto')).not.toBeNull();
        expect(draw().find('[data-slot="task-list-group-heading"]').exists()).toBe(false);
    });

    it('says the empty label in the status line', () => {
        const status = draw({ items: [] }).find('[data-slot="task-list-status"]');
        expect(status.text()).toBe('Nothing running.');
        expect(status.attributes('role')).toBe('status');
        expect(status.classes()).not.toContain('sr-only');
    });

    it('announces outcomes only, one at a time', async () => {
        const w = draw({ items: [photos, catalogue] });
        const status = () => w.find('[data-slot="task-list-status"]').text();
        expect(status()).toBe('');
        await w.setProps({ items: [{ ...photos, value: 20 }, catalogue] });
        expect(status()).toBe('');
        await w.setProps({ items: [{ ...photos, state: 'cancelled' }, catalogue] });
        expect(status()).toBe('');
        await w.setProps({
            items: [
                { ...photos, state: 'cancelled' },
                { ...catalogue, state: 'failed' },
            ],
        });
        expect(status()).toBe('Importing the parts catalogue failed');
        await w.setProps({ items: [photos, catalogue] });
        await w.setProps({ items: [{ ...photos, state: 'done' }, catalogue] });
        expect(status()).toBe('Uploading photos for job 1042 finished');
        await w.setProps({
            items: [
                { ...photos, state: 'done' },
                { ...catalogue, state: 'done' },
            ],
        });
        expect(status()).toBe('All tasks finished');
    });

    it('notices a task changed in place, a push and a splice', async () => {
        vi.useFakeTimers();
        const onRemove = vi.fn();
        const items = reactive<TaskItem[]>([{ ...photos }, { ...catalogue }]);
        const w = draw({ items, clearDoneAfter: 5000 }, { onRemove });
        const status = () => w.find('[data-slot="task-list-status"]').text();
        items[1]!.state = 'failed';
        await nextTick();
        await nextTick();
        expect(status()).toBe('Importing the parts catalogue failed');
        items.push({ ...backup, state: 'running' });
        await nextTick();
        items[2]!.state = 'done';
        await nextTick();
        await nextTick();
        expect(status()).toBe('Backing up the job archive finished');
        vi.advanceTimersByTime(5000);
        expect(onRemove).toHaveBeenCalledWith('backup');
        items.splice(0, 1);
        await nextTick();
        expect(rows(w)).toHaveLength(2);
    });

    it('forgets what it said when the list empties, so an old outcome is never spoken again', async () => {
        const w = draw({ items: [photos] });
        const status = () => w.find('[data-slot="task-list-status"]').text();
        await w.setProps({ items: [{ ...photos, state: 'failed' }] });
        expect(status()).toBe('Uploading photos for job 1042 failed');
        await w.setProps({ items: [] });
        await w.setProps({ items: [catalogue] });
        expect(status()).toBe('');
    });

    it('builds idrefs that hold when a task id has a space', () => {
        const w = draw({ items: [{ ...photos, id: 'job 1042' }] });
        const name = w.find('[data-slot="task-list-name"]').attributes('id')!;
        expect(name).not.toContain(' ');
        const action = w.find('[data-slot="task-list-action"]');
        expect(action.attributes('aria-describedby')).toBe(name);
    });

    // Fails if: a final failure still offers Try again, or the focus is lost when it goes.
    it('offers only Remove for a failure that stays one, and keeps the focus on it', async () => {
        const w = draw({ items: [invoices] });
        const action = (at: number) =>
            row(w, 0).findAll<HTMLElement>('[data-slot="task-list-action"]')[at]!.element;
        expect(labelsOf(w, 0)).toEqual(['Try again', 'Remove from list']);
        for (const at of [0, 1]) {
            action(at).focus();
            await w.setProps({ items: [{ ...invoices, retryable: false }] });
            expect(labelsOf(w, 0)).toEqual(['Remove from list']);
            expect(document.activeElement).toBe(action(0));
            await w.setProps({ items: [invoices] });
        }
    });

    it('makes the title a heading at the given level, with the groups one below', async () => {
        const w = draw({ grouped: true });
        const tag = (name: string) => w.get(`[data-slot="${name}"]`).element.tagName;
        expect(tag('task-list-title')).toBe('SPAN');
        expect(tag('task-list-group-heading')).toBe('H3');
        await w.setProps({ headingLevel: 1 });
        expect(tag('task-list-title')).toBe('H1');
        expect(tag('task-list-group-heading')).toBe('H2');
    });

    it('does not hold the timers for focus on the list itself, only on a control', async () => {
        // Only the timers are faked: Vue drops a DOM event stamped before its listener was
        // attached, which a frozen clock makes every event.
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const onRemove = vi.fn();
        const w = draw({ items: [backup], clearDoneAfter: 5000 }, { onRemove });
        (w.find('[data-slot="task-list"]').element as HTMLElement).focus();
        vi.advanceTimersByTime(5000);
        expect(onRemove).toHaveBeenCalledWith('backup');
        await w.setProps({ items: [{ ...backup, id: 'later' }] });
        (w.find('[data-slot="task-list-action"]').element as HTMLElement).focus();
        vi.advanceTimersByTime(60_000);
        expect(onRemove).toHaveBeenCalledTimes(1);
    });

    it('clears a done task after clearDoneAfter, never a failed or cancelled one, and holds while the pointer or focus is inside', async () => {
        vi.useFakeTimers();
        const onRemove = vi.fn();
        const w = draw(
            {
                items: [backup, invoices, { ...catalogue, state: 'cancelled' }],
                clearDoneAfter: 5000,
            },
            { onRemove },
        );
        vi.advanceTimersByTime(4000);
        await w.find('[data-slot="task-list"]').trigger('pointerenter');
        vi.advanceTimersByTime(60_000);
        expect(onRemove).not.toHaveBeenCalled();
        await w.find('[data-slot="task-list"]').trigger('pointerleave');
        vi.advanceTimersByTime(999);
        expect(onRemove).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(onRemove).toHaveBeenCalledTimes(1);
        expect(onRemove).toHaveBeenCalledWith('backup');
        await w.setProps({ items: [backup, invoices] });
        vi.advanceTimersByTime(60_000);
        expect(onRemove).toHaveBeenCalledTimes(1);
    });

    it("draws the kind glyph, the caller's icon slot over it, and an empty box without either", () => {
        const w = draw({ items: [photos, { ...photos, id: 'down', kind: 'download' }, catalogue] });
        expect(row(w, 0).find('[data-slot="task-list-icon"] svg').exists()).toBe(true);
        expect(row(w, 2).find('[data-slot="task-list-icon"]').element.children).toHaveLength(0);
        const slotted = mount(TaskList, {
            props: { items: [photos] },
            slots: { icon: '<i data-testid="own-glyph" />' },
        });
        expect(slotted.find('[data-testid="own-glyph"]').exists()).toBe(true);
        expect(slotted.find('[data-slot="task-list-icon"] svg').exists()).toBe(false);
    });

    it('passes attributes to the root and omits the colliding keys', () => {
        const w = draw({ class: 'w-96' }, { id: 'tasks', 'data-bench': 'one' });
        const root = w.find('[data-slot="task-list"]');
        expect(root.attributes()).toMatchObject({
            id: 'tasks',
            'data-bench': 'one',
            tabindex: '-1',
        });
        expect(root.classes()).toEqual(expect.arrayContaining(['text-sm', 'w-96']));
    });
});
