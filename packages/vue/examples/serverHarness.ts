import { createSSRApp, type App, type Component } from 'vue';
import manifest from '../package.json';
import { appGlobal } from './setup';

/**
 * What the two server suites share: the usage examples, split into the barrel's families and the
 * door families, and the pinned lists of what the suites cannot cover yet.
 *
 * An example is loaded per case (`load`), never eagerly, so that a family whose modules cannot
 * even be imported where there is no `document` fails its own case and not the whole file.
 */

const loaders = import.meta.glob<{ default: Component }>('./*.vue');
const sources = import.meta.glob<string>('./*.vue', {
    query: '?raw',
    import: 'default',
    eager: true,
});

const familyOf = (path: string): string => path.replace(/^\.\//, '').replace(/\.vue$/, '');

/** Every family with a usage example, by its example's file name. */
export const exampleFamilies: readonly string[] = Object.keys(loaders).map(familyOf).sort();

/** The subpaths of `package.json`'s `exports` that are not a door. */
const NOT_A_DOOR = new Set(['.', './styles.css', './package.json']);

/**
 * The door families, read from `package.json`'s `exports`: each subpath that is not the barrel,
 * the stylesheet or the manifest, mapped to the component directory its target sits in. A door
 * that is the directory's own `index.ts` takes the whole family. A door that is one module of a
 * barrel family's directory (`./comment-composer`, `comments/composer.ts`) takes that family's
 * example only if the example imports the door; the `comments` example imports none, so the
 * family stays in the barrel and the door has no example.
 */
function doorFamilies(): ReadonlySet<string> {
    const found = new Set<string>();
    for (const [subpath, target] of Object.entries(manifest.exports)) {
        if (NOT_A_DOOR.has(subpath)) continue;
        const parts = target.split('/');
        const dir = parts[3]!;
        const wholeFamily = parts[4] === 'index.ts';
        const source = sources[`./${dir}.vue`];
        const imported =
            source !== undefined && source.includes(`'@noix-dev/brix-vue/${subpath.slice(2)}'`);
        if (wholeFamily || imported) found.add(dir);
    }
    return found;
}

/** Families whose example is filtered out: the door families, by directory name. */
export const DOOR_FAMILIES: ReadonlySet<string> = doorFamilies();

/** Barrel families the suites cannot cover yet, with the reason. Pinned by name in the suite. */
export const NOT_COVERED: Record<string, string> = {
    'context-menu':
        'ReferenceError: window is not defined (RowActionsMenu.vue, an immediate watch in setup)',
    dialog: 'an open Dialog leaves a timer armed after the render, one per render',
    'row-actions':
        'ReferenceError: window is not defined (RowActionsMenu.vue, an immediate watch in setup)',
};

/** Door families that render and hydrate cleanly, found by the suite. Pinned by name. */
export const DOORS_COVERED: readonly string[] = [];

interface Example {
    family: string;
    load: () => Promise<Component>;
}

const example = (family: string): Example => ({
    family,
    load: async () => (await loaders[`./${family}.vue`]!()).default,
});

/** The barrel's examples: every example whose family is not a door. */
export function barrelExamples(): Example[] {
    return exampleFamilies.filter((family) => !DOOR_FAMILIES.has(family)).map(example);
}

/** The door families' examples. */
export function doorExamples(): Example[] {
    return exampleFamilies.filter((family) => DOOR_FAMILIES.has(family)).map(example);
}

/**
 * The application a server would render: the example as its root, with what an application
 * registers globally (`appGlobal`). Every example gets the link component, because an
 * application that renders on a server has a router.
 */
export function exampleApp(component: Component): App {
    const app = createSSRApp(component);
    for (const [name, registered] of Object.entries(appGlobal.components ?? {})) {
        app.component(name, registered as Component);
    }
    return app;
}
