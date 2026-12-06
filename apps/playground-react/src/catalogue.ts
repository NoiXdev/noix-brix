import {
    catalogue as vueCatalogue,
    familyCount as vueFamilyCount,
} from '../../playground/src/catalogue';
import { type FamilyRoute, routes } from './routes';

/**
 * The navigation: the Vue playground's catalogue — its groups, its order, its names — filtered
 * to the families and pages this application has a page for. One list for both applications, so
 * a family is called the same thing and sits in the same group on either side.
 *
 * A route is matched to its Vue entry by path, and failing that by family, because the Vue
 * entry names a route and the two outliers sit on either side: the filter menu's route is named
 * after its family but lives at `/filter-menu`, and the appearance picker's lives at its own
 * name, `/appearance`, beside a family called `appearance-picker`. A route neither finds is
 * refused at import rather than left out of the navigation, where nobody would notice it.
 */
export interface NavEntry {
    name: string;
    path: string;
}

export interface NavGroup {
    title: string;
    /** A group of pages rather than families: the nav draws no rule and no count for it. */
    pages?: true;
    entries: NavEntry[];
}

const groups = vueCatalogue;

/** The route of the Vue entry named `route`, if this application has a page for it. */
const routeFor = (route: string | undefined): FamilyRoute | undefined =>
    route === undefined
        ? undefined
        : (routes.find((r) => r.path === `/${route}`) ?? routes.find((r) => r.family === route));

for (const route of routes) {
    const named = groups.some((group) =>
        group.entries.some((entry) => routeFor(entry.route) === route),
    );
    if (!named) {
        throw new Error(
            `The route ${route.path} (family "${route.family}") has no entry in the Vue catalogue.`,
        );
    }
}

export const catalogue: NavGroup[] = groups
    .map((group) => ({
        title: group.title,
        ...(group.pages ? { pages: true as const } : {}),
        entries: group.entries.flatMap((entry) => {
            const route = routeFor(entry.route);
            return route ? [{ name: entry.name, path: route.path }] : [];
        }),
    }))
    .filter((group) => group.entries.length > 0);

/** Every family the Vue catalogue holds, which is what "ported" is counted against. */
export const familyCount = vueFamilyCount;
/** A route with no family is a page, which the Vue catalogue does not count as a family. */
export const portedCount = routes.filter((route) => route.family !== undefined).length;
