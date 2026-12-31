import type { Recipient } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render as mount } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { RecipientField } from './RecipientField';
import { RecipientFieldGroup } from './RecipientFieldGroup';
import {
    RECIPIENT_BOX_TARGET,
    RECIPIENT_CHIP_GHOST,
    RECIPIENT_DUPLICATE,
} from './recipientFieldClasses';

const MARA: Recipient = { name: 'Mara Linden', address: 'mara.linden@example.test' };
const JONAS: Recipient = { name: 'Jonas Brecht', address: 'jonas.brecht@example.test' };
const TOMAS: Recipient = { name: 'Tomás Oyelaran', address: 't.oyelaran@example.test' };
const HANNAH: Recipient = { name: 'Hannah Voss', address: 'hannah.voss@example.test' };

class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
}

let layout: MockInstance | null = null;
beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    layout?.mockRestore();
    layout = null;
});

type Fields = { to: Recipient[]; cc: Recipient[]; bcc: Recipient[] };
type Extra = Partial<Record<keyof Fields, Record<string, unknown>>>;

function render(start: Partial<Fields> = {}, extra: Extra = {}) {
    const models = {
        to: { value: start.to ?? [] },
        cc: { value: start.cc ?? [] },
        bcc: { value: start.bcc ?? [] },
    };
    const changes: { field: keyof Fields; value: Recipient[] }[] = [];
    function Field({ name, label }: { name: keyof Fields; label: string }) {
        const [value, setValue] = useState<Recipient[]>(models[name].value);
        return (
            <RecipientField
                listLabel={label}
                data-field={name}
                {...extra[name]}
                value={value}
                onValueChange={(next) => {
                    changes.push({ field: name, value: next });
                    models[name].value = next;
                    setValue(next);
                }}
            />
        );
    }
    mount(
        <RecipientFieldGroup>
            <Field name="to" label="To" />
            <Field name="cc" label="Cc" />
            <Field name="bcc" label="Bcc" />
        </RecipientFieldGroup>,
    );
    const fieldEl = (name: keyof Fields) =>
        document
            .querySelector(`input[data-field="${name}"]`)!
            .closest<HTMLElement>('[data-slot="recipient-field"]')!;
    const remove = (name: keyof Fields, at: number) =>
        fieldEl(name).querySelectorAll<HTMLButtonElement>('[data-slot="recipient-field-remove"]')[
            at
        ]!;
    const live = (name: keyof Fields) =>
        fieldEl(name).querySelector('[role="status"]')!.textContent;
    return { models, changes, fieldEl, remove, live };
}

function alt(key: 'ArrowUp' | 'ArrowDown') {
    return new KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true });
}

async function settle() {
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
}

describe('RecipientFieldGroup: the keys', () => {
    it('moves a recipient to the end of the next field and says it there', async () => {
        const { models, remove, live } = render({ to: [MARA, JONAS, TOMAS], cc: [HANNAH] });
        const button = remove('to', 1);
        button.focus();
        const event = alt('ArrowDown');
        act(() => void button.dispatchEvent(event));
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(models.to.value).toEqual([MARA, TOMAS]);
        expect(models.cc.value).toEqual([HANNAH, JONAS]);
        expect(live('cc')).toBe('Jonas Brecht moved to Cc');
        expect(live('to')).toBe('');
    });

    it('lets focus follow the chip', async () => {
        const { remove } = render({ to: [JONAS], cc: [HANNAH] });
        act(() => remove('to', 0).focus());
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        expect(document.activeElement).toBe(remove('cc', 1));
        expect(document.activeElement?.getAttribute('aria-label')).toContain('Jonas Brecht');
    });

    it('moves to the previous field with Alt+ArrowUp, and clamps at the first', async () => {
        const { models, remove, changes } = render({ to: [MARA], cc: [JONAS] });
        act(() => void remove('cc', 0).dispatchEvent(alt('ArrowUp')));
        await settle();
        expect(models.to.value).toEqual([MARA, JONAS]);
        changes.length = 0;
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowUp')));
        await settle();
        expect(changes).toEqual([]);
    });

    it('passes by a field that is full', async () => {
        const { models, remove } = render({ to: [JONAS], cc: [MARA] }, { cc: { max: 1 } });
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        expect(models.bcc.value).toEqual([JONAS]);
        expect(models.cc.value).toEqual([MARA]);
    });

    it('leaves both fields as they were when the target holds the address', async () => {
        const { models, remove, fieldEl } = render({ to: [JONAS], cc: [JONAS, MARA] });
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        expect(models.to.value).toEqual([JONAS]);
        expect(models.cc.value).toEqual([JONAS, MARA]);
        expect(
            fieldEl('cc').querySelector('[data-slot="recipient-field-chip"]')!.className,
        ).toContain(RECIPIENT_DUPLICATE.split(' ')[0]);
    });

    it('asks the target, then the source, through their commits', async () => {
        const calls: string[] = [];
        const { models, remove } = render(
            { to: [JONAS], cc: [] },
            {
                to: {
                    commit: (_n: Recipient[], c: { removed: Recipient[] }) => {
                        calls.push(`to -${c.removed.length}`);
                    },
                },
                cc: {
                    commit: (_n: Recipient[], c: { added: Recipient[] }) => {
                        calls.push(`cc +${c.added.length}`);
                    },
                },
            },
        );
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        expect(calls).toEqual(['cc +1', 'to -1']);
        expect(models.cc.value).toEqual([JONAS]);
    });

    it('moves nothing when the target refuses', async () => {
        const { models, remove } = render(
            { to: [JONAS] },
            { cc: { commit: () => Promise.resolve('Not now') } },
        );
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        expect(models.to.value).toEqual([JONAS]);
        expect(models.cc.value).toEqual([]);
    });

    it('names the instructions on every grouped remove button', () => {
        const { remove } = render({ to: [JONAS] });
        const id = remove('to', 0).getAttribute('aria-describedby')!;
        expect(document.getElementById(id)?.textContent).toContain('Alt+Arrow Up');
    });

    it('takes no Alt+Arrow key outside a group', () => {
        mount(<RecipientField defaultValue={[JONAS]} />);
        const button = document.querySelector('[data-slot="recipient-field-remove"]')!;
        expect(button.hasAttribute('aria-describedby')).toBe(false);
        const event = alt('ArrowDown');
        act(() => void button.dispatchEvent(event));
        expect(event.defaultPrevented).toBe(false);
    });
});

// ---- The pointer ----

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}

/** The three boxes stacked 60px apart from y = 0, 400px wide; each chip 80px wide from x = 0. */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const boxes = [...document.querySelectorAll('[data-slot="recipient-field-box"]')];
        for (const [at, box] of boxes.entries()) {
            if (this === box) return rect(0, at * 60, 400, 40);
            const chips = [
                ...box.querySelectorAll(':scope [data-slot="recipient-field-chip-item"]'),
            ];
            const index = chips.indexOf(this);
            if (index >= 0) return rect(index * 80, at * 60 + 7, 76, 26);
        }
        if (this.matches('[data-slot="recipient-field-group"]')) return rect(0, 0, 400, 180);
        return rect(0, 0, 0, 0);
    });
}

function pointer(type: string, x: number, y: number) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
    });
}

describe('RecipientFieldGroup: the pointer', () => {
    async function drag(
        fieldEl: (name: keyof Fields) => HTMLElement,
        from: keyof Fields,
        at: number,
        to: { x: number; y: number },
    ) {
        layOut();
        await settle();
        const chip = fieldEl(from).querySelectorAll('[data-slot="recipient-field-chip"]')[at]!;
        act(() => void chip.dispatchEvent(pointer('pointerdown', at * 80 + 20, 20)));
        await act(async () => {});
        act(() => void window.dispatchEvent(pointer('pointermove', at * 80 + 40, 30)));
        await act(async () => {});
        act(() => void window.dispatchEvent(pointer('pointermove', to.x, to.y)));
        await act(async () => {});
    }

    it('draws the ghost, the target edge, the drop bar and the copy while it drags', async () => {
        const { fieldEl } = render({ to: [MARA, JONAS], cc: [HANNAH, TOMAS] });
        await drag(fieldEl, 'to', 1, { x: 90, y: 80 });
        const ghost = fieldEl('to').querySelectorAll('[data-slot="recipient-field-chip"]')[1]!;
        expect(ghost.className).toContain(RECIPIENT_CHIP_GHOST.split(' ')[0]);
        const box = fieldEl('cc').querySelector('[data-slot="recipient-field-box"]')!;
        expect(box.className).toContain(RECIPIENT_BOX_TARGET);
        const items = [...fieldEl('cc').querySelectorAll('ul > li')];
        expect(items.map((li) => li.getAttribute('data-slot'))).toEqual([
            'recipient-field-chip-item',
            'recipient-field-drop',
            'recipient-field-chip-item',
        ]);
        expect(document.querySelector('[data-slot="recipient-field-copy"]')).not.toBeNull();
    });

    it("still starts a drag while the field's suggestion list is open", async () => {
        const { fieldEl, models } = render(
            { to: [MARA, JONAS], cc: [HANNAH] },
            { to: { suggestions: [TOMAS] } },
        );
        const input = fieldEl('to').querySelector<HTMLInputElement>('input')!;
        act(() => input.focus());
        fireEvent.change(input, { target: { value: 'to' } });
        await settle();
        expect(fieldEl('to').querySelector('[data-slot="recipient-field-panel"]')).not.toBeNull();
        // The press the browser sends beside the pointer's is held while the list is open.
        const chip = fieldEl('to').querySelectorAll('[data-slot="recipient-field-chip"]')[1]!;
        expect(fireEvent.mouseDown(chip)).toBe(false);

        await drag(fieldEl, 'to', 1, { x: 90, y: 80 });
        expect(document.querySelector('[data-slot="recipient-field-copy"]')).not.toBeNull();
        act(() => void window.dispatchEvent(pointer('pointerup', 90, 80)));
        await settle();
        expect(models.cc.value).toEqual([HANNAH, JONAS]);
        expect(models.to.value).toEqual([MARA]);
    });

    it('drops the chip at the bar', async () => {
        const { fieldEl, models } = render({ to: [MARA, JONAS], cc: [HANNAH, TOMAS] });
        await drag(fieldEl, 'to', 1, { x: 90, y: 80 });
        act(() => void window.dispatchEvent(pointer('pointerup', 90, 80)));
        await settle();
        expect(models.cc.value).toEqual([HANNAH, JONAS, TOMAS]);
        expect(models.to.value).toEqual([MARA]);
        expect(document.querySelector('[data-slot="recipient-field-copy"]')).toBeNull();
    });

    it('drops into an empty field', async () => {
        const { fieldEl, models } = render({ to: [MARA, JONAS] });
        await drag(fieldEl, 'to', 0, { x: 200, y: 140 });
        expect(fieldEl('bcc').querySelector('[data-slot="recipient-field-drop"]')).not.toBeNull();
        act(() => void window.dispatchEvent(pointer('pointerup', 200, 140)));
        await settle();
        expect(models.bcc.value).toEqual([MARA]);
        expect(models.to.value).toEqual([JONAS]);
    });

    it('goes back when released over no field, or over its own', async () => {
        const { fieldEl, changes } = render({ to: [MARA, JONAS], cc: [HANNAH] });
        await drag(fieldEl, 'to', 1, { x: 200, y: 400 });
        expect(fieldEl('cc').querySelector('[data-slot="recipient-field-drop"]')).toBeNull();
        act(() => void window.dispatchEvent(pointer('pointerup', 200, 400)));
        await settle();
        await drag(fieldEl, 'to', 1, { x: 10, y: 20 });
        expect(fieldEl('to').querySelector('[data-slot="recipient-field-drop"]')).toBeNull();
        act(() => void window.dispatchEvent(pointer('pointerup', 10, 20)));
        await settle();
        expect(changes).toEqual([]);
    });

    it('lands nowhere over a read-only field', async () => {
        const { fieldEl, changes } = render(
            { to: [MARA], cc: [HANNAH] },
            { cc: { readonly: true } },
        );
        await drag(fieldEl, 'to', 0, { x: 200, y: 80 });
        expect(fieldEl('cc').querySelector('[data-slot="recipient-field-drop"]')).toBeNull();
        act(() => void window.dispatchEvent(pointer('pointerup', 200, 80)));
        await settle();
        expect(changes).toEqual([]);
    });

    it('starts no drag from a press on a chip button', async () => {
        const { fieldEl } = render({ to: [MARA], cc: [] });
        layOut();
        await settle();
        const button = fieldEl('to').querySelector('[data-slot="recipient-field-remove"]')!;
        act(() => void button.dispatchEvent(pointer('pointerdown', 60, 20)));
        act(() => void window.dispatchEvent(pointer('pointermove', 200, 80)));
        await act(async () => {});
        expect(document.querySelector('[data-slot="recipient-field-copy"]')).toBeNull();
        act(() => void window.dispatchEvent(pointer('pointerup', 200, 80)));
    });
});

describe('RecipientFieldGroup: one move at a time', () => {
    it('starts no second move while a target waits, so a chip never lands in two fields', async () => {
        let release!: () => void;
        const { models, remove, fieldEl } = render(
            { to: [JONAS] },
            { cc: { commit: () => new Promise<void>((done) => (release = done)) } },
        );
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        expect(models.bcc.value).toEqual([]);
        // Nor by a pointer.
        layOut();
        const chip = fieldEl('to').querySelector('[data-slot="recipient-field-chip"]')!;
        act(() => void chip.dispatchEvent(pointer('pointerdown', 20, 20)));
        act(() => void window.dispatchEvent(pointer('pointermove', 200, 140)));
        await act(async () => {});
        expect(document.querySelector('[data-slot="recipient-field-copy"]')).toBeNull();
        act(() => void window.dispatchEvent(pointer('pointerup', 200, 140)));
        act(() => release());
        await settle();
        expect(models.cc.value).toEqual([JONAS]);
        expect(models.to.value).toEqual([]);
        expect(models.bcc.value).toEqual([]);
    });

    it('removes from a source busy with its own commit once that is over', async () => {
        let releaseCc!: () => void;
        let releaseTo!: () => void;
        const { models, remove, fieldEl } = render(
            { to: [JONAS] },
            {
                cc: { commit: () => new Promise<void>((done) => (releaseCc = done)) },
                to: {
                    commit: (_next: Recipient[], change: { added: Recipient[] }) =>
                        change.added.length > 0
                            ? new Promise<void>((done) => (releaseTo = done))
                            : undefined,
                },
            },
        );
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        const input = fieldEl('to').querySelector('input')!;
        fireEvent.change(input, { target: { value: MARA.address } });
        fireEvent.keyDown(input, { key: 'Enter' });
        await settle();
        act(() => releaseCc());
        await settle();
        expect(models.cc.value).toEqual([JONAS]);
        act(() => releaseTo());
        await settle();
        expect(models.to.value.map((each) => each.address)).toEqual([MARA.address]);
        expect(models.cc.value).toEqual([JONAS]);
    });

    it('passes by a disabled field', async () => {
        const { models, remove } = render({ to: [JONAS] }, { cc: { disabled: true } });
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        expect(models.bcc.value).toEqual([JONAS]);
        expect(models.cc.value).toEqual([]);
    });

    it('leaves focus where the person put it while the target waited', async () => {
        let release!: () => void;
        const { remove, fieldEl } = render(
            { to: [JONAS, MARA] },
            { cc: { commit: () => new Promise<void>((done) => (release = done)) } },
        );
        act(() => remove('to', 0).focus());
        act(() => void remove('to', 0).dispatchEvent(alt('ArrowDown')));
        await settle();
        const input = fieldEl('to').querySelector('input')!;
        act(() => input.focus());
        act(() => release());
        await settle();
        expect(document.activeElement).toBe(input);
    });
});

describe('RecipientFieldGroup: a drag that ends early', () => {
    for (const [name, end] of [
        [
            'Escape',
            () =>
                document.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        bubbles: true,
                        cancelable: true,
                    }),
                ),
        ],
        ['the window losing focus', () => window.dispatchEvent(new Event('blur'))],
        ['a cancelled pointer', () => window.dispatchEvent(pointer('pointercancel', 90, 80))],
    ] as const) {
        it(`puts the chip back on ${name}`, async () => {
            const { fieldEl, changes } = render({ to: [MARA, JONAS], cc: [HANNAH] });
            layOut();
            await settle();
            const chip = fieldEl('to').querySelectorAll('[data-slot="recipient-field-chip"]')[1]!;
            act(() => void chip.dispatchEvent(pointer('pointerdown', 100, 20)));
            await act(async () => {});
            act(() => void window.dispatchEvent(pointer('pointermove', 120, 30)));
            act(() => void window.dispatchEvent(pointer('pointermove', 90, 80)));
            await act(async () => {});
            expect(document.querySelector('[data-slot="recipient-field-copy"]')).not.toBeNull();
            act(() => end());
            await settle();
            expect(document.querySelector('[data-slot="recipient-field-copy"]')).toBeNull();
            expect(fieldEl('cc').querySelector('[data-slot="recipient-field-drop"]')).toBeNull();
            act(() => void window.dispatchEvent(pointer('pointerup', 90, 80)));
            await settle();
            expect(changes).toEqual([]);
        });
    }
});

describe('RecipientFieldGroup: a group replaced by its members', () => {
    const TEAM: Recipient = {
        name: 'Workshop team',
        address: 'team@example.test',
        group: { count: 3 },
    };

    it('leaves out the members another field holds, and says how many', async () => {
        const { models, fieldEl, live } = render(
            { to: [TEAM], cc: [{ ...MARA, address: 'MARA.Linden@example.test' }] },
            { to: { expandGroup: () => [MARA, JONAS, HANNAH] } },
        );
        act(() =>
            fieldEl('to')
                .querySelector<HTMLButtonElement>('[data-slot="recipient-field-expand"]')!
                .click(),
        );
        await settle();
        act(() =>
            document
                .querySelector('[data-slot="recipient-field-members"]')!
                .querySelector<HTMLButtonElement>('button')!
                .click(),
        );
        await settle();
        expect(models.to.value).toEqual([JONAS, HANNAH]);
        expect(models.cc.value).toHaveLength(1);
        expect(live('to')).toContain('Workshop team replaced by recipients: 2');
        expect(live('to')).toContain('Already in another field: 1');
    });
});

// Fails if: a typed, pasted or chosen address lands in a second field of the group, or the note
// does not name the field that holds it (#311). The moves above and the drag below still move it.
describe('RecipientFieldGroup: an address another field holds', () => {
    const input = (name: keyof Fields) =>
        document.querySelector<HTMLInputElement>(`input[data-field="${name}"]`)!;
    const note = (name: keyof Fields) =>
        input(name)
            .closest('[data-slot="recipient-field"]')!
            .querySelector('[data-slot="recipient-field-status"]')?.textContent;
    const type = (name: keyof Fields, text: string) =>
        fireEvent.change(input(name), { target: { value: text } });
    const key = (name: keyof Fields, pressed: string) =>
        fireEvent.keyDown(input(name), { key: pressed });
    const paste = (name: keyof Fields, text: string) =>
        fireEvent.paste(input(name), { clipboardData: { getData: () => text } });

    it('says where a typed address is already, and adds nothing', async () => {
        const { models, live } = render({ to: [JONAS] });
        type('cc', 'JONAS.Brecht@example.test');
        key('cc', 'Enter');
        await settle();
        expect(models.cc.value).toEqual([]);
        expect(note('cc')).toBe('Jonas Brecht is already in To.');
        expect(live('cc')).toBe('Jonas Brecht is already in To.');
        expect(input('cc').value).toBe('JONAS.Brecht@example.test');
        expect(input('cc').getAttribute('aria-invalid')).toBeNull();
    });

    it('lets the field name its own duplicate first', async () => {
        render({ to: [JONAS], cc: [JONAS] });
        type('cc', 'jonas.brecht@example.test');
        key('cc', 'Enter');
        await settle();
        expect(note('cc')).toBe('Jonas Brecht is already a recipient.');
    });

    it('drops the parts of a paste another field holds and names the first', async () => {
        const { models, live } = render({ to: [JONAS], bcc: [MARA] });
        paste(
            'cc',
            'jonas.brecht@example.test, hannah.voss@example.test, mara.linden@example.test',
        );
        await settle();
        expect(models.cc.value).toEqual([{ address: 'hannah.voss@example.test' }]);
        expect(note('cc')).toBe('Jonas Brecht is already in To.');
        expect(live('cc')).toBe('Recipients added: 1, refused: 0');
        expect(input('cc').value).toBe('');
    });

    it('says the note for a paste another field holds entirely', async () => {
        const { models, live } = render({ to: [JONAS, MARA] });
        paste('cc', 'jonas.brecht@example.test, mara.linden@example.test');
        await settle();
        expect(models.cc.value).toEqual([]);
        expect(note('cc')).toBe('Jonas Brecht is already in To.');
        expect(live('cc')).toBe('Jonas Brecht is already in To.');
    });

    it('adds no suggestion another field holds', async () => {
        const { models } = render({ to: [JONAS] }, { cc: { suggestions: [{ ...JONAS }] } });
        type('cc', 'jo');
        await settle();
        key('cc', 'ArrowDown');
        await settle();
        key('cc', 'Enter');
        await settle();
        expect(models.cc.value).toEqual([]);
        expect(note('cc')).toBe('Jonas Brecht is already in To.');
    });

    it('adds the address once the other field has let it go', async () => {
        const { models, remove } = render({ to: [JONAS] });
        fireEvent.click(remove('to', 0));
        await settle();
        type('cc', 'jonas.brecht@example.test');
        key('cc', 'Enter');
        await settle();
        expect(models.cc.value).toEqual([{ address: 'jonas.brecht@example.test' }]);
        expect(note('cc')).toBeUndefined();
    });
});
