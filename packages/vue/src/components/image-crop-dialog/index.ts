export { default as ImageCropDialog } from './ImageCropDialog.vue';
export type { ImageCropDialogProps } from './props';
export type { ImageCropDialogLabels } from './props';
// The crop types beside the component that takes them, as the spec asks: a caller who already
// imports the dialog should not have to reach into a second package to type the `variants` it is
// given and the `crops` it hands back. TYPES ONLY, and the geometry stays in `@noix-dev/brix-core`: a
// type is erased at build time, while a function imported through this door would drag `cropperjs`
// into a consumer that renders no cropper — which is the reason the door exists. It opens no new
// one either, so ADR 0014's list is still eight.
export type {
    AspectRatioText,
    CropPixelRect,
    CropPixelVariant,
    CropRatio,
    CropRect,
    CropResult,
    CropSelection,
    CropVariant,
    Quarter,
} from '@noix-dev/brix-core';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
