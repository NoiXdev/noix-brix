import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as barrel from './index';

// The barrel is the package's one door. Later tasks extend this list as families land; a name
// that appears here without being added on purpose is a change nobody decided.
describe('the root barrel', () => {
    it('exports exactly the helpers, the labels, the toasts and the ported families at this point', () => {
        expect(Object.keys(barrel).sort()).toEqual([
            'AppearancePicker',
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
            'Combobox',
            'ConfirmDialog',
            'DEFAULT_DIALOG_EDGE',
            'DEFAULT_DIALOG_SIZE',
            'DIALOG_EDGES',
            'DIALOG_SIZES',
            'Dialog',
            'DialogSurface',
            'FilePreview',
            'FileUpload',
            'FormField',
            'FrameCentred',
            'FrameSidebar',
            'FrameSplit',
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
            'PinField',
            'PopoverPanel',
            'Rating',
            'RecordAvatar',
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
            'TableRow',
            'Tabs',
            'TextLimitCounter',
            'Textarea',
            'UPDATE_POLL_MS',
            'UiLabelsProvider',
            'UpdateNotice',
            'badgeVariants',
            'buttonVariants',
            'cardTitleVariants',
            'cn',
            'createUpdateCheck',
            'edgeTakesWidth',
            'menuItemHintClass',
            'menuLabelClass',
            'textLength',
            'textLimitFieldClass',
            'textLimitState',
            'toneClasses',
            'useToasts',
            'useUiLabels',
        ]);
    });
});

// The README's "Component families" list is prose, and a family that landed without a bullet, or
// a bullet for one that never did, would read as true. It is machine-comparable by one rule: the
// first code span of each bullet in that section is the family, in PascalCase (`Badge`, and
// `DataTable` for `data-table`). The other side is the reference application's facts file, which
// is generated from the tree and holds one key per ported family.
describe('the README', () => {
    it('lists exactly the families the reference application holds facts for', () => {
        const read = (relative: string): string =>
            readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

        const section = (read('../README.md').split('## Component families')[1] ?? '').split(
            '\n## ',
        )[0]!;
        const listed = [...section.matchAll(/^- `([A-Z][A-Za-z0-9]*)`/gm)]
            .map((match) => match[1]!.replace(/(?<!^)[A-Z]/g, (c) => `-${c}`).toLowerCase())
            .sort();
        const facts = Object.keys(
            JSON.parse(read('../../../apps/playground-react/src/facts.generated.json')),
        ).sort();

        expect(listed.length).toBeGreaterThan(0);
        expect(listed).toEqual(facts);
    });
});
