/** The parts a dropdown menu is built from: a root, a trigger, a panel and its rows. */

// The parts a dropdown menu is built from: the root and trigger (thin wrappers, so a consumer
// never reads the underlying library's documentation), the panel, the action row, the group and
// its heading, the radio group and row, the tickable row, the hairline between groups, and the
// three parts of a sub-menu — its own root, the row that opens it and the panel it opens.
// Families that draw a menu compose them as `../menu`, and a consumer does the same from the
// package barrel.
export { default as MenuCheckboxItem } from './MenuCheckboxItem.vue';
export { default as MenuContent } from './MenuContent.vue';
export { default as MenuGroup } from './MenuGroup.vue';
export { default as MenuItem } from './MenuItem.vue';
export { default as MenuLabel } from './MenuLabel.vue';
export { default as MenuRadioGroup } from './MenuRadioGroup.vue';
export { default as MenuRadioItem } from './MenuRadioItem.vue';
export { default as MenuRoot } from './MenuRoot.vue';
export { default as MenuSeparator } from './MenuSeparator.vue';
export { default as MenuSub } from './MenuSub.vue';
export { default as MenuSubContent } from './MenuSubContent.vue';
export { default as MenuSubTrigger } from './MenuSubTrigger.vue';
export { default as MenuTrigger } from './MenuTrigger.vue';
export { menuItemHintClass, menuLabelClass } from './menuClasses';
