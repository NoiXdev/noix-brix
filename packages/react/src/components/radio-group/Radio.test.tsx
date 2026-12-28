import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataTable } from '../data-table/DataTable';
import { SortableList } from '../sortable-list/SortableList';
import { Radio } from './Radio';
import { RadioGroup, type RadioGroupProps } from './RadioGroup';
import { RADIO_ALONE, RADIO_INVALID, RADIO_OPTION } from './radioClasses';

interface View {
    id: string;
    label: string;
    disabled?: boolean;
}

const VIEWS: View[] = [
    { id: 'bench', label: 'Bench overview' },
    { id: 'waiting', label: 'Waiting for parts' },
    { id: 'ready', label: 'Ready for pickup', disabled: true },
    { id: 'today', label: 'Due today' },
];

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

/**
 * A group whose radios sit in rows, each row with a rename and a delete button around its radio,
 * as a list of saved views draws them.
 */
function Rows(props: Omit<RadioGroupProps, 'options' | 'children'>) {
    return (
        <RadioGroup groupLabel="Start view" {...props}>
            <ul>
                {VIEWS.map((view) => (
                    <li key={view.id} data-row={view.id}>
                        <button type="button">Rename {view.label}</button>
                        <Radio
                            value={view.id}
                            disabled={view.disabled}
                            aria-label={`Open ${view.label} at start`}
                        />
                        <span>{view.label}</span>
                        <button type="button">Delete {view.label}</button>
                    </li>
                ))}
            </ul>
        </RadioGroup>
    );
}

function Controlled({ start, name }: { start?: string; name?: string }) {
    const [value, setValue] = useState(start);
    return (
        <form>
            <Rows value={value} onValueChange={setValue} name={name} />
            <output data-testid="value">{value ?? ''}</output>
        </form>
    );
}

const make = (ui: ReactElement = <Rows />) => render(ui);
const radios = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[role="radio"]')];
const radio = (c: HTMLElement, id: string) =>
    c.querySelector<HTMLElement>(`[data-row="${id}"] [role="radio"]`)!;
const rowOf = (el: Element) => (el.closest('li') as HTMLElement).dataset.row;
const stops = (c: HTMLElement) =>
    radios(c)
        .filter((r) => r.getAttribute('tabindex') === '0')
        .map(rowOf);
const chosen = (c: HTMLElement) =>
    radios(c)
        .filter((r) => r.getAttribute('aria-checked') === 'true')
        .map(rowOf);
const key = (el: HTMLElement, k: string, init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(el, { key: k, ...init });

describe('Radio in a RadioGroup drawn from free content', () => {
    it('draws its children when no options are given, inside the named radiogroup', () => {
        const { container } = make();
        const group = container.querySelector('[data-slot="radio-group"]')!;
        expect(group.getAttribute('role')).toBe('radiogroup');
        expect(group.getAttribute('aria-label')).toBe('Start view');
        expect(radios(container)).toHaveLength(4);
        expect(container.querySelectorAll('li')).toHaveLength(4);
    });

    it('is the group circle: the same option, indicator and invalid strings', () => {
        const { container } = make();
        const first = radio(container, 'bench');
        expect(first.getAttribute('type')).toBe('button');
        expect(first.getAttribute('data-slot')).toBe('radio-option');
        for (const token of RADIO_ALONE.split(' ')) expect(first.classList).toContain(token);
        expect(first.classList).not.toContain('grid');
        for (const token of RADIO_OPTION.split(' ').filter(
            (t) => t !== 'grid' && !t.startsWith('grid-cols-'),
        )) {
            expect(first.classList).toContain(token);
        }
        const indicator = first.querySelector('[data-slot="radio-indicator"]')!;
        for (const token of RADIO_INVALID.split(' ')) expect(indicator.classList).toContain(token);
        expect(first.querySelector('[data-slot="radio-label"]')).toBeNull();
    });

    it('is named by its aria-label without a label, and by its label with one', () => {
        const { container } = make();
        expect(radio(container, 'bench').getAttribute('aria-label')).toBe(
            'Open Bench overview at start',
        );
        expect(radio(container, 'bench').hasAttribute('aria-labelledby')).toBe(false);
        cleanup();
        const labelled = make(
            <RadioGroup groupLabel="Start view">
                <Radio value="bench" label="Bench overview" />
            </RadioGroup>,
        ).container;
        const option = labelled.querySelector('[role="radio"]')!;
        const label = option.querySelector('[data-slot="radio-label"]')!;
        expect(label.textContent).toBe('Bench overview');
        expect(option.getAttribute('aria-labelledby')).toBe(label.id);
        expect(option.classList).toContain('grid');
        expect(option.classList).not.toContain('inline-grid');
    });

    it('warns in development about a radio with no name and one outside a group', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        make(
            <RadioGroup groupLabel="Start view">
                <Radio value="a" />
            </RadioGroup>,
        );
        expect(warn.mock.calls[0]?.[0]).toContain('`Radio` has no accessible name');
        make(<Radio value="a" label="A" />);
        expect(warn.mock.calls[1]?.[0]).toContain('outside a `RadioGroup`');
    });

    it('marks the chosen radio and only that one', () => {
        const { container } = make(<Rows value="waiting" />);
        expect(chosen(container)).toEqual(['waiting']);
    });

    it('chooses on a click and calls onValueChange', () => {
        const onValueChange = vi.fn();
        const { container } = make(<Rows defaultValue="bench" onValueChange={onValueChange} />);
        fireEvent.click(radio(container, 'today'));
        expect(onValueChange).toHaveBeenCalledWith('today');
        expect(chosen(container)).toEqual(['today']);
    });

    it('is one tab stop across the rows: the chosen radio', () => {
        const { container } = make(<Rows value="today" />);
        expect(stops(container)).toEqual(['today']);
        const others = [...container.querySelectorAll('li button:not([role="radio"])')];
        expect(others.map((b) => b.getAttribute('tabindex'))).toEqual(Array(8).fill(null));
    });

    it('makes the first enabled radio the tab stop once mounted, while nothing is chosen', () => {
        const { container } = make();
        expect(stops(container)).toEqual(['bench']);
    });

    it('falls back to the first enabled radio while the chosen one is disabled', () => {
        const { container } = make(<Rows value="ready" />);
        expect(stops(container)).toEqual(['bench']);
    });

    it('moves and chooses in document order with the arrows, wrapping and skipping disabled', () => {
        const { container } = make(<Controlled start="waiting" />);
        key(radio(container, 'waiting'), 'ArrowDown');
        expect(chosen(container)).toEqual(['today']);
        expect(document.activeElement).toBe(radio(container, 'today'));
        key(radio(container, 'today'), 'ArrowRight');
        expect(chosen(container)).toEqual(['bench']);
        key(radio(container, 'bench'), 'ArrowUp');
        expect(chosen(container)).toEqual(['today']);
        key(radio(container, 'today'), 'ArrowLeft');
        expect(chosen(container)).toEqual(['waiting']);
        expect(stops(container)).toEqual(['waiting']);
    });

    it('jumps to the first and last enabled radio with Home and End', () => {
        const { container } = make(<Controlled start="waiting" />);
        key(radio(container, 'waiting'), 'End');
        expect(chosen(container)).toEqual(['today']);
        key(radio(container, 'today'), 'Home');
        expect(chosen(container)).toEqual(['bench']);
    });

    it('leaves an arrow with Alt, Ctrl or Meta to the browser', () => {
        const { container } = make(<Controlled start="bench" />);
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
            const prevented = !key(radio(container, 'bench'), 'ArrowDown', { [modifier]: true });
            expect(prevented).toBe(false);
            expect(chosen(container)).toEqual(['bench']);
        }
    });

    it('chooses with Space and does nothing on Enter', () => {
        const { container } = make(<Controlled />);
        key(radio(container, 'today'), 'Enter');
        expect(chosen(container)).toEqual([]);
        key(radio(container, 'today'), ' ');
        expect(chosen(container)).toEqual(['today']);
    });

    it('never chooses a disabled radio, and a disabled group chooses none', () => {
        const { container } = make();
        fireEvent.click(radio(container, 'ready'));
        expect(chosen(container)).toEqual([]);
        expect(radio(container, 'ready').getAttribute('aria-disabled')).toBe('true');
        cleanup();
        const off = make(<Rows disabled />).container;
        fireEvent.click(radio(off, 'bench'));
        expect(chosen(off)).toEqual([]);
        expect(radios(off).every((r) => r.getAttribute('aria-disabled') === 'true')).toBe(true);
        expect(stops(off)).toEqual([]);
    });

    it('submits the chosen value under the group name, from the chosen radio', () => {
        const { container } = make(<Controlled start="waiting" name="startView" />);
        const form = () => new FormData(container.querySelector('form')!);
        expect(form().getAll('startView')).toEqual(['waiting']);
        expect(container.querySelectorAll('[data-slot="radio-input"]')).toHaveLength(1);
        fireEvent.click(radio(container, 'today'));
        expect(form().getAll('startView')).toEqual(['today']);
        cleanup();
        const stale = make(<Controlled start="ready" name="startView" />).container;
        expect(new FormData(stale.querySelector('form')!).getAll('startView')).toEqual([]);
    });

    it('leaves a nested group out of the arrows', () => {
        const { container } = make(
            <RadioGroup groupLabel="Outer" defaultValue="a">
                <Radio value="a" label="A" />
                <RadioGroup groupLabel="Inner">
                    <Radio value="x" label="X" />
                </RadioGroup>
                <Radio value="b" label="B" />
            </RadioGroup>,
        );
        const all = radios(container);
        key(all[0]!, 'ArrowDown');
        expect(document.activeElement).toBe(all[2]);
        expect(all[1]!.getAttribute('aria-checked')).toBe('false');
    });

    /**
     * A group around a `SortableList` of the enabled views, which registers them in that order,
     * with a button that sorts the list to waiting, bench, today as a drag would: the rows move and
     * nothing remounts.
     */
    function Sorted({ start }: { start?: string }) {
        const [bench, waiting, today] = VIEWS.filter((v) => !v.disabled) as [View, View, View];
        const [value, setValue] = useState(start);
        const [items, setItems] = useState([bench, waiting, today]);
        return (
            <>
                <RadioGroup groupLabel="Start view" value={value} onValueChange={setValue}>
                    <SortableList
                        items={items}
                        label="Saved views"
                        onReorder={setItems}
                        renderItem={(item) => (
                            <>
                                <Radio value={item.id} aria-label={`Open ${item.label} at start`} />
                                <span>{item.label}</span>
                            </>
                        )}
                    />
                </RadioGroup>
                <button type="button" onClick={() => setItems([waiting, bench, today])}>
                    Sort
                </button>
                <output data-testid="value">{value ?? ''}</output>
            </>
        );
    }
    const sortedOption = (container: HTMLElement, id: string) =>
        container.querySelector<HTMLElement>(
            `[role="radio"][aria-label="Open ${VIEWS.find((v) => v.id === id)!.label} at start"]`,
        )!;

    it('walks the rows of a SortableList in the order they are drawn, past the handles', async () => {
        const { container, getByTestId, getByText } = make(<Sorted start="bench" />);
        const option = (id: string) => sortedOption(container, id);
        expect(container.querySelectorAll('[data-slot="sortable-list-handle"]')).toHaveLength(3);
        key(option('bench'), 'ArrowDown');
        expect(getByTestId('value').textContent).toBe('waiting');
        // Registered bench, waiting, today; drawn now as waiting, bench, today, which is no rotation
        // of the registered order, so a walk of the registry would answer otherwise both ways.
        fireEvent.click(getByText('Sort'));
        await act(async () => {});
        key(option('bench'), 'ArrowDown');
        expect(getByTestId('value').textContent).toBe('today');
        expect(document.activeElement).toBe(option('today'));
        key(option('bench'), 'ArrowUp');
        expect(getByTestId('value').textContent).toBe('waiting');
    });

    it('moves the tab stop to the first radio drawn when an unchosen list is sorted', async () => {
        const { container, getByText } = make(<Sorted />);
        const stopIds = () =>
            ['bench', 'waiting', 'today'].filter(
                (id) => sortedOption(container, id).getAttribute('tabindex') === '0',
            );
        expect(stopIds()).toEqual(['bench']);
        fireEvent.click(getByText('Sort'));
        await act(async () => {});
        expect(stopIds()).toEqual(['waiting']);
    });

    it('keeps its keys and presses from the rows of an activatable DataTable', () => {
        const onRowActivate = vi.fn();
        function Table() {
            const [value, setValue] = useState('bench');
            return (
                <>
                    <RadioGroup groupLabel="Start view" value={value} onValueChange={setValue}>
                        <DataTable
                            columns={[
                                { key: 'start', label: 'Start' },
                                { key: 'label', label: 'View' },
                            ]}
                            rows={VIEWS.filter((v) => !v.disabled)}
                            rowKey={(row) => row.id}
                            visibleKeys={['start', 'label']}
                            sort={null}
                            rowActivatable
                            onRowActivate={onRowActivate}
                            cells={{
                                start: ({ row }) => (
                                    <Radio
                                        value={row.id}
                                        aria-label={`Open ${row.label} at start`}
                                    />
                                ),
                                label: ({ row }) => row.label,
                            }}
                        />
                    </RadioGroup>
                    <output data-testid="value">{value}</output>
                </>
            );
        }
        const { container, getByTestId } = make(<Table />);
        const option = (id: string) =>
            container.querySelector<HTMLElement>(
                `[role="radio"][aria-label="Open ${VIEWS.find((v) => v.id === id)!.label} at start"]`,
            )!;
        fireEvent.click(option('waiting'));
        expect(getByTestId('value').textContent).toBe('waiting');
        act(() => option('waiting').focus());
        key(option('waiting'), 'ArrowDown');
        expect(getByTestId('value').textContent).toBe('today');
        expect(document.activeElement).toBe(option('today'));
        key(option('today'), 'Enter');
        expect(onRowActivate).not.toHaveBeenCalled();
    });

    it('lets the first of two radios sharing a value hold the stop and the input, and warns', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container } = make(
            <form>
                <RadioGroup groupLabel="Start view" defaultValue="bench" name="start">
                    <Radio value="bench" label="Bench overview" />
                    <Radio value="bench" label="Bench overview again" />
                    <Radio value="today" label="Due today" />
                </RadioGroup>
            </form>,
        );
        const tabbable = radios(container).filter((r) => r.getAttribute('tabindex') === '0');
        expect(tabbable).toEqual([radios(container)[0]]);
        expect(container.querySelectorAll('input[type="hidden"]')).toHaveLength(1);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('share the value "bench"'));
    });

    it('calls a callback ref once per mount, not on every render', () => {
        const groupRef = vi.fn();
        const radioRef = vi.fn();
        function Counted() {
            const [count, setCount] = useState(0);
            return (
                <>
                    <RadioGroup groupLabel="Start view" ref={groupRef}>
                        <Radio value="bench" label="Bench overview" ref={radioRef} />
                    </RadioGroup>
                    <button type="button" onClick={() => setCount(count + 1)}>
                        Again {count}
                    </button>
                </>
            );
        }
        const { getByText } = make(<Counted />);
        fireEvent.click(getByText('Again 0'));
        fireEvent.click(getByText('Again 1'));
        expect(groupRef.mock.calls.filter(([node]) => node !== null)).toHaveLength(1);
        expect(radioRef.mock.calls.filter(([node]) => node !== null)).toHaveLength(1);
        expect(groupRef.mock.calls.some(([node]) => node === null)).toBe(false);
    });

    it('calls a callback ref once per mount in options mode too', () => {
        const groupRef = vi.fn();
        function Counted() {
            const [count, setCount] = useState(0);
            return (
                <>
                    <RadioGroup
                        groupLabel="Contact"
                        options={[{ value: 'sms', label: 'Text message' }]}
                        ref={groupRef}
                    />
                    <button type="button" onClick={() => setCount(count + 1)}>
                        Again {count}
                    </button>
                </>
            );
        }
        const { getByText } = make(<Counted />);
        fireEvent.click(getByText('Again 0'));
        expect(groupRef).toHaveBeenCalledTimes(1);
    });

    it('runs a consumer handler before its own', () => {
        const order: string[] = [];
        const { container } = make(
            <RadioGroup groupLabel="Start view" onValueChange={() => order.push('own')}>
                <Radio value="a" label="A" onClick={() => order.push('consumer')} />
            </RadioGroup>,
        );
        fireEvent.click(radios(container)[0]!);
        expect(order).toEqual(['consumer', 'own']);
    });

    it('keeps one tab stop under StrictMode', () => {
        const { container } = make(
            <StrictMode>
                <Rows />
            </StrictMode>,
        );
        expect(stops(container)).toEqual(['bench']);
    });

    it('renders on a server and hydrates without a mismatch', async () => {
        const tree = <Controlled start="waiting" name="startView" />;
        const html = renderToString(tree);
        expect(html).toContain('role="radiogroup"');
        expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
        expect(html).toContain('name="startView" value="waiting"');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const recoverable = vi.fn();
        let root: ReturnType<typeof hydrateRoot> | undefined;
        await act(async () => {
            root = hydrateRoot(host, tree, { onRecoverableError: recoverable });
        });
        expect(recoverable).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        expect(host.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
        act(() => root!.unmount());
        host.remove();
    });

    it('renders no tab stop on a server while nothing is chosen, and finds one after hydrating', async () => {
        const tree = <Rows />;
        const html = renderToString(tree);
        expect(html).not.toMatch(/tabindex="0"/i);
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const recoverable = vi.fn();
        let root: ReturnType<typeof hydrateRoot> | undefined;
        await act(async () => {
            root = hydrateRoot(host, tree, { onRecoverableError: recoverable });
        });
        expect(recoverable).not.toHaveBeenCalled();
        expect([...host.querySelectorAll('[tabindex="0"]')].map(rowOf)).toEqual(['bench']);
        act(() => root!.unmount());
        host.remove();
    });
});
