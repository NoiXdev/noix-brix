import { act, cleanup, renderHook } from '@testing-library/react';
import { useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useChipEntry, type ChipEntryOptions } from './useChipEntry';

// What the tag input never exercises: an object item keyed by a function, every refused part
// kept, a full field's parts counted as not read, duplicates dropped from a paste, and an item
// committed without being judged.

interface Part {
    id: string;
    text: string;
}

function harness(overrides: Partial<ChipEntryOptions<Part>> = {}, initial: Part[] = []) {
    const refusals: (string | null)[] = [];
    const judge = vi.fn((text: string) => {
        const trimmed = text.trim();
        if (trimmed === '') return { kind: 'empty' as const };
        if (trimmed.startsWith('!')) return { kind: 'refused' as const, message: `bad ${trimmed}` };
        return { kind: 'item' as const, item: { id: trimmed.toLowerCase(), text: trimmed } };
    });
    const view = renderHook(() => {
        const [value, setValue] = useState<Part[]>(initial);
        const entry = useChipEntry<Part>({
            value: () => value,
            key: (part) => part.id,
            judge,
            split: (text) => text.split(','),
            holdsSeparator: (text) => text.includes(','),
            separatorKey: (event) => event.key === ',',
            keepRefused: (parts) => parts.join(', '),
            keepsDuplicates: false,
            fullIsUnread: true,
            max: () => undefined,
            disabled: () => false,
            readonly: () => false,
            locked: () => false,
            commit: () => undefined,
            words: () => ({
                added: (part) => `added ${part.text}`,
                removed: (part) => `removed ${part.text}`,
                duplicate: (part) => `${part.text} again`,
                notAdded: (part) => `not added ${part.text}`,
                notRemoved: (part) => `not removed ${part.text}`,
                notSaved: () => 'not saved',
                pasted: (added, refused) => `added ${added}, refused ${refused}`,
                pasteDropped: (count, max) => `${count} dropped of ${max}`,
                full: (count, max) => `${count} unread, room for ${max}`,
            }),
            emitValue: setValue,
            emitRefusal: (message) => refusals.push(message),
            closePanel: () => {},
            ...overrides,
        });
        return { entry, value };
    });
    return { view, refusals, judge, current: () => view.result.current };
}

function keyEvent(key: string, init: Partial<KeyboardEvent> = {}) {
    const event = {
        key,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        ...init,
        defaultPrevented: false,
        preventDefault() {
            event.defaultPrevented = true;
        },
    };
    return event as unknown as ReactKeyboardEvent<HTMLInputElement> & { defaultPrevented: boolean };
}

// Unmount every hook, so its effect clears the duplicate mark's 1.2 s timer. Without it a case
// on real timers leaves that timer running, and it sets state after the environment is gone.
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('useChipEntry', () => {
    it('keys an object item by the function it is given', () => {
        const { current } = harness({}, [{ id: 'ann', text: 'Ann' }]);
        expect(current().entry.taken.has('ann')).toBe(true);
        act(() => {
            expect(current().entry.commitText('ANN', () => {})).toBe(false);
        });
        expect(current().value).toHaveLength(1);
        expect(current().entry.status).toBe('ANN again');
        expect(current().entry.marked).toBe('ann');
    });

    it('puts every refused part back, joined, and drops a duplicate without counting it', () => {
        vi.useFakeTimers();
        const { current, refusals } = harness({}, [{ id: 'ann', text: 'Ann' }]);
        let kept = '';
        act(() => {
            current().entry.commitMany('Bo,!one,ann,Cy,!two', '', (text) => {
                kept = text;
            });
        });
        act(() => {
            vi.runOnlyPendingTimers();
        });
        expect(current().value.map((part) => part.text)).toEqual(['Ann', 'Bo', 'Cy']);
        expect(kept).toBe('!one, !two');
        expect(refusals).toEqual(['bad !one']);
        // The status names the item already there, as it is drawn.
        expect(current().entry.status).toBe('Ann again');
        expect(current().entry.announcement).toBe('added 2, refused 2');
    });

    it('counts the parts a full field has no room for as not read, and says so', () => {
        vi.useFakeTimers();
        const { current } = harness({ max: () => 3 }, [{ id: 'ann', text: 'Ann' }]);
        let kept = 'unset';
        act(() => {
            current().entry.commitMany('Bo,Cy,Di,!four,Ed', '', (text) => {
                kept = text;
            });
        });
        act(() => {
            vi.runOnlyPendingTimers();
        });
        expect(current().value.map((part) => part.text)).toEqual(['Ann', 'Bo', 'Cy']);
        expect(kept).toBe('');
        expect(current().entry.announcement).toBe('added 2, refused 0. 3 unread, room for 3');
    });

    it('drops an item held elsewhere from a text and a pick, but takes one moved in', () => {
        const elsewhere = (part: Part) => (part.id === 'bo' ? 'Bo is over there' : undefined);
        const { current } = harness({ elsewhere });
        const bo = { id: 'bo', text: 'Bo' };
        act(() => {
            expect(current().entry.commitText('BO', () => {})).toBe(false);
        });
        expect(current().entry.status).toBe('Bo is over there');
        expect(current().entry.marked).toBeNull();
        act(() => {
            expect(current().entry.commitItem(bo, () => {})).toBe(false);
        });
        act(() => current().entry.commitMany('bo,Cy', '', () => {}));
        expect(current().value.map((part) => part.text)).toEqual(['Cy']);
        expect(current().entry.status).toBe('Bo is over there');
        act(() => {
            expect(current().entry.commitItem(bo, () => {}, { movedIn: true })).toBe('added');
        });
        expect(current().value.map((part) => part.text)).toEqual(['Cy', 'Bo']);
    });

    it('commits an item without judging it, with the duplicate and full checks', () => {
        const { current, judge } = harness({ max: () => 2 });
        const done = vi.fn();
        act(() => {
            expect(current().entry.commitItem({ id: 'x', text: '!raw' }, done)).toBe('added');
        });
        expect(judge).not.toHaveBeenCalled();
        expect(done).toHaveBeenCalledOnce();
        act(() => {
            expect(current().entry.commitItem({ id: 'x', text: 'again' }, done)).toBe(false);
        });
        expect(current().entry.status).toBe('again again');
        act(() => {
            expect(current().entry.commitItem({ id: 'y', text: 'Y' }, done)).toBe('added');
        });
        expect(current().value).toHaveLength(2);
        act(() => {
            expect(current().entry.commitItem({ id: 'z', text: 'Z' }, done)).toBe(false);
        });
        expect(current().value).toHaveLength(2);
    });

    it('takes a separator key only when the option says so, and never a chord', () => {
        const { current } = harness();
        act(() => current().entry.setTerm('Ann'));
        const chord = keyEvent(',', { ctrlKey: true });
        expect(current().entry.takeSeparator(chord, () => {})).toBe(false);
        const plain = keyEvent(',');
        const done = vi.fn();
        act(() => {
            expect(current().entry.takeSeparator(plain, done)).toBe(true);
        });
        expect(plain.defaultPrevented).toBe(true);
        expect(current().value).toEqual([{ id: 'ann', text: 'Ann' }]);
        expect(done).toHaveBeenCalledOnce();
    });

    it('clears the duplicate mark after 1.2 seconds', () => {
        vi.useFakeTimers();
        const { current } = harness({}, [{ id: 'ann', text: 'Ann' }]);
        act(() => {
            current().entry.commitText('ann', () => {});
        });
        expect(current().entry.marked).toBe('ann');
        act(() => vi.advanceTimersByTime(1199));
        expect(current().entry.marked).toBe('ann');
        act(() => vi.advanceTimersByTime(1));
        expect(current().entry.marked).toBeNull();
    });
});
