// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { IpKind, IpVersion } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface IpFieldProps {
    /**
     * The value as one clean text (`192.0.2.1`, `192.0.2.0/24`, `192.0.2.10-192.0.2.50`), `''`
     * while it is empty or the text cannot be read. Leave it out and the field keeps its own.
     */
    modelValue?: string;
    /** What the field takes: one address, a network, a range, or several of them. */
    kinds?: readonly IpKind[];
    /** The versions it takes: `4`, `6` or both. */
    versions?: readonly IpVersion[];
    /**
     * What happens to an address inside a network (`192.0.2.37/24`): `mask` makes it the network
     * and says so, `refuse` asks for the network, `keep` keeps the address beside its size.
     */
    hostPart?: 'mask' | 'refuse' | 'keep';
    /** What stands under a value: `line` is its ends and its size, `details` a table, `none` nothing. */
    preview?: 'none' | 'line' | 'details';
    /** Shows the size at the end of the box, which opens a list of sizes. Where networks are taken. */
    prefixMenu?: boolean;
    /** Networks, ranges or addresses the value must lie in, in any one of them. */
    within?: string | readonly string[];
    /** Networks, ranges or addresses the value must not touch. */
    exclude?: string | readonly string[];
    /** The shortest prefix taken, so the largest network; one number, or one per version. */
    minPrefix?: number | Partial<Record<IpVersion, number>>;
    /** The longest prefix taken, so the smallest network; one number, or one per version. */
    maxPrefix?: number | Partial<Record<IpVersion, number>>;
    /**
     * The language the counts are grouped in, a BCP 47 tag; else the provided language, else the
     * document's `lang`.
     */
    locale?: string;
    /** Shown while the field is empty. Defaults to an example of what it takes. */
    placeholder?: string;
    /** Greys the field out. */
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}
