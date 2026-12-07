/**
 * Where a family's page in the component reference lives, and whether it has one.
 *
 * A family has a docs page exactly when `docs/api/<family>.json` exists: the reference is
 * generated from those files, so their names are the list. They are read at build time with
 * `import.meta.glob`, taking only each file's `family` field so the tables themselves do not
 * travel into the bundle, and nothing is read from the filesystem at runtime.
 *
 * The address is `VITE_DOCS_URL` when it is set (a build setting, like the peer addresses), else
 * the published site. `#react` preselects that framework's tab on the page.
 */
const published = 'https://docs.noix.dev';

const families = new Set(
    Object.values(
        import.meta.glob<string>('../../../../docs/api/*.json', { import: 'family', eager: true }),
    ),
);

/** Whether the family has a page in the component reference. */
export function hasDocs(family: string): boolean {
    return families.has(family);
}

/** The family's page in the component reference, with the react tab preselected. */
export function docsUrl(family: string): string {
    const configured = import.meta.env.VITE_DOCS_URL;
    const base = configured === undefined || configured === '' ? published : configured;
    return `${base.replace(/\/+$/, '')}/brix/components/${family}/#react`;
}
