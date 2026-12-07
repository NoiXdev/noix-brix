import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as barrel from './index';

// The barrel is the package's one door. Later tasks extend this list as families land; a name
// that appears here without being added on purpose is a change nobody decided.
describe('the root barrel', () => {
    it('exports exactly the helpers, the labels, the toasts and the ported families at this point', () => {
        expect(Object.keys(barrel).sort()).toEqual([
            'AddressField',
            'AppearancePicker',
            'AutoFillDialog',
            'Badge',
            'Box',
            'BuildStamp',
            'Button',
            'Card',
            'CardAction',
            'CardContent',
            'CardDescription',
            'CardFooter',
            'CardHeader',
            'CardTitle',
            'Checkbox',
            'ColourPicker',
            'ColumnMenu',
            'Combobox',
            'ConfirmDialog',
            'DEFAULT_DIALOG_EDGE',
            'DEFAULT_DIALOG_SIZE',
            'DIALOG_EDGES',
            'DIALOG_SIZES',
            'DataTable',
            'Dialog',
            'DialogSurface',
            'Dropdown',
            'ExpandCaret',
            'FilePreview',
            'FileUpload',
            'FilterCheckMenu',
            'FormField',
            'FrameCentred',
            'FrameSidebar',
            'FrameSplit',
            'IDLE_TIMER_ORANGE_MS',
            'IconPicker',
            'IdleTimer',
            'Input',
            'Keycap',
            'Label',
            'LimitedTextarea',
            'MenuCheckboxItem',
            'MenuContent',
            'MenuGroup',
            'MenuItem',
            'MenuLabel',
            'MenuRadioGroup',
            'MenuRadioItem',
            'MenuRoot',
            'MenuSeparator',
            'MenuSub',
            'MenuSubContent',
            'MenuSubTrigger',
            'MenuTrigger',
            'MorphSelect',
            'NavGroup',
            'NavItem',
            'NavSection',
            'NavSidebar',
            'NotificationList',
            'PINNED_CELL',
            'PINNED_CELL_HOVER_WASH',
            'PINNED_CELL_SELECTED_WASH',
            'PINNED_CELL_WASH',
            'Pagination',
            'PinField',
            'PopoverPanel',
            'Rating',
            'RecordAvatar',
            'ResultWindow',
            'RowActions',
            'SESSION_KEEPALIVE_MS',
            'SESSION_MARGIN_MS',
            'SESSION_WARNING_MS',
            'SearchSelect',
            'Section',
            'SectionAction',
            'SectionContent',
            'SectionDescription',
            'SectionHeader',
            'SectionTitle',
            'SegmentedChoice',
            'Select',
            'SelectContent',
            'SelectGroup',
            'SelectItem',
            'SelectItemText',
            'SelectLabel',
            'SelectScrollDownButton',
            'SelectScrollUpButton',
            'SelectSeparator',
            'SelectTrigger',
            'SelectValue',
            'SessionDialogs',
            'SortableHead',
            'SplitButton',
            'Switch',
            'TOAST_HOST_ATTRIBUTE',
            'Table',
            'TableBody',
            'TableCaption',
            'TableCell',
            'TableEmpty',
            'TableFooter',
            'TableHead',
            'TableHeader',
            'TableLoadingRow',
            'TableProgressRow',
            'TableRow',
            'Tabs',
            'TextLimitCounter',
            'Textarea',
            'TimePicker',
            'ToastHost',
            'UPDATE_POLL_MS',
            'UiLabelsProvider',
            'UpdateNotice',
            'UserMenu',
            'badgeVariants',
            'buttonVariants',
            'cardTitleVariants',
            'cn',
            'createSessionMonitor',
            'createUpdateCheck',
            'defaultVisibleKeys',
            'edgeTakesWidth',
            'formatIdleRemaining',
            'formatRemaining',
            'headSelection',
            'isRowActivationTarget',
            'menuItemHintClass',
            'menuLabelClass',
            'nextSort',
            'textLength',
            'textLimitFieldClass',
            'textLimitState',
            'toneClasses',
            'useSessionMonitor',
            'useToasts',
            'useUiLabels',
            'withPageSelected',
            'withRowSelected',
        ]);
    });
});

// The README's "Component families" list is prose, and a family that landed without a bullet, or
// a bullet for one that never did, would read as true. It is machine-comparable by one rule: the
// first code span of each bullet in that section is the family, in PascalCase (`Badge`, and
// `DataTable` for `data-table`), except where the component's name is not its directory's: the
// family `autofill` is the component `AutoFillDialog`, mapped below. The other side is the
// reference application's facts file, which is generated from the tree and holds one key per
// ported family.
describe('the README', () => {
    it('lists exactly the families the reference application holds facts for', () => {
        const read = (relative: string): string =>
            readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

        const section = (read('../README.md').split('## Component families')[1] ?? '').split(
            '\n## ',
        )[0]!;
        const directoryOf: Record<string, string> = { 'auto-fill-dialog': 'autofill' };
        const listed = [...section.matchAll(/^- `([A-Z][A-Za-z0-9]*)`/gm)]
            .map((match) => match[1]!.replace(/(?<!^)[A-Z]/g, (c) => `-${c}`).toLowerCase())
            .map((family) => directoryOf[family] ?? family)
            .sort();
        const facts = Object.keys(
            JSON.parse(read('../../../apps/playground-react/src/facts.generated.json')),
        ).sort();

        expect(listed.length).toBeGreaterThan(0);
        expect(listed).toEqual(facts);
    });
});
