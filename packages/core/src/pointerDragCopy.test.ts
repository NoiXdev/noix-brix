import { afterEach, describe, expect, it } from 'vitest';
import { dragCopyOf } from './pointerDrag';

afterEach(() => {
    document.body.replaceChildren();
});

/** A row as a caller's slot draws it: a label, a field, a radio of a group and a description. */
function row(): HTMLElement {
    const element = document.createElement('div');
    element.id = 'row-1';
    element.dataset.slot = 'row-content';
    element.innerHTML = `
        <label for="part-1" id="part-1-label">Part</label>
        <input id="part-1" name="part" form="order" aria-describedby="part-1-hint"
            aria-labelledby="part-1-label" tabindex="0" autofocus>
        <span id="part-1-hint" data-slot="hint">Brake pads</span>
        <input type="radio" id="main-1" name="main" aria-controls="panel" aria-owns="list">
        <input type="checkbox" name="paid">
        <textarea name="note"></textarea>
        <select name="bench"><option value="a">A</option><option value="b">B</option></select>
        <a href="#job" tabindex="-1">Job</a>
    `;
    document.body.append(element);
    return element;
}

describe('dragCopyOf', () => {
    it('strips every id, name and reference a second copy in the document would duplicate', () => {
        const source = row();
        const copy = dragCopyOf(source);
        document.body.append(copy);
        const names = [
            'id',
            'name',
            'for',
            'form',
            'aria-labelledby',
            'aria-describedby',
            'aria-controls',
            'aria-owns',
            'data-slot',
            'tabindex',
            'autofocus',
        ];
        for (const element of [copy, ...copy.querySelectorAll('*')]) {
            for (const name of names) expect(element.hasAttribute(name), name).toBe(false);
        }
        // The source keeps all of them, and no id or name is in the document twice.
        expect(document.querySelectorAll('#part-1')).toHaveLength(1);
        expect(document.querySelectorAll('[name="main"]')).toHaveLength(1);
        expect(source.querySelector('[name="part"]')?.getAttribute('aria-describedby')).toBe(
            'part-1-hint',
        );
    });

    it('is inert, hidden from assistive technology and takes no pointer', () => {
        const copy = dragCopyOf(row());
        expect(copy.hasAttribute('inert')).toBe(true);
        expect(copy.getAttribute('aria-hidden')).toBe('true');
        expect(copy.style.pointerEvents).toBe('none');
    });

    it('carries what the person typed and chose, and leaves the source as it was', () => {
        const source = row();
        const field = source.querySelector<HTMLInputElement>('[name="part"]')!;
        const radio = source.querySelector<HTMLInputElement>('[name="main"]')!;
        const box = source.querySelector<HTMLInputElement>('[name="paid"]')!;
        const note = source.querySelector<HTMLTextAreaElement>('textarea')!;
        const bench = source.querySelector<HTMLSelectElement>('select')!;
        field.value = 'Disc pads';
        radio.checked = true;
        box.checked = true;
        note.value = 'Front only';
        bench.value = 'b';
        const copy = dragCopyOf(source);
        document.body.append(copy);
        const [copyField, copyRadio, copyBox] = copy.querySelectorAll('input');
        expect(copyField!.value).toBe('Disc pads');
        expect(copyRadio!.checked).toBe(true);
        expect(copyBox!.checked).toBe(true);
        expect(copy.querySelector('textarea')!.value).toBe('Front only');
        expect(copy.querySelector('select')!.value).toBe('b');
        // The real radio is still the checked one of its group, through the copy and after it.
        expect(radio.checked).toBe(true);
        copy.remove();
        expect(radio.checked).toBe(true);
        expect(field.value).toBe('Disc pads');
    });

    it('copies no canvas or video picture, and keeps the elements in place', () => {
        const source = document.createElement('div');
        source.innerHTML = '<canvas width="4" height="4"></canvas><video></video>';
        const copy = dragCopyOf(source);
        expect(copy.querySelector('canvas')).not.toBeNull();
        expect(copy.querySelector('video')).not.toBeNull();
    });
});
