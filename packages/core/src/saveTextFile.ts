/**
 * Saves `text` as a file named `name` through a `Blob` and a temporary anchor, and answers whether
 * a download was started: `false` where there is no document (server rendering, a worker) or no
 * `URL.createObjectURL`. The object URL is revoked on the next task.
 */
export function saveTextFile(name: string, text: string): boolean {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
    if (typeof URL.createObjectURL !== 'function') return false;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL?.(url), 0);
    return true;
}
