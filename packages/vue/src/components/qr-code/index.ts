/** A QR code drawn on a white plate, with loading and cannot-draw states, behind its own door. */
export { default as QrCode } from './QrCode.vue';
export type { QrCodeProps } from './props';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
