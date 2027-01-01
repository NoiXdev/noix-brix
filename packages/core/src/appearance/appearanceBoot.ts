import { asThemePreference, type ThemePreference } from './appearance';

/** What `appearanceBootScript` is told. */
export interface AppearanceBootOptions {
    /** The prefix of the appearance keys, as given to `initAppearance`. */
    prefix: string;
    /** The theme bound when nothing usable is stored; `'graphite'`, as `initAppearance`. */
    fallbackTheme?: string;
    /** The theme names the application imports a stylesheet for; see `initThemeName`. */
    knownThemes?: readonly string[];
    /** The colour mode applied when nothing usable is stored; `'light'`. */
    defaultMode?: ThemePreference;
    /** Where the keys are read from: `'localStorage'` (default) or `'cookie'`. */
    source?: 'localStorage' | 'cookie';
    /**
     * Also apply `<prefix>.contentWidth`, as `initAppearance` does with the same option. Off by
     * default, and off the script is the same string as without the option.
     */
    contentWidth?: boolean;
}

// The script body. ES5 on purpose and written out rather than produced from a function's
// `toString()`: it runs before any bundle, in whatever browser loaded the page, and its text has
// to be the same for the same options whatever toolchain built the application, so that a
// content security policy can allow it by hash. `o` is the embedded options object. Every step
// mirrors a rule of `appearance.ts`, named beside it; a change to one is a change to both. The
// body holds no `<` at all (a comparison is written the other way round), so with the options
// escaped the whole script has none, and nothing in it can end or open an element.
const BODY = [
    'var d=document.documentElement;',
    // readStored: a storage that throws reads as nothing.
    'function r(k){try{if(o.source==="cookie"){var n=encodeURIComponent(k)+"=",c=document.cookie?document.cookie.split("; "):[];',
    'for(var i=0;c.length>i;i++){if(c[i].indexOf(n)===0)return decodeURIComponent(c[i].slice(n.length));}return null;}',
    'return window.localStorage.getItem(k);}catch(e){return null;}}',
    // initThemeName / asThemeName: trimmed, blank or unknown falls back.
    'var t=r(o.prefix+".theme");t=typeof t==="string"?t.trim():"";',
    'if(t===""||(o.knownThemes.length>0&&o.knownThemes.indexOf(t)===-1))t=o.fallbackTheme;',
    'd.setAttribute("data-brix-theme",t);',
    // initTheme: missing or unknown applies the default mode; system is read once.
    'var m=r(o.prefix+".mode");if(m!=="light"&&m!=="dark"&&m!=="system")m=o.defaultMode;',
    'var k=m==="dark";if(m==="system"){try{k=window.matchMedia("(prefers-color-scheme: dark)").matches;}catch(e){k=false;}}',
    'if(k)d.classList.add("dark");else d.classList.remove("dark");',
    // initTableDensity / initPageDensity: normal writes no attribute (invariant 5). The table
    // axis has a fourth, roomier step, `comfortable`, which the page axis does not take.
    'function s(a,v,c){if(v==="compact"||v==="dense"||(c&&v==="comfortable"))d.setAttribute(a,v);else d.removeAttribute(a);}',
    's("data-brix-table-density",r(o.prefix+".tableDensity"),1);',
    's("data-brix-page-density",r(o.prefix+".pageDensity"),0);',
    // initControlSize: touch sets it, normal deletes it, anything else leaves the markup's own.
    'var z=r(o.prefix+".controlSize");if(z==="touch")d.setAttribute("data-brix-control-size",z);',
    'else if(z==="normal")d.removeAttribute("data-brix-control-size");',
].join('');

// initContentWidth: only boxed writes an attribute, as normal density writes none (invariant 5).
// Appended only when asked for, so the script without the option keeps its hash.
const CONTENT_WIDTH =
    'if(r(o.prefix+".contentWidth")==="boxed")d.setAttribute("data-brix-content-width","boxed");' +
    'else d.removeAttribute("data-brix-content-width");';

/**
 * The body of an inline `<script>` for the document's `<head>` that applies, before first paint,
 * what `initAppearance` would: the theme name (falling back as `initThemeName` does), the colour
 * mode (`system` read from `prefers-color-scheme` once), both densities (`normal` writes no
 * attribute) and the control size (as `initControlSize`: nothing usable stored leaves the
 * markup's own). It reads `<prefix>.theme`, `<prefix>.mode`, `<prefix>.tableDensity`,
 * `<prefix>.pageDensity` and `<prefix>.controlSize` (and, with `contentWidth: true`,
 * `<prefix>.contentWidth`, where only `boxed` writes an attribute) from `localStorage` or, with `source: 'cookie'`, from the cookies
 * `cookieStorage` writes, catches every storage error and never throws.
 *
 * Place it in `<head>` before the stylesheets, as `<script>{appearanceBootScript(options)}
 * </script>`: no module, no import, nothing else to load. Following later OS scheme changes is
 * `initAppearance`'s job once the bundle runs, so call that as well, with the same options.
 *
 * Every option value is embedded as JSON with `<`, U+2028 and U+2029 escaped, so no value can
 * close the script element or break the script in an older engine. The string is the same for the same options, so a content security policy can allow
 * it by hash (`'sha256-…'` of the exact text) instead of `'unsafe-inline'`. Building it touches
 * neither `window` nor `document`, so a server render can call it.
 */
export function appearanceBootScript(options: AppearanceBootOptions): string {
    const embedded = {
        prefix: String(options.prefix),
        fallbackTheme: String(options.fallbackTheme ?? 'graphite'),
        knownThemes: [...(options.knownThemes ?? [])].map(String),
        defaultMode: asThemePreference(options.defaultMode ?? 'light'),
        source: options.source === 'cookie' ? 'cookie' : 'localStorage',
    };
    // `<` cannot close the element; U+2028 and U+2029, which `JSON.stringify` leaves raw, end a
    // line inside a string literal in an engine older than ES2019, and this body is ES5.
    const json = JSON.stringify(embedded)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');

    const body = options.contentWidth === true ? BODY + CONTENT_WIDTH : BODY;

    return `(function(){try{var o=${json};${body}}catch(e){}})();`;
}
