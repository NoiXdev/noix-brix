/** The clapper inside the bell: private, so it has no page. */
export function BellClapper({ swing = 1 }: { swing?: number }) {
    return <i data-swing={swing} />;
}
