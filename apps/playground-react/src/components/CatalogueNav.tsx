import { useState } from 'react';
import { catalogue } from '../catalogue';
import { Link } from '../lib/navigation';

const rowClass = 'flex items-center gap-[7px] rounded-md px-2 py-[3.5px] text-[13px]';

/**
 * The navigation: every ported family in `catalogue`, grouped as the Vue playground groups it,
 * with a search. Only a ported family is listed at all, so every row is a link; with none
 * ported the column says so instead of standing empty.
 */
export function CatalogueNav({ label = 'Catalogue' }: { label?: string }) {
    const [query, setQuery] = useState('');
    const needle = query.trim().toLowerCase();
    const groups = catalogue
        .map((group) => ({
            ...group,
            entries: group.entries.filter((entry) => entry.name.toLowerCase().includes(needle)),
        }))
        .filter((group) => group.entries.length > 0);

    return (
        <nav aria-label={label} className="grid gap-3">
            {catalogue.length === 0 ? (
                <p className="text-muted-foreground px-2 text-xs">No family is ported yet.</p>
            ) : (
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search"
                    aria-label="Search the catalogue"
                    className="bg-card text-foreground border-border placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background h-[30px] w-full rounded-[7px] border px-[9px] text-[12.5px] outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                />
            )}
            {catalogue.length > 0 && groups.length === 0 ? (
                <p className="text-muted-foreground px-2 text-xs">
                    Nothing matches “{query.trim()}”.
                </p>
            ) : null}
            {groups.map((group) => (
                <section key={group.title} className="grid gap-[3px]">
                    <h2 className="text-muted-foreground flex items-center gap-1.5 px-2 text-[10px] font-bold tracking-[0.08em] uppercase">
                        {group.title}
                        {group.pages ? null : (
                            <>
                                <i className="bg-border h-px flex-1" aria-hidden="true" />
                                <span className="text-[10px] font-semibold opacity-75">
                                    {group.entries.length}
                                </span>
                            </>
                        )}
                    </h2>
                    <ul className="grid">
                        {group.entries.map((entry) => (
                            <li key={entry.path}>
                                <Link
                                    to={entry.path}
                                    className={`${rowClass} text-foreground hover:bg-muted focus-visible:ring-ring focus-visible:ring-offset-background aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-[current=page]:font-semibold`}
                                >
                                    <span
                                        className="bg-primary in-aria-[current=page]:bg-primary-foreground size-[5px] flex-none rounded-full in-aria-[current=page]:opacity-80"
                                        aria-hidden="true"
                                    />
                                    {entry.name}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </nav>
    );
}
