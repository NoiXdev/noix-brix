/**
 * Driving the three file and media families from the contrast measurement.
 *
 * Their surfaces exist only while something is going on: the over-limit message after a drop, the
 * crop dialog after a pick. Nothing here has a flag to flip from outside (the upload keeps its
 * own dialog), so the open states do what a person does, a drop on the dropzone or a click on a
 * button, and wait for the surface to exist. Everything looks its surface up when it is
 * **called** and **throws, naming the identifier it looked for**, when the surface is absent: see
 * the `OpenState` contract in `measureContrast.ts`.
 *
 * Nothing here focuses an element, so nothing can scroll the page.
 */

/** How long a surface gets to appear: well inside the walk's own two-second deadline. */
const APPEAR_MS = 1000;

export const byTestId = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** The element with this test id, or a throw naming it. */
export function need(id: string): HTMLElement {
    const el = byTestId(id);
    if (!el) throw new Error(`no element with data-testid "${id}" on the page`);

    return el;
}

/** Polls until `done()` holds or the wait runs out; says which. */
export async function until(done: () => boolean): Promise<boolean> {
    const end = Date.now() + APPEAR_MS;
    while (Date.now() < end) {
        if (done()) return true;
        await new Promise((resolve) => setTimeout(resolve, 16));
    }

    return done();
}

/** Waits for the element to appear and returns it; throws naming `id` when it never does. */
export async function appears(id: string, after: string): Promise<HTMLElement> {
    if (!(await until(() => byTestId(id) !== null))) {
        throw new Error(`no element with data-testid "${id}" after ${after}`);
    }

    return need(id);
}

/** Waits for the element to go; throws naming `id` when it is still there. */
export async function goes(id: string, after: string): Promise<void> {
    if (!(await until(() => byTestId(id) === null))) {
        throw new Error(`the element with data-testid "${id}" is still there after ${after}`);
    }
}

/**
 * Drops `files` on `target` as a person dragging them from the desktop would. A plain `Event`
 * carrying a `dataTransfer` rather than a `DragEvent`, because a handler only reads
 * `dataTransfer.files` and the constructor of a real one cannot be handed a file list in every
 * engine.
 */
export function dropFiles(target: Element, files: File[]): void {
    const event = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { files } });
    target.dispatchEvent(event);
}

/** A file of `bytes` bytes with the given name and type, without allocating more than that. */
export function fileOf(name: string, type: string, bytes: number): File {
    return new File([new Uint8Array(bytes)], name, { type });
}

/** An SVG as a file, so a dropped "photo" is something the cropper can really draw. */
export function svgFile(name: string, svg: string): File {
    return new File([svg], name, { type: 'image/svg+xml' });
}

/** The dropzone inside the element with this test id: the control that takes the drop. */
export function dropzoneIn(id: string): HTMLElement {
    const zone = need(id).querySelector<HTMLElement>('[role="button"][tabindex="0"]');
    if (!zone) throw new Error(`no dropzone inside the element with data-testid "${id}"`);

    return zone;
}
