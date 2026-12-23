import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../button';
import { SaveBar, type SaveBarProps } from './SaveBar';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

/** jsdom draws no box: give every element a 56px box, except one `collapsed` names. */
function layout(collapsed: (element: Element) => boolean = () => false): void {
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
        return [{ height: collapsed(this) ? 0 : 56 }] as unknown as DOMRectList;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        return { height: collapsed(this) ? 0 : 56 } as DOMRect;
    });
}
const isRoot = (element: Element) => element.getAttribute('data-slot') === 'save-bar';

const bar = (props: SaveBarProps) => render(<SaveBar {...props} />);
const rootOf = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('[data-slot="save-bar"]')!;
const visible = (container: HTMLElement) =>
    [...container.querySelectorAll('button')].filter((button) => !button.hidden);
const words = (container: HTMLElement) => visible(container).map((b) => b.textContent);
const DELETE = (
    <Button type="button" variant="destructive" size="sm">
        Delete customer
    </Button>
);

describe('SaveBar persistent', () => {
    it('draws the bar while clean, saying nothing, with Save enabled', () => {
        const { container } = bar({ state: 'clean', persistent: true });
        const root = rootOf(container);
        expect(root.hasAttribute('role')).toBe(false);
        expect(root.hasAttribute('aria-label')).toBe(false);
        expect([...root.classList]).toEqual(
            expect.arrayContaining(['sticky', 'bottom-0', 'bg-card', 'border-t', 'rounded-b-xl']),
        );
        expect(root.querySelector('[role="status"]')!.textContent).toBe('');
        expect(words(container)).toEqual(['Save']);
        const save = visible(container)[0]!;
        expect([save.type, save.name, save.value]).toEqual(['submit', 'intent', 'save']);
        expect(save.disabled).toBe(false);
        expect(save.hasAttribute('aria-disabled')).toBe(false);
    });

    it('keeps the intent contract while clean: the stay submit first, then the hidden one', () => {
        const { container } = bar({ state: 'clean', persistent: true, saveAndClose: true });
        expect(words(container)).toEqual(['Save and close', 'Save']);
        const submits = [...container.querySelectorAll<HTMLButtonElement>('[type=submit]')];
        expect(submits.map((submit) => [submit.value, submit.hidden])).toEqual([
            ['save', false],
            ['save-close', true],
        ]);
    });

    it('draws Discard only with discardable, which a bar that is not persistent keeps on', () => {
        const drawn = (props: SaveBarProps) => {
            const { container, unmount } = bar(props);
            const result = words(container);
            unmount();
            return result;
        };
        expect(drawn({ state: 'dirty' })).toEqual(['Discard', 'Save']);
        expect(drawn({ state: 'dirty', discardable: false })).toEqual(['Save']);
        expect(drawn({ state: 'dirty', persistent: true })).toEqual(['Save']);
        expect(drawn({ state: 'dirty', persistent: true, discardable: true })).toEqual([
            'Discard',
            'Save',
        ]);
        expect(drawn({ state: 'error', persistent: true, discardable: true })).toEqual([
            'Discard',
            'Try again',
        ]);
        // Never while clean or saved.
        expect(drawn({ state: 'clean', persistent: true, discardable: true })).toEqual(['Save']);
        expect(drawn({ state: 'saved', persistent: true, discardable: true })).toEqual(['Save']);
    });

    it('names the region while dirty and disables Discard while saving', () => {
        const dirty = bar({ state: 'dirty', persistent: true, discardable: true });
        expect(rootOf(dirty.container).getAttribute('role')).toBe('region');
        expect(rootOf(dirty.container).getAttribute('aria-label')).toBe('Unsaved changes');
        dirty.unmount();
        const { container } = bar({
            state: 'saving',
            persistent: true,
            discardable: true,
            saveAndClose: true,
        });
        const [discard, ...submits] = visible(container);
        expect(discard!.disabled).toBe(true);
        for (const button of submits) {
            expect(button.disabled).toBe(false);
            expect(button.getAttribute('aria-busy')).toBe('true');
        }
    });

    it('keeps its buttons after a save, and falls silent after savedFor', () => {
        const { container } = bar({
            state: 'saved',
            persistent: true,
            saveAndClose: true,
            savedFor: 500,
        });
        const root = rootOf(container);
        expect(root.getAttribute('aria-label')).toBe('Saved');
        expect(root.querySelector('[role="status"]')!.textContent).toBe('Saved');
        expect(words(container)).toEqual(['Save and close', 'Save']);
        act(() => vi.advanceTimersByTime(500));
        expect(root.hasAttribute('role')).toBe(false);
        expect(root.hasAttribute('aria-label')).toBe(false);
        expect(root.querySelector('[role="status"]')!.textContent).toBe('');
        expect(root.classList).toContain('sticky');
        expect(words(container)).toEqual(['Save and close', 'Save']);
    });

    it('draws a given aria-label only while the bar is a region', () => {
        const { container, rerender } = bar({
            state: 'clean',
            persistent: true,
            'aria-label': 'Opening hours',
        });
        expect(rootOf(container).hasAttribute('aria-label')).toBe(false);
        rerender(<SaveBar state="dirty" persistent aria-label="Opening hours" />);
        expect(rootOf(container).getAttribute('aria-label')).toBe('Opening hours');
        rerender(<SaveBar state="clean" aria-label="Opening hours" />);
        expect(rootOf(container).hasAttribute('aria-label')).toBe(false);
    });

    it('keeps the status element from clean to dirty', () => {
        const { container, rerender } = bar({ state: 'clean', persistent: true });
        const status = container.querySelector('[role="status"]')!;
        rerender(<SaveBar state="dirty" persistent />);
        expect(container.querySelector('[role="status"]')).toBe(status);
        expect(status.textContent).toBe('Unsaved changes');
    });
});

describe('SaveBar secondary', () => {
    it('draws it first in the row, in every state of a persistent bar', () => {
        const { container } = bar({
            state: 'clean',
            persistent: true,
            saveAndClose: true,
            secondary: DELETE,
        });
        const slot = container.querySelector('[data-slot="save-bar-secondary"]')!;
        expect(rootOf(container).firstElementChild).toBe(slot);
        expect([...slot.classList]).toEqual(['flex', 'gap-2']);
        expect(words(container)).toEqual(['Delete customer', 'Save and close', 'Save']);
    });

    it('draws the tab order as the drawn order: secondary, Discard, Save and close, Save', () => {
        const { container } = bar({
            state: 'dirty',
            persistent: true,
            discardable: true,
            saveAndClose: true,
            secondary: DELETE,
        });
        const focusable = [...container.querySelectorAll('button')].filter(
            (button) => !button.hidden && button.tabIndex >= 0,
        );
        expect(focusable.map((button) => button.textContent)).toEqual([
            'Delete customer',
            'Discard',
            'Save and close',
            'Save',
        ]);
    });

    it('is drawn only while the bar is', () => {
        const { container, rerender } = bar({ state: 'clean', secondary: DELETE });
        expect(container.querySelector('[data-slot="save-bar-secondary"]')).toBeNull();
        rerender(<SaveBar state="dirty" secondary={DELETE} />);
        expect(container.querySelector('[data-slot="save-bar-secondary"]')).not.toBeNull();
    });

    it('draws no slot for nothing', () => {
        for (const secondary of [null, false, undefined, '', '  ', [], [null, false], <></>]) {
            const { container, unmount } = bar({ state: 'clean', persistent: true, secondary });
            expect(container.querySelector('[data-slot="save-bar-secondary"]')).toBeNull();
            unmount();
        }
    });

    it('warns once in development when it holds a submit', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const submit = (
            <Button type="submit" size="sm">
                Delete customer
            </Button>
        );
        const { rerender } = bar({ state: 'clean', persistent: true, secondary: submit });
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`secondary`');
        rerender(<SaveBar state="dirty" persistent secondary={submit} />);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('takes a native button with no type for the submit it is', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        bar({ state: 'clean', persistent: true, secondary: <button>Delete customer</button> });
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('says nothing for type="button" controls, a Button with no type included', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        bar({
            state: 'clean',
            persistent: true,
            secondary: (
                <>
                    <Button size="sm">Cancel</Button>
                    <button type="button">Delete customer</button>
                </>
            ),
        });
        expect(warn).not.toHaveBeenCalled();
    });
});

describe('SaveBar single', () => {
    it('draws one submit that saves and closes, so Enter saves and closes', () => {
        const { container } = render(
            <form>
                <input name="part" />
                <SaveBar state="dirty" persistent single />
            </form>,
        );
        const submits = container.querySelectorAll<HTMLButtonElement>('[type="submit"]');
        expect(submits).toHaveLength(1);
        expect([submits[0]!.name, submits[0]!.value, submits[0]!.textContent]).toEqual([
            'intent',
            'save-close',
            'Save',
        ]);
    });

    it('offers Try again of the same value after a failure', () => {
        const { container } = bar({ state: 'error', single: true });
        expect(words(container)).toEqual(['Discard', 'Try again']);
        expect(visible(container)[1]!.value).toBe('save-close');
    });

    it('ignores saveAndClose and warns once in development', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container, rerender } = bar({
            state: 'dirty',
            persistent: true,
            single: true,
            saveAndClose: true,
        });
        expect(words(container)).toEqual(['Save']);
        expect(container.querySelectorAll('[type="submit"]')).toHaveLength(1);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`single`');
        rerender(<SaveBar state="saving" persistent single saveAndClose />);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('drops the top shadow, and nothing else', () => {
        const flat = [
            ...rootOf(bar({ state: 'clean', persistent: true, single: true }).container).classList,
        ];
        cleanup();
        const docked = [...rootOf(bar({ state: 'clean', persistent: true }).container).classList];
        expect(flat).toContain('shadow-none');
        expect(flat.filter((c) => c !== 'shadow-none')).toEqual(
            docked.filter((c) => !c.startsWith('shadow-')),
        );
    });
});

describe('SaveBar persistent focus', () => {
    it('hands the focus to Save when Discard leaves after a discard', () => {
        layout();
        const onFocusLost = vi.fn();
        const { container, rerender } = bar({
            state: 'dirty',
            persistent: true,
            discardable: true,
            onFocusLost,
        });
        act(() => visible(container)[0]!.focus());
        rerender(<SaveBar state="clean" persistent discardable onFocusLost={onFocusLost} />);
        expect(document.activeElement?.textContent).toBe('Save');
        expect(onFocusLost).not.toHaveBeenCalled();
    });

    it('hands the focus to Save when Discard leaves after a save', () => {
        layout();
        const { container, rerender } = bar({
            state: 'dirty',
            persistent: true,
            discardable: true,
        });
        act(() => visible(container)[0]!.focus());
        rerender(<SaveBar state="saved" persistent discardable />);
        expect(document.activeElement?.textContent).toBe('Save');
    });

    it('hands the focus to Save when Discard is disabled while saving', () => {
        layout();
        const onFocusLost = vi.fn();
        const { container, rerender } = bar({
            state: 'dirty',
            persistent: true,
            discardable: true,
            onFocusLost,
        });
        const discard = visible(container)[0]!;
        expect(discard.textContent).toBe('Discard');
        act(() => discard.focus());
        rerender(<SaveBar state="saving" persistent discardable onFocusLost={onFocusLost} />);
        expect(discard.disabled).toBe(true);
        expect(document.activeElement?.textContent).toBe('Save');
        expect(onFocusLost).not.toHaveBeenCalled();
    });

    it('keeps the focus on the pressed submit through a save', () => {
        layout();
        const { container, rerender } = bar({
            state: 'dirty',
            persistent: true,
            saveAndClose: true,
        });
        const close = visible(container)[0]!;
        act(() => close.focus());
        rerender(<SaveBar state="saving" persistent saveAndClose />);
        rerender(<SaveBar state="saved" persistent saveAndClose />);
        expect(document.activeElement).toBe(close);
        act(() => vi.advanceTimersByTime(2000));
        expect(document.activeElement).toBe(close);
    });

    it('puts the focus on Try again when Save and close fails', () => {
        layout();
        const { container, rerender } = bar({
            state: 'dirty',
            persistent: true,
            saveAndClose: true,
        });
        act(() => visible(container)[0]!.focus());
        rerender(<SaveBar state="error" persistent saveAndClose />);
        expect(document.activeElement?.textContent).toBe('Try again');
    });

    it("hands the focus to single's one submit", () => {
        layout();
        const { container, rerender } = bar({
            state: 'dirty',
            persistent: true,
            discardable: true,
            single: true,
        });
        act(() => visible(container)[0]!.focus());
        rerender(<SaveBar state="clean" persistent discardable single />);
        expect((document.activeElement as HTMLButtonElement).value).toBe('save-close');
    });

    it('calls onFocusLost once when the root draws no box', () => {
        layout(isRoot);
        const onFocusLost = vi.fn();
        const { container, rerender } = bar({
            state: 'dirty',
            persistent: true,
            discardable: true,
            onFocusLost,
        });
        act(() => visible(container)[0]!.focus());
        rerender(<SaveBar state="clean" persistent discardable onFocusLost={onFocusLost} />);
        expect(rootOf(container).contains(document.activeElement)).toBe(false);
        expect(onFocusLost).toHaveBeenCalledTimes(1);
    });
});
