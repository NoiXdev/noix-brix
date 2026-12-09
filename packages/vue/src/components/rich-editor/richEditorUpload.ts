import { formatLabel, type UiLabels } from '@noix-dev/brix-core';
import type { Plugin, PluginKey } from '@tiptap/pm/state';
import type { DecorationSet, EditorView } from '@tiptap/pm/view';
import type { Editor } from '@tiptap/vue-3';
import type { PmModules, RichEditorUpload } from './presets';

/**
 * The upload in the text, private to the family and framework-free: a block drawn where a pasted,
 * dropped or inserted file will go, while its upload runs and once it has failed.
 *
 * **THE BLOCK IS A DECORATION, NEVER CONTENT.** It is a ProseMirror widget on a plugin's own
 * decoration set, mapped through every transaction, so a saved text never carries it: `getHTML()`
 * does not see a decoration. Success removes the block and inserts a picture (`image/*`) or a
 * link whose text is the file's name; a source the link's schemes refuse inserts nothing.
 *
 * **ITS DOM IS BUILT HERE**, because the library owns the element a widget lives in and no
 * component can render into it. The class strings are the approved page's: a 40% `--muted`
 * ground with the pending spinner, the name, the percentage and the toast's task bar while it
 * runs; the inline danger tone (`--destructive-on-wash` on a 10% wash, the 40% edge) once it has
 * failed, with the rejection's `message` as the reason. The bar is left out until a fraction has
 * been reported, and a progress report changes the bar and the figure in place, so the cancel
 * button keeps the focus it has.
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

/** What the controller needs from the family. */
export interface UploadOptions {
    upload: RichEditorUpload;
    /** The running editor, or nothing before it is built and once it is destroyed. */
    editor: () => Editor | undefined;
    labels: () => UiLabels;
    /** Says a line through the family's polite region. */
    announce: (text: string) => void;
}

export interface UploadController {
    /** The plugin that holds the blocks and takes pasted and dropped files. */
    plugin: (pm: PmModules, allowed: (src: unknown) => boolean) => Plugin;
    /** Uploads files to the selection, as a paste would. */
    insertFiles: (files: readonly File[]) => void;
    /** Aborts every running upload. */
    destroy: () => void;
}

let uploads = 0;

/** A controller for one editor's uploads. */
export function createUploadController(options: UploadOptions): UploadController {
    const running = new Map<string, Upload>();
    let key: PluginKey<DecorationSet> | undefined;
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
        current.dispatch(current.state.tr.setMeta(key, meta));
    };

    const drop = (id: string) => {
        running.get(id)?.controller.abort();
        running.delete(id);
        dispatch({ remove: id });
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
        cancel.addEventListener('click', () => drop(item.id));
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
        retry.addEventListener('click', () => start(item.file, positionOf(item.id), item));
        const remove = element('button', uploadActionClass, labels.editorUploadRemove);
        remove.type = 'button';
        remove.addEventListener('click', () => drop(item.id));
        actions.append(retry, remove);
        meta.append(actions);
        dom.append(meta);
        options.announce(said);
    };

    /** Puts the answer into the text where the block is, and takes the block away. */
    const land = (item: Upload, answer: { src: string; alt?: string }) => {
        const pos = positionOf(item.id);
        running.delete(item.id);
        dispatch({ remove: item.id });
        const editor = options.editor();
        if (pos === undefined || editor === undefined || editor.isDestroyed) return;
        if (!isAllowed(answer.src)) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn(
                    'Warning: `RichEditor` dropped an upload whose `src` is not an address a link ' +
                        'could carry. Return an http(s) or relative address.',
                );
            }
            return;
        }
        const labels = options.labels();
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
        let answer: Promise<{ src: string; alt?: string }>;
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
            (result) => {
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

    return {
        plugin(pm, allowed) {
            modules = pm;
            isAllowed = allowed;
            const pluginKey = new pm.state.PluginKey<DecorationSet>('brixUpload');
            key = pluginKey;
            return new pm.state.Plugin<DecorationSet>({
                key: pluginKey,
                state: {
                    init: () => pm.view.DecorationSet.empty,
                    apply(tr, set) {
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
                props: {
                    decorations: (state) => pluginKey.getState(state),
                    handlePaste(editorView, event) {
                        const files = [...(event.clipboardData?.files ?? [])];
                        if (files.length === 0) return false;
                        const pos = after(editorView, editorView.state.selection.from);
                        files.forEach((file) => start(file, pos));
                        return true;
                    },
                    handleDrop(editorView, event) {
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
