/*
 * Domains and web addresses: reading what a person typed or pasted, writing it in one clean form, and
 * saying what was wrong with it. No server is asked, so a domain that reads well may not exist.
 * Framework-free, and it needs only the platform's `URL`, so a browser and a server read one rule.
 */
import { parseIpAddress } from './ipAddress';

/** The scheme of a web address. */
export type WebScheme = 'https' | 'http';

/** Why `readWebAddress` took no value from a text. */
export type WebAddressRefusalReason =
    | 'unreadable'
    | 'scheme'
    | 'other-scheme'
    | 'credentials'
    | 'domain-only'
    | 'port'
    | 'rest'
    | 'ip'
    | 'short'
    | 'wildcard'
    | 'wildcard-place'
    | 'empty-part'
    | 'space'
    | 'character'
    | 'hyphen'
    | 'part-length'
    | 'length'
    | 'within'
    | 'levels'
    | 'no-subdomain'
    | 'front';

/** What `readWebAddress` takes. */
export interface ReadWebAddressOptions {
    /** `domain` takes a domain alone, `url` a whole web address. `url` when not given. */
    kind?: 'domain' | 'url';
    /** The schemes taken, the preferred one first: `https` alone when not given. */
    schemes?: readonly WebScheme[];
    /** The scheme of an address typed without one: the first of `schemes` when not given. */
    scheme?: WebScheme;
    /** An address with a web scheme that is not taken: `change` gives it the first of `schemes`. */
    otherScheme?: 'change' | 'refuse';
    /** A whole address where a domain is asked for: `take` keeps its domain. */
    wholeAddress?: 'take' | 'refuse';
    /** The domain the text must be or lie under, such as `example.com`. */
    within?: string;
    /** With `within`, only the part in front of it is typed: `shop` is `shop.example.com`. */
    suffix?: boolean;
    /**
     * Finds the registered domain of a host (`example.co.uk` of `shop.example.co.uk`), for a caller
     * who has the public list of endings. It is what the levels are counted under without `within`.
     */
    registrable?: (host: string) => string | null | undefined;
    /** The most levels in front of the domain, `0` for none. Needs `within` or `registrable`. */
    maxLevels?: number;
    /** Takes `*.example.com`, in a domain only. */
    wildcard?: boolean;
    /** Takes an IP address as the host, an IPv6 one in brackets. */
    allowIp?: boolean;
    /** Takes a host of one part, such as `localhost` or `printer`. */
    allowShort?: boolean;
    /** Takes a path, a query and a fragment. True when not given. */
    path?: boolean;
    /** Takes a port. True when not given. */
    port?: boolean;
}

/** A domain or a web address, as `readWebAddress` took it. */
export interface WebAddress {
    kind: 'domain' | 'url';
    /** The value: the host in lower case and in its technical form, with the scheme for a `url`. */
    text: string;
    /** The same with the letters as they were typed (`fahrräder.example`). */
    shown: string;
    /** The scheme of a `url`. */
    scheme?: WebScheme;
    /** The host in its technical form. */
    host: string;
    /** The registered domain the levels are counted under, where it is known. */
    domain?: string;
    /** What stands in front of `domain`, or the empty string. */
    subdomain?: string;
    /** How many parts `subdomain` has. */
    levels?: number;
    /** What was changed on the way: the scheme, or a whole address cut to its domain. */
    changed: 'scheme' | 'domain' | null;
    /** Whether the host has letters beyond ASCII, so that `text` and `shown` differ. */
    international: boolean;
}

/** What `readWebAddress` made of a text. */
export type WebAddressReading =
    | { kind: 'empty' }
    | { kind: 'refused'; reason: WebAddressRefusalReason; values: Record<string, string> }
    | WebAddress;

type Refused = Extract<WebAddressReading, { kind: 'refused' }>;

const refused = (
    reason: WebAddressRefusalReason,
    values: Record<string, string> = {},
): Refused => ({
    kind: 'refused',
    reason,
    values,
});

/** A domain in its technical form, `xn--…` for letters beyond ASCII, in lower case. */
function technical(domain: string): string {
    const name = domain.trim().toLowerCase().replace(/\.$/, '');
    if (!/[^\0-\x7f]/.test(name)) return name;
    try {
        return new URL(`https://${name}`).hostname;
    } catch {
        return name;
    }
}

const DEFAULT_PORT: Record<WebScheme, string> = { https: '443', http: '80' };

/** An outline of a host: its technical form and the letters as typed, or why it is refused. */
function readHost(
    typed: string,
    options: ReadWebAddressOptions,
    example: string,
): { host: string; shown: string } | Refused {
    let shown = typed.toLowerCase().replace(/\.$/, '');
    if (shown === '') return refused('unreadable', { example });
    if (shown.startsWith('[') && shown.endsWith(']')) {
        if (options.allowIp !== true) return refused('ip', { example });
        const address = parseIpAddress(shown.slice(1, -1));
        if (address === null) return refused('unreadable', { example });
        // The platform's own spelling, which is what a request would carry.
        const host = new URL(`http://${shown}`).hostname;
        return { host, shown: host };
    }
    let star = '';
    if (shown.startsWith('*.')) {
        if (options.wildcard !== true || options.kind !== 'domain') return refused('wildcard');
        star = '*.';
        shown = shown.slice(2);
    }
    if (shown.includes('*')) {
        return refused(options.wildcard === true ? 'wildcard-place' : 'wildcard');
    }
    if (/\s/.test(shown)) return refused('space');
    const wrong = /[^\p{L}\p{N}\p{M}.-]/u.exec(shown);
    if (wrong) return refused('character', { character: wrong[0] });
    if (shown.startsWith('.') || shown.includes('..')) return refused('empty-part');

    let host = shown;
    if (/[^\0-\x7f]/.test(shown)) {
        try {
            host = new URL(`https://${shown}`).hostname;
        } catch {
            return refused('unreadable', { example });
        }
    }
    if (/^[\d.]+$/.test(host)) {
        if (parseIpAddress(host) === null) return refused('unreadable', { example });
        return options.allowIp === true && star === ''
            ? { host, shown: host }
            : refused('ip', { example });
    }
    const parts = host.split('.');
    for (const part of parts) {
        if (part.length > 63) return refused('part-length');
        if (part.startsWith('-') || part.endsWith('-')) return refused('hyphen', { part });
    }
    if (parts.length < 2 && options.allowShort !== true) {
        return refused('short', { example: `${shown}.com` });
    }
    // An ending of digits is an address to a browser, never a domain.
    if (/^\d+$/.test(parts.at(-1)!)) return refused('unreadable', { example });
    if (host.length > 253) return refused('length');
    return { host: star + host, shown: star + shown };
}

/**
 * Reads a domain, or a whole web address. The host comes back in lower case, without a dot at its end
 * and in its technical form (`xn--…` for letters beyond ASCII); an address without a path loses its
 * last slash, and a port that is the scheme's own goes. A name or a password in the address is
 * refused, so that no secret is stored with it. What it refuses comes back with the reason and the
 * values its message names.
 */
export function readWebAddress(
    text: string,
    options: ReadWebAddressOptions = {},
): WebAddressReading {
    const source = text.trim();
    if (source === '') return { kind: 'empty' };
    const kind = options.kind ?? 'url';
    const schemes = options.schemes ?? ['https'];
    // The spelling given is what is said and added; its technical form is what is compared.
    const within = options.within?.trim().toLowerCase().replace(/\.$/, '');
    const base = within === undefined ? undefined : technical(within);
    const example = within === undefined ? 'shop.example.com' : `shop.${within}`;

    const given = /^([a-z][a-z0-9+.-]*):\/\/(.*)$/is.exec(source);
    const typedScheme = given?.[1]!.toLowerCase();
    if (typedScheme !== undefined && typedScheme !== 'https' && typedScheme !== 'http') {
        return refused('scheme', { schemes: schemes.join(', ') });
    }
    const [, authority = '', after = ''] = /^([^/?#]*)(.*)$/s.exec(given ? given[2]! : source)!;
    if (authority.includes('@')) return refused('credentials');
    const [, typedHost = '', typedPort = ''] = /^(.*?)(?::(\d*))?$/s.exec(authority)!;

    const bare = typedHost.toLowerCase().replace(/\.$/, '');
    const front = kind === 'domain' && options.suffix === true && within !== undefined;
    if (front && (bare === within || bare === base)) return refused('front', { domain: within });
    const read = readHost(
        front && typedHost !== '' && !bare.endsWith(`.${within}`) && !bare.endsWith(`.${base}`)
            ? `${typedHost}.${within}`
            : typedHost,
        { ...options, kind },
        example,
    );
    if ('reason' in read) return read;
    const { host, shown } = read;
    if (typedPort !== '' && Number(typedPort) > 65535) return refused('port', { max: '65535' });

    const result: WebAddress = {
        kind,
        text: host,
        shown,
        host,
        changed: null,
        international: host !== shown,
    };

    if (kind === 'domain') {
        if (typedScheme !== undefined || typedPort !== '' || (after !== '' && after !== '/')) {
            if (options.wholeAddress === 'refuse') return refused('domain-only', { domain: shown });
            result.changed = 'domain';
        }
    } else {
        let scheme = typedScheme ?? options.scheme ?? schemes[0]!;
        let port = typedPort === DEFAULT_PORT[scheme] ? '' : typedPort;
        let rest: string;
        try {
            const url = new URL(`${scheme}://${host}${after.startsWith('/') ? '' : '/'}${after}`);
            rest = `${url.pathname}${url.search}${url.hash}`;
        } catch {
            return refused('unreadable', { example });
        }
        if (rest === '/') rest = '';
        if (!schemes.includes(scheme)) {
            const address = `${schemes[0]}://${shown}${port && `:${port}`}${rest}`;
            if (options.otherScheme === 'refuse') {
                return refused('other-scheme', { scheme: schemes[0]!, address });
            }
            scheme = schemes[0]!;
            if (port === DEFAULT_PORT[scheme]) port = '';
            result.changed = 'scheme';
        }
        const extra = `${options.port === false && port !== '' ? `:${port}` : ''}${options.path === false ? rest : ''}`;
        if (extra !== '') return refused('rest', { rest: extra });
        const tail = `${port && `:${port}`}${rest}`;
        result.scheme = scheme;
        result.text = `${scheme}://${host}${tail}`;
        result.shown = `${scheme}://${shown}${tail}`;
    }

    // A wildcard stands for the names below the domain and is no level of its own.
    const named = host.replace(/^\*\./, '');
    if (within !== undefined && named !== base && !named.endsWith(`.${base}`)) {
        return refused('within', { domain: within });
    }
    const domain = base ?? options.registrable?.(named) ?? undefined;
    if (domain !== undefined && (named === domain || named.endsWith(`.${domain}`))) {
        result.domain = domain;
        result.subdomain = named === domain ? '' : named.slice(0, -domain.length - 1);
        result.levels = result.subdomain === '' ? 0 : result.subdomain.split('.').length;
        const most = options.maxLevels;
        if (most !== undefined && result.levels > most) {
            return most === 0
                ? refused('no-subdomain', { domain: within ?? domain })
                : refused('levels', {
                      max: String(most),
                      domain: within ?? domain,
                      count: String(result.levels),
                  });
        }
    }
    return result;
}

/**
 * The text a field shows for a value, where its scheme or its fixed domain stands beside the text:
 * the value without them. A value the fixed part would misstate, such as a domain outside
 * `within`, is shown whole.
 */
export function webAddressFieldText(
    shown: string,
    options: Pick<ReadWebAddressOptions, 'kind' | 'within' | 'suffix'> = {},
): string {
    if ((options.kind ?? 'url') === 'url') return shown.replace(/^https?:\/\//i, '');
    const within = options.within?.trim().toLowerCase().replace(/\.$/, '');
    if (options.suffix !== true || within === undefined) return shown;
    for (const end of [`.${within}`, `.${technical(within)}`]) {
        if (shown.toLowerCase().endsWith(end)) return shown.slice(0, -end.length);
    }
    return shown;
}

/** The scheme a web address begins with, or `null`. */
export function webSchemeOf(text: string): WebScheme | null {
    return (/^(https?):\/\//i.exec(text)?.[1]?.toLowerCase() as WebScheme | undefined) ?? null;
}
