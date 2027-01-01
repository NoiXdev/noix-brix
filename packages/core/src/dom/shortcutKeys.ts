/** Whether the page runs on an Apple platform, where Cmd takes the place of Ctrl. */
function isApple(platform?: string): boolean {
    let name = platform;
    if (name === undefined && typeof navigator !== 'undefined') {
        const data = (navigator as { userAgentData?: { platform?: string } }).userAgentData;
        name = data?.platform ?? navigator.platform;
    }
    return /mac|iphone|ipad|ipod/i.test(name ?? '');
}

/** A shortcut's modifiers in the order each platform writes them, and its key. */
function parts(shortcut: string): { mods: string[]; key: string } {
    const mods = shortcut.split('-');
    const key = mods.pop() ?? '';
    return { mods, key: key.length === 1 ? key.toUpperCase() : key };
}

/**
 * The keys of a shortcut as a keyboard draws them, for a `Keycap`. `shortcut` is written as editors
 * write it, modifiers first: `Mod-b`, `Mod-Shift-7`, `Mod-Alt-1`, where `Mod` is Cmd on an Apple
 * platform and Ctrl anywhere else. So `Mod-Shift-7` is `['⇧', '⌘', '7']` or `['Ctrl', 'Shift', '7']`.
 * `platform` is read from `navigator.userAgentData?.platform`, then `navigator.platform`, when it
 * is not given; with no `navigator` (a server) the answer is the Ctrl form.
 */
export function shortcutKeys(shortcut: string, platform?: string): string[] {
    const { mods, key } = parts(shortcut);
    const faces: [string, string][] = isApple(platform)
        ? [
              ['Alt', '⌥'],
              ['Shift', '⇧'],
              ['Mod', '⌘'],
          ]
        : [
              ['Mod', 'Ctrl'],
              ['Alt', 'Alt'],
              ['Shift', 'Shift'],
          ];
    return [...faces.filter(([mod]) => mods.includes(mod)).map(([, face]) => face), key];
}

/**
 * The same shortcut in the words `aria-keyshortcuts` takes: `Meta+Shift+7` on an Apple platform,
 * `Control+Shift+7` anywhere else.
 */
export function ariaShortcut(shortcut: string, platform?: string): string {
    const { mods, key } = parts(shortcut);
    const mod = isApple(platform) ? 'Meta' : 'Control';
    return [...mods.map((name) => (name === 'Mod' ? mod : name)), key].join('+');
}
