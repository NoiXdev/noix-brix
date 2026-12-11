// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { accentRoles, applyAccent, clearAccent } from '../src/accent';
import { accentGrounds } from '../src/accentGrounds';

/**
 * `applyAccent` and `clearAccent` in a document. jsdom has `CSSStyleSheet` with `replaceSync` but
 * no `adoptedStyleSheets`, so the module takes its `<style>` path here, and jsdom's own cascade
 * resolves the custom properties that path writes. The constructed path is exercised against a
 * minimal stand-in for `adoptedStyleSheets`, installed on the root by the case that needs it.
 */

const ATTRIBUTE = 'data-brix-accent-runtime';
const kingfisher = readFileSync(
    resolve(import.meta.dirname, '../src/themes/kingfisher.css'),
    'utf8',
);

afterEach(() => {
    document.head.replaceChildren();
    document.body.replaceChildren();
    document.documentElement.removeAttribute('data-brix-theme');
    document.documentElement.className = '';
    delete (document as unknown as Record<string, unknown>).adoptedStyleSheets;
});

function themed(theme = 'kingfisher'): HTMLElement {
    document.documentElement.setAttribute('data-brix-theme', theme);
    const style = document.createElement('style');
    style.textContent = kingfisher;
    document.head.append(style);
    const element = document.createElement('section');
    document.body.append(element);
    return element;
}

function primaryOf(element: Element): string {
    return getComputedStyle(element).getPropertyValue('--primary').trim();
}

function derived(
    colour: string,
    mode: 'light' | 'dark',
    theme = 'kingfisher',
): Record<string, string> {
    return accentRoles(colour, { mode, ...accentGrounds(theme)![mode] }).roles;
}

/** A stand-in for `adoptedStyleSheets` on one root: a plain array property. */
function adoptable(root: Document | ShadowRoot): { sheets: () => CSSStyleSheet[] } {
    let sheets: CSSStyleSheet[] = [];
    Object.defineProperty(root, 'adoptedStyleSheets', {
        configurable: true,
        get: () => sheets,
        set: (next: CSSStyleSheet[]) => {
            sheets = [...next];
        },
    });
    return { sheets: () => sheets };
}

function sheetText(sheet: CSSStyleSheet): string {
    return [...sheet.cssRules].map((rule) => rule.cssText).join('\n');
}

describe('applyAccent with a <style> (no constructed stylesheets)', () => {
    it('sets the attribute, writes no style attribute, and the cascade draws the accent', () => {
        const element = themed();
        const reports = applyAccent(element, '#5b3fd1');
        expect(element.getAttribute(ATTRIBUTE)).toMatch(/^[a-z0-9]{8}-\d+$/);
        expect(element.hasAttribute('style')).toBe(false);
        expect(primaryOf(element)).toBe(derived('#5b3fd1', 'light')['--primary']);
        expect(reports!.light.mode).toBe('light');
        expect(reports!.dark.mode).toBe('dark');
        expect(reports!.light.roles.find((role) => role.token === '--primary')!.value).toBe(
            '#5b3fd1',
        );
    });

    it('wins on the element carrying the theme, the mode and a named accent set (focus 3)', () => {
        themed();
        document.documentElement.removeAttribute('data-brix-theme');
        const element = document.createElement('div');
        element.setAttribute('data-brix-theme', 'kingfisher');
        element.setAttribute('data-brix-accent', 'teal');
        element.className = 'dark';
        document.body.append(element);
        // The accent set's dark value is what the element draws before.
        expect(primaryOf(element)).toBe('#5eead4');
        applyAccent(element, '#e8732a');
        // jsdom orders declarations by source order and ignores specificity (probed: `.a.a.a`
        // loses to a later `.a`), so here the generated sheet wins by coming last, as it does
        // in a page. That it also wins by specificity alone, with the theme's sheet after it, is
        // proven by the cascade case in accent-css.test.ts.
        const id = element.getAttribute('data-brix-accent-runtime');
        expect(document.head.lastElementChild!.textContent).toContain(
            `[data-brix-accent-runtime='${id}']`.repeat(3) + '.dark',
        );
        const dark = derived('#e8732a', 'dark');
        expect(primaryOf(element)).toBe(dark['--primary']);
        expect(getComputedStyle(element).getPropertyValue('--primary-on-wash').trim()).toBe(
            dark['--primary-on-wash'],
        );
        // The other dark prelude: the mode class on an ancestor.
        element.className = '';
        document.documentElement.className = 'dark';
        expect(primaryOf(element)).toBe(dark['--primary']);
        expect(getComputedStyle(element).getPropertyValue('--ring').trim()).toBe(dark['--ring']);
        // And light.
        document.documentElement.className = '';
        expect(primaryOf(element)).toBe(derived('#e8732a', 'light')['--primary']);
    });

    it('keeps two accents apart, replaces one, and leaves nothing behind (focus 4)', () => {
        const first = themed();
        const second = document.createElement('section');
        document.body.append(second);
        const before = document.querySelectorAll('style').length;
        applyAccent(first, '#5b3fd1');
        applyAccent(second, '#e8732a');
        expect(document.querySelectorAll('style')).toHaveLength(before + 2);
        expect(first.getAttribute(ATTRIBUTE)).not.toBe(second.getAttribute(ATTRIBUTE));
        expect(primaryOf(first)).toBe('#5b3fd1');
        expect(primaryOf(second)).toBe('#e8732a');

        const id = first.getAttribute(ATTRIBUTE);
        applyAccent(first, '#0f766e');
        expect(first.getAttribute(ATTRIBUTE)).toBe(id);
        expect(document.querySelectorAll('style')).toHaveLength(before + 2);
        expect(primaryOf(first)).toBe('#0f766e');
        expect(primaryOf(second)).toBe('#e8732a');

        clearAccent(first);
        expect(first.hasAttribute(ATTRIBUTE)).toBe(false);
        expect(document.querySelectorAll('style')).toHaveLength(before + 1);
        // jsdom does not inherit custom properties, so with the rule gone the element itself
        // declares no --primary: the accent is no longer drawn there.
        expect(primaryOf(first)).toBe('');
        expect(primaryOf(second)).toBe('#e8732a');
        clearAccent(second);
        expect(document.querySelectorAll('style')).toHaveLength(before);
        expect(second.hasAttribute(ATTRIBUTE)).toBe(false);
    });

    it('reuses the counter for an element applied again after a clear', () => {
        const element = themed();
        applyAccent(element, '#5b3fd1');
        const id = element.getAttribute(ATTRIBUTE);
        clearAccent(element);
        applyAccent(element, '#e8732a');
        expect(element.getAttribute(ATTRIBUTE)).toBe(id);
    });

    it('throws for a theme it does not know, names it, and writes nothing (focus 5)', () => {
        const element = themed('a-theme-of-ones-own');
        const styles = document.querySelectorAll('style').length;
        expect(() => applyAccent(element, '#5b3fd1')).toThrow(/a-theme-of-ones-own/);
        expect(element.hasAttribute(ATTRIBUTE)).toBe(false);
        expect(document.querySelectorAll('style')).toHaveLength(styles);
    });

    it('throws when no theme is set and no grounds are given', () => {
        const element = document.createElement('div');
        document.body.append(element);
        expect(() => applyAccent(element, '#5b3fd1')).toThrow(/data-brix-theme/);
        expect(element.hasAttribute(ATTRIBUTE)).toBe(false);
        expect(document.querySelectorAll('style')).toHaveLength(0);
    });

    it('takes the grounds it is given under a theme of its own', () => {
        const element = themed('a-theme-of-ones-own');
        const reports = applyAccent(element, '#5b3fd1', { grounds: accentGrounds('graphite')! });
        expect(reports).toBeDefined();
        expect(element.hasAttribute(ATTRIBUTE)).toBe(true);
    });

    it('puts the sheet in a shadow root, not in the document', () => {
        document.documentElement.setAttribute('data-brix-theme', 'noix');
        const host = document.createElement('div');
        document.body.append(host);
        const shadow = host.attachShadow({ mode: 'open' });
        const element = document.createElement('div');
        shadow.append(element);
        const reports = applyAccent(element, '#5b3fd1');
        // The theme is read through the host, across the shadow boundary.
        expect(reports!.light.roles.find((role) => role.token === '--primary')!.value).toBe(
            '#5b3fd1',
        );
        expect(shadow.querySelectorAll('style')).toHaveLength(1);
        expect(document.head.querySelectorAll('style')).toHaveLength(0);
        expect(document.querySelectorAll('style')).toHaveLength(0);
        clearAccent(element);
        expect(shadow.querySelectorAll('style')).toHaveLength(0);
    });

    it('is silent on an element that carries no accent', () => {
        const element = document.createElement('div');
        expect(() => clearAccent(element)).not.toThrow();
    });
});

describe('applyAccent with constructed stylesheets (a stand-in root)', () => {
    it('adopts one sheet per element on the document, replaces it, and removes it', () => {
        const element = themed();
        const second = document.createElement('section');
        document.body.append(second);
        const root = adoptable(document);
        const styles = document.querySelectorAll('style').length;

        applyAccent(element, '#5b3fd1');
        expect(root.sheets()).toHaveLength(1);
        expect(document.querySelectorAll('style')).toHaveLength(styles);
        const id = element.getAttribute(ATTRIBUTE)!;
        const text = sheetText(root.sheets()[0]!);
        expect(text).toContain(`[${ATTRIBUTE}="${id}"]`);
        expect(text).toContain('#5b3fd1');

        applyAccent(element, '#e8732a');
        expect(root.sheets()).toHaveLength(1);
        expect(sheetText(root.sheets()[0]!)).toContain('#e8732a');
        expect(sheetText(root.sheets()[0]!)).not.toContain('#5b3fd1');

        applyAccent(second, '#0d4f4f');
        expect(root.sheets()).toHaveLength(2);

        clearAccent(element);
        expect(root.sheets()).toHaveLength(1);
        expect(sheetText(root.sheets()[0]!)).toContain('#0d4f4f');
        clearAccent(second);
        expect(root.sheets()).toHaveLength(0);
    });

    it('keeps sheets a page adopted itself', () => {
        const element = themed();
        const root = adoptable(document);
        const own = new CSSStyleSheet();
        document.adoptedStyleSheets = [own];
        applyAccent(element, '#5b3fd1');
        expect(root.sheets()).toHaveLength(2);
        expect(root.sheets()[0]).toBe(own);
        clearAccent(element);
        expect(root.sheets()).toEqual([own]);
    });

    it('adopts on a shadow root, not on the document', () => {
        document.documentElement.setAttribute('data-brix-theme', 'graphite');
        const host = document.createElement('div');
        document.body.append(host);
        const shadow = host.attachShadow({ mode: 'open' });
        const element = document.createElement('div');
        shadow.append(element);
        const documentRoot = adoptable(document);
        const shadowRoot = adoptable(shadow);
        applyAccent(element, '#5b3fd1');
        expect(shadowRoot.sheets()).toHaveLength(1);
        expect(documentRoot.sheets()).toHaveLength(0);
        expect(shadow.querySelectorAll('style')).toHaveLength(0);
        clearAccent(element);
        expect(shadowRoot.sheets()).toHaveLength(0);
    });
});

describe('applyAccent across module copies and documents', () => {
    it('keeps two copies of the module apart on one document', async () => {
        const first = themed();
        const second = document.createElement('section');
        document.body.append(second);
        vi.resetModules();
        const copyA = await import('../src/accent');
        vi.resetModules();
        const copyB = await import('../src/accent');
        expect(copyA.applyAccent).not.toBe(copyB.applyAccent);
        copyA.applyAccent(first, '#5b3fd1');
        copyB.applyAccent(second, '#e8732a');
        const a = first.getAttribute(ATTRIBUTE)!;
        const b = second.getAttribute(ATTRIBUTE)!;
        // Both copies count from 1; the random part is what keeps the values apart.
        expect(a.split('-')[1]).toBe('1');
        expect(b.split('-')[1]).toBe('1');
        expect(a).not.toBe(b);
        expect(primaryOf(first)).toBe('#5b3fd1');
        expect(primaryOf(second)).toBe('#e8732a');
        copyA.clearAccent(first);
        copyB.clearAccent(second);
    });

    it('writes into the element own document, not the global one', () => {
        const other = document.implementation.createHTMLDocument('another');
        other.documentElement.setAttribute('data-brix-theme', 'noix');
        const element = other.createElement('div');
        other.body.append(element);
        const reports = applyAccent(element, '#5b3fd1');
        expect(reports).toBeDefined();
        expect(other.head.querySelectorAll('style')).toHaveLength(1);
        expect(document.querySelectorAll('style')).toHaveLength(0);
        expect(other.head.querySelector('style')!.textContent).toContain(
            element.getAttribute(ATTRIBUTE)!,
        );
        clearAccent(element);
        expect(other.head.querySelectorAll('style')).toHaveLength(0);
        expect(element.hasAttribute(ATTRIBUTE)).toBe(false);
    });
});
