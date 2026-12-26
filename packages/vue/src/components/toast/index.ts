/**
 * A stack of short messages that report an outcome or a running task; by default a plain success
 * closes by itself, and an error or a success with a link stays until closed.
 */
export { default as ToastHost } from './ToastHost.vue';
export type { ToastHostProps } from './props';
