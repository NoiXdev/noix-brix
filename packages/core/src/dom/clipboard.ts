/**
 * Writing to the clipboard, naming the keys that do it by hand, and selecting text for them.
 * Framework-free, so the Vue and React copy families hold one copy of the rules.
 */

/**
 * Writes `text` to the clipboard through the asynchronous Clipboard API and answers whether it
 * got there: `true` once the write has resolved, `false` when the API is absent (no `navigator`,
 * an insecure context) or the write is refused or throws. It never throws, and it never falls
 * back to `document.execCommand`: a caller that gets `false` offers the text for the user to copy
 * by hand (see `selectElementText` and `copyShortcutKeys`).
 */
export async function writeToClipboard(text: string): Promise<boolean> {
    try {
        const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
        if (!clipboard || typeof clipboard.writeText !== 'function') return false;
        await clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}

/**
 * The keys that copy the selection by hand: `['⌘', 'C']` on an Apple platform, `['Ctrl', 'C']`
 * anywhere else. `platform` is read from `navigator.userAgentData?.platform`, then
 * `navigator.platform`, when it is not given; with no `navigator` the answer is the Ctrl form.
 */
export function copyShortcutKeys(platform?: string): string[] {
    let name = platform;
    if (name === undefined && typeof navigator !== 'undefined') {
        const data = (navigator as { userAgentData?: { platform?: string } }).userAgentData;
        name = data?.platform ?? navigator.platform;
    }
    return /mac|iphone|ipad|ipod/i.test(name ?? '') ? ['⌘', 'C'] : ['Ctrl', 'C'];
}

/**
 * Selects the whole text of `element` in the document's selection, replacing what was selected,
 * so that the keys `copyShortcutKeys` names copy it. Does nothing where there is no selection API.
 */
export function selectElementText(element: Element): void {
    const selection = typeof window === 'undefined' ? null : window.getSelection();
    if (!selection) return;
    const range = element.ownerDocument.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
}
