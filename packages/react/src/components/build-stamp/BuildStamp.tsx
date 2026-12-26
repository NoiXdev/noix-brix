import { BUILD_STAMP_LABELS } from '@noix-dev/brix-core';
import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { useFamilyLabels } from '../../lib/familyLabels';

// `title` is omitted: it is derived, localised output (the build line from the label contract).
export type BuildStampProps = Omit<ComponentProps<'p'>, 'children' | 'title'> & {
    /** The build's version. Absent means there is no build, and the mark says DEV. */
    version?: string;
    /** The short commit the build was cut from; null or absent where there is none to name. */
    commit?: string | null;
    /** Trailing items drawn after the build as one group, such as status dots. */
    status?: ReactNode;
};

/**
 * Which build is on screen, as one small line for the foot of an application's navigation.
 *
 * The build comes in as two props and nothing else: the component reads no bundler constant and
 * no bundler metadata object, because brix ships source and a consumer's bundler may not be the one that
 * defines such a global (ADR 0017). An application with a build passes `version`, and `commit`
 * where it has one; absent `version` means no build behind this screen, and the line says DEV
 * instead of borrowing a number it cannot vouch for.
 *
 * COLOUR. Every colour is a role. The line is `text-muted-foreground`, the role for secondary
 * text, so it is measured against the surface it sits on (the page or the sidebar), and the
 * commit shares it, set apart by the mono face and not by tone. The DEV mark is a 10% wash of
 * `--warning` with `--warning-on-wash` ink, exactly the share the contrast gate holds for that
 * pair; the upstream drew 15%, a share nothing here measures. No `dark:` variant survives: the
 * roles are rebound per mode.
 *
 * A record, not a live claim: measured on 2026-11-30 with the tokens package's own wash and
 * contrast functions, over `--background` and over `--sidebar`, in kingfisher, graphite and noix,
 * light and dark. DEV ink on its wash: 6.57:1 lowest (graphite, light, on the sidebar), 10.25:1
 * highest. The line's `--muted-foreground`: 4.53:1 lowest (kingfisher, light, on the sidebar),
 * 8.32:1 highest, against the 4.5:1 text bar. Nothing re-measures these; `pnpm theme:check` holds
 * the DEV pair, not this line.
 *
 * STATUS ITEMS. `status` takes trailing items, such as status dots, drawn after the build as one
 * group. With it the line becomes a wrapping row: the build is its own part and the items follow it
 * with no separator, so when the column is narrow they move under the version together. Without it,
 * or with a node that renders nothing, the markup is exactly the line above.
 */
export function BuildStamp({ version, commit, status, className, ...rest }: BuildStampProps) {
    const labels = useFamilyLabels(BUILD_STAMP_LABELS);

    const title =
        version === undefined
            ? labels.buildStampDev
            : labels.buildStampTitle.replace('{version}', version) + (commit ? ` · ${commit}` : '');

    const grouped = hasContent(status);
    const line =
        version === undefined ? (
            <span className="bg-warning/10 text-warning-on-wash rounded px-1.5 py-0.5 font-bold tracking-wider">
                DEV
            </span>
        ) : (
            <>
                {version}
                {commit ? <span className="font-mono"> · {commit}</span> : null}
            </>
        );

    return (
        <p
            {...rest}
            data-slot="build-stamp"
            title={title}
            className={cn(
                'text-muted-foreground px-2.5 py-1.5 text-[10px]',
                grouped && 'flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5',
                className,
            )}
        >
            {grouped ? (
                <>
                    <span data-slot="build-stamp-build">{line}</span>
                    <span
                        data-slot="build-stamp-status"
                        className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5"
                    >
                        {status}
                    </span>
                </>
            ) : (
                line
            )}
        </p>
    );
}
