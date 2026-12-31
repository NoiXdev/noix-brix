import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { useChipEntry, type ChipEntryOptions } from './chipEntry';

// What the tag input never exercises: an object item keyed by a function, every refused part
// kept, a full field's parts counted as not read, duplicates dropped from a paste, and an item
// committed without being judged.

interface Part {
    id: string;
    text: string;
}

function harness(overrides: Partial<ChipEntryOptions<Part>> = {}, initial: Part[] = []) {
    const value = ref<Part[]>(initial);
    const refusals: (string | null)[] = [];
    let machine!: ReturnType<typeof useChipEntry<Part>>;
    const judge = vi.fn((text: string) => {
        const trimmed = text.trim();
        if (trimmed === '') return { kind: 'empty' as const };
        if (trimmed.startsWith('!')) return { kind: 'refused' as const, message: `bad ${trimmed}` };
        return { kind: 'item' as const, item: { id: trimmed.toLowerCase(), text: trimmed } };
    });
    const Host = defineComponent({
        setup() {
            machine = useChipEntry<Part>({
                value: () => value.value,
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
                emitValue: (next) => {
                    value.value = next;
                },
                emitRefusal: (message) => refusals.push(message),
                closePanel: () => {},
                ...overrides,
            });
            return () => h('div', machine.announcement.value);
        },
    });
    const wrapper = mount(Host);
    return { wrapper, value, refusals, judge, machine: () => machine };
}

afterEach(() => {
    vi.useRealTimers();
});

describe('useChipEntry', () => {
    it('keys an object item by the function it is given', () => {
        const { machine, value } = harness({}, [{ id: 'ann', text: 'Ann' }]);
        expect(machine().taken.value.has('ann')).toBe(true);
        expect(machine().commitText('ANN', () => {})).toBe(false);
        expect(value.value).toHaveLength(1);
        expect(machine().status.value).toBe('ANN again');
        expect(machine().marked.value).toBe('ann');
    });

    it('puts every refused part back, joined, and drops a duplicate without counting it', async () => {
        const { machine, value, refusals } = harness({}, [{ id: 'ann', text: 'Ann' }]);
        let kept = '';
        machine().commitMany('Bo,!one,ann,Cy,!two', '', (text) => {
            kept = text;
        });
        await nextTick();
        expect(value.value.map((part) => part.text)).toEqual(['Ann', 'Bo', 'Cy']);
        expect(kept).toBe('!one, !two');
        expect(refusals).toEqual(['bad !one']);
        // The status names the item already there, as it is drawn.
        expect(machine().status.value).toBe('Ann again');
        expect(machine().announcement.value).toBe('added 2, refused 2');
    });

    it('counts the parts a full field has no room for as not read, and says so', async () => {
        const { machine, value } = harness({ max: () => 3 }, [{ id: 'ann', text: 'Ann' }]);
        let kept = 'unset';
        machine().commitMany('Bo,Cy,Di,!four,Ed', '', (text) => {
            kept = text;
        });
        await nextTick();
        expect(value.value.map((part) => part.text)).toEqual(['Ann', 'Bo', 'Cy']);
        expect(kept).toBe('');
        expect(machine().announcement.value).toBe('added 2, refused 0. 3 unread, room for 3');
    });

    it('drops an item held elsewhere from a text and a pick, but takes one moved in', () => {
        const elsewhere = (part: Part) => (part.id === 'bo' ? 'Bo is over there' : undefined);
        const { machine, value } = harness({ elsewhere });
        const bo = { id: 'bo', text: 'Bo' };
        expect(machine().commitText('BO', () => {})).toBe(false);
        expect(machine().status.value).toBe('Bo is over there');
        expect(machine().marked.value).toBeNull();
        expect(machine().commitItem(bo, () => {})).toBe(false);
        machine().commitMany('bo,Cy', '', () => {});
        expect(value.value.map((part) => part.text)).toEqual(['Cy']);
        expect(machine().status.value).toBe('Bo is over there');
        expect(machine().commitItem(bo, () => {}, { movedIn: true })).toBe('added');
        expect(value.value.map((part) => part.text)).toEqual(['Cy', 'Bo']);
    });

    it('commits an item without judging it, with the duplicate and full checks', () => {
        const { machine, value, judge } = harness({ max: () => 2 });
        const done = vi.fn();
        expect(machine().commitItem({ id: 'x', text: '!raw' }, done)).toBe('added');
        expect(judge).not.toHaveBeenCalled();
        expect(done).toHaveBeenCalledOnce();
        expect(machine().commitItem({ id: 'x', text: 'again' }, done)).toBe(false);
        expect(machine().status.value).toBe('again again');
        expect(machine().commitItem({ id: 'y', text: 'Y' }, done)).toBe('added');
        expect(value.value).toHaveLength(2);
        expect(machine().commitItem({ id: 'z', text: 'Z' }, done)).toBe(false);
        expect(value.value).toHaveLength(2);
    });

    it('takes a separator key only when the option says so, and never a chord', () => {
        const { machine, value } = harness();
        machine().term.value = 'Ann';
        const chord = new KeyboardEvent('keydown', { key: ',', ctrlKey: true });
        expect(machine().takeSeparator(chord, () => {})).toBe(false);
        const plain = new KeyboardEvent('keydown', { key: ',', cancelable: true });
        const done = vi.fn();
        expect(machine().takeSeparator(plain, done)).toBe(true);
        expect(plain.defaultPrevented).toBe(true);
        expect(value.value).toEqual([{ id: 'ann', text: 'Ann' }]);
        expect(done).toHaveBeenCalledOnce();
    });

    it('clears the duplicate mark after 1.2 seconds', () => {
        vi.useFakeTimers();
        const { machine } = harness({}, [{ id: 'ann', text: 'Ann' }]);
        machine().commitText('ann', () => {});
        expect(machine().marked.value).toBe('ann');
        vi.advanceTimersByTime(1199);
        expect(machine().marked.value).toBe('ann');
        vi.advanceTimersByTime(1);
        expect(machine().marked.value).toBeNull();
    });
});
