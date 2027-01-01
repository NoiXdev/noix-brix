import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appearanceBootScript, type AppearanceBootOptions } from './appearanceBoot';

const root = () => document.documentElement;

/** Runs the returned script the way an inline `<script>` would: as a plain function body. */
function boot(options: AppearanceBootOptions): void {
    new Function(appearanceBootScript(options))();
}

function clearCookies() {
    for (const pair of document.cookie.split('; ')) {
        const name = pair.split('=')[0];
        if (name) document.cookie = `${name}=; Path=/; Max-Age=0`;
    }
}

function resetDocument() {
    root().removeAttribute('data-brix-theme');
    root().removeAttribute('data-brix-table-density');
    root().removeAttribute('data-brix-page-density');
    root().removeAttribute('data-brix-control-size');
    root().removeAttribute('data-brix-content-width');
    root().classList.remove('dark');
    localStorage.clear();
    clearCookies();
}

describe('appearanceBootScript', () => {
    beforeEach(resetDocument);
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        resetDocument();
    });

    it('applies a stored theme, mode and densities', () => {
        localStorage.setItem('k.theme', 'kingfisher');
        localStorage.setItem('k.mode', 'dark');
        localStorage.setItem('k.tableDensity', 'dense');
        localStorage.setItem('k.pageDensity', 'compact');

        boot({ prefix: 'k' });

        expect(root().dataset.brixTheme).toBe('kingfisher');
        expect(root().classList.contains('dark')).toBe(true);
        expect(root().getAttribute('data-brix-table-density')).toBe('dense');
        expect(root().getAttribute('data-brix-page-density')).toBe('compact');
    });

    it('applies the fallback theme and light with nothing stored', () => {
        boot({ prefix: 'k' });

        expect(root().dataset.brixTheme).toBe('graphite');
        expect(root().classList.contains('dark')).toBe(false);
    });

    // Invariant 5: every density rule is keyed on compact or dense.
    it('writes no density attribute for normal', () => {
        root().setAttribute('data-brix-table-density', 'dense');
        localStorage.setItem('k.tableDensity', 'normal');
        localStorage.setItem('k.pageDensity', 'normal');

        boot({ prefix: 'k' });

        expect(root().hasAttribute('data-brix-table-density')).toBe(false);
        expect(root().hasAttribute('data-brix-page-density')).toBe(false);
    });

    // The table axis has a fourth, roomier step; the page axis does not.
    it('writes a stored comfortable on the table axis only', () => {
        localStorage.setItem('k.tableDensity', 'comfortable');
        localStorage.setItem('k.pageDensity', 'comfortable');

        boot({ prefix: 'k' });

        expect(root().getAttribute('data-brix-table-density')).toBe('comfortable');
        expect(root().hasAttribute('data-brix-page-density')).toBe(false);
    });

    it('writes no table density for a stored value that is none of the four', () => {
        root().setAttribute('data-brix-table-density', 'dense');
        localStorage.setItem('k.tableDensity', 'roomy');

        boot({ prefix: 'k' });

        expect(root().hasAttribute('data-brix-table-density')).toBe(false);
    });

    it('applies a stored touch size', () => {
        localStorage.setItem('k.controlSize', 'touch');
        boot({ prefix: 'k' });
        expect(root().getAttribute('data-brix-control-size')).toBe('touch');
    });

    // Invariant 5 again: the touch rules are keyed on the value, and normal writes nothing.
    it('deletes the control size for a stored normal', () => {
        root().setAttribute('data-brix-control-size', 'touch');
        localStorage.setItem('k.controlSize', 'normal');
        boot({ prefix: 'k' });
        expect(root().hasAttribute('data-brix-control-size')).toBe(false);
    });

    // As `initControlSize`: a size written into the markup survives an empty or unknown store.
    it('leaves a control size in the markup alone with nothing usable stored', () => {
        root().setAttribute('data-brix-control-size', 'touch');
        boot({ prefix: 'k' });
        expect(root().getAttribute('data-brix-control-size')).toBe('touch');
        localStorage.setItem('k.controlSize', 'huge');
        boot({ prefix: 'k' });
        expect(root().getAttribute('data-brix-control-size')).toBe('touch');
    });

    it('reads the control size from the cookie source', () => {
        document.cookie = 'k.controlSize=touch; Path=/';
        boot({ prefix: 'k', source: 'cookie' });
        expect(root().getAttribute('data-brix-control-size')).toBe('touch');
    });

    it('falls back to a known theme', () => {
        localStorage.setItem('k.theme', 'harbor');

        boot({ prefix: 'k', knownThemes: ['noix'], fallbackTheme: 'noix' });

        expect(root().dataset.brixTheme).toBe('noix');
    });

    it('keeps a stored theme that is known, trimmed', () => {
        localStorage.setItem('k.theme', ' noix ');

        boot({ prefix: 'k', knownThemes: ['noix', 'graphite'] });

        expect(root().dataset.brixTheme).toBe('noix');
    });

    it('applies the default mode', () => {
        boot({ prefix: 'k', defaultMode: 'dark' });
        expect(root().classList.contains('dark')).toBe(true);
    });

    it('applies the default mode over an unknown stored one', () => {
        localStorage.setItem('k.mode', 'dusk');
        boot({ prefix: 'k', defaultMode: 'dark' });
        expect(root().classList.contains('dark')).toBe(true);
    });

    it('keeps a stored mode over the default', () => {
        localStorage.setItem('k.mode', 'light');
        root().classList.add('dark');
        boot({ prefix: 'k', defaultMode: 'dark' });
        expect(root().classList.contains('dark')).toBe(false);
    });

    it('follows the system scheme once for system', () => {
        const addEventListener = vi.fn();
        const matchMedia = vi.fn(() => ({ matches: true, addEventListener }));
        vi.stubGlobal('matchMedia', matchMedia);
        localStorage.setItem('k.mode', 'system');

        boot({ prefix: 'k' });

        expect(matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
        expect(root().classList.contains('dark')).toBe(true);
        expect(addEventListener).not.toHaveBeenCalled();
    });

    it('reads light for system without matchMedia', () => {
        localStorage.setItem('k.mode', 'system');
        boot({ prefix: 'k' });
        expect(root().classList.contains('dark')).toBe(false);
    });

    it('reads the cookie source', () => {
        document.cookie = 'k.theme=noix; Path=/';
        document.cookie = 'k.mode=dark; Path=/';
        document.cookie = 'k.tableDensity=compact; Path=/';
        localStorage.setItem('k.theme', 'kingfisher');

        boot({ prefix: 'k', source: 'cookie' });

        expect(root().dataset.brixTheme).toBe('noix');
        expect(root().classList.contains('dark')).toBe(true);
        expect(root().getAttribute('data-brix-table-density')).toBe('compact');
    });

    it('decodes an encoded cookie name and value', () => {
        document.cookie = `${encodeURIComponent('my app.theme')}=${encodeURIComponent('a b')}; Path=/`;
        boot({ prefix: 'my app', source: 'cookie' });
        expect(root().dataset.brixTheme).toBe('a b');
    });

    it('escapes what it embeds', () => {
        const script = appearanceBootScript({
            prefix: '</script><b>',
            fallbackTheme: '<!--',
            knownThemes: ['</SCRIPT>'],
        });

        expect(script).not.toContain('</script>');
        expect(script.toLowerCase()).not.toContain('</script');
        expect(script).not.toContain('<b>');
        expect(script).not.toContain('<!--');
        expect(script).not.toContain('<');
        // Escaped, not dropped: the prefix still reaches the keys it reads.
        localStorage.setItem('</script><b>.mode', 'dark');
        boot({ prefix: '</script><b>' });
        expect(root().classList.contains('dark')).toBe(true);
    });

    // Fails if: U+2028 or U+2029 reach the script raw. They end a line inside a string literal
    // in an engine older than ES2019, which is a syntax error for the whole script.
    it('escapes the two line separators', () => {
        const script = appearanceBootScript({ prefix: 'a\u2028b', fallbackTheme: 'c\u2029d' });
        expect(script).not.toMatch(/[\u2028\u2029]/);
        expect(script).toContain('a\\u2028b');
        boot({ prefix: 'a\u2028b', fallbackTheme: 'c\u2029d' });
        expect(root().dataset.brixTheme).toBe('c\u2029d');
    });

    it('takes the fallback theme as a string', () => {
        const script = appearanceBootScript({
            prefix: 'k',
            fallbackTheme: 7 as unknown as string,
        });
        expect(script).toContain('"fallbackTheme":"7"');
    });

    it('survives a throwing storage', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('storage disabled');
        });

        expect(() =>
            boot({ prefix: 'k', fallbackTheme: 'noix', defaultMode: 'dark' }),
        ).not.toThrow();
        expect(root().dataset.brixTheme).toBe('noix');
        expect(root().classList.contains('dark')).toBe(true);
    });

    it('survives a throwing cookie jar', () => {
        vi.spyOn(Document.prototype, 'cookie', 'get').mockImplementation(() => {
            throw new Error('cookies blocked');
        });

        expect(() => boot({ prefix: 'k', source: 'cookie' })).not.toThrow();
        expect(root().dataset.brixTheme).toBe('graphite');
    });

    it('never throws, even without a document root to write to', () => {
        vi.spyOn(document.documentElement, 'setAttribute').mockImplementation(() => {
            throw new Error('no');
        });
        expect(() => boot({ prefix: 'k' })).not.toThrow();
    });

    it('is the same string for the same options', () => {
        const options = { prefix: 'k', knownThemes: ['noix'], defaultMode: 'dark' } as const;
        expect(appearanceBootScript(options)).toBe(appearanceBootScript({ ...options }));
        expect(appearanceBootScript({ prefix: 'k' })).toBe(
            appearanceBootScript({
                prefix: 'k',
                fallbackTheme: 'graphite',
                knownThemes: [],
                defaultMode: 'light',
                source: 'localStorage',
            }),
        );
    });

    // The hashes of the script without the content-width option (the control size included): a
    // content security policy that allows it by hash keeps allowing it without the new option.
    it('leaves the boot script unchanged without the option', () => {
        const hash = (options: AppearanceBootOptions) =>
            createHash('sha256').update(appearanceBootScript(options)).digest('base64');
        expect(hash({ prefix: 'k' })).toBe('2l58G1mXud4bAuA2UbEqhYQJIOrFRIk2BzCS+Xixxm4=');
        expect(hash({ prefix: 'k', source: 'cookie' })).toBe(
            'Fj2PTJtJtjL2vNmb51I/VdN6OoajbTGk53M2+a809/U=',
        );
        expect(appearanceBootScript({ prefix: 'k', contentWidth: false })).toBe(
            appearanceBootScript({ prefix: 'k' }),
        );
        localStorage.setItem('k.contentWidth', 'boxed');
        boot({ prefix: 'k' });
        expect(root().hasAttribute('data-brix-content-width')).toBe(false);
    });

    it('applies a stored content width when asked, and writes nothing for full', () => {
        localStorage.setItem('k.contentWidth', 'boxed');
        boot({ prefix: 'k', contentWidth: true });
        expect(root().getAttribute('data-brix-content-width')).toBe('boxed');

        localStorage.setItem('k.contentWidth', 'full');
        boot({ prefix: 'k', contentWidth: true });
        expect(root().hasAttribute('data-brix-content-width')).toBe(false);
    });

    it('is a self-contained script, with no module syntax', () => {
        const script = appearanceBootScript({ prefix: 'k' });
        expect(script).not.toMatch(/\bimport\b|\bexport\b/);
    });
});
