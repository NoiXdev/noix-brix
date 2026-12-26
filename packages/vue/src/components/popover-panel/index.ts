// The shell a trigger and a panel hang on: the colour, icon and time pickers, the filter menu and
// the data table's column menu compose it as `../popover-panel`, and a consumer's own dropdown
// does the same from the package barrel. It owns the popover engine, so nothing that composes it
// imports reka-ui.
export { default as PopoverPanel } from './PopoverPanel.vue';
export type { PopoverPanelProps } from './props';
