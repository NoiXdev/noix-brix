/**
 * Pictures for the demo pages, as data URIs so a page never waits on a network. Both are SVG
 * drawn here: a flat portrait on a full background, and a bell sticker on none, which is what
 * lets a page show a transparent image over the well behind it.
 */
const uri = (svg: string): string => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const portrait = uri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160">
        <rect width="120" height="160" fill="#b9c6c9"/>
        <circle cx="60" cy="62" r="24" fill="#6d7f84"/>
        <path d="M14 160c0-34 20-54 46-54s46 20 46 54z" fill="#6d7f84"/>
    </svg>`,
);

export const transparentSticker = uri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160">
        <path d="M60 40c-22 0-34 16-34 38v22h68V78c0-22-12-38-34-38z" fill="#c2410c"/>
        <rect x="20" y="100" width="80" height="10" rx="5" fill="#9a3412"/>
        <circle cx="60" cy="122" r="7" fill="#9a3412"/>
        <circle cx="60" cy="36" r="5" fill="#c2410c"/>
    </svg>`,
);
