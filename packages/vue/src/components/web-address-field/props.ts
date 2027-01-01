// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { WebScheme } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface WebAddressFieldProps {
    /**
     * The value as one clean text (`shop.example.com`, `https://shop.example.com/parts`), `''`
     * while it is empty or the text cannot be read. Leave it out and the field keeps its own.
     */
    modelValue?: string;
    /** Takes a `domain` alone or a whole web address (`url`). */
    kind?: 'domain' | 'url';
    /**
     * The schemes of a `url` that are taken, the preferred one first. With both, the scheme in
     * front of the text is a button that changes it.
     */
    schemes?: readonly WebScheme[];
    /**
     * An address with a scheme that is not taken: `change` gives it the first of `schemes` and
     * says so, `refuse` asks for it.
     */
    otherScheme?: 'change' | 'refuse';
    /**
     * A whole address where a domain is asked for: `take` keeps its domain and says so, `refuse`
     * asks for the domain.
     */
    wholeAddress?: 'take' | 'refuse';
    /** The domain the value must be or lie under, such as `example.com`. */
    within?: string;
    /** With `within` and a `domain`: only the part in front of it is typed, and it stands fixed. */
    suffix?: boolean;
    /**
     * Finds the registered domain of a host (`example.co.uk` of `shop.example.co.uk`), for a caller
     * who has the public list of endings. The levels are counted under it where there is no `within`.
     */
    registrable?: (host: string) => string | null | undefined;
    /** The most levels in front of the domain, `0` for none. Needs `within` or `registrable`. */
    maxLevels?: number;
    /** Takes `*.example.com`, where a `domain` is asked for. */
    wildcard?: boolean;
    /** Takes an IP address as the host, an IPv6 one in brackets. */
    allowIp?: boolean;
    /** Takes a host of one part, such as `localhost`. */
    allowShort?: boolean;
    /** Takes a path, a query and a fragment in a `url`. */
    path?: boolean;
    /** Takes a port in a `url`. */
    port?: boolean;
    /**
     * Says the subdomain and its number of levels under the field. On where the field knows the
     * domain, by `within` or `registrable`.
     */
    subdomainLine?: boolean;
    /** Shown while the field is empty. Defaults to an example of what is typed. */
    placeholder?: string;
    /** Greys the field out. */
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}
