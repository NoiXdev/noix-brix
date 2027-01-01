import { afterEach, describe, expect, it, vi } from 'vitest';
import { dragCopyOf } from './pointerDrag';

afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

/** A custom element that counts its constructions and its connections. */
const made = { constructed: 0, connected: 0 };
class PartTag extends HTMLElement {
    constructor() {
        super();
        made.constructed += 1;
    }
    connectedCallback() {
        made.connected += 1;
    }
}
customElements.define('part-tag', PartTag);

function rect(width: number, height: number): DOMRect {
    const box = { left: 0, top: 0, width, height, right: width, bottom: height };
    return { ...box, x: 0, y: 0, toJSON: () => box } as DOMRect;
}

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

    it('keeps every data-slot, which the styles of a control size and a density are keyed on', () => {
        const copy = dragCopyOf(row());
        expect(copy.dataset.slot).toBe('row-content');
        expect(copy.querySelector('span')?.dataset.slot).toBe('hint');
    });

    it('takes every inline handler off, so no load or error in the copy runs one', () => {
        const mark = "this.setAttribute('data-fired', 'yes')";
        const source = document.createElement('div');
        source.setAttribute('onclick', mark);
        source.innerHTML =
            `<img src="data:," onerror="${mark}" onload="${mark}" alt="">` +
            `<span onmouseover="${mark}" onfocus="${mark}">Hub</span>`;
        document.body.append(source);
        const copy = dragCopyOf(source);
        document.body.append(copy);
        for (const element of [copy, ...copy.querySelectorAll('*')]) {
            const names = [...element.attributes].map((attribute) => attribute.name);
            expect(names.filter((name) => name.startsWith('on'))).toEqual([]);
        }
        const image = copy.querySelector('img')!;
        image.dispatchEvent(new Event('error'));
        image.dispatchEvent(new Event('load'));
        expect(copy.querySelector('[data-fired]')).toBeNull();
        // The source's own handler is still there, and runs.
        source.querySelector('img')!.dispatchEvent(new Event('error'));
        expect(source.querySelector('img')!.dataset.fired).toBe('yes');
    });

    it('constructs no custom element a second time: it draws a plain box with its text', () => {
        const source = document.createElement('div');
        source.innerHTML = '<part-tag class="w-4 text-sm">Brake <b>pads</b></part-tag>';
        document.body.append(source);
        const tag = source.querySelector('part-tag')!;
        vi.spyOn(tag, 'getBoundingClientRect').mockReturnValue(rect(120, 24));
        const before = { ...made };
        const copy = dragCopyOf(source);
        document.body.append(copy);
        expect(made).toEqual(before);
        expect(copy.querySelector('part-tag')).toBeNull();
        const box = copy.firstElementChild as HTMLElement;
        expect(box.tagName).toBe('DIV');
        expect(box.className).toBe('w-4 text-sm');
        expect(box.textContent).toBe('Brake pads');
        expect(box.children).toHaveLength(0);
        expect([box.style.width, box.style.height]).toEqual(['120px', '24px']);
    });

    it('draws an iframe, an object and an embed as an empty box of their class and size', () => {
        const source = document.createElement('div');
        source.innerHTML =
            '<iframe class="frame" src="about:blank" srcdoc="<p>x</p>"></iframe>' +
            '<object class="sheet" data="parts.pdf"></object>' +
            '<embed class="clip" src="clip.swf">';
        document.body.append(source);
        [...source.children].forEach((child, at) =>
            vi.spyOn(child, 'getBoundingClientRect').mockReturnValue(rect(100 + at, 50 + at)),
        );
        const copy = dragCopyOf(source);
        expect(copy.querySelector('iframe, object, embed')).toBeNull();
        const boxes = [...copy.children] as HTMLElement[];
        expect(boxes.map((box) => [box.tagName, box.className, box.style.width])).toEqual([
            ['DIV', 'frame', '100px'],
            ['DIV', 'sheet', '101px'],
            ['DIV', 'clip', '102px'],
        ]);
        for (const box of boxes) {
            expect(box.childNodes).toHaveLength(0);
            expect(box.getAttributeNames().sort()).toEqual(['class', 'style']);
        }
    });

    it('loads and plays no media: no source, no autoplay, and the poster stays', () => {
        const source = document.createElement('div');
        source.innerHTML =
            '<video src="fit.mp4" autoplay poster="still.png" class="v">' +
            '<source src="fit.webm"><track src="fit.vtt"></video>' +
            '<audio src="bell.mp3" autoplay><source src="bell.ogg"></audio>';
        const copy = dragCopyOf(source);
        const video = copy.querySelector('video')!;
        const audio = copy.querySelector('audio')!;
        expect(video.getAttribute('poster')).toBe('still.png');
        expect(video.className).toBe('v');
        for (const media of [video, audio]) {
            for (const name of ['src', 'srcset', 'autoplay']) {
                expect(media.hasAttribute(name), name).toBe(false);
            }
            expect(media.querySelector('source')).toBeNull();
        }
        expect(video.querySelector('track')).toBeNull();
    });

    it('copies a prefixed attribute a framework set without a namespace', () => {
        // A framework writes `xmlns:xlink` and `xml:space` on an icon with `setAttribute`, which
        // leaves them in no namespace; set again by namespace, such a name throws.
        const source = document.createElement('div');
        source.innerHTML = '<svg viewBox="0 0 4 4"><path d="M0 0h4"></path></svg>';
        const icon = source.querySelector('svg')!;
        icon.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
        icon.setAttribute('xml:space', 'preserve');
        const copy = dragCopyOf(source).querySelector('svg')!;
        expect(copy.getAttribute('xmlns:xlink')).toBe('http://www.w3.org/1999/xlink');
        expect(copy.getAttribute('xml:space')).toBe('preserve');
        expect(copy.getAttribute('viewBox')).toBe('0 0 4 4');
    });

    it('carries no script', () => {
        const source = document.createElement('div');
        source.innerHTML = '<span>Hub</span><script>window.brixRan = true;</script>';
        const copy = dragCopyOf(source);
        expect(copy.querySelector('script')).toBeNull();
        expect(copy.textContent).toBe('Hub');
    });

    it('keeps an image’s source, and loads it eagerly only when the source has loaded it', () => {
        const source = document.createElement('div');
        source.innerHTML =
            '<img src="done.png" loading="lazy" alt="Done"><img src="late.png" loading="lazy" alt="">';
        const [done, late] = source.querySelectorAll('img');
        Object.defineProperty(done, 'complete', { value: true });
        Object.defineProperty(late, 'complete', { value: false });
        const [copyDone, copyLate] = dragCopyOf(source).querySelectorAll('img');
        expect(copyDone!.getAttribute('src')).toBe('done.png');
        expect(copyDone!.getAttribute('loading')).toBe('eager');
        expect(copyDone!.getAttribute('alt')).toBe('Done');
        expect(copyLate!.getAttribute('src')).toBe('late.png');
        expect(copyLate!.getAttribute('loading')).toBe('lazy');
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
        box.indeterminate = true;
        const copy = dragCopyOf(source);
        document.body.append(copy);
        const [copyField, copyRadio, copyBox] = copy.querySelectorAll('input');
        expect(copyField!.value).toBe('Disc pads');
        expect(copyRadio!.checked).toBe(true);
        expect(copyBox!.checked).toBe(true);
        expect(copyBox!.indeterminate).toBe(true);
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
