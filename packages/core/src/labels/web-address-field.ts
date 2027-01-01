// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const webAddressField = {
    webAddressUnreadable: 'Type an address such as {example}.',
    webAddressScheme: 'Only these are allowed here: {schemes}.',
    webAddressOtherScheme: 'Only {scheme} is allowed. Type {address}.',
    webAddressCredentials: 'Leave out the name and password before the @.',
    webAddressDomainOnly: 'Only the domain is asked for. Type {domain}.',
    webAddressPort: 'The port goes up to {max}.',
    webAddressRest: 'Leave out everything after the domain: {rest}',
    webAddressIp: 'Type a domain such as {example}, not an IP address.',
    webAddressShort: 'The ending is missing, such as {example}.',
    webAddressWildcard: 'A * is not allowed here.',
    webAddressWildcardPlace:
        'The * can only stand for the whole first part, such as *.example.com.',
    webAddressEmptyPart: 'A part is missing before a dot.',
    webAddressSpace: 'A domain has no spaces.',
    webAddressCharacter: '“{character}” cannot be part of a domain.',
    webAddressHyphen: '“{part}” cannot start or end with a hyphen.',
    webAddressPartLength: 'Each part has at most 63 characters.',
    webAddressLength: 'A domain has at most 253 characters.',
    webAddressWithin: 'The domain must end with {domain}.',
    webAddressLevels: 'Levels before {domain}: at most {max}, here {count}.',
    webAddressNoSubdomain: 'No subdomain is allowed. Type {domain}.',
    webAddressFront: 'Type the part before .{domain}.',
    webAddressSchemeChanged: 'Changed to {scheme} (typed {typed}).',
    webAddressDomainTaken: 'Only the domain was taken (typed {typed}).',
    webAddressStored: 'Stored as {text}',
    webAddressSubdomain: 'Subdomain {subdomain} · levels under {domain}: {count}',
    webAddressPlain: 'No subdomain',
    webAddressSchemeName: 'Scheme',
} satisfies Partial<UiLabels>;

/** The labels the web address field family reads, with their English defaults. */
export const WEB_ADDRESS_FIELD_LABELS = Object.freeze(webAddressField);

/** The web address field family's labels. */
export type WebAddressFieldLabels = typeof WEB_ADDRESS_FIELD_LABELS;
