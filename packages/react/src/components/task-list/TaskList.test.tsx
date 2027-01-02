import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stateToneDotClasses } from '../badge';
import { TaskList } from './TaskList';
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

type Props = Partial<ComponentProps<typeof TaskList>>;
const element = (props: Props = {}) => (
    <TaskList items={[photos, catalogue, invoices, backup]} {...ALL} {...props} />
);
const draw = (props: Props = {}) => {
    const drawn = render(element(props));
    return { ...drawn, update: (next: Props) => drawn.rerender(element({ ...props, ...next })) };
};

const all = (root: ParentNode, name: string) => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`),
];
const one = (root: ParentNode, name: string) =>
    root.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const rows = (root: ParentNode) => all(root, 'task-list-item');
const labelsOf = (root: ParentNode, at: number) =>
    all(rows(root)[at]!, 'task-list-action').map((b) => b.getAttribute('aria-label'));

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('TaskList', () => {
    it("draws a row's four lines in order", () => {
        const { container } = draw();
        const first = rows(container)[0]!;
        const main = one(first, 'task-list-name')!.parentElement!;
        expect([...main.children].map((el) => el.getAttribute('data-slot'))).toEqual([
            'task-list-name',
            'task-list-readout',
            'progress-bar',
        ]);
        expect(one(first, 'task-list-name')!.title).toBe(photos.name);
        expect(one(first, 'task-list-readout')!.getAttribute('aria-hidden')).toBe('true');
        expect(one(first, 'progress-bar-detail')!.textContent).toBe('rear-hub-close-up.jpg');
        const failed = rows(container)[2]!;
        expect(one(failed, 'task-list-error')!.textContent).toBe(invoices.error);
        expect(one(failed, 'progress-bar-detail')).toBeNull();
    });

    it('leads the readout with the state word and keeps a part on one line', () => {
        const { container } = draw({
            items: [
                { ...photos, state: 'paused' as const, max: 20, readout: '9.6 MB of 20 MB' },
                invoices,
                photos,
            ].map((item, at) => ({ ...item, id: `t${at}` })),
        });
        const readout = one(rows(container)[0]!, 'task-list-readout')!;
        expect(readout.textContent).toBe('Paused · 9.6 MB of 20 MB');
        expect(readout.querySelectorAll('.whitespace-nowrap')).toHaveLength(2);
        expect([...one(rows(container)[1]!, 'task-list-state')!.classList]).toContain(
            'text-destructive',
        );
        expect(one(rows(container)[2]!, 'task-list-state')).toBeNull();
    });

    it("names each row's bar by the task's name and leads its value text with the state word", () => {
        const { container } = draw();
        const failed = rows(container)[2]!;
        const track = one(failed, 'progress-bar-track')!;
        expect(track.getAttribute('aria-labelledby')).toBe(one(failed, 'task-list-name')!.id);
        expect(track.getAttribute('aria-valuetext')).toBe('Failed, 19.8 MB of 31 MB');
    });

    it('draws a queued task as an empty determinate track', () => {
        const { container } = draw({ items: [{ ...catalogue, state: 'queued' }] });
        expect(one(container, 'progress-bar-track')!.getAttribute('aria-valuenow')).toBe('0');
        expect(one(container, 'progress-bar-fill')).toBeNull();
    });

    it("tones each state's bar, and a task's own tone wins", () => {
        const fill = (item: TaskItem) => {
            const { container, unmount } = render(<TaskList items={[{ ...item, value: 50 }]} />);
            const classes = [...one(container, 'progress-bar-fill')!.classList];
            unmount();
            return classes;
        };
        expect(fill(photos)).toContain('bg-primary');
        expect(fill({ ...photos, state: 'paused' })).toContain(stateToneDotClasses.neutral);
        expect(fill(backup)).toContain(stateToneDotClasses.success);
        expect(fill(invoices)).toContain(stateToneDotClasses.danger);
        expect(fill({ ...backup, tone: 'warning' })).toContain(stateToneDotClasses.warning);
    });

    it('draws an action only for a callback and only in its states', () => {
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
            const { container, unmount } = draw({ items: [{ ...catalogue, state, pausable }] });
            expect(labelsOf(container, 0), state).toEqual(expected);
            unmount();
        }
        const { container } = render(<TaskList items={[photos, backup]} onRemove={() => {}} />);
        expect(all(container, 'task-list-action').map((b) => b.getAttribute('aria-label'))).toEqual(
            ['Remove from list'],
        );
    });

    it("describes each action by the task's name", () => {
        const { container } = draw();
        const first = rows(container)[0]!;
        const name = one(first, 'task-list-name')!.id;
        for (const button of all(first, 'task-list-action')) {
            expect(button.getAttribute('aria-describedby')).toBe(name);
            expect(button.title).toBe(button.getAttribute('aria-label'));
            expect(button.getAttribute('type')).toBe('button');
        }
    });

    it("calls the action with the task's id", () => {
        const onPause = vi.fn();
        const { container } = draw({ onPause });
        fireEvent.click(all(rows(container)[0]!, 'task-list-action')[0]!);
        expect(onPause).toHaveBeenCalledWith('photos');
    });

    it('draws Cancel all and Clear finished only while each has something to act on', () => {
        const head = (root: ParentNode) =>
            all(root, 'task-list-head-action').map((b) => b.textContent);
        const listeners = { onCancelAll: vi.fn(), onClearFinished: vi.fn() };
        const { container, update } = draw(listeners);
        expect(head(container)).toEqual(['Cancel all', 'Clear finished']);
        update({ items: [backup] });
        expect(head(container)).toEqual(['Clear finished']);
        update({ items: [photos] });
        expect(head(container)).toEqual(['Cancel all']);
        cleanup();
        expect(head(draw().container)).toEqual([]);
    });

    it("keeps focus on a row's button when Pause becomes Resume", () => {
        const { container, update } = draw();
        const pause = all(rows(container)[0]!, 'task-list-action')[0]!;
        act(() => pause.focus());
        update({ items: [{ ...photos, state: 'paused' }, catalogue, invoices, backup] });
        expect(document.activeElement).toBe(pause);
        expect(pause.getAttribute('aria-label')).toBe('Resume');
    });

    it("moves focus to the next row's first action when a row leaves, else the previous, else the list", () => {
        const { container, update } = draw();
        act(() => all(rows(container)[1]!, 'task-list-action')[0]!.focus());
        update({ items: [photos, invoices, backup] });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Try again');
        act(() => all(rows(container)[2]!, 'task-list-action')[0]!.focus());
        update({ items: [photos, invoices] });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Try again');
        update({ items: [] });
        expect(document.activeElement).toBe(one(container, 'task-list'));
    });

    it('groups by state in a fixed order, failed first, and caps each group', () => {
        const many = (state: TaskItem['state'], count: number, prefix: string) =>
            Array.from({ length: count }, (_, at) => ({
                id: `${prefix}${at}`,
                name: `${prefix} ${at}`,
                state,
            }));
        const { container } = draw({
            grouped: true,
            items: [
                ...many('running', 2, 'r'),
                ...many('failed', 2, 'f'),
                ...many('queued', 214, 'q'),
                ...many('done', 38, 'd'),
            ],
        });
        expect(all(container, 'task-list-group-heading').map((h) => h.textContent)).toEqual([
            'Needs attention, 2',
            'Running, 2',
            'Waiting, 214',
            'Finished, 38',
        ]);
        expect(rows(container)).toHaveLength(2 + 2 + 5 + 5);
        expect(all(container, 'task-list-group-more').map((b) => b.textContent)).toEqual([
            'Show all 214',
            'Show all 38',
        ]);
    });

    it('shows a group in full and back through expanded', () => {
        const items = Array.from({ length: 7 }, (_, at) => ({
            id: `q${at}`,
            name: `Queued ${at}`,
            state: 'queued' as const,
        }));
        const onExpandedChange = vi.fn();
        function Host() {
            const [expanded, setExpanded] = useState<string[]>([]);
            return (
                <TaskList
                    grouped
                    items={items}
                    expanded={expanded as never}
                    onExpandedChange={(next) => {
                        onExpandedChange(next);
                        setExpanded(next);
                    }}
                />
            );
        }
        const { container } = render(<Host />);
        fireEvent.click(one(container, 'task-list-group-more')!);
        expect(onExpandedChange).toHaveBeenCalledWith(['waiting']);
        expect(rows(container)).toHaveLength(7);
        expect(one(container, 'task-list-group-more')!.textContent).toBe('Show fewer');
    });

    it("names each group's list by its heading", () => {
        const { container } = draw({ grouped: true });
        for (const group of all(container, 'task-list-group')) {
            const heading = group.querySelector('h3')!;
            expect(group.querySelector('ul')!.getAttribute('aria-labelledby')).toBe(heading.id);
            // The name reads "Needs attention, 2", not the two run together.
            expect(heading.querySelector('.sr-only')!.textContent).toBe(', ');
        }
        expect([...one(container, 'task-list')!.lastElementChild!.classList]).toContain(
            'overflow-y-auto',
        );
    });

    it('makes the group heading sticky only inside the scrolling region', () => {
        const { container } = draw({ grouped: true });
        const heading = one(container, 'task-list-group-heading')!;
        expect([...heading.classList]).toEqual(expect.arrayContaining(['sticky', 'top-0', 'z-10']));
        expect(heading.closest('.overflow-y-auto')).not.toBeNull();
        cleanup();
        expect(one(draw().container, 'task-list-group-heading')).toBeNull();
    });

    it('says the empty label in the status line', () => {
        const status = one(draw({ items: [] }).container, 'task-list-status')!;
        expect(status.textContent).toBe('Nothing running.');
        expect(status.getAttribute('role')).toBe('status');
        expect([...status.classList]).not.toContain('sr-only');
    });

    it('announces outcomes only, one at a time', () => {
        const { container, update } = draw({ items: [photos, catalogue] });
        const status = () => one(container, 'task-list-status')!.textContent;
        expect(status()).toBe('');
        update({ items: [{ ...photos, value: 20 }, catalogue] });
        expect(status()).toBe('');
        update({ items: [{ ...photos, state: 'cancelled' }, catalogue] });
        expect(status()).toBe('');
        update({
            items: [
                { ...photos, state: 'cancelled' },
                { ...catalogue, state: 'failed' },
            ],
        });
        expect(status()).toBe('Importing the parts catalogue failed');
        update({ items: [photos, catalogue] });
        update({ items: [{ ...photos, state: 'done' }, catalogue] });
        expect(status()).toBe('Uploading photos for job 1042 finished');
        update({
            items: [
                { ...photos, state: 'done' },
                { ...catalogue, state: 'done' },
            ],
        });
        expect(status()).toBe('All tasks finished');
    });

    it('forgets what it said when the list empties, so an old outcome is never spoken again', () => {
        const { container, update } = draw({ items: [photos] });
        const status = () => one(container, 'task-list-status')!.textContent;
        update({ items: [{ ...photos, state: 'failed' }] });
        expect(status()).toBe('Uploading photos for job 1042 failed');
        update({ items: [] });
        update({ items: [catalogue] });
        expect(status()).toBe('');
    });

    it('builds idrefs that hold when a task id has a space', () => {
        const { container } = draw({ items: [{ ...photos, id: 'job 1042' }] });
        const name = one(container, 'task-list-name')!.id;
        expect(name).not.toContain(' ');
        expect(one(container, 'task-list-action')!.getAttribute('aria-describedby')).toBe(name);
    });

    // Fails if: a final failure still offers Try again, or the focus is lost when it goes.
    it('offers only Remove for a failure that stays one, and keeps the focus on it', () => {
        const { container, update } = draw({ items: [invoices] });
        const action = (at: number) => all(rows(container)[0]!, 'task-list-action')[at]!;
        expect(labelsOf(container, 0)).toEqual(['Try again', 'Remove from list']);
        for (const at of [0, 1]) {
            act(() => action(at).focus());
            update({ items: [{ ...invoices, retryable: false }] });
            expect(labelsOf(container, 0)).toEqual(['Remove from list']);
            expect(document.activeElement).toBe(action(0));
            update({ items: [invoices] });
        }
    });

    it('makes the title a heading at the given level, with the groups one below', () => {
        const { container, update } = draw({ grouped: true });
        expect(one(container, 'task-list-title')!.tagName).toBe('SPAN');
        expect(one(container, 'task-list-group-heading')!.tagName).toBe('H3');
        update({ headingLevel: 1 });
        expect(one(container, 'task-list-title')!.tagName).toBe('H1');
        expect(one(container, 'task-list-group-heading')!.tagName).toBe('H2');
    });

    it('does not hold the timers for focus on the list itself, only on a control', () => {
        vi.useFakeTimers();
        const onRemove = vi.fn();
        const { container, update } = draw({ items: [backup], clearDoneAfter: 5000, onRemove });
        act(() => one(container, 'task-list')!.focus());
        act(() => void vi.advanceTimersByTime(5000));
        expect(onRemove).toHaveBeenCalledWith('backup');
        update({ items: [{ ...backup, id: 'later' }], onRemove });
        act(() => one(container, 'task-list-action')!.focus());
        act(() => void vi.advanceTimersByTime(60_000));
        expect(onRemove).toHaveBeenCalledTimes(1);
    });

    it('clears a done task after clearDoneAfter, never a failed or cancelled one, and holds while the pointer is inside', () => {
        vi.useFakeTimers();
        const onRemove = vi.fn();
        const { container, update } = draw({
            items: [backup, invoices, { ...catalogue, state: 'cancelled' }],
            clearDoneAfter: 5000,
            onRemove,
        });
        const root = one(container, 'task-list')!;
        act(() => void vi.advanceTimersByTime(4000));
        fireEvent.pointerEnter(root);
        act(() => void vi.advanceTimersByTime(60_000));
        expect(onRemove).not.toHaveBeenCalled();
        fireEvent.pointerLeave(root);
        act(() => void vi.advanceTimersByTime(999));
        expect(onRemove).not.toHaveBeenCalled();
        act(() => void vi.advanceTimersByTime(1));
        expect(onRemove).toHaveBeenCalledTimes(1);
        expect(onRemove).toHaveBeenCalledWith('backup');
        update({ items: [backup, invoices], onRemove });
        act(() => void vi.advanceTimersByTime(60_000));
        expect(onRemove).toHaveBeenCalledTimes(1);
    });

    it("draws the kind glyph, the caller's icon over it, and an empty box without either", () => {
        const { container } = draw({
            items: [photos, { ...photos, id: 'down', kind: 'download' }, catalogue],
        });
        expect(
            rows(container)[0]!.querySelector('[data-slot="task-list-icon"] svg'),
        ).not.toBeNull();
        expect(one(rows(container)[2]!, 'task-list-icon')!.children).toHaveLength(0);
        cleanup();
        const own = render(
            <TaskList items={[photos]} icon={() => <i data-testid="own-glyph" />} />,
        ).container;
        expect(own.querySelector('[data-testid="own-glyph"]')).not.toBeNull();
        expect(own.querySelector('[data-slot="task-list-icon"] svg')).toBeNull();
    });

    it('passes attributes to the root and runs a consumer handler first', () => {
        const order: string[] = [];
        const { container } = draw({
            className: 'w-96',
            id: 'tasks',
            'data-bench': 'one',
            onPointerEnter: () => order.push('consumer'),
        } as Props);
        const root = one(container, 'task-list')!;
        expect(root.id).toBe('tasks');
        expect(root.dataset.bench).toBe('one');
        expect(root.tabIndex).toBe(-1);
        expect([...root.classList]).toEqual(expect.arrayContaining(['text-sm', 'w-96']));
        fireEvent.pointerEnter(root);
        expect(order).toEqual(['consumer']);
    });
});
