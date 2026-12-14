import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

// The catalogue slices: `packages/core/src/catalogues/<lang>/<family>.json`, one per family and
// language, each holding exactly the keys its family's constant holds, with the values of the
// whole catalogue (`<lang>.json`) in that catalogue's key order. An application imports the slice
// named after each family it draws instead of the whole catalogue. `pnpm labels` writes them;
// `pnpm labels:check` fails on a slice that is missing, differs from what this script writes, or
// has no family. The whole catalogues stay the files a person edits; a slice is never edited.
//
// A FAMILY is every runtime export of core's barrel whose name ends in `_LABELS`, except the whole
// table (`DEFAULT_UI_LABELS`). Its slice takes the file name of the module that declares it
// (`labels/toast.ts` gives `toast.json`). Its KEYS are read through the TypeScript checker, as
// the properties of the constant's type, so a shorthand property (`{ dismiss }`) and a spread
// group (`...DATE_FORMAT_LABELS`) count exactly as the compiler counts them; nothing is parsed by
// hand. A LANGUAGE is every `<lang>.json` beside the slice directories.

const require = createRequire(import.meta.url);
const ts = require('typescript');

const WHOLE_TABLE = 'DEFAULT_UI_LABELS';
const CORE_SRC = join('packages', 'core', 'src');
const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const cataloguesOf = (root) => join(root, CORE_SRC, 'catalogues');

/**
 * Every family's label keys, by family, read from core's barrel under `root`. The keys are in the
 * order the checker lists them, which is not the catalogue's: the slices take the catalogue's.
 */
export function familyLabelKeys(root) {
    const barrel = join(root, CORE_SRC, 'index.ts');
    const program = ts.createProgram([barrel], {
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        resolveJsonModule: true,
        strict: true,
        noEmit: true,
        skipLibCheck: true,
    });
    const checker = program.getTypeChecker();
    const source = program.getSourceFile(barrel);
    if (!source) throw new Error(`no barrel at ${barrel}`);
    const families = new Map();
    for (const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(source))) {
        const name = symbol.getName();
        if (!name.endsWith('_LABELS') || name === WHOLE_TABLE) continue;
        const target =
            symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
        const declaration = target.valueDeclaration;
        if (!declaration) continue;
        const family = basename(declaration.getSourceFile().fileName, '.ts');
        if (families.has(family)) {
            throw new Error(`two label constants come from the module of the family '${family}'`);
        }
        const type = checker.getTypeOfSymbolAtLocation(target, declaration);
        families.set(
            family,
            checker.getPropertiesOfType(type).map((property) => property.getName()),
        );
    }
    return families;
}

/** The languages: every `<lang>.json` in the catalogue directory, sorted. */
function languages(root) {
    return readdirSync(cataloguesOf(root))
        .filter((name) => name.endsWith('.json'))
        .map((name) => basename(name, '.json'))
        .sort();
}

/**
 * Every slice this script writes under `root`, by its path below the catalogue directory
 * (`de/toast.json`), as the text it writes. Throws when a family reads a key a catalogue lacks.
 */
export async function renderSlices(root) {
    const families = familyLabelKeys(root);
    // The config is the repository's own, read where the slices live, so a fixture tree outside
    // the repository is formatted exactly as the real one.
    const config = await resolveConfig(join(SCRIPT_ROOT, CORE_SRC, 'catalogues', 'de', 'x.json'));
    const rendered = new Map();
    for (const lang of languages(root)) {
        const catalogue = JSON.parse(
            readFileSync(join(cataloguesOf(root), `${lang}.json`), 'utf8'),
        );
        for (const [family, keys] of [...families].sort(([a], [b]) => a.localeCompare(b))) {
            for (const key of keys) {
                if (!Object.hasOwn(catalogue, key)) {
                    throw new Error(`${lang}.json has no key '${key}', which ${family} reads`);
                }
            }
            const wanted = new Set(keys);
            const slice = Object.fromEntries(
                Object.entries(catalogue).filter(([key]) => wanted.has(key)),
            );
            const path = `${lang}/${family}.json`;
            // Written expanded, one key per line as the whole catalogues are: Prettier keeps an
            // object on one line when its source was, and either form passes its check.
            const text = JSON.stringify(slice, null, 2);
            rendered.set(path, await format(text, { ...config, filepath: path }));
        }
    }
    return rendered;
}

/** The `.json` files already in the language directories, by their path below the catalogues. */
function presentSlices(root) {
    return languages(root).flatMap((lang) => {
        const dir = join(cataloguesOf(root), lang);
        return existsSync(dir) ? readdirSync(dir).map((name) => `${lang}/${name}`) : [];
    });
}

/** The slices' problems under `root`: each one missing, stale or with no family, by its path. */
export async function checkSlices(root) {
    const rendered = await renderSlices(root);
    const problems = [];
    for (const [path, text] of rendered) {
        const file = join(cataloguesOf(root), path);
        if (!existsSync(file)) problems.push(`missing: ${path}`);
        else if (readFileSync(file, 'utf8') !== text) problems.push(`stale: ${path}`);
    }
    for (const path of presentSlices(root).sort()) {
        if (!rendered.has(path)) problems.push(`no family: ${path}`);
    }
    return problems;
}

/**
 * Writes every slice under `root` and returns the files it found with no family, which it leaves
 * alone: a slice whose family went away is removed by hand.
 */
export async function writeSlices(root) {
    const rendered = await renderSlices(root);
    for (const [path, text] of rendered) {
        const file = join(cataloguesOf(root), path);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, text);
    }
    return {
        written: rendered.size,
        orphans: presentSlices(root)
            .filter((path) => !rendered.has(path))
            .sort(),
    };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    // `--root` exists for the suite, which runs the command line over its fixture tree.
    const at = process.argv.indexOf('--root');
    const root = at === -1 ? SCRIPT_ROOT : resolve(process.argv[at + 1]);
    if (process.argv.includes('--check')) {
        const problems = await checkSlices(root);
        for (const problem of problems) console.error(problem);
        if (problems.length > 0) {
            console.error(
                `labels:check found ${problems.length} problems. Run \`pnpm labels\`, remove a slice with no family by hand, and commit packages/core/src/catalogues/.`,
            );
            process.exit(1);
        }
        console.log('labels:check clean');
    } else {
        const { written, orphans } = await writeSlices(root);
        console.log(`wrote ${written} catalogue slices`);
        if (orphans.length > 0) {
            for (const path of orphans) console.error(`no family: ${path}`);
            console.error(`${orphans.length} slices have no family; remove them by hand.`);
            process.exit(1);
        }
    }
}
