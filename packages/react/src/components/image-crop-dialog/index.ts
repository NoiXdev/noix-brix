export { ImageCropDialog } from './ImageCropDialog';
export type { ImageCropDialogProps } from './ImageCropDialog';
export type { ImageCropDialogLabels } from './ImageCropDialog';
// The crop types beside the component that takes them: a caller who already imports the dialog
// should not have to reach into a second package to type the `variants` it is given and the
// `crops` it hands back. TYPES ONLY, and the geometry stays in `@noix-dev/brix-core`: a type is
// erased at build time, while a function imported through this door would drag `cropperjs` into
// a consumer that renders no cropper — which is the reason the door exists.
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
