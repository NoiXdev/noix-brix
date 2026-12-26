/** Multi-line text fields, with an optional limit the field shows but does not enforce. */
export { default as Textarea } from './Textarea.vue';
export type { TextareaProps } from './props';
export { default as LimitedTextarea } from './LimitedTextarea.vue';
export type { LimitedTextareaProps } from './props';
export { default as TextLimitCounter } from './TextLimitCounter.vue';
export type { TextLimitCounterProps } from './props';
export { textLength, textLimitFieldClass, textLimitState, type TextLimitState } from './textLimit';
