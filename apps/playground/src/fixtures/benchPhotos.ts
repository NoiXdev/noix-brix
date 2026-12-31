// The photos the tile grid's pages list: pictures of parts on the bench, drawn as `data:` images so
// the page asks no server for one, in folders they can be dropped on. Pure, so both playgrounds
// draw the same tiles.

/** A folder of the workshop's photos, or one photo. */
export interface BenchItem {
    id: string;
    kind: 'folder' | 'photo';
    name: string;
    /** The second line: a size, or what a folder holds. */
    note: string;
    /** The day the photo was taken, which the page groups by. */
    day: string;
    /** The picture's address; a folder has none. */
    picture?: string;
}

const PARTS = ['Rear derailleur', 'Brake lever', 'Front wheel', 'Bottom bracket', 'Saddle clamp'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday'];

/** A picture of its own for each photo: bright, dark and busy ones, to judge the box on them. */
function picture(n: number): string {
    const hue = (n * 47) % 360;
    const light = [82, 30, 58][n % 3]!;
    return `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">` +
            `<rect width="320" height="240" fill="hsl(${hue} 45% ${light}%)"/>` +
            `<circle cx="${90 + (n % 5) * 35}" cy="130" r="62" fill="none" stroke="hsl(${hue} 30% ${100 - light}%)" stroke-width="10"/>` +
            `<path d="M20 ${200 - (n % 4) * 20}L300 ${60 + (n % 4) * 20}" stroke="#fff" stroke-width="6" opacity=".6"/></svg>`,
    )}`;
}

/** `count` photos, numbered from `from` (1 is the first), `perDay` of them on each day. */
export function benchPhotos(from: number, count: number, perDay = 6): BenchItem[] {
    return Array.from({ length: Math.max(0, count) }, (_, index) => {
        const n = from + index;
        const day = Math.floor((n - 1) / perDay);
        return {
            id: `photo-${n}`,
            kind: 'photo',
            name: `${PARTS[n % PARTS.length]!} ${n}${n % 7 === 0 ? ', before and after the repair' : ''}.jpg`,
            note: `${((n * 7) % 40) / 10 + 1} MB`,
            day:
                day < DAYS.length
                    ? DAYS[day]!
                    : `Week ${Math.floor(day / 7) + 1}, day ${(day % 7) + 1}`,
            picture: picture(n),
        };
    });
}

/** The folders a photo can be dropped on. */
export const BENCH_FOLDERS: BenchItem[] = ['Wheels', 'Brakes'].map((name) => ({
    id: `folder-${name.toLowerCase()}`,
    kind: 'folder',
    name,
    note: 'Folder',
    day: 'Folders',
}));
