/**
 * The shipped themes' grounds for an accent: the three surfaces an accent's own roles are searched
 * against, and every other role a contract entry naming a derived role reads, in each mode. The
 * values are typed in, so an accent can be measured with no stylesheet in reach;
 * `tests/accentGrounds.test.ts` holds each of them to its theme file under that mode's selector.
 *
 * An optional role a theme leaves unbound (the info roles, in every theme but klubkern) is not
 * listed: under an accent it reads as its fallback, which is a derived role. A theme that binds
 * them lists all of them, at its own values, because `accentRoles` reads a role it is not given
 * through that fallback while the page draws the theme's own value. The three surfaces are given once, as
 * `background`, `card` and `popover`, and not repeated in `roles`. One value here is translucent:
 * kingfisher's dark `--input`, which the recipient field's drop bar entries wash over a surface, so
 * it is read with the alpha the entry gives it over that surface, as the theme gate reads it.
 */

import type { AccentGrounds } from './accent';

const GROUNDS: Record<string, { light: AccentGrounds; dark: AccentGrounds }> = {
    kingfisher: {
        light: {
            background: 'oklch(1 0 0)',
            card: 'oklch(1 0 0)',
            popover: 'oklch(1 0 0)',
            roles: {
                '--accent': 'oklch(0.97 0 0)',
                '--brand-alt': '#e8732a',
                '--brand-alt-light': '#fb923c',
                '--destructive': '#e30117',
                '--foreground': 'oklch(0.145 0 0)',
                '--input': 'oklch(0.922 0 0)',
                '--muted': 'oklch(0.97 0 0)',
                '--muted-foreground': 'oklch(0.556 0 0)',
                '--sidebar': 'oklch(0.985 0 0)',
                '--sidebar-accent': 'oklch(0.97 0 0)',
                '--sidebar-foreground': 'oklch(0.145 0 0)',
                '--success': '#047857',
                '--warning': '#b45309',
            },
        },
        dark: {
            background: 'oklch(0.145 0 0)',
            card: 'oklch(0.205 0 0)',
            popover: 'oklch(0.205 0 0)',
            roles: {
                '--accent': 'oklch(0.269 0 0)',
                '--brand-alt': '#e8732a',
                '--brand-alt-light': '#fb923c',
                '--destructive': '#ff6568',
                '--foreground': 'oklch(0.985 0 0)',
                '--input': 'oklch(1 0 0 / 15%)',
                '--muted': 'oklch(0.269 0 0)',
                '--muted-foreground': 'oklch(0.708 0 0)',
                '--sidebar': 'oklch(0.205 0 0)',
                '--sidebar-accent': 'oklch(0.269 0 0)',
                '--sidebar-foreground': 'oklch(0.985 0 0)',
                '--success': '#34d399',
                '--warning': '#f0b429',
            },
        },
    },
    graphite: {
        light: {
            background: '#ffffff',
            card: '#ffffff',
            popover: '#ffffff',
            roles: {
                '--accent': '#eef0f2',
                '--brand-alt': '#3d6b8e',
                '--brand-alt-light': '#8fb6d1',
                '--destructive': '#b42318',
                '--foreground': '#16181a',
                '--input': '#e1e4e7',
                '--muted': '#f4f5f6',
                '--muted-foreground': '#606970',
                '--sidebar': '#f7f8f9',
                '--sidebar-accent': '#eceef0',
                '--sidebar-foreground': '#16181a',
                '--success': '#047857',
                '--warning': '#b45309',
            },
        },
        dark: {
            background: '#141618',
            card: '#1b1e21',
            popover: '#1b1e21',
            roles: {
                '--accent': '#2b3035',
                '--brand-alt': '#3d6b8e',
                '--brand-alt-light': '#8fb6d1',
                '--destructive': '#f27163',
                '--foreground': '#e9ecee',
                '--input': '#363c42',
                '--muted': '#262a2e',
                '--muted-foreground': '#a3abb2',
                '--sidebar': '#1b1e21',
                '--sidebar-accent': '#262a2e',
                '--sidebar-foreground': '#e9ecee',
                '--success': '#34d399',
                '--warning': '#f0b429',
            },
        },
    },
    noix: {
        light: {
            background: '#ffffff',
            card: '#ffffff',
            popover: '#ffffff',
            roles: {
                '--accent': '#e7f3f5',
                '--brand-alt': '#5a4fcf',
                '--brand-alt-light': '#a6a0f0',
                '--destructive': '#c22d1f',
                '--foreground': '#0f1c20',
                '--input': '#dde7e9',
                '--muted': '#f1f6f7',
                '--muted-foreground': '#5c6b6f',
                '--sidebar': '#f6fafb',
                '--sidebar-accent': '#e7f3f5',
                '--sidebar-foreground': '#0f1c20',
                '--success': '#047857',
                '--warning': '#b45309',
            },
        },
        dark: {
            background: '#0b1316',
            card: '#121d21',
            popover: '#121d21',
            roles: {
                '--accent': '#1f3137',
                '--brand-alt': '#5a4fcf',
                '--brand-alt-light': '#a6a0f0',
                '--destructive': '#f08679',
                '--foreground': '#e6eef0',
                '--input': '#2b444b',
                '--muted': '#1b2a2f',
                '--muted-foreground': '#9db0b5',
                '--sidebar': '#121d21',
                '--sidebar-accent': '#1b2a2f',
                '--sidebar-foreground': '#e6eef0',
                '--success': '#34d399',
                '--warning': '#f0b429',
            },
        },
    },
    klubkern: {
        light: {
            background: '#fafaf9',
            card: '#ffffff',
            popover: '#ffffff',
            roles: {
                '--accent': '#f1f5f9',
                '--brand-alt': '#7c3aed',
                '--brand-alt-light': '#c4b5fd',
                '--destructive': '#b91c1c',
                '--foreground': '#0f172a',
                '--info': '#1e40af',
                '--info-foreground': '#ffffff',
                '--info-on-wash': '#1e40af',
                '--input': '#cbd5e1',
                '--muted': '#f1f5f9',
                '--muted-foreground': '#475569',
                '--sidebar': '#ffffff',
                '--sidebar-accent': '#f1f5f9',
                '--sidebar-foreground': '#0f172a',
                '--success': '#15803d',
                '--warning': '#b45309',
            },
        },
        dark: {
            background: '#020617',
            card: '#0f172a',
            popover: '#0f172a',
            roles: {
                '--accent': '#1e293b',
                '--brand-alt': '#7c3aed',
                '--brand-alt-light': '#c4b5fd',
                '--destructive': '#f87171',
                '--foreground': '#f1f5f9',
                '--info': '#60a5fa',
                '--info-foreground': '#172554',
                '--info-on-wash': '#93c5fd',
                '--input': '#475569',
                '--muted': '#1e293b',
                '--muted-foreground': '#94a3b8',
                '--sidebar': '#0f172a',
                '--sidebar-accent': '#1e293b',
                '--sidebar-foreground': '#f1f5f9',
                '--success': '#86efac',
                '--warning': '#fbbf24',
            },
        },
    },
};

/**
 * The grounds of a shipped theme, in both modes, or `undefined` for a theme this package does
 * not ship. A theme of one's own passes its grounds to `accentRoles` itself.
 */
export function accentGrounds(
    theme: string,
): { light: AccentGrounds; dark: AccentGrounds } | undefined {
    if (!Object.hasOwn(GROUNDS, theme)) {
        return undefined;
    }
    // A copy, so that a caller who edits what it was given cannot change the next caller's.
    const { light, dark } = GROUNDS[theme]!;
    return { light: copy(light), dark: copy(dark) };
}

function copy(grounds: AccentGrounds): AccentGrounds {
    return { ...grounds, roles: { ...grounds.roles } };
}
