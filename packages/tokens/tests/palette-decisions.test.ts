import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rawDeclarations } from '../src/css';
import contract from '../src/contract.json';

/**
 * The palette decisions the owner approved on 2026-12-25 (`docs/design/palette-decisions.html`),
 * pinned: the token values each one chose, and the contract entries it promoted from the register
 * to enforced. The figures themselves are the contrast gate's (`tests/contrast.test.ts`); what
 * this file holds is that the decision is still the one that was taken, so a later edit that moves
 * a value back or demotes an entry fails here by name rather than as one more reading.
 */
const themes = resolve(import.meta.dirname, '../src/themes');
const sheet = (name: string) => readFileSync(resolve(themes, `${name}.css`), 'utf8');
const light = (name: string) => rawDeclarations(sheet(name), `[data-brix-theme='${name}']`);
const root: unknown = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../../package.json'), 'utf8'),
);

interface Entry {
    ink?: string;
    text?: string;
    on?: string;
    over?: string;
    against?: string;
    alpha?: number;
    mix?: number;
    enforced?: boolean;
    why?: string;
    recorded?: [number, number];
}
const indicators = (contract as unknown as { indicators: Entry[] }).indicators;

function indicator(ink: string, against: string, alpha?: number, over?: string): Entry {
    const found = indicators.filter(
        (entry) =>
            entry.ink === ink &&
            entry.against === against &&
            entry.alpha === alpha &&
            entry.over === over,
    );
    expect(found, `${ink} against ${against}`).toHaveLength(1);
    return found[0]!;
}

function expectEnforced(entry: Entry, name: string): void {
    expect(entry.enforced, name).toBeUndefined();
    expect(entry.why, name).toBeUndefined();
    expect(entry.recorded, name).toBeUndefined();
}

describe('decision 1, the ring bundle', () => {
    it('binds noix light --ring to the cyan between the two rungs', () => {
        expect(light('noix')['--ring']).toBe('#008a9e');
    });

    it('enforces the nine ring entries it closed', () => {
        const nine: [string, string, number?, string?][] = [
            ['--ring', '--sidebar-accent'],
            ['--ring', '--accent'],
            ['--success', '--ring', 0.1, '--card'],
            ['--warning', '--ring', 0.1, '--card'],
            ['--destructive', '--ring', 0.1, '--card'],
            ['--info', '--ring', 0.1, '--card'],
            ['--primary', '--ring', 0.1, '--sidebar'],
            ['--primary', '--ring', 0.1, '--background'],
            ['--primary', '--ring', 0.1, '--card'],
        ];
        for (const [ink, against, alpha, over] of nine) {
            expectEnforced(indicator(ink, against, alpha, over), `${ink} against ${against}`);
        }
    });
});

describe('decision 2, the four kingfisher pairings', () => {
    const dark = () => rawDeclarations(sheet('kingfisher'), ".dark [data-brix-theme='kingfisher']");

    it('darkens the orange rung in both modes, the light secondary ink and the dark field ink', () => {
        expect(light('kingfisher')['--brand-alt-dark']).toBe('#a84f18');
        expect(dark()['--brand-alt-dark']).toBe('#a84f18');
        expect(light('kingfisher')['--muted-foreground']).toBe('oklch(0.52 0 0)');
        expect(dark()['--brand-ink']).toBe('#a3b3b3');
    });

    it('retires the dormant table-head ink from every accent set', () => {
        expect(sheet('kingfisher')).not.toContain('--accent-head-ink');
    });

    it("enforces the sidebar chip's secondary ink, which clears its floor now", () => {
        const pairs = (contract as unknown as { pairs: Entry[] }).pairs.filter(
            (pair) =>
                pair.text === '--muted-foreground' &&
                pair.on === '--muted' &&
                pair.mix === 0.4 &&
                pair.over === '--sidebar',
        );
        expect(pairs).toHaveLength(1);
        expectEnforced(pairs[0]!, 'the sidebar chip');
    });
});

describe('decision 3, the accent sets', () => {
    it("deepens amber light's primary, ring and bar, and keeps its ink", () => {
        const amber = rawDeclarations(
            sheet('kingfisher'),
            "[data-brix-theme='kingfisher'] [data-brix-accent='amber']",
        );
        expect(amber['--primary']).toBe('#a34c17');
        expect(amber['--ring']).toBe('#a34c17');
        expect(amber['--accent-base']).toBe('#d4621f');
        expect(amber['--primary-on-wash']).toBe('#8f4214');
    });

    it("walks the sets in the repository's gate, and not in the exported check", () => {
        const scripts = (root as { scripts: Record<string, string> }).scripts;
        expect(scripts['theme:check']).toContain('tests/accent-sets.test.ts');
    });
});

describe('decision 4, the danger wash ink', () => {
    const dark = (name: string) =>
        rawDeclarations(sheet(name), `.dark [data-brix-theme='${name}']`);

    it('gives the danger ink its own value where it fell short', () => {
        expect(light('kingfisher')['--destructive-on-wash']).toBe('#c00012');
        expect(dark('graphite')['--destructive-on-wash']).toBe('#f58b7f');
        expect(light('noix')['--destructive-on-wash']).toBe('#ad2619');
        expect(dark('kingfisher')['--destructive-on-wash']).toBe('var(--destructive)');
        expect(light('graphite')['--destructive-on-wash']).toBe('var(--destructive)');
        expect(dark('noix')['--destructive-on-wash']).toBe('var(--destructive)');
    });

    it("enforces the danger badge on a chosen row's --muted", () => {
        const pairs = (contract as unknown as { pairs: Entry[] }).pairs.filter(
            (pair) =>
                pair.text === '--destructive-on-wash' &&
                pair.on === '--destructive' &&
                pair.over === '--muted',
        );
        expect(pairs).toHaveLength(1);
        expectEnforced(pairs[0]!, 'the chosen row');
    });
});

describe('decision 5, the selection band', () => {
    const selection = (contract as unknown as { pairs: (Entry & { min: number })[] }).pairs.filter(
        (pair) =>
            pair.on === '--code-selection' && pair.over === '--code-surface' && pair.mix === 1,
    );

    it('records the eight syntax inks on the band and enforces the code ink', () => {
        const syntax = selection.filter((pair) => pair.text?.startsWith('--syntax-'));
        expect(syntax.map((pair) => pair.text).sort()).toEqual(
            [
                '--syntax-attribute',
                '--syntax-comment',
                '--syntax-invalid',
                '--syntax-keyword',
                '--syntax-meta',
                '--syntax-number',
                '--syntax-string',
                '--syntax-tag',
            ].sort(),
        );
        for (const pair of syntax) {
            expect(pair.enforced, pair.text).toBe(false);
            expect(pair.recorded, pair.text).toBeDefined();
        }
        const code = selection.filter((pair) => pair.text === '--code-foreground');
        expect(code).toHaveLength(1);
        expectEnforced(code[0]!, 'the code ink on the band');
    });
});

describe('decisions 6 and 7, the resting edges and the swatch ring', () => {
    it('reads the --input edge in light as well, still recorded', () => {
        for (const against of ['--background', '--card']) {
            const entry = indicator('--input', against);
            expect(entry.enforced, against).toBe(false);
            expect((entry as Entry & { modes?: unknown }).modes, against).toBeUndefined();
            expect(entry.recorded?.[0], against).toBe(1.26);
        }
    });

    it('says in each recorded edge that the owner accepted it', () => {
        expect(indicator('--input', '--background').why).toContain('2026-12-25');
        expect(indicator('--foreground', '--primary', 0.25, '--muted').why).toContain('decision 7');
    });
});
