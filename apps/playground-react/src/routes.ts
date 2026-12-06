import type { ComponentType } from 'react';
import { BadgeView } from './views/BadgeView';
import { ButtonView } from './views/ButtonView';
import { BuildStampView } from './views/BuildStampView';
import { CardView } from './views/CardView';
import { ComboboxView } from './views/ComboboxView';
import { ContainersView } from './views/ContainersView';
import { FilePreviewView } from './views/FilePreviewView';
import { FileUploadView } from './views/FileUploadView';
import { FormFieldView } from './views/FormFieldView';
import { InputView } from './views/InputView';
import { KeycapView } from './views/KeycapView';
import { LabelView } from './views/LabelView';
import { PinFieldView } from './views/PinFieldView';
import { RatingView } from './views/RatingView';
import { RecordAvatarView } from './views/RecordAvatarView';
import { SearchSelectView } from './views/SearchSelectView';
import { SegmentedChoiceView } from './views/SegmentedChoiceView';
import { TableView } from './views/TableView';
import { TextareaView } from './views/TextareaView';
import { UpdateNoticeView } from './views/UpdateNoticeView';

/**
 * Every family page of the React reference, one entry per family. Each family's commit appends its entry.
 *
 * - `path` is where the page lives, and it is the Vue page's path: `catalogue.ts` finds the
 *   family's group and name in the Vue catalogue through it.
 * - `family` is the key into `facts.generated.json` (the family's directory name), which is
 *   what `FamilyPage` is given; `routes.test.ts` holds the two lists to each other.
 * - `view` is the page.
 *
 * `/` is the shell's own start page and is not an entry; an unmatched path goes there.
 */
export interface FamilyRoute {
    path: string;
    family: string;
    view: ComponentType;
}

export const routes: FamilyRoute[] = [
    { path: '/badge', family: 'badge', view: BadgeView },
    { path: '/button', family: 'button', view: ButtonView },
    { path: '/build-stamp', family: 'build-stamp', view: BuildStampView },
    { path: '/card', family: 'card', view: CardView },
    { path: '/combobox', family: 'combobox', view: ComboboxView },
    { path: '/containers', family: 'containers', view: ContainersView },
    { path: '/file-preview', family: 'file-preview', view: FilePreviewView },
    { path: '/file-upload', family: 'file-upload', view: FileUploadView },
    { path: '/form-field', family: 'form-field', view: FormFieldView },
    { path: '/input', family: 'input', view: InputView },
    { path: '/keycap', family: 'keycap', view: KeycapView },
    { path: '/label', family: 'label', view: LabelView },
    { path: '/pin-field', family: 'pin-field', view: PinFieldView },
    { path: '/rating', family: 'rating', view: RatingView },
    { path: '/record-avatar', family: 'record-avatar', view: RecordAvatarView },
    { path: '/search-select', family: 'search-select', view: SearchSelectView },
    { path: '/segmented-choice', family: 'segmented-choice', view: SegmentedChoiceView },
    { path: '/table', family: 'table', view: TableView },
    { path: '/textarea', family: 'textarea', view: TextareaView },
    { path: '/update-notice', family: 'update-notice', view: UpdateNoticeView },
];
