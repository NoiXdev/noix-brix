import type { IpFieldLabels } from '../labels/ip-field';
import type { WebAddressFieldLabels } from '../labels/web-address-field';
import { formatLabel } from '../labels/format';
import {
    formatIpAddress,
    formatIpCount,
    ipCount,
    ipNetmask,
    ipRangeAsNetwork,
    ipScope,
    ipUsable,
    parseIpEntry,
    type IpRefusalReason,
    type IpScope,
    type IpVersion,
} from './ipAddress';
import type { WebAddressRefusalReason } from './webAddress';

const IP: Record<IpRefusalReason, keyof IpFieldLabels> = {
    unreadable: 'ipFieldUnreadable',
    kind: 'ipFieldKind',
    'leading-zero': 'ipFieldLeadingZero',
    part: 'ipFieldPart',
    zone: 'ipFieldZone',
    mask: 'ipFieldMask',
    prefix: 'ipFieldPrefix',
    'needs-prefix': 'ipFieldNeedsPrefix',
    'host-part': 'ipFieldHostPart',
    version: 'ipFieldVersion',
    mixed: 'ipFieldMixed',
    reversed: 'ipFieldReversed',
    within: 'ipFieldWithin',
    excluded: 'ipFieldExcluded',
    'too-large': 'ipFieldTooLarge',
    'too-small': 'ipFieldTooSmall',
};

const SCOPE: Record<IpScope, keyof IpFieldLabels> = {
    public: 'ipFieldScopePublic',
    private: 'ipFieldScopePrivate',
    loopback: 'ipFieldScopeLoopback',
    'link-local': 'ipFieldScopeLinkLocal',
    multicast: 'ipFieldScopeMulticast',
    documentation: 'ipFieldScopeDocumentation',
    reserved: 'ipFieldScopeReserved',
};

const WEB: Record<WebAddressRefusalReason, keyof WebAddressFieldLabels> = {
    unreadable: 'webAddressUnreadable',
    scheme: 'webAddressScheme',
    'other-scheme': 'webAddressOtherScheme',
    credentials: 'webAddressCredentials',
    'domain-only': 'webAddressDomainOnly',
    port: 'webAddressPort',
    rest: 'webAddressRest',
    ip: 'webAddressIp',
    short: 'webAddressShort',
    wildcard: 'webAddressWildcard',
    'wildcard-place': 'webAddressWildcardPlace',
    'empty-part': 'webAddressEmptyPart',
    space: 'webAddressSpace',
    character: 'webAddressCharacter',
    hyphen: 'webAddressHyphen',
    'part-length': 'webAddressPartLength',
    length: 'webAddressLength',
    within: 'webAddressWithin',
    levels: 'webAddressLevels',
    'no-subdomain': 'webAddressNoSubdomain',
    front: 'webAddressFront',
};

/** The sentence for what `readIp` refused, in the words of `labels`. */
export function ipRefusalMessage(
    refusal: { reason: IpRefusalReason; values: Record<string, string> },
    labels: IpFieldLabels,
): string {
    return formatLabel(labels[IP[refusal.reason]], refusal.values);
}

/** The word for what a block of addresses is for. */
export function ipScopeLabel(scope: IpScope, labels: IpFieldLabels): string {
    return labels[SCOPE[scope]];
}

/** The sentence for what `readWebAddress` refused, in the words of `labels`. */
export function webAddressRefusalMessage(
    refusal: { reason: WebAddressRefusalReason; values: Record<string, string> },
    labels: WebAddressFieldLabels,
): string {
    return formatLabel(labels[WEB[refusal.reason]], refusal.values);
}

/** One row of an IP field's details. */
export interface IpDetail {
    label: string;
    value: string;
    /** Whether the value is a word or a count rather than an address. */
    plain: boolean;
}

/** What an IP field says under a value it holds. */
export interface IpPreview {
    version: IpVersion;
    /** The one line: a network's first and last address and its size, or a range's size. */
    line: string | null;
    /** The same in full, one row each. */
    details: IpDetail[];
}

/** Words a value an IP field holds, in the words of `labels`; `null` for a text that is none. */
export function ipPreview(text: string, labels: IpFieldLabels, locale: string): IpPreview | null {
    const entry = parseIpEntry(text);
    if (entry === null) return null;
    const { kind, version } = entry;
    const write = (value: bigint) => formatIpAddress({ version, value });
    const details: IpDetail[] = [];
    const row = (label: string, value: string, plain = false) =>
        details.push({ label, value, plain });
    const usable = ipUsable(entry);
    const count = formatIpCount(ipCount(usable), locale);
    let line: string | null = null;

    if (kind === 'network') {
        line = `${write(entry.first)} – ${write(entry.last)} · ${formatLabel(labels.ipFieldUsable, { count })}`;
        row(labels.ipFieldDetailNetwork, `${write(entry.first)}/${entry.prefix}`);
        if (version === 4) row(labels.ipFieldDetailMask, ipNetmask(entry.prefix!));
        if (usable.last !== entry.last) row(labels.ipFieldDetailBroadcast, write(entry.last));
    } else if (kind === 'address') {
        row(labels.ipFieldDetailAddress, entry.text);
    }
    if (kind !== 'address') {
        row(labels.ipFieldDetailFirst, write(usable.first));
        row(labels.ipFieldDetailLast, write(usable.last));
        row(
            kind === 'network' ? labels.ipFieldDetailUsable : labels.ipFieldDetailCount,
            count,
            true,
        );
    }
    if (kind === 'range') {
        const network = ipRangeAsNetwork(entry)?.text;
        line = formatLabel(labels.ipFieldCount, { count });
        if (network !== undefined) {
            line += ` · ${formatLabel(labels.ipFieldSame, { network })}`;
            row(labels.ipFieldDetailSame, network);
        }
    }
    const scope = ipScope(entry);
    if (scope !== null) row(labels.ipFieldDetailScope, ipScopeLabel(scope, labels), true);
    return { version, line, details };
}
