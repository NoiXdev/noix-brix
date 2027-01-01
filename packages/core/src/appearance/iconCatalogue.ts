/**
 * The symbols the icon picker offers: each one's character, the group it is browsed under, and
 * the keys it is searched by. A module of its own so a test can reach it without a DOM.
 *
 * CURATED ON PURPOSE. Unicode holds well over a thousand emoji, and a form that stores a
 * category's symbol needs none of the flags, zodiac signs or sixty foodstuffs. Around 190
 * chosen ones are easier to search than all of them, and the choice is the value.
 *
 * THE STORED VALUE IS THE SYMBOL ITSELF, so this list can grow or shrink without a migration:
 * every consumer renders the character. The one hard rule is that nothing in use may leave the
 * list, and the picker still copes if it does (a symbol the list does not hold is shown as
 * chosen and can be cleared), so that rule protects the consumer's browsing, not its data.
 *
 * NO WORDING LIVES HERE. A group is an identifier, and its visible name is a key of the labels
 * contract, so it follows the language the catalogue is set to. The `keys` are language-neutral
 * lower-case English search terms, not display text: nothing renders them. `searchIcons` takes
 * the group names from its caller and matches on those too, which is what lets a search work in
 * German as far as the groups go without this file knowing a German word.
 */

import { foldSearch } from '../fields/searchFold';

export type IconGroup =
    | 'sport'
    | 'events'
    | 'places'
    | 'office'
    | 'people'
    | 'awards'
    | 'culture'
    | 'food'
    | 'nature'
    | 'symbols';

export interface IconEntry {
    /** The symbol itself, exactly as it is stored. */
    symbol: string;
    /**
     * The group it is browsed under. The built-in groups are `IconGroup`; a consumer's own set may
     * name any identifier, and its heading falls back to that identifier where the labels contract
     * holds no word for it.
     */
    group: IconGroup | (string & {});
    /** Lower-case search terms. They are matched, never shown. */
    keys: readonly string[];
    /**
     * An optional spoken name, in the caller's language. The picker gives the symbol's option this
     * as its accessible name (the symbol stays its visible text, and is kept out of the name so a
     * reader does not announce both) and names the chosen symbol with it on the trigger. Without
     * it an option is named by its text, the symbol, which a reader speaks in its own wording.
     * It is a word the caller chose, so a search matches it as it matches `keys`.
     */
    name?: string;
}

/** The order the groups appear in, top to bottom. */
export const GROUP_ORDER: readonly IconGroup[] = [
    'sport',
    'events',
    'places',
    'office',
    'people',
    'awards',
    'culture',
    'food',
    'nature',
    'symbols',
];

/**
 * The order a set's groups appear in. With no set of its own the built-in order applies.
 * `order` wins where it names a group; a group the set uses and `order` leaves out follows, in the
 * order the set first uses it, so a symbol is never hidden by an incomplete list. A set of the
 * consumer's own with no `order` is ordered by first use altogether.
 */
export function resolveGroupOrder(
    icons?: readonly IconEntry[],
    order?: readonly string[],
): readonly string[] {
    const out = [...(order ?? (icons ? [] : GROUP_ORDER))];
    for (const entry of icons ?? ICONS) {
        if (!out.includes(entry.group)) {
            out.push(entry.group);
        }
    }

    return out;
}

const entry = (symbol: string, group: IconGroup, keys: string): IconEntry => ({
    symbol,
    group,
    keys: keys.split(', '),
});

/**
 * The built-in symbols: each one with the group it is browsed under and the keys it is searched
 * by. A consumer's own set, where one is given, takes their place.
 */
export const ICONS: readonly IconEntry[] = [
    entry('⚽', 'sport', 'football, soccer, ball'),
    entry('🏀', 'sport', 'basketball, ball, hoop'),
    entry('🏐', 'sport', 'volleyball, ball, net'),
    entry('🎾', 'sport', 'tennis, ball, racket'),
    entry('🏓', 'sport', 'table tennis, ping pong, bat'),
    entry('🏸', 'sport', 'badminton, shuttlecock, racket'),
    entry('🤸', 'sport', 'gymnastics, cartwheel, acrobatics'),
    entry('🏋️', 'sport', 'weightlifting, gym, strength training'),
    entry('🤾', 'sport', 'handball, throw, ball'),
    entry('🥋', 'sport', 'martial arts, judo, karate, self defence'),
    entry('🏃', 'sport', 'running, jogging, athletics'),
    entry('🚴', 'sport', 'cycling, bicycle, mountain bike'),
    entry('🏊', 'sport', 'swimming, pool, lanes'),
    entry('🧘', 'sport', 'yoga, relaxation, meditation, pilates'),
    entry('⛹️', 'sport', 'ball sports, dribbling, training'),
    entry('🤺', 'sport', 'fencing, sword, foil'),
    entry('🥅', 'sport', 'goal, net, goalkeeper'),
    entry('🎽', 'sport', 'jersey, running shirt, race number'),
    entry('🏈', 'sport', 'american football, rugby'),
    entry('⚾', 'sport', 'baseball, softball'),
    entry('🏒', 'sport', 'ice hockey, stick, puck'),
    entry('🏑', 'sport', 'field hockey, stick'),
    entry('🏹', 'sport', 'archery, bow, arrow'),
    entry('🎿', 'sport', 'skiing, winter sports, cross country'),
    entry('🏂', 'sport', 'snowboard, winter sports'),
    entry('⛸️', 'sport', 'ice skating, skates, figure skating'),
    entry('🛹', 'sport', 'skateboard, rolling'),
    entry('🤼', 'sport', 'wrestling, grappling'),
    entry('🥊', 'sport', 'boxing, glove, fight'),
    entry('🤽', 'sport', 'water polo'),
    entry('🚣', 'sport', 'rowing, boat, canoe'),
    entry('⛵', 'sport', 'sailing, boat, water sports'),
    entry('🧗', 'sport', 'climbing, climbing wall, bouldering'),
    entry('🏇', 'sport', 'riding, horse, equestrian'),
    entry('🤿', 'sport', 'diving, snorkelling'),
    entry('🎯', 'sport', 'darts, target, bullseye'),
    entry('🎳', 'sport', 'bowling, skittles'),
    entry('♟️', 'sport', 'chess, board game, piece'),
    entry('🃏', 'sport', 'cards, card game, joker'),
    entry('📅', 'events', 'calendar, date, appointment, month'),
    entry('🗓️', 'events', 'schedule, planner, calendar, week'),
    entry('🎉', 'events', 'celebration, party, anniversary'),
    entry('🎊', 'events', 'confetti, celebration, festival'),
    entry('🎂', 'events', 'birthday, cake, anniversary'),
    entry('🎄', 'events', 'christmas, advent, holiday party'),
    entry('🎃', 'events', 'halloween, pumpkin'),
    entry('🥳', 'events', 'celebrating, party, congratulations'),
    entry('🎈', 'events', 'balloon, children, party'),
    entry('🎁', 'events', 'gift, present, raffle'),
    entry('⏰', 'events', 'time, alarm clock, start'),
    entry('⌛', 'events', 'deadline, hourglass, duration'),
    entry('🔔', 'events', 'reminder, bell, notification'),
    entry('📌', 'events', 'pin, pinboard, important, note'),
    entry('✅', 'events', 'done, finished, confirmed, tick'),
    entry('🗳️', 'events', 'vote, ballot, election'),
    entry('🤝', 'events', 'meeting, handshake, agreement'),
    entry('📣', 'events', 'announcement, megaphone, call'),
    entry('🏛️', 'places', 'clubhouse, hall, building, columns'),
    entry('🏟️', 'places', 'stadium, sports ground, arena, stands'),
    entry('🏕️', 'places', 'camp, tent, campsite'),
    entry('🚪', 'places', 'door, entrance, access'),
    entry('🏠', 'places', 'house, home'),
    entry('🏢', 'places', 'building, office block'),
    entry('🏫', 'places', 'school, sports hall'),
    entry('🏥', 'places', 'first aid room, doctor, hospital'),
    entry('🚿', 'places', 'shower, changing room'),
    entry('🚽', 'places', 'toilet, restroom'),
    entry('🅿️', 'places', 'parking, car park'),
    entry('🛝', 'places', 'playground, slide, children'),
    entry('🛏️', 'places', 'overnight stay, bed, sleeping'),
    entry('🔑', 'places', 'key, access, locking up'),
    entry('🪑', 'places', 'seat, chair, seating'),
    entry('🚧', 'places', 'roadworks, closed, barrier'),
    entry('🗄️', 'places', 'storage, archive, cabinet'),
    entry('🧯', 'places', 'fire extinguisher, safety, fire protection'),
    entry('🚌', 'places', 'bus, travel, away game'),
    entry('🚗', 'places', 'car, drive, lift share'),
    entry('🗺️', 'places', 'map, directions, route'),
    entry('📍', 'places', 'location, address, meeting point'),
    entry('🛠️', 'office', 'maintenance, repair, tools'),
    entry('🧹', 'office', 'cleaning, sweeping, tidiness'),
    entry('📋', 'office', 'list, attendance, checklist, clipboard'),
    entry('📝', 'office', 'note, minutes, writing, entry'),
    entry('📄', 'office', 'document, form, sheet, application'),
    entry('📊', 'office', 'report, statistics, chart, figures'),
    entry('💼', 'office', 'board, briefcase, management, meeting'),
    entry('💰', 'office', 'cash, finance, money, budget'),
    entry('💳', 'office', 'fee, payment, direct debit, card'),
    entry('🧾', 'office', 'invoice, receipt, accounts'),
    entry('✉️', 'office', 'email, mail, message, letter'),
    entry('📞', 'office', 'telephone, call, callback, contact'),
    entry('🖨️', 'office', 'print, printer, printout'),
    entry('🗂️', 'office', 'folder, filing, records, index'),
    entry('🔒', 'office', 'locked, closed, private'),
    entry('🔓', 'office', 'unlocked, open, public'),
    entry('⚙️', 'office', 'settings, configuration, administration'),
    entry('🔍', 'office', 'search, check, find, inspection'),
    entry('📎', 'office', 'attachment, paperclip, file'),
    entry('✍️', 'office', 'signature, sign, contract'),
    entry('🏷️', 'office', 'label, tag, category'),
    entry('📬', 'office', 'mailbox, post, inbox, delivery'),
    entry('👥', 'people', 'group, members, team, squad'),
    entry('👤', 'people', 'person, member, single, profile'),
    entry('🧑‍🏫', 'people', 'coach, trainer, instructor, teaching'),
    entry('🧑‍⚕️', 'people', 'paramedic, first aider, medical, care'),
    entry('🧑‍🔧', 'people', 'caretaker, groundskeeper, technician'),
    entry('🧒', 'people', 'children, youth, juniors'),
    entry('🧓', 'people', 'seniors, veterans, elderly'),
    entry('🙋', 'people', 'volunteer, helper, hand up'),
    entry('🙌', 'people', 'cheering, success, enthusiasm, applause'),
    entry('💪', 'people', 'strength, fitness, effort'),
    entry('🧑‍🤝‍🧑', 'people', 'pair, doubles, two, partner'),
    entry('👋', 'people', 'greeting, welcome, farewell, hello'),
    entry('🫂', 'people', 'solidarity, community, support, hug'),
    entry('🎤', 'people', 'presenter, speech, microphone'),
    entry('👪', 'people', 'family, parents, household'),
    entry('🏆', 'awards', 'trophy, victory, championship, tournament'),
    entry('🥇', 'awards', 'gold, first place, winner'),
    entry('🥈', 'awards', 'silver, second place'),
    entry('🥉', 'awards', 'bronze, third place'),
    entry('🎖️', 'awards', 'honour, merit, medal of honour'),
    entry('🏅', 'awards', 'medal, ranking, competition'),
    entry('⭐', 'awards', 'star, favourite, rating, highlight'),
    entry('🌟', 'awards', 'glowing star, outstanding, excellence'),
    entry('👑', 'awards', 'crown, champion, title, best'),
    entry('📜', 'awards', 'certificate, scroll, proof, diploma'),
    entry('🎓', 'awards', 'graduation, course, qualification, training'),
    entry('🎗️', 'awards', 'ribbon, badge, awareness, campaign'),
    entry('✨', 'awards', 'sparkles, special, new, shine'),
    entry('🎵', 'culture', 'music, note, tone, song'),
    entry('🎶', 'culture', 'notes, melody, singing, choir'),
    entry('🎭', 'culture', 'theatre, performance, stage, drama'),
    entry('🎸', 'culture', 'guitar, band, string instrument'),
    entry('🎹', 'culture', 'piano, keyboard, keys'),
    entry('🥁', 'culture', 'drums, drum, rhythm'),
    entry('🎺', 'culture', 'trumpet, brass band, wind'),
    entry('🎻', 'culture', 'violin, strings, orchestra'),
    entry('🎬', 'culture', 'film, video, recording, cinema'),
    entry('📷', 'culture', 'photo, camera, picture'),
    entry('🎨', 'culture', 'art, crafts, painting, creative'),
    entry('📚', 'culture', 'books, library, reading'),
    entry('💃', 'culture', 'dance, dancing, ballet'),
    entry('🍻', 'food', 'regulars table, beer, cheers, social'),
    entry('🍺', 'food', 'beer, drink, bar'),
    entry('☕', 'food', 'coffee, breakfast, break'),
    entry('🍰', 'food', 'cake, coffee and cake, baking'),
    entry('🍽️', 'food', 'meal, lunch, catering, plate'),
    entry('🍕', 'food', 'pizza, snack'),
    entry('🌭', 'food', 'sausage, hot dog, snack, grill stand'),
    entry('🍔', 'food', 'burger, snack'),
    entry('🥨', 'food', 'pretzel, pastry'),
    entry('🍖', 'food', 'barbecue, grill, meat'),
    entry('🧃', 'food', 'juice, drinks, drinking'),
    entry('💧', 'food', 'water, drinking, thirst'),
    entry('🍎', 'food', 'fruit, apple, healthy'),
    entry('🥗', 'food', 'salad, healthy, vegetarian'),
    entry('☀️', 'nature', 'sun, sunny, summer, heat'),
    entry('🌧️', 'nature', 'rain, wet, bad weather'),
    entry('⛈️', 'nature', 'thunderstorm, storm, lightning'),
    entry('❄️', 'nature', 'snow, winter, frost, cold'),
    entry('🌡️', 'nature', 'temperature, thermometer, warmth'),
    entry('🌤️', 'nature', 'changeable, cloudy, sunny spells'),
    entry('💨', 'nature', 'wind, windy, gusts, draught'),
    entry('🌳', 'nature', 'tree, outdoors, park, green space'),
    entry('🌷', 'nature', 'spring, flower, tulip'),
    entry('🍂', 'nature', 'autumn, leaves, fall'),
    entry('🌊', 'nature', 'water, lake, wave, open water'),
    entry('🔥', 'nature', 'fire, campfire, popular, burning'),
    entry('🌙', 'nature', 'evening, night, late, dark'),
    entry('🏔️', 'nature', 'mountain, hiking, trip'),
    entry('❤️', 'symbols', 'heart, favourite, popular, like'),
    entry('💡', 'symbols', 'idea, light, suggestion, lighting'),
    entry('🔌', 'symbols', 'power, plug, connection, electricity'),
    entry('💻', 'symbols', 'computer, laptop, it'),
    entry('📱', 'symbols', 'phone, smartphone, mobile, app'),
    entry('📺', 'symbols', 'screen, display, monitor, television'),
    entry('🖥️', 'symbols', 'terminal, desktop, workstation, kiosk'),
    entry('🔊', 'symbols', 'loudspeaker, sound, public address, loud'),
    entry('📡', 'symbols', 'broadcast, radio, streaming, antenna'),
    entry('🔋', 'symbols', 'battery, charge, energy'),
    entry('🚨', 'symbols', 'alarm, emergency, urgent, siren'),
    entry('⚠️', 'symbols', 'warning, caution, notice'),
    entry('ℹ️', 'symbols', 'information, info, explanation'),
    entry('❓', 'symbols', 'question, unclear, query'),
    entry('❗', 'symbols', 'important, urgent, exclamation'),
    entry('➕', 'symbols', 'add, new, plus, create'),
    entry('➖', 'symbols', 'remove, minus, subtract, less'),
    entry('🔄', 'symbols', 'repeat, series, recurrence, refresh'),
    entry('🖇️', 'symbols', 'link, connection, linked paperclips'),
    entry('🧩', 'symbols', 'module, building block, extension, piece'),
];

/** A symbol without its emoji variation selectors, so `🏋` and `🏋️` are one key. */
const bare = (symbol: string) => symbol.replace(/[\uFE0E\uFE0F]/g, '');

/** `foldSearch`: lower-case, diacritics stripped, `ß` as `ss`, so `Zubehör` and `zubehor` meet. */
function fold(value: string): string {
    return foldSearch(value);
}

/**
 * The second spelling `digraphs` adds: lower-case, `ä`, `ö` and `ü` written as `ae`, `oe` and
 * `ue`, `ß` as `ss`, and any other diacritic stripped, so `Bäume` and `baeume` meet. Decomposed
 * first, so an umlaut typed as a letter and a combining diaeresis folds the same way.
 */
function expand(value: string): string {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/([aou])\u0308/g, '$1e')
        .replace(/ß/g, 'ss')
        .replace(/\p{M}/gu, '');
}

/** The spellings a term or a key is compared in: today's one, and the expanded one with `digraphs`. */
function spellings(value: string, digraphs: boolean): string[] {
    const folded = fold(value);
    if (!digraphs) {
        return [folded];
    }
    const expanded = expand(value);
    return expanded === folded ? [folded] : [folded, expanded];
}

/** The rank of one entry against one term: 0 for a key that starts with it, 1 for one that merely holds it, null for no match. */
function rank(terms: readonly string[], term: string): number | null {
    let best: number | null = null;
    for (const word of terms) {
        if (word.startsWith(term)) {
            return 0;
        }
        if (word.includes(term)) {
            best = 1;
        }
    }
    return best;
}

/**
 * The entries a query matches, best first. A blank query returns everything in group order.
 *
 * Matching is by substring, because a word is often glued to another and `ball` should find
 * `football`; noise across a word boundary is answered by ranking and not by a cleverer match,
 * so a key that STARTS with the term sorts ahead of one that merely holds it. Every
 * whitespace-separated term must match, though not the same key. A term is tested against the
 * entry's keys, its optional `name` (a word the caller chose) and against the NAME of its
 * group, which the caller hands in (`names` maps a
 * group to its visible name in the language in use), so the catalogue carries no wording of its
 * own and a search in another language needs no change here. `extraKeys` maps a symbol to
 * further terms, which ADD to its own keys. The symbol itself is not matched. `set` swaps in a
 * consumer's own symbols and group order for the built-in ones (see `resolveGroupOrder`).
 *
 * `set.digraphs` (`false` when absent) compares every term and every key in a second spelling as
 * well, with `ä`, `ö` and `ü` written `ae`, `oe` and `ue`: a term matches a key when either of its
 * spellings is found in either of the key's, at the better rank of the two. So `baeume`, `bäume`
 * and `baume` all find a key `bäume`, and `bäume` finds a key spelled `baeume`. It only adds
 * matches: no query that matches without it stops matching with it.
 */
export function searchIcons(
    query: string,
    names: Partial<Record<string, string | undefined>>,
    extraKeys: Readonly<Record<string, readonly string[]>> = {},
    set: { icons?: readonly IconEntry[]; groupOrder?: readonly string[]; digraphs?: boolean } = {},
): IconEntry[] {
    const digraphs = set.digraphs ?? false;
    const extra = new Map(Object.entries(extraKeys).map(([k, v]) => [bare(k), v] as const));
    // Split before folding, so each term keeps both of its spellings together.
    const terms = query
        .split(/\s+/)
        .filter((term) => fold(term) !== '')
        .map((term) => spellings(term, digraphs));
    // Without a set of its own the catalogue and its order are the built-in ones.
    const icons = set.icons ?? ICONS;
    const order = resolveGroupOrder(set.icons, set.groupOrder);
    const ordered = [...icons].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
    if (terms.length === 0) {
        return ordered;
    }
    const scored: { entry: IconEntry; total: number }[] = [];
    for (const entry of ordered) {
        const haystack = [
            ...entry.keys,
            ...(entry.name ? [entry.name] : []),
            ...(extra.get(bare(entry.symbol)) ?? []),
            names[entry.group] ?? '',
        ]
            .flatMap((key) => spellings(key, digraphs))
            .filter(Boolean);
        let total = 0;
        let hit = true;
        for (const term of terms) {
            // A term matches in either of its spellings, and takes the better rank of the two.
            const ranks = term
                .map((spelling) => rank(haystack, spelling))
                .filter((r): r is number => r !== null);
            const found = ranks.length > 0 ? Math.min(...ranks) : null;
            if (found === null) {
                hit = false;
                break;
            }
            total += found;
        }
        if (hit) {
            scored.push({ entry, total });
        }
    }
    // `sort` is stable, so group order and then catalogue order decide within a rank.
    return scored.sort((a, b) => a.total - b.total).map((s) => s.entry);
}

/**
 * A set with its group ids renamed, for an application that stores groups under ids of its own:
 * the built-in catalogue (or `icons`) with each entry's group passed through `mapping`, an id the
 * mapping does not name kept as it is, and the order carried over to the new ids. Several groups
 * mapped onto one id take the place of the first of them, and their symbols follow in catalogue
 * order. Spread the result onto the picker's `icons` and `groupOrder`; the headings for the new
 * ids are the picker's `groupNames`. The catalogue itself is not changed.
 */
export function remapIconGroups(
    mapping: Readonly<Partial<Record<IconGroup, string>>>,
    icons?: readonly IconEntry[],
): { icons: IconEntry[]; groupOrder: string[] } {
    const rename = (group: string): string =>
        Object.hasOwn(mapping, group) ? (mapping[group as IconGroup] ?? group) : group;
    const groupOrder: string[] = [];
    for (const group of resolveGroupOrder(icons)) {
        const next = rename(group);
        if (!groupOrder.includes(next)) {
            groupOrder.push(next);
        }
    }

    return {
        icons: (icons ?? ICONS).map((entry) => ({ ...entry, group: rename(entry.group) })),
        groupOrder,
    };
}
