import { act, cleanup, fireEvent, render as mount } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TagInput } from './TagInput';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const wait = (ms = 0) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

type Props = Partial<Parameters<typeof TagInput>[0]>;

function deferred<T = void>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

/** Settles a commit's promise and lets the field and its announcement catch up. */
async function settle(run: () => void) {
    await act(async () => {
        run();
        await Promise.resolve();
        await Promise.resolve();
    });
    await wait();
}

function render(props: Props = {}) {
    const onValueChange = vi.fn();
    const onRefusalChange = vi.fn();
    function Host() {
        const [value, setValue] = useState<string[]>(props.value ?? []);
        return (
            <TagInput
                {...props}
                value={value}
                onValueChange={(next) => {
                    onValueChange(next);
                    setValue(next);
                }}
                onRefusalChange={onRefusalChange}
            />
        );
    }
    const result = mount(<Host />);
    const input = () =>
        result.container.querySelector<HTMLInputElement>('[data-slot="tag-input-input"]')!;
    const box = () => result.container.querySelector('[data-slot="tag-input-box"]')!;
    const removeButtons = () =>
        Array.from(
            result.container.querySelectorAll<HTMLButtonElement>(
                '[data-slot="tag-input-chips"] li button',
            ),
        );
    const live = () => result.container.querySelector('[role="status"]')!;
    const busySpinner = () =>
        result.container.querySelector('[data-slot="tag-input-busy"] [data-slot="spinner"]');
    return {
        ...result,
        onValueChange,
        onRefusalChange,
        input,
        box,
        removeButtons,
        live,
        busySpinner,
    };
}

function type(input: HTMLInputElement, text: string, key?: string) {
    fireEvent.change(input, { target: { value: text } });
    if (key) fireEvent.keyDown(input, { key });
}

function paste(input: HTMLInputElement, text: string) {
    fireEvent.paste(input, { clipboardData: { getData: () => text } });
}

describe('TagInput with commit', () => {
    it('is not busy without commit', () => {
        const { input, box, busySpinner, onValueChange } = render({ value: ['rush'] });
        type(input(), 'tubeless', 'Enter');
        expect(onValueChange).toHaveBeenCalledWith(['rush', 'tubeless']);
        expect(box().hasAttribute('aria-busy')).toBe(false);
        expect(input().readOnly).toBe(false);
        expect(busySpinner()).toBeNull();
    });

    it('behaves as today with a commit that returns no promise, telling it the change', async () => {
        const commit = vi.fn();
        const { input, box, live, onValueChange, removeButtons } = render({
            value: ['rush'],
            commit,
        });
        type(input(), 'tubeless', 'Enter');
        expect(commit).toHaveBeenCalledWith(['rush', 'tubeless'], {
            added: ['tubeless'],
            removed: [],
        });
        expect(onValueChange).toHaveBeenCalledWith(['rush', 'tubeless']);
        expect(input().value).toBe('');
        expect(box().hasAttribute('aria-busy')).toBe(false);
        await wait();
        expect(live().textContent).toBe('Tag tubeless added');
        fireEvent.click(removeButtons()[0]!);
        expect(commit).toHaveBeenLastCalledWith(['tubeless'], { added: [], removed: ['rush'] });
        expect(onValueChange).toHaveBeenLastCalledWith(['tubeless']);
    });

    it('does not call commit for a change the field refuses itself', () => {
        const commit = vi.fn();
        const { input } = render({
            value: ['rush'],
            commit,
            validate: (tag) => (tag === 'bad' ? 'No.' : undefined),
        });
        type(input(), 'bad', 'Enter');
        type(input(), 'RUSH', 'Enter');
        expect(commit).not.toHaveBeenCalled();
    });

    it('is busy while a commit waits, keeps the text and ignores every other commit', () => {
        const write = deferred();
        const commit = vi.fn(() => write.promise);
        const { input, box, busySpinner, onValueChange, removeButtons, container } = render({
            value: ['rush'],
            commit,
            commitOnBlur: true,
            suggestions: [{ value: 'tubes', label: 'tubes' }],
        });
        type(input(), 'tubeless', 'Enter');
        expect(commit).toHaveBeenCalledTimes(1);
        expect(box().getAttribute('aria-busy')).toBe('true');
        expect(input().readOnly).toBe(true);
        expect(input().value).toBe('tubeless');
        expect(busySpinner()).not.toBeNull();
        expect(box().className).not.toContain('opacity-50');
        expect(container.querySelector('[data-slot="tag-input-panel"]')).toBeNull();
        expect(onValueChange).not.toHaveBeenCalled();

        const enter = fireEvent.keyDown(input(), { key: 'Enter' });
        expect(enter).toBe(false);
        fireEvent.keyDown(input(), { key: ',' });
        paste(input(), 'a,b');
        fireEvent.blur(input());
        fireEvent.click(removeButtons()[0]!);
        fireEvent.keyDown(input(), { key: 'ArrowDown' });
        expect(container.querySelector('[data-slot="tag-input-panel"]')).toBeNull();
        expect(commit).toHaveBeenCalledTimes(1);
        expect(onValueChange).not.toHaveBeenCalled();
        expect(input().value).toBe('tubeless');
    });

    it('reports the value once, clears the text and announces it when the commit resolves', async () => {
        const write = deferred();
        const { input, box, live, busySpinner, onValueChange } = render({
            value: ['rush'],
            commit: () => write.promise,
        });
        type(input(), 'tubeless', 'Enter');
        await settle(() => write.resolve());
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(onValueChange).toHaveBeenCalledWith(['rush', 'tubeless']);
        expect(input().value).toBe('');
        expect(input().readOnly).toBe(false);
        expect(box().hasAttribute('aria-busy')).toBe(false);
        expect(busySpinner()).toBeNull();
        expect(live().textContent).toBe('Tag tubeless added');
    });

    it('keeps everything and refuses with the error when the commit rejects', async () => {
        const write = deferred();
        const { input, box, live, onValueChange, onRefusalChange } = render({
            value: ['rush'],
            commit: () => write.promise,
        });
        type(input(), 'tubeless', 'Enter');
        await settle(() => write.reject(new Error('Someone changed the tags.')));
        expect(onValueChange).not.toHaveBeenCalled();
        expect(input().value).toBe('tubeless');
        expect(onRefusalChange).toHaveBeenLastCalledWith('Someone changed the tags.');
        expect(live().textContent).toBe('Tag tubeless was not added');
        expect(box().getAttribute('aria-invalid')).toBe('true');
        expect(box().hasAttribute('aria-busy')).toBe(false);
        type(input(), 'tubeless-x');
        expect(onRefusalChange).toHaveBeenLastCalledWith(null);
        expect(box().hasAttribute('aria-invalid')).toBe(false);
    });

    it('refuses with the string a commit resolves with, else with the words it announces', async () => {
        const first = deferred<string | void>();
        const second = deferred();
        const writes = [first.promise, second.promise];
        const { input, onValueChange, onRefusalChange } = render({
            value: ['rush'],
            commit: () => writes.shift()!,
        });
        type(input(), 'tubeless', 'Enter');
        await settle(() => first.resolve('No room for more tags.'));
        expect(onRefusalChange).toHaveBeenLastCalledWith('No room for more tags.');
        type(input(), 'tubeless', 'Enter');
        await settle(() => second.reject('nope'));
        expect(onRefusalChange).toHaveBeenLastCalledWith('Tag tubeless was not added');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(input().value).toBe('tubeless');
    });

    it('keeps a chip being removed, with a spinner, until the commit says', async () => {
        const write = deferred();
        const { input, live, removeButtons, onValueChange } = render({
            value: ['brakes', 'rush', 'warranty'],
            commit: () => write.promise,
        });
        removeButtons()[1]!.focus();
        fireEvent.click(removeButtons()[1]!);
        expect(removeButtons()).toHaveLength(3);
        const busy = removeButtons()[1]!;
        expect(busy.getAttribute('aria-disabled')).toBe('true');
        expect(busy.querySelector('[data-slot="spinner"]')).not.toBeNull();
        expect(document.activeElement).toBe(busy);
        expect(input().readOnly).toBe(true);
        expect(document.querySelector('[data-slot="tag-input-busy"]')).toBeNull();
        await settle(() => write.resolve());
        expect(onValueChange).toHaveBeenCalledWith(['brakes', 'warranty']);
        expect(live().textContent).toBe('Tag rush removed');
        expect(document.activeElement).toBe(removeButtons()[1]);
        expect(removeButtons()[1]!.getAttribute('aria-label')).toBe('Remove tag warranty');
    });

    it('puts a chip whose removal was refused back, with focus on its remove button', async () => {
        const write = deferred();
        const { box, live, removeButtons, onValueChange, onRefusalChange } = render({
            value: ['brakes', 'rush'],
            commit: () => write.promise,
        });
        fireEvent.click(removeButtons()[1]!);
        await settle(() => write.reject(new Error('Locked by the shop.')));
        expect(onValueChange).not.toHaveBeenCalled();
        expect(removeButtons()).toHaveLength(2);
        expect(removeButtons()[1]!.hasAttribute('aria-disabled')).toBe(false);
        expect(document.activeElement).toBe(removeButtons()[1]);
        expect(onRefusalChange).toHaveBeenLastCalledWith('Locked by the shop.');
        expect(live().textContent).toBe('Tag rush was not removed');
        expect(box().getAttribute('aria-invalid')).toBe('true');
    });

    it('waits for a removal by Backspace too', async () => {
        const write = deferred();
        const { input, removeButtons, onValueChange } = render({
            value: ['brakes', 'rush'],
            commit: () => write.promise,
        });
        fireEvent.keyDown(input(), { key: 'Backspace' });
        expect(removeButtons()[1]!.getAttribute('aria-disabled')).toBe('true');
        fireEvent.keyDown(input(), { key: 'Backspace' });
        await settle(() => write.resolve());
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(onValueChange).toHaveBeenCalledWith(['brakes']);
    });

    it('waits for a split paste, and leaves the input as it was when it is refused', async () => {
        const first = deferred();
        const second = deferred();
        const writes = [first.promise, second.promise];
        const commit = vi.fn(() => writes.shift()!);
        const { input, live, onValueChange } = render({ value: ['rush'], commit });
        type(input(), 'ab');
        paste(input(), 'c,dd,RUSH');
        expect(commit).toHaveBeenCalledWith(['rush', 'abc', 'dd'], {
            added: ['abc', 'dd'],
            removed: [],
        });
        expect(input().value).toBe('ab');
        await settle(() => first.reject(new Error('down')));
        expect(onValueChange).not.toHaveBeenCalled();
        expect(input().value).toBe('ab');
        expect(live().textContent).toBe('The tags were not saved');
        paste(input(), 'c,dd,RUSH');
        await settle(() => second.resolve());
        expect(onValueChange).toHaveBeenCalledWith(['rush', 'abc', 'dd']);
        expect(input().value).toBe('RUSH');
        expect(live().textContent).toBe('Tags added: 2, refused: 1');
    });

    it('keeps text that arrived with a separator while its commit waits', async () => {
        const write = deferred();
        const { input, onValueChange } = render({ commit: () => write.promise });
        type(input(), 'tubeless,');
        expect(input().value).toBe('tubeless');
        await settle(() => write.resolve());
        expect(onValueChange).toHaveBeenCalledWith(['tubeless']);
        expect(input().value).toBe('');
    });

    it('lets Tab move on while a commit it started waits, and still reports it', async () => {
        const write = deferred();
        const { input, onValueChange } = render({ commitOnTab: true, commit: () => write.promise });
        type(input(), 'tubeless');
        expect(fireEvent.keyDown(input(), { key: 'Tab' })).toBe(true);
        fireEvent.blur(input());
        expect(fireEvent.keyDown(input(), { key: 'Tab' })).toBe(true);
        await settle(() => write.resolve());
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(onValueChange).toHaveBeenCalledWith(['tubeless']);
    });

    it('ignores a result that arrives after it is gone', async () => {
        const write = deferred();
        const { input, unmount, onValueChange, onRefusalChange } = render({
            commit: () => write.promise,
        });
        type(input(), 'tubeless', 'Enter');
        unmount();
        await settle(() => write.resolve());
        expect(onValueChange).not.toHaveBeenCalled();
        expect(onRefusalChange).not.toHaveBeenCalled();
    });

    it('clears the refusal when a retry of an addition succeeds', async () => {
        const first = deferred();
        const second = deferred();
        const writes = [first.promise, second.promise];
        const { input, box, onValueChange, onRefusalChange } = render({
            commit: () => writes.shift()!,
        });
        type(input(), 'tubeless', 'Enter');
        await settle(() => first.reject(new Error('Try again.')));
        expect(box().getAttribute('aria-invalid')).toBe('true');
        fireEvent.keyDown(input(), { key: 'Enter' });
        await settle(() => second.resolve());
        expect(onValueChange).toHaveBeenCalledWith(['tubeless']);
        expect(onRefusalChange).toHaveBeenLastCalledWith(null);
        expect(box().hasAttribute('aria-invalid')).toBe(false);
        expect(input().hasAttribute('aria-invalid')).toBe(false);
    });

    it('clears the refusal when a retry of a removal succeeds', async () => {
        const first = deferred();
        const second = deferred();
        const writes = [first.promise, second.promise];
        const { box, removeButtons, onValueChange, onRefusalChange } = render({
            value: ['brakes', 'rush'],
            commit: () => writes.shift()!,
        });
        fireEvent.click(removeButtons()[1]!);
        await settle(() => first.reject(new Error('Try again.')));
        fireEvent.click(removeButtons()[1]!);
        await settle(() => second.resolve());
        expect(onValueChange).toHaveBeenCalledWith(['brakes']);
        expect(onRefusalChange).toHaveBeenLastCalledWith(null);
        expect(box().hasAttribute('aria-invalid')).toBe(false);
    });

    it('keeps a refusal of validate when an unrelated commit resolves', async () => {
        const write = deferred();
        const { input, box, removeButtons, onValueChange, onRefusalChange } = render({
            value: ['brakes', 'rush'],
            validate: (tag) => (tag.length > 6 ? 'Too long.' : undefined),
            commit: () => write.promise,
        });
        type(input(), 'tubeless', 'Enter');
        expect(onRefusalChange.mock.calls).toEqual([['Too long.']]);
        fireEvent.click(removeButtons()[1]!);
        await settle(() => write.resolve());
        expect(onValueChange).toHaveBeenCalledWith(['brakes']);
        expect(onRefusalChange.mock.calls).toEqual([['Too long.']]);
        expect(box().getAttribute('aria-invalid')).toBe('true');
        expect(input().value).toBe('tubeless');
    });

    it('refuses at once when commit throws, and is not left busy', async () => {
        const { input, box, live, onValueChange, onRefusalChange } = render({
            commit: () => {
                throw new Error('No connection.');
            },
        });
        type(input(), 'tubeless', 'Enter');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(onRefusalChange).toHaveBeenLastCalledWith('No connection.');
        expect(box().hasAttribute('aria-busy')).toBe(false);
        expect(input().readOnly).toBe(false);
        expect(input().value).toBe('tubeless');
        await wait();
        expect(live().textContent).toBe('Tag tubeless was not added');
    });

    it('refuses when a thenable throws in its then, and reports a double call once', async () => {
        const bad = {
            then: () => {
                throw new Error('Broken.');
            },
        };
        const twice = {
            then: (ok: () => void) => {
                ok();
                ok();
            },
        };
        const writes: unknown[] = [bad, twice];
        const { input, box, onValueChange, onRefusalChange } = render({
            commit: () => writes.shift() as Promise<void>,
        });
        type(input(), 'tubeless', 'Enter');
        await settle(() => {});
        expect(onRefusalChange).toHaveBeenLastCalledWith('Broken.');
        expect(box().hasAttribute('aria-busy')).toBe(false);
        fireEvent.keyDown(input(), { key: 'Enter' });
        await settle(() => {});
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(onValueChange).toHaveBeenCalledWith(['tubeless']);
    });

    it('leaves ArrowDown alone while a commit waits', () => {
        const write = deferred();
        const { input, container } = render({
            commit: () => write.promise,
            suggestions: [{ value: 'tubes', label: 'tubes' }],
        });
        type(input(), 'tub', 'Enter');
        expect(fireEvent.keyDown(input(), { key: 'ArrowDown' })).toBe(true);
        expect(input().hasAttribute('aria-activedescendant')).toBe(false);
        expect(container.querySelector('[data-slot="tag-input-panel"]')).toBeNull();
    });
});
