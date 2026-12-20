import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import contract from '../src/contract.json';
import { normalise, rawDeclarations } from '../src/css';
import registry from '../src/themes/registry.json';
import pkg from '../package.json';

/**
 * `host.css` maps four properties a host page sets on a widget's element to the theme's roles
 * (ADR 0044). This suite holds the map to its shape: every role it declares again is copied from
 * the theme first, under the same name the map falls back to; the four public properties are the
 * whole surface; every mapped role is a role of the contract; and no shipped theme writes another
 * role as a `var()` of a mapped one, which would keep that role at the theme's value under an
 * override (invariant 2).
 */

const srcDir = resolve(__dirname, '../src');
const css = readFileSync(resolve(srcDir, 'host.css'), 'utf8');

/** The public property each mapped role takes, as the file's header table gives it. */
const MAP: Record<string, string> = {
    '--radius': '--brix-radius',
    '--font-sans': '--brix-font',
    '--font-heading': '--brix-font',
    '--background': '--brix-surface',
    '--card': '--brix-surface',
    '--popover': '--brix-surface',
    '--foreground': '--brix-text',
    '--card-foreground': '--brix-text',
    '--popover-foreground': '--brix-text',
};

const copyOf = (role: string) => `--brix-theme-${role.slice(2)}`;

describe('host.css', () => {
    it('is exported, beside shadow.css', () => {
        expect(pkg.exports['./host.css']).toBe('./src/host.css');
    });

    it('copies every mapped role on the theme element, and nothing else', () => {
        const copies = rawDeclarations(css, '[data-brix-theme]');
        expect(copies).toEqual(
            Object.fromEntries(Object.keys(MAP).map((role) => [copyOf(role), `var(${role})`])),
        );
    });

    it('declares every mapped role again as the public property, else the copy', () => {
        const roles = rawDeclarations(css, '[data-brix-host]:not([data-brix-theme])');
        expect(roles).toEqual(
            Object.fromEntries(
                Object.entries(MAP).map(([role, property]) => [
                    role,
                    `var(${property}, var(${copyOf(role)}))`,
                ]),
            ),
        );
    });

    it('names four public properties, and the accent is not one of them', () => {
        expect(new Set(Object.values(MAP))).toEqual(
            new Set(['--brix-radius', '--brix-font', '--brix-surface', '--brix-text']),
        );
        expect(normalise(css.replace(/\/\*[\s\S]*?\*\//g, ''))).not.toContain('--brix-accent');
    });

    it('maps roles of the contract only', () => {
        const roles = new Set(contract.roles.map((role) => role.token));
        for (const role of Object.keys(MAP)) expect(roles.has(role), role).toBe(true);
    });

    it('sets nothing on :host and names no element', () => {
        const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
        expect(rules).not.toContain(':host');
        const selectors = [...rules.matchAll(/([^{}]+)\{/g)].map((match) => match[1]!.trim());
        expect(selectors).toEqual(['[data-brix-theme]', '[data-brix-host]:not([data-brix-theme])']);
    });

    it.each(Object.entries(registry))(
        'leaves no role of %s pointing at a mapped role it does not map too',
        (_name, path) => {
            const theme = readFileSync(resolve(srcDir, path), 'utf8').replace(
                /\/\*[\s\S]*?\*\//g,
                '',
            );
            const stranded: string[] = [];
            for (const match of theme.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)) {
                const [, name, value] = match as unknown as [string, string, string];
                if (name in MAP) continue;
                for (const role of Object.keys(MAP)) {
                    if (new RegExp(`var\\(\\s*${role}\\s*[,)]`).test(value)) {
                        stranded.push(`${name}: ${value.trim()}`);
                    }
                }
            }
            expect(stranded).toEqual([]);
        },
    );
});
