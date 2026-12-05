import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { readRoleColor, SERIES_ROLES } from './chartColor';

// The roles are declared on the document element, which is where a stylesheet declares them
// and so the one place `getComputedStyle` reads them from. jsdom answers with the declared
// text unchanged, which is also what a browser does for a custom property.
const declared: string[] = [];
function declare(name: string, value: string, on: HTMLElement = document.documentElement): void {
    on.style.setProperty(name, value);
    if (on === document.documentElement) declared.push(name);
}
afterEach(() => {
    for (const name of declared.splice(0)) document.documentElement.style.removeProperty(name);
});

describe('readRoleColor', () => {
    it('answers a hex for an oklch role, which chart.js could not parse', () => {
        declare('--role', 'oklch(1 0 0)');
        declare('--ground', '#336699');

        // White is the one oklch value whose hex can be stated without running the maths.
        expect(readRoleColor('--role', '--ground')).toBe('#ffffff');
    });

    it('trims the whitespace a declaration carries', () => {
        declare('--role', '  #336699 ');
        declare('--ground', '#ffffff');

        expect(readRoleColor('--role', '--ground')).toBe('#336699');
    });

    it('composites a translucent role over the ground it names, not over white', () => {
        declare('--role', 'rgb(0 0 0 / 0.2)');
        declare('--white', '#ffffff');
        declare('--red', '#ff0000');

        // 20% black over white keeps 80% of 255; over pure red it keeps 80% of the red channel
        // and nothing else. Two different grounds, two different answers.
        expect(readRoleColor('--role', '--white')).toBe('#cccccc');
        expect(readRoleColor('--role', '--red')).toBe('#cc0000');
    });

    it('reads from the root it is given rather than the document', () => {
        const scope = document.createElement('div');
        document.body.append(scope);
        scope.style.setProperty('--role', '#112233');
        scope.style.setProperty('--ground', '#ffffff');
        declare('--role', '#999999');
        declare('--ground', '#ffffff');

        expect(readRoleColor('--role', '--ground', scope)).toBe('#112233');
        scope.remove();
    });

    it('refuses a role no theme declares, naming it', () => {
        declare('--ground', '#ffffff');

        expect(() => readRoleColor('--series-9', '--ground')).toThrow(/--series-9/);
    });

    it('refuses a ground no theme declares, naming it', () => {
        declare('--role', '#336699');

        expect(() => readRoleColor('--role', '--card')).toThrow(/--card/);
    });

    // `SERIES_ROLES` is a hand-written copy of the contract's series roles, which live in another
    // package. The contract is read from disk because the tokens package does not export it. The
    // check runs both ways: a role the contract declares that the list omits (a sixth would
    // otherwise be silently unused), and a name in the list that no theme is held to declare.
    describe('against the token contract', () => {
        const contract = JSON.parse(
            readFileSync(
                resolve(
                    dirname(fileURLToPath(import.meta.url)),
                    '../../../../tokens/src/contract.json',
                ),
                'utf8',
            ),
        ) as { roles: { token: string }[]; series: { tokens: string[] } };
        const declared = [
            ...contract.roles
                .map((role) => role.token)
                .filter((token) => /^--series-\d+$/.test(token)),
        ];

        it('finds the series roles it is meant to compare', () => {
            expect(declared.length).toBeGreaterThan(0);
            expect(contract.series.tokens.length).toBeGreaterThan(0);
        });

        it('lists no role the contract does not declare', () => {
            expect(SERIES_ROLES.filter((role) => !declared.includes(role))).toEqual([]);
            expect(SERIES_ROLES.filter((role) => !contract.series.tokens.includes(role))).toEqual(
                [],
            );
        });

        it('omits no role the contract declares, and keeps its order', () => {
            expect(declared.filter((role) => !SERIES_ROLES.includes(role as never))).toEqual([]);
            expect([...SERIES_ROLES]).toEqual(contract.series.tokens);
        });
    });

    it('names the five series roles, in order', () => {
        expect(SERIES_ROLES).toEqual([
            '--series-1',
            '--series-2',
            '--series-3',
            '--series-4',
            '--series-5',
        ]);
    });
});
