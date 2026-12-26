// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { LabelProps as RekaLabelProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

export type LabelProps = RekaLabelProps & { class?: HTMLAttributes['class'] };
