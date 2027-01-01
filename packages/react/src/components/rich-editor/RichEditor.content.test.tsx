import { act, cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RICH_CONTENT_RULES, RICH_IMAGE_RULES, RICH_MENTION_RULES } from '../prose/contentRules';
import { RichEditor } from './RichEditor';

installDomShims();

/**
 * What the editable area drew at the commit before its content rules moved into
 * `contentRules.ts`. Generated from that commit's sources, by mounting the editor in this
 * environment with each preset alone, all three and none, and written out by value: the class
 * list in its order, the attributes in theirs, and the markup the library writes for a value that
 * holds every node the editor can write (with the presets: a mention, a table and a picture). A
 * difference in any of them is a difference a consumer sees, which the move must not make. The
 * values are the Vue suite's, character for character: the two packages drew the same.
 *
 * The code block's rules, the `pre` ones at the end of each list, came later (issue #362).
 */
const PINS = {
    none: {
        classes: [
            'tiptap',
            'ProseMirror',
            'min-h-14',
            'px-3',
            'py-2',
            'text-base',
            'outline-none',
            'md:text-sm',
            '[&>:first-child]:mt-0',
            '[&>:last-child]:mb-0',
            '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
            '[&_h1]:mt-5',
            '[&_h1]:mb-2',
            '[&_h1]:text-xl',
            '[&_h2]:mt-5',
            '[&_h2]:mb-2',
            '[&_h2]:text-lg',
            '[&_h3]:mt-4',
            '[&_h3]:mb-1',
            '[&_h3]:text-base',
            '[&_p]:my-3',
            '[&_:is(ul,ol)]:my-3',
            '[&_:is(ul,ol)]:pl-5',
            '[&_ul]:list-disc',
            '[&_ol]:list-decimal',
            '[&_li]:my-0.5',
            '[&_li::marker]:text-muted-foreground',
            '[&_a]:text-primary',
            '[&_a]:underline',
            '[&_a]:underline-offset-2',
            '[&_code]:bg-muted',
            '[&_code]:text-foreground',
            '[&_code]:rounded-sm',
            '[&_code]:px-1.5',
            '[&_code]:py-px',
            '[&_code]:font-mono',
            '[&_code]:text-[0.9em]',
            '[&_blockquote]:border-border',
            '[&_blockquote]:text-muted-foreground',
            '[&_blockquote]:my-3',
            '[&_blockquote]:border-l-2',
            '[&_blockquote]:pl-3',
            '[&_hr]:border-border',
            '[&_hr]:my-4',
            '[&_hr]:border-t',
            '[&_pre]:bg-(--code-surface)',
            '[&_pre]:text-(--code-foreground)',
            '[&_pre]:my-3',
            '[&_pre]:overflow-x-auto',
            '[&_pre]:rounded-[10px]',
            '[&_pre]:px-3.5',
            '[&_pre]:py-3',
            '[&_pre]:text-[12.5px]',
            '[&_pre_code]:bg-transparent',
            '[&_pre_code]:p-0',
            '[&_pre_code]:text-inherit',
            '[&_pre_code]:text-[length:inherit]',
            '[&_pre_a]:text-inherit',
            '[&_pre]:whitespace-pre!',
        ],
        attributes: ['contenteditable=true', 'role=textbox', 'translate=no', 'class', 'tabindex=0'],
        html: [
            '<h1>Truing</h1>',
            '<h2>Stand</h2>',
            '<h3>Jaws</h3>',
            '<p>Plain <strong>bold</strong> <em>italic</em> <u>under</u> <s>struck</s> <code>tick</code> <a target="_blank" rel="noreferrer noopener" href="https://workshop.test/notes">notes</a></p>',
            '<ul><li>',
            '<p>Rim</p></li></ul>',
            '<ol><li>',
            '<p>Hub</p></li></ol>',
            '<blockquote>',
            '<p>Quarter turns.</p></blockquote>',
            '<hr>',
            '<pre><code>stand zero</code></pre>',
        ].join(''),
    },
    mentions: {
        classes: [
            'tiptap',
            'ProseMirror',
            'min-h-14',
            'px-3',
            'py-2',
            'text-base',
            'outline-none',
            'md:text-sm',
            '[&>:first-child]:mt-0',
            '[&>:last-child]:mb-0',
            '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
            '[&_h1]:mt-5',
            '[&_h1]:mb-2',
            '[&_h1]:text-xl',
            '[&_h2]:mt-5',
            '[&_h2]:mb-2',
            '[&_h2]:text-lg',
            '[&_h3]:mt-4',
            '[&_h3]:mb-1',
            '[&_h3]:text-base',
            '[&_p]:my-3',
            '[&_:is(ul,ol)]:my-3',
            '[&_:is(ul,ol)]:pl-5',
            '[&_ul]:list-disc',
            '[&_ol]:list-decimal',
            '[&_li]:my-0.5',
            '[&_li::marker]:text-muted-foreground',
            '[&_a]:text-primary',
            '[&_a]:underline',
            '[&_a]:underline-offset-2',
            '[&_code]:bg-muted',
            '[&_code]:text-foreground',
            '[&_code]:rounded-sm',
            '[&_code]:px-1.5',
            '[&_code]:py-px',
            '[&_code]:font-mono',
            '[&_code]:text-[0.9em]',
            '[&_blockquote]:border-border',
            '[&_blockquote]:text-muted-foreground',
            '[&_blockquote]:my-3',
            '[&_blockquote]:border-l-2',
            '[&_blockquote]:pl-3',
            '[&_hr]:border-border',
            '[&_hr]:my-4',
            '[&_hr]:border-t',
            '[&_pre]:bg-(--code-surface)',
            '[&_pre]:text-(--code-foreground)',
            '[&_pre]:my-3',
            '[&_pre]:overflow-x-auto',
            '[&_pre]:rounded-[10px]',
            '[&_pre]:px-3.5',
            '[&_pre]:py-3',
            '[&_pre]:text-[12.5px]',
            '[&_pre_code]:bg-transparent',
            '[&_pre_code]:p-0',
            '[&_pre_code]:text-inherit',
            '[&_pre_code]:text-[length:inherit]',
            '[&_pre_a]:text-inherit',
            '[&_pre]:whitespace-pre!',
            '[&_[data-type=mention]]:bg-info/10',
            '[&_[data-type=mention]]:text-info-on-wash',
            '[&_[data-type=mention]]:rounded-md',
            '[&_[data-type=mention]]:px-1.5',
            '[&_[data-type=mention]]:py-px',
            '[&_[data-type=mention]]:font-semibold',
            '[&_[data-type=mention]]:whitespace-nowrap',
        ],
        attributes: [
            'contenteditable=true',
            'role=textbox',
            'translate=no',
            'class',
            'aria-autocomplete=list',
            'aria-expanded=false',
            'tabindex=0',
        ],
        html: [
            '<h1>Truing</h1>',
            '<h2>Stand</h2>',
            '<h3>Jaws</h3>',
            '<p>Plain <strong>bold</strong> <em>italic</em> <u>under</u> <s>struck</s> <code>tick</code> <a target="_blank" rel="noreferrer noopener" href="https://workshop.test/notes">notes</a></p>',
            '<ul><li>',
            '<p>Rim</p></li></ul>',
            '<ol><li>',
            '<p>Hub</p></li></ol>',
            '<blockquote>',
            '<p>Quarter turns.</p></blockquote>',
            '<hr>',
            '<pre><code>stand zero</code></pre><p><img class="ProseMirror-separator" alt=""><span data-type="mention" data-id="m1" data-label="Mara">@Mara</span><img class="ProseMirror-separator" alt=""><br class="ProseMirror-trailingBreak"></p>',
            '<p>Rim</p>',
            '<p>Spokes</p>',
            '<p>700c</p>',
            '<p>28</p>',
        ].join(''),
    },
    tables: {
        classes: [
            'tiptap',
            'ProseMirror',
            'min-h-14',
            'px-3',
            'py-2',
            'text-base',
            'outline-none',
            'md:text-sm',
            '[&>:first-child]:mt-0',
            '[&>:last-child]:mb-0',
            '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
            '[&_h1]:mt-5',
            '[&_h1]:mb-2',
            '[&_h1]:text-xl',
            '[&_h2]:mt-5',
            '[&_h2]:mb-2',
            '[&_h2]:text-lg',
            '[&_h3]:mt-4',
            '[&_h3]:mb-1',
            '[&_h3]:text-base',
            '[&_p]:my-3',
            '[&_:is(ul,ol)]:my-3',
            '[&_:is(ul,ol)]:pl-5',
            '[&_ul]:list-disc',
            '[&_ol]:list-decimal',
            '[&_li]:my-0.5',
            '[&_li::marker]:text-muted-foreground',
            '[&_a]:text-primary',
            '[&_a]:underline',
            '[&_a]:underline-offset-2',
            '[&_code]:bg-muted',
            '[&_code]:text-foreground',
            '[&_code]:rounded-sm',
            '[&_code]:px-1.5',
            '[&_code]:py-px',
            '[&_code]:font-mono',
            '[&_code]:text-[0.9em]',
            '[&_blockquote]:border-border',
            '[&_blockquote]:text-muted-foreground',
            '[&_blockquote]:my-3',
            '[&_blockquote]:border-l-2',
            '[&_blockquote]:pl-3',
            '[&_hr]:border-border',
            '[&_hr]:my-4',
            '[&_hr]:border-t',
            '[&_pre]:bg-(--code-surface)',
            '[&_pre]:text-(--code-foreground)',
            '[&_pre]:my-3',
            '[&_pre]:overflow-x-auto',
            '[&_pre]:rounded-[10px]',
            '[&_pre]:px-3.5',
            '[&_pre]:py-3',
            '[&_pre]:text-[12.5px]',
            '[&_pre_code]:bg-transparent',
            '[&_pre_code]:p-0',
            '[&_pre_code]:text-inherit',
            '[&_pre_code]:text-[length:inherit]',
            '[&_pre_a]:text-inherit',
            '[&_pre]:whitespace-pre!',
            '[&_table]:my-3',
            '[&_table]:w-full',
            '[&_table]:border-collapse',
            '[&_:is(td,th)]:border-border',
            '[&_:is(td,th)]:border',
            '[&_:is(td,th)]:px-2',
            '[&_:is(td,th)]:py-1',
            '[&_:is(td,th)]:text-left',
            '[&_:is(td,th)]:align-top',
            '[&_:is(td,th)>p]:my-0',
            '[&_th]:bg-muted/50',
            '[&_th]:font-semibold',
            '[&_.selectedCell]:bg-primary/10',
            '[&_.selectedCell]:inset-ring-2',
            '[&_.selectedCell]:inset-ring-primary',
        ],
        attributes: ['contenteditable=true', 'role=textbox', 'translate=no', 'class', 'tabindex=0'],
        html: [
            '<h1>Truing</h1>',
            '<h2>Stand</h2>',
            '<h3>Jaws</h3>',
            '<p>Plain <strong>bold</strong> <em>italic</em> <u>under</u> <s>struck</s> <code>tick</code> <a target="_blank" rel="noreferrer noopener" href="https://workshop.test/notes">notes</a></p>',
            '<ul><li>',
            '<p>Rim</p></li></ul>',
            '<ol><li>',
            '<p>Hub</p></li></ol>',
            '<blockquote>',
            '<p>Quarter turns.</p></blockquote>',
            '<hr>',
            '<pre><code>stand zero</code></pre><p>@Mara</p>',
            '<div data-slot="rich-editor-table-scroll" class="-m-1 overflow-x-auto p-1"><table><tbody><tr><th>',
            '<p>Rim</p></th><th>',
            '<p>Spokes</p></th></tr><tr><td>',
            '<p>700c</p></td><td>',
            '<p>28</p></td></tr></tbody></table></div>',
        ].join(''),
    },
    upload: {
        classes: [
            'tiptap',
            'ProseMirror',
            'min-h-14',
            'px-3',
            'py-2',
            'text-base',
            'outline-none',
            'md:text-sm',
            '[&>:first-child]:mt-0',
            '[&>:last-child]:mb-0',
            '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
            '[&_h1]:mt-5',
            '[&_h1]:mb-2',
            '[&_h1]:text-xl',
            '[&_h2]:mt-5',
            '[&_h2]:mb-2',
            '[&_h2]:text-lg',
            '[&_h3]:mt-4',
            '[&_h3]:mb-1',
            '[&_h3]:text-base',
            '[&_p]:my-3',
            '[&_:is(ul,ol)]:my-3',
            '[&_:is(ul,ol)]:pl-5',
            '[&_ul]:list-disc',
            '[&_ol]:list-decimal',
            '[&_li]:my-0.5',
            '[&_li::marker]:text-muted-foreground',
            '[&_a]:text-primary',
            '[&_a]:underline',
            '[&_a]:underline-offset-2',
            '[&_code]:bg-muted',
            '[&_code]:text-foreground',
            '[&_code]:rounded-sm',
            '[&_code]:px-1.5',
            '[&_code]:py-px',
            '[&_code]:font-mono',
            '[&_code]:text-[0.9em]',
            '[&_blockquote]:border-border',
            '[&_blockquote]:text-muted-foreground',
            '[&_blockquote]:my-3',
            '[&_blockquote]:border-l-2',
            '[&_blockquote]:pl-3',
            '[&_hr]:border-border',
            '[&_hr]:my-4',
            '[&_hr]:border-t',
            '[&_pre]:bg-(--code-surface)',
            '[&_pre]:text-(--code-foreground)',
            '[&_pre]:my-3',
            '[&_pre]:overflow-x-auto',
            '[&_pre]:rounded-[10px]',
            '[&_pre]:px-3.5',
            '[&_pre]:py-3',
            '[&_pre]:text-[12.5px]',
            '[&_pre_code]:bg-transparent',
            '[&_pre_code]:p-0',
            '[&_pre_code]:text-inherit',
            '[&_pre_code]:text-[length:inherit]',
            '[&_pre_a]:text-inherit',
            '[&_pre]:whitespace-pre!',
            '[&_img]:my-3',
            '[&_img]:max-w-full',
            '[&_img]:rounded-md',
        ],
        attributes: ['contenteditable=true', 'role=textbox', 'translate=no', 'class', 'tabindex=0'],
        html: [
            '<h1>Truing</h1>',
            '<h2>Stand</h2>',
            '<h3>Jaws</h3>',
            '<p>Plain <strong>bold</strong> <em>italic</em> <u>under</u> <s>struck</s> <code>tick</code> <a target="_blank" rel="noreferrer noopener" href="https://workshop.test/notes">notes</a></p>',
            '<ul><li>',
            '<p>Rim</p></li></ul>',
            '<ol><li>',
            '<p>Hub</p></li></ol>',
            '<blockquote>',
            '<p>Quarter turns.</p></blockquote>',
            '<hr>',
            '<pre><code>stand zero</code></pre><p>@Mara</p>',
            '<p>Rim</p>',
            '<p>Spokes</p>',
            '<p>700c</p>',
            '<p>28</p>',
            '<img src="https://workshop.test/wheel.jpg" alt="Wheel" draggable="true">',
        ].join(''),
    },
    all: {
        classes: [
            'tiptap',
            'ProseMirror',
            'min-h-14',
            'px-3',
            'py-2',
            'text-base',
            'outline-none',
            'md:text-sm',
            '[&>:first-child]:mt-0',
            '[&>:last-child]:mb-0',
            '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
            '[&_h1]:mt-5',
            '[&_h1]:mb-2',
            '[&_h1]:text-xl',
            '[&_h2]:mt-5',
            '[&_h2]:mb-2',
            '[&_h2]:text-lg',
            '[&_h3]:mt-4',
            '[&_h3]:mb-1',
            '[&_h3]:text-base',
            '[&_p]:my-3',
            '[&_:is(ul,ol)]:my-3',
            '[&_:is(ul,ol)]:pl-5',
            '[&_ul]:list-disc',
            '[&_ol]:list-decimal',
            '[&_li]:my-0.5',
            '[&_li::marker]:text-muted-foreground',
            '[&_a]:text-primary',
            '[&_a]:underline',
            '[&_a]:underline-offset-2',
            '[&_code]:bg-muted',
            '[&_code]:text-foreground',
            '[&_code]:rounded-sm',
            '[&_code]:px-1.5',
            '[&_code]:py-px',
            '[&_code]:font-mono',
            '[&_code]:text-[0.9em]',
            '[&_blockquote]:border-border',
            '[&_blockquote]:text-muted-foreground',
            '[&_blockquote]:my-3',
            '[&_blockquote]:border-l-2',
            '[&_blockquote]:pl-3',
            '[&_hr]:border-border',
            '[&_hr]:my-4',
            '[&_hr]:border-t',
            '[&_pre]:bg-(--code-surface)',
            '[&_pre]:text-(--code-foreground)',
            '[&_pre]:my-3',
            '[&_pre]:overflow-x-auto',
            '[&_pre]:rounded-[10px]',
            '[&_pre]:px-3.5',
            '[&_pre]:py-3',
            '[&_pre]:text-[12.5px]',
            '[&_pre_code]:bg-transparent',
            '[&_pre_code]:p-0',
            '[&_pre_code]:text-inherit',
            '[&_pre_code]:text-[length:inherit]',
            '[&_pre_a]:text-inherit',
            '[&_pre]:whitespace-pre!',
            '[&_[data-type=mention]]:bg-info/10',
            '[&_[data-type=mention]]:text-info-on-wash',
            '[&_[data-type=mention]]:rounded-md',
            '[&_[data-type=mention]]:px-1.5',
            '[&_[data-type=mention]]:py-px',
            '[&_[data-type=mention]]:font-semibold',
            '[&_[data-type=mention]]:whitespace-nowrap',
            '[&_table]:my-3',
            '[&_table]:w-full',
            '[&_table]:border-collapse',
            '[&_:is(td,th)]:border-border',
            '[&_:is(td,th)]:border',
            '[&_:is(td,th)]:px-2',
            '[&_:is(td,th)]:py-1',
            '[&_:is(td,th)]:text-left',
            '[&_:is(td,th)]:align-top',
            '[&_:is(td,th)>p]:my-0',
            '[&_th]:bg-muted/50',
            '[&_th]:font-semibold',
            '[&_.selectedCell]:bg-primary/10',
            '[&_.selectedCell]:inset-ring-2',
            '[&_.selectedCell]:inset-ring-primary',
            '[&_img]:my-3',
            '[&_img]:max-w-full',
            '[&_img]:rounded-md',
        ],
        attributes: [
            'contenteditable=true',
            'role=textbox',
            'translate=no',
            'class',
            'aria-autocomplete=list',
            'aria-expanded=false',
            'tabindex=0',
        ],
        html: [
            '<h1>Truing</h1>',
            '<h2>Stand</h2>',
            '<h3>Jaws</h3>',
            '<p>Plain <strong>bold</strong> <em>italic</em> <u>under</u> <s>struck</s> <code>tick</code> <a target="_blank" rel="noreferrer noopener" href="https://workshop.test/notes">notes</a></p>',
            '<ul><li>',
            '<p>Rim</p></li></ul>',
            '<ol><li>',
            '<p>Hub</p></li></ol>',
            '<blockquote>',
            '<p>Quarter turns.</p></blockquote>',
            '<hr>',
            '<pre><code>stand zero</code></pre><p><img class="ProseMirror-separator" alt=""><span data-type="mention" data-id="m1" data-label="Mara">@Mara</span><img class="ProseMirror-separator" alt=""><br class="ProseMirror-trailingBreak"></p>',
            '<div data-slot="rich-editor-table-scroll" class="-m-1 overflow-x-auto p-1"><table><tbody><tr><th>',
            '<p>Rim</p></th><th>',
            '<p>Spokes</p></th></tr><tr><td>',
            '<p>700c</p></td><td>',
            '<p>28</p></td></tr></tbody></table></div>',
            '<img src="https://workshop.test/wheel.jpg" alt="Wheel" draggable="true">',
        ].join(''),
    },
} as const;

const BASE_VALUE = [
    '<h1>Truing</h1><h2>Stand</h2><h3>Jaws</h3>',
    '<p>Plain <strong>bold</strong> <em>italic</em> <u>under</u> <s>struck</s> <code>tick</code> ',
    '<a href="https://workshop.test/notes">notes</a></p>',
    '<ul><li><p>Rim</p></li></ul><ol><li><p>Hub</p></li></ol>',
    '<blockquote><p>Quarter turns.</p></blockquote><hr><pre><code>stand zero</code></pre>',
].join('');
const PRESET_VALUE = [
    '<p><span data-type="mention" data-id="m1" data-label="Mara">@Mara</span></p>',
    '<table><tbody><tr><th><p>Rim</p></th><th><p>Spokes</p></th></tr>',
    '<tr><td><p>700c</p></td><td><p>28</p></td></tr></tbody></table>',
    '<img src="https://workshop.test/wheel.jpg" alt="Wheel">',
].join('');

type Props = ComponentProps<typeof RichEditor>;
type Handle = { editor?: unknown };

const mentions = { items: async () => [] };
const upload = async () => ({ src: 'https://workshop.test/a.jpg' });
const allowImageSrc = (src: string) => src.startsWith('https://workshop.test/');
const COMBINATIONS: Record<keyof typeof PINS, Partial<Props>> = {
    none: {},
    mentions: { mentions },
    tables: { tables: true },
    upload: { upload, allowImageSrc },
    all: { mentions, tables: true, upload, allowImageSrc },
};

afterEach(cleanup);

/** jsdom lays nothing out; the library asks a `Range` for rectangles. Taken off again after. */
beforeEach(() => {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    onTestFinished(() => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    });
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

/** The editable area once the editor is built (a little after the mount with a preset). */
async function areaOf(name: keyof typeof PINS): Promise<HTMLElement> {
    const handle: { current: Handle | null } = { current: null };
    const view = render(
        <RichEditor
            ref={handle as Props['ref']}
            value={name === 'none' ? BASE_VALUE : BASE_VALUE + PRESET_VALUE}
            {...COMBINATIONS[name]}
        />,
    );
    for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) await settle();
    await settle();
    await settle();
    const area = view.container.querySelector('[contenteditable]');
    if (!(area instanceof HTMLElement)) throw new Error('no editable area was rendered');
    return area;
}

const tokens = (rules: string) => rules.split(' ');

describe('RichEditor content rules', () => {
    for (const name of Object.keys(PINS) as (keyof typeof PINS)[]) {
        it(`draws exactly the classes it drew, ${name === 'none' ? 'with no preset' : `with ${name === 'all' ? 'all three presets' : name}`}`, async () => {
            const area = await areaOf(name);
            expect((area.getAttribute('class') ?? '').split(' ')).toEqual(PINS[name].classes);
            expect(
                [...area.attributes].map((attribute) =>
                    attribute.name === 'class' ? 'class' : `${attribute.name}=${attribute.value}`,
                ),
            ).toEqual(PINS[name].attributes);
            expect(area.innerHTML).toBe(PINS[name].html);
        });
    }

    it('draws every rule of the module, and the presets’ only with their prop', () => {
        const plain = new Set<string>(PINS.none.classes);
        for (const rule of tokens(RICH_CONTENT_RULES)) expect(plain.has(rule), rule).toBe(true);
        const all = new Set<string>(PINS.all.classes);
        for (const rule of [RICH_MENTION_RULES, RICH_IMAGE_RULES].flatMap(tokens)) {
            expect(all.has(rule), rule).toBe(true);
        }
        expect(PINS.none.classes.filter((rule) => rule.includes('data-type=mention'))).toEqual([]);
    });

    it('imports nothing from the rules module', () => {
        const source = readFileSync(resolve(__dirname, '../prose/contentRules.ts'), 'utf8');
        // Not one import at all, and no re-export either (`export * from`, `export { x } from`):
        // a viewer that reads these rules must reach nothing else.
        expect(source).not.toMatch(/^\s*import\b/m);
        expect(source).not.toMatch(/\bfrom\s*['"]/);
        expect(source).not.toMatch(/import\(|require\(|@tiptap|prosemirror/);
    });
});
