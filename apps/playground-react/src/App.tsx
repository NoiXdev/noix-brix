import { useEffect, useState } from 'react';
import { AppearancePicker } from '@noix-dev/brix-react';
import { familyCount, portedCount } from './catalogue';
import { CatalogueNav } from './components/CatalogueNav';
import { FrameworkSwitch } from './components/FrameworkSwitch';
import { LogoMark } from './components/LogoMark';
import { devViewOn } from './lib/devView';
import { Link, navigate, usePathname } from './lib/navigation';
import { routes } from './routes';
// The same list `main.tsx` holds the remembered theme name to; see `themes.ts` of the Vue playground.
import { themes } from '../../playground/src/themes';

/** The page for `/`, and for any path no route matches. */
function StartPage() {
    return (
        <div className="grid max-w-3xl gap-2">
            <h1 className="font-heading text-2xl font-bold tracking-tight">Brix for React</h1>
            <p className="text-muted-foreground text-sm">
                {portedCount === 0
                    ? 'No family is ported yet. Each family appears in the navigation once its React page exists; until then the Vue playground is the reference for all of them.'
                    : 'Pick a family from the navigation. Each page shows the same demonstrations, in the same order, as its Vue twin.'}
            </p>
        </div>
    );
}

/**
 * The shell, restated from the Vue playground's `App.vue`: a header with the mark, the dev
 * view's progress figure and the appearance picker; the navigation column, dropped below
 * 900px for a disclosure that carries the navigation instead; and the page.
 */
export function App() {
    const path = usePathname();
    const route = routes.find((entry) => entry.path === path);
    const [menuOpen, setMenuOpen] = useState(false);
    // The disclosure closes itself on arrival, or it would sit over the page just chosen.
    const [arrivedAt, setArrivedAt] = useState(path);
    if (arrivedAt !== path) {
        setArrivedAt(path);
        setMenuOpen(false);
    }

    // The Vue playground redirects anything unmatched to `/`; the address bar says so too.
    useEffect(() => {
        if (!route && path !== '/') navigate('/', { replace: true });
    }, [route, path]);

    // Behind the dev view: how far through the port this application is.
    const dev = devViewOn();
    const progress = `${Math.round((portedCount / familyCount) * 100)}%`;
    const View = route?.view;
    // A bleed route draws a page frame, which wants the whole width under the header; see `routes.ts`.
    const bleed = route?.bleed === true;

    return (
        <div className="bg-background text-foreground min-h-dvh">
            {/* Sticky everywhere but a bleed route: there a frame draws its own bar on the same rung
                (0018), and the document scrolls under it. An unstuck header lets that bar stick at
                the top of the window, where an application's would, with nothing to collide with. */}
            <header
                className={`bg-background border-border z-30 flex h-12 items-center gap-3 border-b px-3.5${bleed ? '' : ' sticky top-0'}`}
            >
                <Link
                    to="/"
                    className="text-primary focus-visible:ring-ring focus-visible:ring-offset-background flex items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                >
                    <LogoMark className="h-4 w-auto" />
                    <span className="font-heading text-[15px] font-extrabold tracking-tight">
                        Brix
                    </span>
                </Link>
                <span className="text-muted-foreground hidden text-xs sm:inline">playground</span>
                <FrameworkSwitch />
                {/* From `sm` up only: beside the framework switch the strip no longer fits a phone,
                    where it pushed the header past the window. */}
                {dev ? (
                    <div className="text-muted-foreground ml-3 hidden items-center gap-[9px] text-[11.5px] sm:flex">
                        <div
                            className="bg-muted hidden h-[5px] w-[104px] overflow-hidden rounded-full sm:block"
                            aria-hidden="true"
                        >
                            <div
                                className="bg-primary h-full rounded-full"
                                style={{ width: progress }}
                            />
                        </div>
                        <span data-testid="progress" className="whitespace-nowrap">
                            {portedCount} of {familyCount} families ported
                        </span>
                    </div>
                ) : null}
                <div className="ml-auto">
                    {/* `align="end"`, because the trigger sits at the right-hand end of
                        the header: left-aligned, the panel would hang off the right of
                        the window and give the whole document a horizontal scrollbar. */}
                    <AppearancePicker
                        themes={themes}
                        storagePrefix="brix"
                        layout="popover"
                        align="end"
                        className="z-20"
                    />
                </div>
            </header>
            <div className="grid min-h-[calc(100dvh-3rem)] grid-cols-1 min-[900px]:grid-cols-[248px_1fr]">
                {/* Dropped below 900px; the disclosure in `main` takes over there. */}
                <aside className="border-border bg-background sticky top-12 hidden h-[calc(100dvh-3rem)] self-start overflow-auto border-r px-2 pt-2.5 pb-8 min-[900px]:block">
                    <CatalogueNav />
                </aside>
                {/* A bleed route drops the width AND the padding as a set, and `main` becomes a flex
                    column of the height under the header: the in-flow disclosure below 900px is a
                    `shrink-0` item, and a frame's host takes the remainder with `min-h-0 flex-1`,
                    so nothing here writes the disclosure's height down. */}
                <main
                    className={
                        bleed
                            ? 'flex h-[calc(100dvh-3rem)] min-h-0 w-full min-w-0 flex-col'
                            : 'mx-auto w-full max-w-6xl min-w-0 px-4 py-6'
                    }
                >
                    <details
                        className={`border-border bg-card border min-[900px]:hidden${bleed ? ' shrink-0 border-x-0' : ' mb-4 rounded-lg'}`}
                        open={menuOpen}
                        onToggle={(event) => setMenuOpen(event.currentTarget.open)}
                    >
                        <summary className="focus-visible:ring-ring focus-visible:ring-offset-background cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-offset-2">
                            All components and pages
                        </summary>
                        <div className="border-border max-h-[60dvh] overflow-auto border-t p-2">
                            <CatalogueNav label="Catalogue (menu)" />
                        </div>
                    </details>
                    {/* Keyed by path, so a family page mounts afresh and its walk starts over. */}
                    {View ? <View key={path} /> : <StartPage />}
                </main>
            </div>
        </div>
    );
}
