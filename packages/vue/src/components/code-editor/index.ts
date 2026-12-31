export { default as CodeEditor } from './CodeEditor.vue';
export type { CodeEditorProps } from './props';
export type { CodeEditorHandle } from './handle';
// The eight syntax roles and the extension built from them leave through this door too: an
// application that renders an editor and colours a legend, a diff or a token chip to match it
// otherwise retypes the eight names one package out, and `syntaxHighlighting` lets a consumer
// composing its own editor paint with the same roles rather than with a copy of the mapping.
// Everything here arrives with the editor's optional peers, because this module reaches them —
// `syntaxTheme.ts` says why that is unlike `SERIES_ROLES` and why no module layout changes it.
export { SYNTAX_ROLES, syntaxHighlighting } from './syntaxTheme';
export type { SyntaxRoleNames } from './syntaxTheme';
export type { CodeDiagnostic } from './diagnostics';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
