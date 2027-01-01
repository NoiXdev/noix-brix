import { formatLabel, type RichEditorLabels } from '@noix-dev/brix-core';
import type { Editor } from '@tiptap/vue-3';
import type { RichEditorUpload, RichEditorUploadAnswer } from './presets';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * The upload in the text, private to the family and framework-free: a block drawn where a pasted,
 * dropped or inserted file will go, while its upload runs and once it has failed.
 *
 * **THE BLOCK IS A DECORATION, NEVER CONTENT.** It is a ProseMirror widget on a plugin's own
 * decoration set, mapped through every transaction, so a saved text never carries it: `getHTML()`
 * does not see a decoration. Success removes the block and inserts a picture (`image/*`) or a
 * link whose text is the file's name, or the node the upload answered with; a source the link's
 * schemes refuse, or a node the schema cannot hold there, fails the block and inserts nothing.
 *
 * **ITS DOM IS BUILT HERE**, because the library owns the element a widget lives in and no
 * component can render into it. The class strings are the approved page's: a 40% `--muted`
 * ground with the pending spinner, the name, the percentage and the toast's task bar while it
 * runs; the inline danger tone (`--destructive-on-wash` on a 10% wash, the 40% edge) once it has
 * failed, with the rejection's `message` as the reason. The bar is left out until a fraction has
 * been reported, and a progress report changes the bar and the figure in place, so the cancel
 * button keeps the focus it has.
 *
 * **A PASTE THAT CARRIES HTML KEEPS ITS HTML.** A spreadsheet or a word processor puts the copied
 * text on the clipboard as HTML and a picture of it as a file; the HTML is what was copied, so it
 * is pasted and nothing is uploaded. Files are uploaded from a paste that carries no HTML, and
 * from every drop.
 *
 * **UNLESS THE HTML HOLDS A PICTURE AND THE PASTE A PICTURE FILE: THE FILE WINS.** A browser's
 * "Copy image" puts the picture on the clipboard twice, as `<img src>` in HTML and as the file.
 * Then the picture files are uploaded, every `<img>` of that HTML is left out (even one
 * `allowImageSrc` would take, so one picture is not inserted twice), and the rest of the HTML is
 * pasted through the schema as any other. A paste with HTML and no file uploads nothing.
 *
 * **A PASTED PICTURE IS KEPT ONLY FROM A KNOWN SOURCE.** An `<img>` in pasted or dropped HTML is
 * kept when its `src` is known to this editor, or one `allowImageSrc` accepts, and dropped
 * otherwise, so a paste from another page does not fetch that page's pictures into the text.
 * Known is every source this mount's document has held (the value as set and as edited, read
 * after each change, so a picture cut and pasted back inside the editor survives) and every source
 * its upload answered. It is never `data:` or `blob:`, which the schema refuses whatever the
 * check says. A document the consumer sets as the value keeps its pictures.
 *
 * **NO PRESET LIBRARY IS NAMED HERE, NOT EVEN FOR A TYPE.** The two `@tiptap/pm` modules arrive
 * as an argument, typed by the shapes below, so a consumer's type check of the family reads
 * nothing it may not have installed.
 *
 * **WHAT IS SAID.** The block is a `group` named by its state; the bar a `progressbar` with its
 * value. One announcement through `announce` at the start, at a failure and at a success — never
 * per percent.
 */

/** The look of a running block. */
export const uploadBlockClass =
    'bg-muted/40 my-3 flex items-center gap-3 rounded-lg px-3 py-2.5 select-none';

/** The look of a failed block: the inline callout's danger tone. */
export const uploadFailedClass =
    'bg-destructive/10 text-destructive-on-wash inset-ring-destructive/40 my-3 flex items-start gap-3 rounded-lg px-3 py-2.5 inset-ring select-none';

/** The pending spinner: a `--primary` arc on a `--border` ring. */
export const uploadSpinnerClass =
    'border-border border-t-primary size-5 shrink-0 animate-spin rounded-full border-2 motion-reduce:animate-none';

/** The cancel button: the ghost icon button's look, with the recipe's outset ring. */
export const uploadCancelClass =
    'text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

/** "Try again" and "Remove": text buttons in the tone's ink. */
export const uploadActionClass =
    'focus-visible:ring-ring focus-visible:ring-offset-background cursor-pointer rounded-xs text-[12.5px] font-semibold underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

/** The track and the bar: the toast's task bar. */
export const uploadTrackClass = 'bg-muted relative h-1 overflow-hidden rounded-full';
export const uploadBarClass = 'bg-primary block h-full rounded-full';

const SVG = 'http://www.w3.org/2000/svg';

/** A drawn glyph from path data, hidden from the accessibility tree. */
function glyph(className: string, paths: readonly string[], circle = false): SVGSVGElement {
    const svg = document.createElementNS(SVG, 'svg');
    for (const [name, value] of Object.entries({
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        class: className,
    })) {
        svg.setAttribute(name, value);
    }
    if (circle) {
        const ring = document.createElementNS(SVG, 'circle');
        ring.setAttribute('cx', '12');
        ring.setAttribute('cy', '12');
        ring.setAttribute('r', '10');
        svg.append(ring);
    }
    for (const d of paths) {
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', d);
        svg.append(path);
    }
    return svg;
}

function element<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    text?: string,
): HTMLElementTagNameMap[K] {
    const made = document.createElement(tag);
    if (className !== '') made.className = className;
    if (text !== undefined) made.textContent = text;
    return made;
}

/** One file on its way into the text. */
interface Upload {
    id: string;
    file: File;
    dom: HTMLElement;
    controller: AbortController;
    fraction: number | undefined;
}

/** A decoration set, as far as the block reads one. */
export interface PmDecorationSet {
    map(mapping: unknown, doc: unknown): PmDecorationSet;
    add(doc: unknown, decorations: unknown[]): PmDecorationSet;
    remove(decorations: unknown[]): PmDecorationSet;
    find(
        start?: number,
        end?: number,
        predicate?: (spec: { id?: string }) => boolean,
    ): { from: number; spec: { id?: string } }[];
}

/** A plugin key, as far as the block reads one. */
export interface PmPluginKey {
    getState(state: unknown): PmDecorationSet | undefined;
}

/** The two `@tiptap/pm` modules the block is built from, as far as it reads them. */
export interface PmModules {
    state: {
        Plugin: new (spec: object) => unknown;
        PluginKey: new (name: string) => PmPluginKey;
    };
    view: {
        DecorationSet: { empty: PmDecorationSet };
        Decoration: { widget(pos: number, dom: HTMLElement, spec: object): unknown };
    };
}

/** The editor's view, which the library types. */
type EditorView = Editor['view'];

/** A transaction, as far as the block's state reads one. */
interface Transaction {
    mapping: unknown;
    doc: unknown;
    getMeta(key: unknown): unknown;
}

/** What the controller needs from the family. */
export interface UploadOptions {
    upload: RichEditorUpload;
    /** The running editor, or nothing before it is built and once it is destroyed. */
    editor: () => Editor | undefined;
    labels: () => RichEditorLabels;
    /** Says a line through the family's polite region. */
    announce: (text: string) => void;
    /**
     * Whether a picture in pasted or dropped HTML may keep its `src`, beside those the upload
     * answered. Without it, none may.
     */
    allowImageSrc?: (src: string) => boolean;
    /**
     * Whether the node named `image` is the caller's own (`extensions`) rather than the preset's:
     * an answer with it is then taken as any other node of theirs, whatever its attributes.
     */
    ownPicture?: boolean;
}

export interface UploadController {
    /** The plugin that holds the blocks and takes pasted and dropped files. */
    plugin: (pm: PmModules, allowed: (src: unknown) => boolean) => unknown;
    /** Whether a pasted picture's `src` is one this editor's upload answered, or one allowed. */
    keepsPasted: (src: string) => boolean;
    /** Uploads files to the selection, as a paste would. */
    insertFiles: (files: readonly File[]) => void;
    /** Aborts every running upload. */
    destroy: () => void;
}

let uploads = 0;

/**
 * Pasted HTML without the pictures `keeps` refuses. Read with an inert template, so a picture it
 * names is not fetched while it is read.
 */
export function withoutForeignPictures(html: string, keeps: (src: string) => boolean): string {
    if (!/<img\b/i.test(html)) return html;
    const template = document.createElement('template');
    template.innerHTML = html;
    let dropped = false;
    template.content.querySelectorAll('img').forEach((picture) => {
        if (keeps(picture.getAttribute('src') ?? '')) return;
        picture.remove();
        dropped = true;
    });
    return dropped ? template.innerHTML : html;
}

/** A document node, as far as learning its pictures reads one. */
interface PmNode {
    type: { name: string };
    attrs: Record<string, unknown>;
    isText: boolean;
    isLeaf: boolean;
    descendants(visit: (node: PmNode) => boolean | void): void;
}

/** A pasted slice, as far as the paste reads one. */
interface PmSlice {
    content: { descendants(visit: (node: PmNode) => boolean | void): void };
}

const isPicture = (file: File) => file.type.startsWith('image/');

/**
 * Whether a paste's picture files stand for its HTML's pictures: it carries at least one picture
 * file, and HTML that holds an `<img>`.
 */
function filesStandForPictures(data: DataTransfer | null): boolean {
    if (data === null) return false;
    if (![...(data.files ?? [])].some(isPicture)) return false;
    return /<img\b/i.test(data.getData('text/html') ?? '');
}

/** Whether a slice holds anything to paste: text, or a leaf such as a rule. */
function carriesContent(slice: PmSlice): boolean {
    let found = false;
    slice.content.descendants((node) => {
        if (node.isText || (node.isLeaf && node.type.name !== 'hardBreak')) found = true;
        return !found;
    });
    return found;
}

/** A controller for one editor's uploads. */
export function createUploadController(options: UploadOptions): UploadController {
    const running = new Map<string, Upload>();
    // Every source an upload answered and every one the document has held, so a picture cut or
    // copied inside the editor pastes back.
    const known = new Set<string>();
    // Set while a paste whose picture files stand for its HTML's pictures is read.
    let filesForPictures = false;
    let key: PmPluginKey | undefined;
    let modules: PmModules | undefined;
    let isAllowed: (src: unknown) => boolean = () => false;

    const view = (): EditorView | undefined => {
        const editor = options.editor();
        return editor === undefined || editor.isDestroyed ? undefined : editor.view;
    };

    /** The block's position in the text now, or `undefined` once it is gone. */
    const positionOf = (id: string): number | undefined => {
        const current = view();
        if (current === undefined || key === undefined) return undefined;
        return key.getState(current.state)?.find(undefined, undefined, (spec) => spec.id === id)[0]
            ?.from;
    };

    const dispatch = (meta: {
        add?: { id: string; pos: number; dom: HTMLElement };
        remove?: string;
    }) => {
        const current = view();
        if (current === undefined || key === undefined) return;
        current.dispatch(current.state.tr.setMeta(key as never, meta));
    };

    /** Takes the block away; from its own button, the focus goes back to the text. */
    const drop = (id: string, refocus = false) => {
        running.get(id)?.controller.abort();
        running.delete(id);
        dispatch({ remove: id });
        // The view's own focus, at once: the button that held it has just left the document.
        if (refocus) view()?.focus();
    };

    /**
     * Forgets every running upload whose block has left the text (a selection deleted over it):
     * its upload is aborted, and the region no longer says it is running.
     */
    const forgetGone = (state: unknown) => {
        if (key === undefined || running.size === 0) return;
        const present = new Set((key.getState(state)?.find() ?? []).map((found) => found.spec.id));
        let gone = false;
        for (const [id, item] of running) {
            if (present.has(id)) continue;
            item.controller.abort();
            running.delete(id);
            gone = true;
        }
        if (gone) options.announce('');
    };

    /** Draws the running look into the block, emptied first. */
    const drawRunning = (item: Upload) => {
        const labels = options.labels();
        const { dom } = item;
        dom.replaceChildren();
        dom.className = uploadBlockClass;
        dom.setAttribute(
            'aria-label',
            formatLabel(labels.editorUploadProgress, { name: item.file.name }),
        );
        dom.append(element('span', uploadSpinnerClass));
        dom.lastElementChild?.setAttribute('aria-hidden', 'true');
        const meta = element('div', 'grid min-w-0 flex-1 gap-1.5');
        const line = element('div', 'flex gap-2 text-[13px]');
        line.append(element('span', 'truncate', item.file.name));
        const figure = element('span', 'text-muted-foreground ms-auto text-xs tabular-nums');
        figure.dataset.part = 'percent';
        line.append(figure);
        meta.append(line);
        dom.append(meta);
        const cancel = element('button', uploadCancelClass);
        cancel.type = 'button';
        cancel.setAttribute(
            'aria-label',
            formatLabel(labels.editorUploadCancel, { name: item.file.name }),
        );
        cancel.append(glyph('size-3.5', ['M18 6 6 18', 'm6 6 12 12']));
        cancel.addEventListener('click', () => drop(item.id, true));
        dom.append(cancel);
        drawFraction(item);
    };

    /** The figure and the bar, in place; neither before a fraction has been reported. */
    const drawFraction = (item: Upload) => {
        const { dom, fraction } = item;
        const figure = dom.querySelector<HTMLElement>('[data-part="percent"]');
        if (fraction === undefined || figure === null) return;
        const percent = Math.round(Math.min(Math.max(fraction, 0), 1) * 100);
        figure.textContent = `${percent} %`;
        let bar = dom.querySelector<HTMLElement>('[role="progressbar"]');
        if (bar === null) {
            bar = element('div', uploadTrackClass);
            bar.setAttribute('role', 'progressbar');
            bar.setAttribute('aria-valuemin', '0');
            bar.setAttribute('aria-valuemax', '100');
            bar.setAttribute('aria-label', item.file.name);
            bar.append(element('span', uploadBarClass));
            figure.parentElement?.after(bar);
        }
        bar.setAttribute('aria-valuenow', String(percent));
        (bar.firstElementChild as HTMLElement).style.width = `${percent}%`;
    };

    /** Draws the failed look: the reason, "Try again" and "Remove". */
    const drawFailed = (item: Upload, reason: string) => {
        const labels = options.labels();
        const { dom } = item;
        const said = formatLabel(labels.editorUploadFailed, { name: item.file.name });
        dom.replaceChildren();
        dom.className = uploadFailedClass;
        dom.setAttribute('aria-label', said);
        dom.append(glyph('mt-px size-[18px] shrink-0', ['M12 8v4', 'M12 16h.01'], true));
        const meta = element('div', 'grid min-w-0 flex-1 gap-1.5');
        const text = element('div', 'text-[13px]');
        // The name in bold, wherever the catalogue puts it.
        const [before, after] = labels.editorUploadFailed.split('{name}');
        text.append(before ?? '', element('b', 'font-semibold', item.file.name), after ?? '');
        if (reason !== '') text.append(`. ${reason}`);
        meta.append(text);
        const actions = element('div', 'flex gap-3');
        const retry = element('button', uploadActionClass, labels.editorUploadRetry);
        retry.type = 'button';
        retry.addEventListener('click', () => {
            start(item.file, positionOf(item.id), item);
            // The block was drawn again, so the focus goes to its new cancel button.
            item.dom.querySelector<HTMLButtonElement>('button')?.focus();
        });
        const remove = element('button', uploadActionClass, labels.editorUploadRemove);
        remove.type = 'button';
        remove.addEventListener('click', () => drop(item.id, true));
        actions.append(retry, remove);
        meta.append(actions);
        dom.append(meta);
        options.announce(said);
    };

    /**
     * The node an upload answered with, as JSON for the text at `pos`, or nothing where the schema
     * does not have it, cannot make it from its attributes, or does not take it between blocks. An
     * inline one is put in a paragraph. The `src` of the preset's own picture is held to what a link
     * could carry; a node named `image` of the caller's is theirs.
     */
    const nodeAt = (
        editor: Editor,
        pos: number | undefined,
        answer: { type: string; attrs?: Record<string, unknown> },
    ): object | undefined => {
        const { schema, doc } = editor.state;
        try {
            const alone = schema.nodeFromJSON({ type: answer.type, attrs: answer.attrs });
            if (alone.isText) return undefined;
            if (
                alone.type.name === 'image' &&
                options.ownPicture !== true &&
                !isAllowed(alone.attrs.src)
            ) {
                return undefined;
            }
            const paragraph = schema.nodes.paragraph;
            const node =
                alone.isInline && paragraph !== undefined ? paragraph.create(null, alone) : alone;
            node.check();
            const at = doc.resolve(pos ?? 0);
            return at.parent.canReplaceWith(at.index(), at.index(), node.type)
                ? node.toJSON()
                : undefined;
        } catch {
            // The library throws for a node it does not know and for attributes it refuses.
            return undefined;
        }
    };

    /** Puts an answered node where the block is; a node the text cannot take fails the block. */
    const landNode = (item: Upload, answer: { type: string; attrs?: Record<string, unknown> }) => {
        const editor = options.editor();
        if (editor === undefined || editor.isDestroyed) return;
        const node = nodeAt(editor, positionOf(item.id), answer);
        if (node === undefined) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn(
                    `Warning: \`RichEditor\` refused an upload that answered with the node ` +
                        `\`${answer.type}\`. Its schema does not have the node, cannot make it from ` +
                        'those attributes, or takes none between blocks.',
                );
            }
            drawFailed(item, '');
            return;
        }
        const pos = positionOf(item.id);
        running.delete(item.id);
        dispatch({ remove: item.id });
        if (pos === undefined) return;
        editor.chain().insertContentAt(pos, node).run();
        const labels = options.labels();
        options.announce(
            answer.type === 'image'
                ? labels.editorUploadDone
                : formatLabel(labels.editorUploadFileDone, { name: item.file.name }),
        );
    };

    /**
     * A picture's address for a node named `image` that is the caller's: put in where the node has
     * a `src` to hold it, and refused otherwise, because the address would be lost in silence.
     */
    const landOwnPicture = (item: Upload, answer: { src: string; alt?: string }) => {
        const attributes = options.editor()?.schema.nodes.image?.spec.attrs ?? {};
        if ('src' in attributes) {
            known.add(answer.src);
            landNode(item, { type: 'image', attrs: { src: answer.src, alt: answer.alt ?? '' } });
            return;
        }
        if (process.env.NODE_ENV !== 'production') {
            console.warn(
                'Warning: `RichEditor` refused an upload that answered with a `src`. The node ' +
                    '`image` among `extensions` has no such attribute; answer with the node.',
            );
        }
        drawFailed(item, '');
    };

    /**
     * Puts the answer into the text where the block is, and takes the block away. An answer whose
     * source a link could not carry (or no answer at all) fails the block instead, so it does not
     * vanish without a word.
     */
    const land = (item: Upload, answer: RichEditorUploadAnswer | undefined) => {
        if (answer != null && answer.src === undefined && typeof answer.type === 'string') {
            landNode(item, answer);
            return;
        }
        if (answer == null || answer.src === undefined || !isAllowed(answer.src)) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn(
                    'Warning: `RichEditor` refused an upload whose `src` is not an address a link ' +
                        'could carry. Return an http(s) or relative address.',
                );
            }
            drawFailed(item, '');
            return;
        }
        if (options.ownPicture === true && isPicture(item.file)) {
            landOwnPicture(item, answer);
            return;
        }
        const pos = positionOf(item.id);
        running.delete(item.id);
        dispatch({ remove: item.id });
        const editor = options.editor();
        if (pos === undefined || editor === undefined || editor.isDestroyed) return;
        const labels = options.labels();
        known.add(answer.src);
        if (item.file.type.startsWith('image/')) {
            editor
                .chain()
                .insertContentAt(pos, {
                    type: 'image',
                    attrs: { src: answer.src, alt: answer.alt ?? '' },
                })
                .run();
            options.announce(labels.editorUploadDone);
            return;
        }
        const hasLink = editor.schema.marks.link !== undefined;
        editor
            .chain()
            .insertContentAt(pos, {
                type: 'paragraph',
                content: [
                    {
                        type: 'text',
                        text: item.file.name,
                        ...(hasLink
                            ? { marks: [{ type: 'link', attrs: { href: answer.src } }] }
                            : {}),
                    },
                ],
            })
            .run();
        options.announce(formatLabel(labels.editorUploadFileDone, { name: item.file.name }));
    };

    /** Starts (or, given the old block, restarts) one file's upload at `pos`. */
    const start = (file: File, pos: number | undefined, again?: Upload) => {
        if (pos === undefined) return;
        uploads += 1;
        const item: Upload = again ?? {
            id: `brix-upload-${uploads}`,
            file,
            dom: element('div', ''),
            controller: new AbortController(),
            fraction: undefined,
        };
        if (again !== undefined) {
            item.controller = new AbortController();
            item.fraction = undefined;
        } else {
            item.dom.contentEditable = 'false';
            item.dom.setAttribute('role', 'group');
            item.dom.dataset.slot = 'rich-editor-upload';
        }
        running.set(item.id, item);
        drawRunning(item);
        if (again === undefined) dispatch({ add: { id: item.id, pos, dom: item.dom } });
        options.announce(formatLabel(options.labels().editorUploadProgress, { name: file.name }));
        const { signal } = item.controller;
        let answer: Promise<RichEditorUploadAnswer>;
        try {
            answer = options.upload(file, {
                signal,
                progress: (fraction) => {
                    if (signal.aborted || !Number.isFinite(fraction)) return;
                    item.fraction = fraction;
                    drawFraction(item);
                },
            });
        } catch (error) {
            answer = Promise.reject(error);
        }
        Promise.resolve(answer).then(
            (result: RichEditorUploadAnswer | undefined) => {
                if (!signal.aborted && running.has(item.id)) land(item, result);
            },
            (error: unknown) => {
                if (signal.aborted || !running.has(item.id)) return;
                drawFailed(item, error instanceof Error ? error.message : String(error ?? ''));
            },
        );
    };

    /** Where a file goes: after the top-level block that holds `pos`. */
    const after = (editorView: EditorView, pos: number): number => {
        const resolved = editorView.state.doc.resolve(pos);
        return resolved.depth === 0 ? pos : resolved.after(1);
    };

    // A picture with no source fetches nothing, and only the caller's own node may be one.
    const keepsPasted = (src: string) =>
        src === ''
            ? options.ownPicture === true
            : known.has(src) || (options.allowImageSrc?.(src) ?? false);

    /** Records every picture source the document holds now. */
    const learn = (doc: PmNode) => {
        doc.descendants((node) => {
            const src = node.attrs.src;
            if (node.type.name === 'image' && typeof src === 'string' && src !== '') known.add(src);
        });
    };

    return {
        keepsPasted,
        plugin(pm, allowed) {
            modules = pm;
            isAllowed = allowed;
            const pluginKey = new pm.state.PluginKey('brixUpload');
            key = pluginKey;
            return new pm.state.Plugin({
                key: pluginKey,
                state: {
                    init: () => pm.view.DecorationSet.empty,
                    apply(tr: Transaction, set: PmDecorationSet) {
                        let next = set.map(tr.mapping, tr.doc);
                        const meta = tr.getMeta(pluginKey) as
                            | {
                                  add?: { id: string; pos: number; dom: HTMLElement };
                                  remove?: string;
                              }
                            | undefined;
                        if (meta?.add !== undefined) {
                            const { id, pos, dom } = meta.add;
                            next = next.add(tr.doc, [
                                pm.view.Decoration.widget(pos, dom, {
                                    id,
                                    key: id,
                                    side: -1,
                                    ignoreSelection: true,
                                    stopEvent: () => true,
                                }),
                            ]);
                        }
                        if (meta?.remove !== undefined) {
                            const id = meta.remove;
                            next = next.remove(
                                next.find(undefined, undefined, (spec) => spec.id === id),
                            );
                        }
                        return next;
                    },
                },
                view: (editorView: EditorView) => {
                    learn(editorView.state.doc as unknown as PmNode);
                    return {
                        update: (next: EditorView, previous: { doc: unknown }) => {
                            if (next.state.doc !== previous.doc) {
                                learn(next.state.doc as unknown as PmNode);
                            }
                            forgetGone(next.state);
                        },
                    };
                },
                props: {
                    decorations: (state: unknown) => pluginKey.getState(state),
                    handleDOMEvents: {
                        // Before the paste is read, so its HTML is read without its pictures.
                        paste(_view: EditorView, event: ClipboardEvent) {
                            filesForPictures = filesStandForPictures(event.clipboardData);
                            // Read in the same task; never left set for a later paste.
                            if (filesForPictures) queueMicrotask(() => (filesForPictures = false));
                            return false;
                        },
                    },
                    transformPastedHTML: (html: string) =>
                        withoutForeignPictures(html, filesForPictures ? () => false : keepsPasted),
                    handlePaste(editorView: EditorView, event: ClipboardEvent, slice: PmSlice) {
                        const files = [...(event.clipboardData?.files ?? [])];
                        const forPictures = filesForPictures;
                        filesForPictures = false;
                        if (files.length === 0) return false;
                        const html = event.clipboardData?.getData('text/html') ?? '';
                        // The HTML is what was copied; the file beside it is a picture of it.
                        if (html !== '' && !forPictures) return false;
                        const pos = after(editorView, editorView.state.selection.from);
                        (forPictures ? files.filter(isPicture) : files).forEach((file) =>
                            start(file, pos),
                        );
                        // The rest of the HTML, without its pictures, is pasted as any other.
                        return !forPictures || !carriesContent(slice);
                    },
                    handleDrop(editorView: EditorView, event: DragEvent) {
                        const files = [...(event.dataTransfer?.files ?? [])];
                        if (files.length === 0) return false;
                        const at = editorView.posAtCoords({
                            left: event.clientX,
                            top: event.clientY,
                        });
                        const pos = after(editorView, at?.pos ?? editorView.state.selection.from);
                        files.forEach((file) => start(file, pos));
                        event.preventDefault();
                        return true;
                    },
                },
            });
        },
        insertFiles(files) {
            const current = view();
            if (current === undefined || modules === undefined) return;
            const pos = after(current, current.state.selection.from);
            files.forEach((file) => start(file, pos));
        },
        destroy() {
            running.forEach((item) => item.controller.abort());
            running.clear();
        },
    };
}
