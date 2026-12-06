/**
 * The mark, as the Vue playground's `LogoMark.vue` draws it: a staggered bond, three bricks over
 * two, offset by half a brick.
 *
 * One colour, and it is `currentColor` — no palette value and no token named here at all, so the
 * mark takes the colour of whatever it sits in and therefore follows the theme and the colour
 * mode for free. The header puts it in `text-primary`; a footer or a sign-in panel could put it
 * in anything.
 */
export function LogoMark({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 18" fill="currentColor" aria-hidden="true" className={className}>
            <rect x="1" y="2" width="6" height="6" rx="1" />
            <rect x="9" y="2" width="6" height="6" rx="1" />
            <rect x="17" y="2" width="6" height="6" rx="1" />
            <rect x="5" y="10" width="6" height="6" rx="1" />
            <rect x="13" y="10" width="6" height="6" rx="1" />
        </svg>
    );
}
