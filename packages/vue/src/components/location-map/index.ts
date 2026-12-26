/** A map that sets and shows a place with a marker, over the application's own tiles, behind its own door. */

// The map stylesheet's declaration, for a consumer whose check holds side-effect imports to a
// module (`stylesheet.d.ts` says why). A script declaration is reached only by a reference.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- see the comment above
/// <reference path="./stylesheet.d.ts" />
export { default as LocationMap } from './LocationMap.vue';
export type { LocationMapProps } from './props';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
