import { addressOf, samePage } from '../../../playground/src/lib/peer';
import { usePathname } from '../lib/navigation';

/**
 * Which framework this page is drawn with, and the way to the same page in the other one.
 *
 * It is not `SegmentedChoice`: that is a radio group that sets a value, and nothing here is
 * set. One segment marks where you are and the other is a link, so the group carries no
 * selection state and no arrow-key model. The classes are that family's, restated.
 *
 * The Vue playground has every page, so the Vue segment is always a link and there is no
 * disabled state or hint here. It is the Vue switch's twin with the roles swapped: Vue stays
 * the first segment, React the second.
 *
 * The link is a plain `<a href>` to another application, not the shell's `Link`, which would
 * keep the navigation inside this one.
 */
const segment = 'rounded-md border border-transparent px-2.5 py-1 text-[11.5px] font-semibold';

export function FrameworkSwitch() {
    // The path inside this application, so the link is the same under any base path. The hash
    // is read at render: a hash-only change does not re-render this, and the link follows at
    // the next render, which is as fresh as the Vue one needs to be.
    const path = usePathname();
    // Read when the component renders, not at module load, so a test can set it per case.
    const peer = addressOf('vue', import.meta.env.VITE_PEER_URL, {
        protocol: window.location.protocol,
        hostname: window.location.hostname,
    });
    const href = samePage(peer, path, window.location.hash);

    return (
        <div className="flex items-center gap-2">
            <div
                role="group"
                aria-label="Framework"
                data-testid="framework-switch"
                className="border-muted-foreground inline-flex shrink-0 gap-0.5 rounded-lg border p-0.5"
            >
                <a
                    href={href}
                    data-testid="framework-vue"
                    className={`${segment} text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-offset-2`}
                >
                    Vue
                </a>
                <span
                    aria-current="true"
                    data-testid="framework-react"
                    className={`${segment} border-primary bg-accent-tint text-primary-on-wash`}
                >
                    React
                </span>
            </div>
        </div>
    );
}
