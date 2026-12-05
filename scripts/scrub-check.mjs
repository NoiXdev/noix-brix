import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Words that must never appear in this repository, in file contents or in
// file and directory names. A hit is fixed in the source; the list is never
// weakened to make a check pass.
//
// The list has two tiers, and the difference is deliberate: do not "simplify"
// it into one.
//
// Tier 1 matches as a plain case-insensitive substring. None of these nine
// appears inside an innocent English or technical word, and substring is the
// only rule that also catches identifier shapes, where \b fails because `_`,
// digits and camelCase humps count as word characters: VumLogo, vum_logo,
// vum2, myvum, recruiterName, RECRUITER_ID, bewerbungsformular, kandidatin.
const SUBSTRING_WORDS = [
    'vum',
    'v-unite',
    'vunite',
    'bewerbung',
    'vermittlung',
    'einreise',
    'kandidat',
    'recruiter',
    'immigration',
];

// Tier 2 are ordinary words in layout and general code ("replacement",
// "displacement"), so a bare substring would drown real work in noise. A hit
// is rejected only when it sits inside a lowercase word: the character before
// it is a lowercase ASCII letter AND the hit itself starts lowercase. A camel
// hump is therefore still a boundary (jobPlacement, Candidate, placements,
// PLACEMENT_ID are hits; replacement, displacement are not). Known residue:
// an all-caps REPLACEMENT is reported, which is the safe direction to err.
const BOUNDED_WORDS = ['placement', 'candidate'];

const SUBSTRING_PATTERN = new RegExp(`(${SUBSTRING_WORDS.join('|')})`, 'gi');
const BOUNDED_PATTERN = new RegExp(`(${BOUNDED_WORDS.join('|')})`, 'gi');

const isLowerAscii = (char) => char >= 'a' && char <= 'z';

/** @returns {string[]} lowercase denylist words found in the text, in order */
function findWords(text) {
    const found = [];
    for (const match of text.matchAll(SUBSTRING_PATTERN)) {
        found.push({ index: match.index, word: match[1].toLowerCase() });
    }
    for (const match of text.matchAll(BOUNDED_PATTERN)) {
        const before = text[match.index - 1] ?? '';
        if (isLowerAscii(before) && isLowerAscii(match[1][0])) continue;
        found.push({ index: match.index, word: match[1].toLowerCase() });
    }
    return found.sort((x, y) => x.index - y.index).map((hit) => hit.word);
}

// Directory or file names skipped at any depth: dependencies, build output,
// VCS data, and the lockfile (its integrity hashes contain random fragments).
const SKIP_NAMES = new Set(['node_modules', 'dist', '.git', 'pnpm-lock.yaml']);

// Paths (relative to the walked root, POSIX separators) that cannot be checked
// because they contain the denylist on purpose: the script holds the words
// themselves, and its fixtures prove it finds them. Every entry here is a path
// nobody checks again, so keep the list as short as it can be.
const SKIP_PATHS = new Set([
    'scripts/scrub-check.mjs',
    'scripts/scrub-check.test.mjs',
    'scripts/fixtures',
]);

const isBinary = (buffer) => buffer.subarray(0, 8192).includes(0);

function* walk(root, dir = root) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_NAMES.has(entry.name)) continue;
        const full = join(dir, entry.name);
        if (SKIP_PATHS.has(relative(root, full).split(sep).join('/'))) continue;
        if (entry.isDirectory()) {
            yield full;
            yield* walk(root, full);
        } else if (entry.isFile()) yield full;
    }
}

/**
 * Names of files and directories are checked too, reported with `line: 0`.
 * @param {string} root
 * @returns {{ file: string; line: number; word: string }[]}
 */
export function scrubCheck(root) {
    const hits = [];
    for (const path of walk(root)) {
        const file = relative(root, path).split(sep).join('/');
        for (const word of findWords(file)) hits.push({ file, line: 0, word });
        if (!statSync(path).isFile()) continue;
        const buffer = readFileSync(path);
        if (isBinary(buffer)) continue;
        buffer
            .toString('utf8')
            .split('\n')
            .forEach((text, index) => {
                for (const word of findWords(text)) hits.push({ file, line: index + 1, word });
            });
    }
    return hits;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = process.argv[2] ?? process.cwd();
    const hits = scrubCheck(root);
    for (const { file, line, word } of hits) {
        const where = line === 0 ? `${file} (file or directory name)` : `${file}:${line}`;
        console.error(`${where}  forbidden word "${word}"`);
    }
    if (hits.length > 0) {
        console.error(`scrub:check found ${hits.length} forbidden word(s)`);
        process.exit(1);
    }
    console.log('scrub:check clean');
}
