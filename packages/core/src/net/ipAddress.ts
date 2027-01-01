/*
 * IP addresses, networks and ranges of both versions: reading what a person typed, writing it in one
 * clean form, and asking how two of them lie to each other. An address is a `bigint`, because an
 * IPv6 one does not fit a number. Framework-free, so a form, a table and a server read one rule.
 */

/** The version of the internet protocol an address belongs to. */
export type IpVersion = 4 | 6;

/** What a text can name: one address, a network, or a range from one address to another. */
export type IpKind = 'address' | 'network' | 'range';

/** One address. */
export interface IpAddress {
    version: IpVersion;
    value: bigint;
}

/** The addresses from `first` to `last`, both included. */
export interface IpBlock {
    version: IpVersion;
    first: bigint;
    last: bigint;
}

/** An address, a network or a range, with its one clean spelling. */
export interface IpEntry extends IpBlock {
    kind: IpKind;
    /** `192.0.2.1`, `192.0.2.0/24` or `192.0.2.10-192.0.2.50`. */
    text: string;
    /** A network's prefix length. */
    prefix?: number;
}

/** What an address is for, by the block it lies in. */
export type IpScope =
    'public' | 'private' | 'loopback' | 'link-local' | 'multicast' | 'documentation' | 'reserved';

/** Why `readIp` took no value from a text. */
export type IpRefusalReason =
    | 'unreadable'
    | 'kind'
    | 'leading-zero'
    | 'part'
    | 'zone'
    | 'mask'
    | 'prefix'
    | 'needs-prefix'
    | 'host-part'
    | 'version'
    | 'mixed'
    | 'reversed'
    | 'within'
    | 'excluded'
    | 'too-large'
    | 'too-small';

/** What `readIp` takes and how it treats an address given for its network. */
export interface ReadIpOptions {
    /** What is taken: one address when not given. */
    kinds?: readonly IpKind[];
    /** The versions taken: both when not given. */
    versions?: readonly IpVersion[];
    /**
     * An address inside a network (`192.0.2.37/24`): `mask` makes it the network, `refuse` refuses
     * it, `keep` keeps the address beside the prefix. `mask` when not given.
     */
    hostPart?: 'mask' | 'refuse' | 'keep';
    /** Networks, ranges or addresses the entry must lie in, in any one of them. */
    within?: string | readonly string[];
    /** Networks, ranges or addresses the entry must not touch. */
    exclude?: string | readonly string[];
    /** The shortest prefix taken, so the largest network; one number, or one per version. */
    minPrefix?: number | Partial<Record<IpVersion, number>>;
    /** The longest prefix taken, so the smallest network; one number, or one per version. */
    maxPrefix?: number | Partial<Record<IpVersion, number>>;
}

/** What `readIp` made of a text. */
export type IpReading =
    | { kind: 'empty' }
    | { kind: 'refused'; reason: IpRefusalReason; values: Record<string, string> }
    | (IpEntry & {
          /** Whether an address was given for its network, and masked. */
          masked: boolean;
      });

/** How many bits an address of a version has. */
export const IP_BITS: Readonly<Record<IpVersion, number>> = Object.freeze({ 4: 32, 6: 128 });

const ALL_KINDS: readonly IpKind[] = ['address', 'network', 'range'];

type Parsed = IpAddress | { fault: IpRefusalReason; part?: string };

function parse4(text: string): Parsed {
    const parts = text.split('.');
    if (parts.length !== 4 || parts.some((part) => !/^\d+$/.test(part))) {
        return { fault: 'unreadable' };
    }
    let value = 0n;
    for (const part of parts) {
        // `010` is eight to some programs and ten to others.
        if (part.length > 1 && part.startsWith('0')) return { fault: 'leading-zero' };
        if (part.length > 3 || Number(part) > 255) return { fault: 'part', part };
        value = (value << 8n) | BigInt(part);
    }
    return { version: 4, value };
}

function parse6(text: string): Parsed {
    let source = text;
    const tail = /^(.*:)(\d+(?:\.\d+)+)$/.exec(source);
    if (tail) {
        const four = parse4(tail[2]!);
        if ('fault' in four) return four;
        source = `${tail[1]}${(four.value >> 16n).toString(16)}:${(four.value & 0xffffn).toString(16)}`;
    }
    const halves = source.split('::');
    if (halves.length > 2) return { fault: 'unreadable' };
    const groups = (half: string | undefined) => (half ? half.split(':') : []);
    const head = groups(halves[0]);
    const rest = groups(halves[1]);
    const missing = 8 - head.length - rest.length;
    if (halves.length === 2 ? missing < 1 : missing !== 0) return { fault: 'unreadable' };
    let value = 0n;
    for (const group of [...head, ...Array<string>(missing).fill('0'), ...rest]) {
        if (!/^[0-9a-f]{1,4}$/i.test(group)) return { fault: 'unreadable' };
        value = (value << 16n) | BigInt(`0x${group}`);
    }
    return { version: 6, value };
}

const parse = (text: string): Parsed => (text.includes(':') ? parse6(text) : parse4(text));

/** Reads one address of either version, or `null`. Nothing around it is taken. */
export function parseIpAddress(text: string): IpAddress | null {
    const parsed = parse(text.trim());
    return 'fault' in parsed ? null : parsed;
}

const group4 = (value: bigint) =>
    [24n, 16n, 8n, 0n].map((shift) => String((value >> shift) & 255n)).join('.');

/**
 * Writes an address in its one clean form: an IPv6 one in lower case with its longest run of
 * zeros as `::` (RFC 5952), and one that carries an IPv4 address with that address at its end.
 */
export function formatIpAddress({ version, value }: IpAddress): string {
    if (version === 4) return group4(value);
    if (value >> 32n === 0xffffn) return `::ffff:${group4(value & 0xffffffffn)}`;
    const groups = Array.from({ length: 8 }, (_, index) =>
        ((value >> BigInt((7 - index) * 16)) & 0xffffn).toString(16),
    );
    let start = -1;
    let length = 1;
    for (let from = 0; from < 8; from += 1) {
        let to = from;
        while (to < 8 && groups[to] === '0') to += 1;
        if (to - from > length) {
            start = from;
            length = to - from;
        }
    }
    if (start < 0) return groups.join(':');
    return `${groups.slice(0, start).join(':')}::${groups.slice(start + length).join(':')}`;
}

/** The mask of a prefix length, as a number. */
export function ipMask(version: IpVersion, prefix: number): bigint {
    const bits = BigInt(IP_BITS[version]);
    const all = (1n << bits) - 1n;
    return all ^ (all >> BigInt(prefix));
}

/** An IPv4 prefix length as a subnet mask: `24` is `255.255.255.0`. */
export function ipNetmask(prefix: number): string {
    return group4(ipMask(4, prefix));
}

/** The prefix length of an IPv4 subnet mask, or `null` for a text that is none (one with gaps). */
export function ipPrefixOfMask(mask: string): number | null {
    const parsed = parse4(mask);
    if ('fault' in parsed) return null;
    for (let prefix = 0; prefix <= 32; prefix += 1) {
        if (ipMask(4, prefix) === parsed.value) return prefix;
    }
    return null;
}

/** The network an address lies in, given the length of its prefix. */
export function ipNetwork({ version, value }: IpAddress, prefix: number): IpEntry {
    const mask = ipMask(version, prefix);
    const first = value & mask;
    const last = first | ((1n << BigInt(IP_BITS[version] - prefix)) - 1n);
    const text = `${formatIpAddress({ version, value: first })}/${prefix}`;
    return { kind: 'network', version, first, last, prefix, text };
}

/** Whether every address of `inner` lies in `outer`. Two versions never do. */
export function ipContains(outer: IpBlock, inner: IpBlock): boolean {
    return (
        outer.version === inner.version && inner.first >= outer.first && inner.last <= outer.last
    );
}

/** Whether two blocks share an address. */
export function ipOverlaps(a: IpBlock, b: IpBlock): boolean {
    return a.version === b.version && a.first <= b.last && b.first <= a.last;
}

/** How many addresses a block holds. */
export function ipCount({ first, last }: IpBlock): bigint {
    return last - first + 1n;
}

/**
 * The addresses of a block a device can take. An IPv4 network gives up its first (its own name) and
 * its last (the broadcast), except a `/31` and a `/32`; everything else is usable whole.
 */
export function ipUsable(entry: IpEntry): IpBlock {
    const { kind, version, first, last, prefix = 0 } = entry;
    const ends = kind === 'network' && version === 4 && prefix < 31;
    return ends ? { version, first: first + 1n, last: last - 1n } : { version, first, last };
}

/** The fewest networks that make up a block, in order. A range that is one network gives one. */
export function ipRangeToNetworks({ version, first, last }: IpBlock): IpEntry[] {
    const bits = IP_BITS[version];
    const networks: IpEntry[] = [];
    let at = first;
    while (at <= last) {
        let size = 0;
        while (size < bits) {
            const next = 1n << BigInt(size + 1);
            if (at % next !== 0n || at + next - 1n > last) break;
            size += 1;
        }
        networks.push(ipNetwork({ version, value: at }, bits - size));
        at += 1n << BigInt(size);
    }
    return networks;
}

const SCOPES: readonly (readonly [string, IpScope])[] = [
    ['10.0.0.0/8', 'private'],
    ['172.16.0.0/12', 'private'],
    ['192.168.0.0/16', 'private'],
    ['127.0.0.0/8', 'loopback'],
    ['169.254.0.0/16', 'link-local'],
    ['224.0.0.0/4', 'multicast'],
    ['192.0.2.0/24', 'documentation'],
    ['198.51.100.0/24', 'documentation'],
    ['203.0.113.0/24', 'documentation'],
    ['0.0.0.0/8', 'reserved'],
    ['100.64.0.0/10', 'reserved'],
    ['198.18.0.0/15', 'reserved'],
    ['240.0.0.0/4', 'reserved'],
    ['fc00::/7', 'private'],
    ['::1/128', 'loopback'],
    ['fe80::/10', 'link-local'],
    ['ff00::/8', 'multicast'],
    ['2001:db8::/32', 'documentation'],
    ['::/128', 'reserved'],
];

/** What a block is for, or `null` where it holds addresses of more than one kind. */
export function ipScope(block: IpBlock): IpScope | null {
    for (const [text, scope] of SCOPES) {
        const known = parseIpEntry(text)!;
        if (ipContains(known, block)) return scope;
        if (ipOverlaps(known, block)) return null;
    }
    return 'public';
}

const listOf = (given: string | readonly string[] | undefined): readonly string[] =>
    given === undefined ? [] : typeof given === 'string' ? [given] : given;

const limitOf = (
    limit: number | Partial<Record<IpVersion, number>> | undefined,
    version: IpVersion,
): number | undefined => (typeof limit === 'number' ? limit : limit?.[version]);

const EXAMPLES: Record<IpVersion, Record<IpKind, string>> = {
    4: { address: '192.0.2.10', network: '192.0.2.0/24', range: '192.0.2.10-50' },
    6: { address: '2001:db8::10', network: '2001:db8::/64', range: '2001:db8::10-2001:db8::50' },
};

/** What `readIp` takes under these options, as texts a person can copy: one per kind. */
export function ipExamples(options: Pick<ReadIpOptions, 'kinds' | 'versions'> = {}): string[] {
    const version = (options.versions ?? [4, 6]).includes(4) ? 4 : 6;
    return (options.kinds ?? ['address']).map((kind) => EXAMPLES[version][kind]);
}

/**
 * Reads an address, a network or a range of either version. A network takes a prefix length or a
 * subnet mask, after a slash or a space; a range is written with a hyphen, and an IPv4 one may name
 * only the last number of its end (`192.0.2.10-50`). A comma is read as a dot, because a number
 * pad may have no dot. What it takes comes back with its one clean spelling; what it refuses, with
 * the reason and the values its message names. A zone (`fe80::1%en0`) is refused: it names a
 * network card of one device.
 */
export function readIp(text: string, options: ReadIpOptions = {}): IpReading {
    const source = text.trim().replaceAll(',', '.');
    if (source === '') return { kind: 'empty' };
    const kinds = options.kinds ?? ['address'];
    const versions = options.versions ?? [4, 6];
    const examples = ipExamples(options).join(', ');
    const refused = (
        reason: IpRefusalReason,
        values: Record<string, string> = {},
    ): Extract<IpReading, { kind: 'refused' }> => ({
        kind: 'refused',
        reason,
        values: { examples, ...values },
    });
    const fault = (parsed: { fault: IpRefusalReason; part?: string }) =>
        refused(parsed.fault, parsed.part === undefined ? {} : { part: parsed.part });

    if (source.includes('%')) return refused('zone');

    const range = /^(\S+?)\s*[-–]\s*(\S+)$/.exec(source);
    const network = /^([^\s/]+)(?:\s*\/\s*|\s+)([^\s/]+)$/.exec(source);
    let entry: IpEntry;
    let masked = false;
    // What `exclude` is held against: the entry, or the one address `keep` leaves in a network.
    let held: IpBlock | undefined;

    if (range) {
        const from = parse(range[1]!);
        if ('fault' in from) return fault(from);
        const short = from.version === 4 && /^\d+$/.test(range[2]!);
        const to = parse(short ? range[1]!.replace(/\d+$/, range[2]!) : range[2]!);
        if ('fault' in to) return fault(to);
        if (!kinds.includes('range')) return refused('kind');
        if (from.version !== to.version) return refused('mixed');
        if (from.value > to.value) return refused('reversed');
        entry = {
            kind: 'range',
            version: from.version,
            first: from.value,
            last: to.value,
            text: `${formatIpAddress(from)}-${formatIpAddress(to)}`,
        };
    } else if (network) {
        const address = parse(network[1]!);
        if ('fault' in address) return fault(address);
        const { version } = address;
        const size = network[2]!;
        const bits = IP_BITS[version];
        let prefix: number | null;
        if (/^\d+$/.test(size) || version === 6) {
            prefix = /^\d{1,3}$/.test(size) && Number(size) <= bits ? Number(size) : null;
            if (prefix === null) return refused('prefix', { max: String(bits) });
        } else {
            prefix = ipPrefixOfMask(size);
            if (prefix === null) return refused('mask', { mask: size });
        }
        if (!kinds.includes('network')) return refused('kind');
        entry = ipNetwork(address, prefix);
        if (!versions.includes(version))
            return refused('version', { version: String(versions[0]) });
        const least = limitOf(options.minPrefix, version);
        const most = limitOf(options.maxPrefix, version);
        if (least !== undefined && prefix < least) {
            return refused('too-large', { prefix: String(least) });
        }
        if (most !== undefined && prefix > most) {
            return refused('too-small', { prefix: String(most) });
        }
        if (address.value !== entry.first) {
            const host = formatIpAddress(address);
            if (options.hostPart === 'refuse') {
                return refused('host-part', { address: host, network: entry.text });
            }
            if (options.hostPart === 'keep') {
                entry = { ...entry, text: `${host}/${prefix}` };
                held = { version, first: address.value, last: address.value };
            } else masked = true;
        }
    } else {
        const address = parse(source);
        if ('fault' in address) return fault(address);
        const clean = formatIpAddress(address);
        if (!kinds.includes('address')) {
            return kinds.includes('network')
                ? refused('needs-prefix', {
                      example: `${clean}/${address.version === 4 ? 24 : 64}`,
                  })
                : refused('kind');
        }
        entry = {
            kind: 'address',
            version: address.version,
            first: address.value,
            last: address.value,
            text: clean,
        };
    }

    if (!versions.includes(entry.version)) {
        return refused('version', { version: String(versions[0]) });
    }
    const within = listOf(options.within);
    if (
        within.length > 0 &&
        !within.some((text) => {
            const outer = parseIpEntry(text);
            return outer !== null && ipContains(outer, entry);
        })
    ) {
        return refused('within', { networks: within.join(', ') });
    }
    for (const text of listOf(options.exclude)) {
        const taken = parseIpEntry(text);
        if (taken !== null && ipOverlaps(taken, held ?? entry))
            return refused('excluded', { entry: text });
    }
    return { ...entry, masked };
}

/** Reads an address, a network or a range of either version with no limit, or `null`. */
export function parseIpEntry(text: string): IpEntry | null {
    const reading = readIp(text, { kinds: ALL_KINDS });
    if (reading.kind === 'empty' || reading.kind === 'refused') return null;
    const { kind, version, first, last, text: clean, prefix } = reading;
    const entry = { kind, version, first, last, text: clean };
    return prefix === undefined ? entry : { ...entry, prefix };
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const COUNT_LIMIT = 10n ** 15n;

/**
 * A count of addresses for a person: grouped as the language groups it, and past a thousand
 * million million, where nobody reads the digits, rounded to `≈ 1.8 × 10¹⁹`.
 */
export function formatIpCount(count: bigint, locale?: string): string {
    if (count < COUNT_LIMIT) return new Intl.NumberFormat(locale).format(count);
    let exponent = count.toString().length - 1;
    let mantissa = Math.round(Number(count) / 10 ** (exponent - 1)) / 10;
    if (mantissa >= 10) {
        mantissa = 1;
        exponent += 1;
    }
    const figure = new Intl.NumberFormat(locale, { minimumFractionDigits: 1 }).format(mantissa);
    const power = [...String(exponent)].map((digit) => SUPERSCRIPT[Number(digit)]).join('');
    return `≈\u00a0${figure}\u00a0×\u00a010${power}`;
}

/**
 * Takes out of a text what no address, network or range can hold, and makes a comma a dot, because a
 * number pad may have no dot. For what is typed: a pasted text is better left whole, where a
 * dropped letter would join the digits beside it.
 */
export function cleanIpText(text: string): string {
    return text.replaceAll(',', '.').replace(/[^0-9a-fA-F:./%\s–-]/g, '');
}

/** One size a network can take, for the list at the end of a field. */
export interface IpSizeChoice {
    prefix: number;
    /** The subnet mask of an IPv4 size, else the empty string. */
    mask: string;
    /** How many addresses a device can take. */
    usable: bigint;
    /** The address as typed with this size, to be read by `readIp`. */
    text: string;
}

/**
 * The sizes the network of a typed address can take, the smallest network first, and the size the
 * text names now. `null` for a text that is no single address or network, which has no size to
 * choose. Without limits an IPv4 list goes from `/32` to `/8` and an IPv6 one from `/128` to `/32`
 * in the steps networks are handed out in; the size named now is always one of them.
 */
export function ipSizeChoices(
    text: string,
    options: Pick<ReadIpOptions, 'versions' | 'within' | 'minPrefix' | 'maxPrefix'> = {},
): { prefix: number | null; choices: IpSizeChoice[] } | null {
    const entry = parseIpEntry(text);
    const address = parseIpAddress(text.replaceAll(',', '.').trim().split(/[\s/]/)[0]!);
    if (entry === null || address === null || entry.kind === 'range') return null;
    const { version } = address;
    if (!(options.versions ?? [4, 6]).includes(version)) return null;
    const now = entry.prefix ?? null;
    const least = limitOf(options.minPrefix, version) ?? (version === 4 ? 8 : 32);
    const most = limitOf(options.maxPrefix, version) ?? IP_BITS[version];
    const within = listOf(options.within).map(parseIpEntry);
    const typed = formatIpAddress(address);
    const choices: IpSizeChoice[] = [];
    for (let prefix = IP_BITS[version]; prefix >= 0; prefix -= 1) {
        const network = ipNetwork(address, prefix);
        const step = version === 4 ? 1 : prefix > 64 ? 8 : 4;
        const offered =
            prefix >= least &&
            prefix <= most &&
            (prefix % step === 0 || prefix === least || prefix === most) &&
            (within.length === 0 || within.some((outer) => outer && ipContains(outer, network)));
        if (!offered && prefix !== now) continue;
        choices.push({
            prefix,
            mask: version === 4 ? ipNetmask(prefix) : '',
            usable: ipCount(ipUsable(network)),
            text: `${typed}/${prefix}`,
        });
    }
    return { prefix: now, choices };
}

/** The one network a range is, or `null` where it takes more than one to make it up. */
export function ipRangeAsNetwork(block: IpBlock): IpEntry | null {
    const count = ipCount(block);
    if ((count & (count - 1n)) !== 0n || block.first % count !== 0n) return null;
    return ipNetwork(
        { version: block.version, value: block.first },
        IP_BITS[block.version] - (count.toString(2).length - 1),
    );
}
