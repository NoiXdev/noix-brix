import { describe, expect, it } from 'vitest';
import { DEFAULT_UI_LABELS, formatLabel, mergeUiLabels, type UiLabels } from './labels';

describe('ui labels', () => {
    it('ships the English defaults', () => {
        expect(DEFAULT_UI_LABELS.updateReload).toBe('Reload');
        expect(DEFAULT_UI_LABELS.dismiss).toBe('Dismiss notice');
        expect(DEFAULT_UI_LABELS.toastOpen).toBe('Open →');
        expect(DEFAULT_UI_LABELS.idleTimerMinutes).toBe('min');
        expect(DEFAULT_UI_LABELS.idleTimerSeconds).toBe('s');
    });

    // An error toast that is given no words of its own shows this; the toast module holds no copy.
    it('ships the wording of the fallback an error toast shows', () => {
        expect(DEFAULT_UI_LABELS.writeError).toBe('Something went wrong. Please try again.');
    });

    // The table axis's fourth, roomiest step, which the appearance picker draws first.
    it('names the comfortable table density step in both languages', async () => {
        expect(DEFAULT_UI_LABELS.appearanceDensityComfortable).toBe('Comfortable');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.appearanceDensityComfortable).toBe('Komfortabel');
    });

    it('merges overrides over the defaults', () => {
        expect(mergeUiLabels({ dismiss: 'Close it' }).dismiss).toBe('Close it');
        expect(mergeUiLabels({}).tableEmpty).toBe(DEFAULT_UI_LABELS.tableEmpty);
    });

    it('does not let an explicit undefined win over a default', () => {
        expect(mergeUiLabels({ dismiss: undefined }).dismiss).toBe(DEFAULT_UI_LABELS.dismiss);
    });

    it('hands back the whole of the defaults when nothing is overridden', () => {
        expect(mergeUiLabels({})).toEqual(DEFAULT_UI_LABELS);
    });

    it('ships the English pager copy as defaults', () => {
        expect(DEFAULT_UI_LABELS.pagerRange).toBe('{from}–{to} of {total}');
        expect(DEFAULT_UI_LABELS.pagerEmpty).toBe('0 entries');
        expect(DEFAULT_UI_LABELS.pagerPerPage).toBe('{size} per page');
        expect(DEFAULT_UI_LABELS.pagerShowAll).toBe('Show all (max. 500)');
        expect(DEFAULT_UI_LABELS.pagerShowAllConfirm).toBe('Load all');
        expect(DEFAULT_UI_LABELS.pagerShowAllCancel).toBe('Cancel');
    });

    // The two arrows show a glyph and no words, so the contract has to hold their names, and
    // the position text takes its two numbers from a template like the range does.
    it('ships the pager position and the names of its two arrows', () => {
        expect(DEFAULT_UI_LABELS.pagerPage).toBe('Page {current} / {last}');
        expect(DEFAULT_UI_LABELS.pagerPrevious).toBe('Previous page');
        expect(DEFAULT_UI_LABELS.pagerNext).toBe('Next page');
        expect(DEFAULT_UI_LABELS.pagerPages).toBe('Pages');
        expect(DEFAULT_UI_LABELS.pagerPageButton).toBe('Page {page}');
        expect(formatLabel(DEFAULT_UI_LABELS.pagerPage, { current: 2, last: 4 })).toBe(
            'Page 2 / 4',
        );
    });

    it('ships the shared button and menu copy as defaults', () => {
        expect(DEFAULT_UI_LABELS).toMatchObject({
            cancel: 'Cancel',
            close: 'Close',
            reset: 'Reset',
            moreActions: 'More actions',
            revealMore: 'Show more',
            hideMore: 'Show fewer',
        });
    });

    it('freezes the defaults so nobody can rewrite them for every consumer', () => {
        expect(Object.isFrozen(DEFAULT_UI_LABELS)).toBe(true);
        expect(() => {
            (DEFAULT_UI_LABELS as UiLabels).dismiss = 'hacked';
        }).toThrow(TypeError);
        expect(DEFAULT_UI_LABELS.dismiss).toBe('Dismiss notice');
    });

    it("ships the address field's extra line in both languages", async () => {
        expect(DEFAULT_UI_LABELS.addressFieldAddition).toBe('Additional line');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.addressFieldAddition).toBe('Adresszusatz');
    });

    // UntilDatePicker's button text: the English default, and the German catalogue's wording.
    it('ships the open-end label of the until picker in both languages', async () => {
        expect(DEFAULT_UI_LABELS.dateOpenEnd).toBe('until today');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.dateOpenEnd).toBe('bis heute');
    });

    // The data table's two selection boxes: the row's own, and the header's for the whole page.
    it('ships the selection-box names in both languages', async () => {
        expect(DEFAULT_UI_LABELS.tableSelectRow).toBe('Select row');
        expect(DEFAULT_UI_LABELS.tableSelectAllRows).toBe('Select all rows on this page');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.tableSelectRow).toBe('Zeile auswählen');
        expect(de.tableSelectAllRows).toBe('Alle Zeilen dieser Seite auswählen');
    });

    // Fails if: a named row's box or kebab loses the row's name, in either language.
    it('ships the named row box and the named row menu in both languages', async () => {
        expect(DEFAULT_UI_LABELS.tableSelectRowNamed).toBe('Select {row}');
        expect(DEFAULT_UI_LABELS.tableRowActionsNamed).toBe('Actions for {row}');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.tableSelectRowNamed).toBe('{row} auswählen');
        expect(de.tableRowActionsNamed).toBe('Aktionen für {row}');
    });

    // Fails if: a tree row's caret loses the row's name, in either language.
    it('ships the named tree carets in both languages', async () => {
        expect(DEFAULT_UI_LABELS.tableExpandRowNamed).toBe('Expand {row}');
        expect(DEFAULT_UI_LABELS.tableCollapseRowNamed).toBe('Collapse {row}');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.tableExpandRowNamed).toBe('{row} aufklappen');
        expect(de.tableCollapseRowNamed).toBe('{row} zuklappen');
    });

    it('ships the crop-variant wording', () => {
        expect(DEFAULT_UI_LABELS.cropVariants).toBe('Variants');
        expect(DEFAULT_UI_LABELS.cropAspectRatio).toBe('Aspect ratio');
        expect(DEFAULT_UI_LABELS.cropRatioOnly).toBe('Only {ratio}');
        expect(DEFAULT_UI_LABELS.cropVariantAuto).toBe('auto');
        expect(DEFAULT_UI_LABELS.cropVariantsStatus).toBe('{set} of {total} set');
        expect(DEFAULT_UI_LABELS.cropVariantsPending).toBe(
            'Not set: {names}. Each is cropped centred.',
        );
        expect(DEFAULT_UI_LABELS.cropApplyAll).toBe('Apply all crops ({count})');
    });

    // The file-upload wording that is not the crop dialog's: the dropzone, the preview and the
    // actions under it. The crop dialog's own strings were already in the contract.
    it('ships the file-upload copy in both languages', async () => {
        expect(DEFAULT_UI_LABELS).toMatchObject({
            uploadHint: 'JPG, PNG or PDF · max. {max}',
            uploadHintImages: 'JPG or PNG · max. {max}',
            uploadRecrop: 'Adjust crop',
            uploadRemove: 'Remove',
            uploadConverting: 'Converting PDF…',
            uploadConvertError: 'PDF conversion failed.',
            uploadPdfUnsupported: 'PDF files cannot be used here.',
            uploadDropzone: 'Choose a file or drag it here',
            uploadPreviewPending: 'Creating preview…',
            uploadUploading: 'Uploading…',
        });
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.uploadDropzone).toBe('Datei wählen oder hierher ziehen');
        expect(de.uploadUploading).toBe('Wird hochgeladen…');
        expect(de.uploadPdfUnsupported).toBe('PDF-Dateien können hier nicht verwendet werden.');
        expect(de.uploadRemove).toBe('Entfernen');
        expect(de.uploadHintImages).toBe('JPG oder PNG · max. {max}');
    });

    // Stage 3d: the stored file beside the dropzone, and what the field announces about it.
    it('ships the stored-file wording, with the name as a template', async () => {
        expect(DEFAULT_UI_LABELS).toMatchObject({
            uploadReplace: 'Replace the file',
            uploadOpen: 'Open',
            uploadOpenName: 'Open {name}, in a new tab',
            uploadDownload: 'Download',
            uploadDownloadName: 'Download {name}',
            uploadRemoveName: 'Remove {name}',
            uploadRemoved: '{name} removed',
            uploadDone: 'Uploaded',
            uploadUnnamed: 'File',
        });
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.uploadUnnamed).toBe('Datei');
        expect(de.uploadReplace).toBe('Datei ersetzen');
        expect(de.uploadOpenName).toBe('{name} in einem neuen Tab öffnen');
        expect(de.uploadRemoved).toBe('{name} entfernt');
        expect(de.uploadDone).toBe('Hochgeladen');
    });

    // The question a dialog with `confirmDiscard` asks before its unsaved input is dropped.
    it('words the discard question', async () => {
        expect(DEFAULT_UI_LABELS.dialogDiscardTitle).toBe('Discard changes?');
        expect(DEFAULT_UI_LABELS.dialogDiscardKeep).toBe('Keep editing');
        expect(DEFAULT_UI_LABELS.dialogDiscardConfirm).toBe('Discard');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.dialogDiscardTitle).toBe('Änderungen verwerfen?');
        expect(de.dialogDiscardKeep).toBe('Weiter bearbeiten');
        expect(de.dialogDiscardConfirm).toBe('Verwerfen');
    });

    // Stage 5: a notification row's two new buttons.
    it("words the notification row's mark-unread and dismiss", async () => {
        expect(DEFAULT_UI_LABELS.notificationsUnreadOne).toBe('Mark as unread');
        expect(DEFAULT_UI_LABELS.notificationsDismissOne).toBe('Dismiss');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.notificationsUnreadOne).toBe('Als ungelesen markieren');
        expect(de.notificationsDismissOne).toBe('Verwerfen');
    });

    // Stage 5: the notification panel's error line and its retry button.
    it("words the notification panel's error and its retry", async () => {
        expect(DEFAULT_UI_LABELS.notificationsError).toBe('Notifications could not be loaded.');
        expect(DEFAULT_UI_LABELS.notificationsRetry).toBe('Try again');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.notificationsError).toBe('Benachrichtigungen konnten nicht geladen werden.');
        expect(de.notificationsRetry).toBe('Erneut versuchen');
    });

    // The required word a dropzone says in its description, since it takes no `aria-required`.
    it("words the upload's required word", async () => {
        expect(DEFAULT_UI_LABELS.uploadRequired).toBe('Required');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.uploadRequired).toBe('Erforderlich');
    });

    // Stage 3d: the crop dialog's way to keep the whole picture.
    it('words Use as is and its hint', async () => {
        expect(DEFAULT_UI_LABELS.cropUseOriginal).toBe('Use as is');
        expect(DEFAULT_UI_LABELS.cropUseOriginalHint).toBe(
            'Keeps the whole picture, without turning or mirroring it.',
        );
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.cropUseOriginal).toBe('Unverändert verwenden');
        expect(de.cropUseOriginalHint).toBe(
            'Behält das ganze Bild, ohne es zu drehen oder zu spiegeln.',
        );
    });

    // Stage 3d: the time picker's footer.
    it("words the time picker's Clear as the calendar's, and its Done", async () => {
        expect(DEFAULT_UI_LABELS.timePickerClear).toBe(DEFAULT_UI_LABELS.dateClear);
        expect(DEFAULT_UI_LABELS.timePickerDone).toBe('Done');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.timePickerClear).toBe(de.dateClear);
        expect(de.timePickerClear).toBe('Leeren');
        expect(de.timePickerDone).toBe('Fertig');
    });

    // This case asserts only what nothing else can, and the rest is deliberately left to the
    // generic cases in `catalogues.test.ts`, which are stronger because they cover every key:
    // "covers every contract key in both languages" (presence), "mirrors the English defaults
    // exactly" (en.json against the defaults), "keeps the same placeholders in both languages"
    // and "has no empty string in either catalogue". A first form of this case restated all four
    // per key, and one of those restatements could not fail for what its name claimed — it read
    // the placeholder off the defaults and off German while asserting that a rename "on one side
    // only" would be caught, which left English unchecked.
    //
    // A key in the INTERFACE and nowhere else is `pnpm typecheck`'s: `DEFAULT_UI_LABELS` is
    // annotated `Readonly<UiLabels>` over an object literal, so a missing or an excess key is a
    // type error, and Vitest does not typecheck.
    //
    // Fails if: a comment key is dropped from the defaults (the count), the warning loses its
    // placeholder, or its English sentence changes.
    it('ships the chip wording, with the label as a template in the remove name', () => {
        expect(DEFAULT_UI_LABELS.chipRemove).toBe('Remove {label}');
        expect(DEFAULT_UI_LABELS.chipLocked).toBe('Locked');
    });

    it('ships the search field wording', () => {
        expect(DEFAULT_UI_LABELS.searchFieldClear).toBe('Clear search');
    });

    it('ships the filter bar wording, with its counts and labels as templates', () => {
        expect(DEFAULT_UI_LABELS.filterBarFold).toBe('Filter');
        expect(DEFAULT_UI_LABELS.filterBarFoldCount).toBe('Filter, {count} active');
        expect(DEFAULT_UI_LABELS.filterRemove).toBe('Remove filter {label}');
        expect(DEFAULT_UI_LABELS.filterReset).toBe('Reset filters');
        expect(DEFAULT_UI_LABELS.resultCount).toBe('{shown} of {total} {noun}');
    });

    it('ships the description list wording, with the label as a template in the copy name', () => {
        expect(DEFAULT_UI_LABELS.descriptionEmpty).toBe('Not set');
        expect(DEFAULT_UI_LABELS.descriptionCopy).toBe('Copy {label}');
    });

    it('ships the change diff wording, with the count as a template in the rest line', () => {
        expect(DEFAULT_UI_LABELS.changeFrom).toBe('from');
        expect(DEFAULT_UI_LABELS.changeTo).toBe('to');
        expect(DEFAULT_UI_LABELS.changeEmpty).toBe('empty');
        expect(DEFAULT_UI_LABELS.changeRemoved).toBe('removed');
        expect(DEFAULT_UI_LABELS.changeAdded).toBe('added');
        expect(DEFAULT_UI_LABELS.changeShowMore).toBe('Show more');
        expect(DEFAULT_UI_LABELS.changeShowLess).toBe('Show less');
        expect(DEFAULT_UI_LABELS.changeRest).toBe('and {count} more');
    });

    it('ships the JSON viewer wording, with its paths as templates', () => {
        expect(DEFAULT_UI_LABELS.jsonViewerRoot).toBe('the document');
        expect(DEFAULT_UI_LABELS.jsonViewerCollapse).toBe('Collapse {path}');
        expect(DEFAULT_UI_LABELS.jsonViewerExpand).toBe('Expand {path}');
        expect(DEFAULT_UI_LABELS.jsonViewerItems).toBe('items: {count}');
        expect(DEFAULT_UI_LABELS.jsonViewerItem).toBe('1 item');
        expect(DEFAULT_UI_LABELS.jsonViewerKeys).toBe('keys: {count}');
        expect(DEFAULT_UI_LABELS.jsonViewerKey).toBe('1 key');
        expect(DEFAULT_UI_LABELS.jsonViewerMasked).toBe('hidden');
        expect(DEFAULT_UI_LABELS.jsonViewerCopyValue).toBe('Copy value of {path}');
        expect(DEFAULT_UI_LABELS.jsonViewerCopyPath).toBe('Copy path {path}');
        expect(DEFAULT_UI_LABELS.jsonViewerCopyDocument).toBe('Copy the document');
        expect(DEFAULT_UI_LABELS.jsonViewerCircular).toBe('circular reference');
        expect(DEFAULT_UI_LABELS.jsonViewerTooDeep).toBe('nested too deep to show');
    });

    it('ships the log viewer wording, with its counts as templates', () => {
        expect(DEFAULT_UI_LABELS.logViewerSearch).toBe('Search the log');
        expect(DEFAULT_UI_LABELS.logViewerMatches).toBe('{current} of {total}');
        expect(DEFAULT_UI_LABELS.logViewerNoMatches).toBe('No matches');
        expect(DEFAULT_UI_LABELS.logViewerPrevious).toBe('Previous match');
        expect(DEFAULT_UI_LABELS.logViewerNext).toBe('Next match');
        expect(DEFAULT_UI_LABELS.logViewerFollow).toBe('Follow');
        expect(DEFAULT_UI_LABELS.logViewerCopy).toBe('Copy the whole log');
        expect(DEFAULT_UI_LABELS.logViewerDownload).toBe('Download the log');
        expect(DEFAULT_UI_LABELS.logViewerJump).toBe('Jump to latest');
        expect(DEFAULT_UI_LABELS.logViewerNewLines).toBe('{count} new');
    });

    it('ships the diff view wording, with its counts as templates', () => {
        expect(DEFAULT_UI_LABELS.diffViewRemoved).toBe('removed');
        expect(DEFAULT_UI_LABELS.diffViewAdded).toBe('added');
        expect(DEFAULT_UI_LABELS.diffViewShowUnchanged).toBe('Show unchanged lines: {count}');
        expect(DEFAULT_UI_LABELS.diffViewLinesShown).toBe('Lines shown: {count}');
        expect(DEFAULT_UI_LABELS.diffViewShowing).toBe('Lines shown: {shown} of {total}.');
        expect(DEFAULT_UI_LABELS.diffViewShowAll).toBe('Show all');
        expect(DEFAULT_UI_LABELS.diffViewTooLarge).toBe('This diff is too large to show');
        expect(DEFAULT_UI_LABELS.diffViewTooLargeText).toBe(
            'Changed lines: {total}, more than {max}. The full texts are unchanged.',
        );
        expect(DEFAULT_UI_LABELS.diffViewNoChanges).toBe('No changes');
        expect(DEFAULT_UI_LABELS.diffViewLayout).toBe('Layout');
        expect(DEFAULT_UI_LABELS.diffViewUnified).toBe('Unified');
        expect(DEFAULT_UI_LABELS.diffViewSplit).toBe('Split');
        expect(DEFAULT_UI_LABELS.diffViewCounts).toBe('{removed} removed, {added} added');
        expect(DEFAULT_UI_LABELS.diffViewShowMore).toBe('Show {count} more');
        expect(DEFAULT_UI_LABELS.diffViewSimplified).toBe('The comparison was simplified');
        expect(DEFAULT_UI_LABELS.diffViewOld).toBe('old');
        expect(DEFAULT_UI_LABELS.diffViewNew).toBe('new');
        expect(DEFAULT_UI_LABELS.diffViewBoth).toBe('old and new');
    });

    it('ships the duration field wording, with its figures as templates', () => {
        expect(DEFAULT_UI_LABELS.durationFieldUnit).toBe('hours and minutes');
        expect(DEFAULT_UI_LABELS.durationFieldUnitShort).toBe('h');
        expect(DEFAULT_UI_LABELS.durationFieldReading).toBe('= {duration} h');
        expect(DEFAULT_UI_LABELS.durationFieldRounded).toBe(
            'Rounded up to the next {step} minutes (typed {typed}).',
        );
        expect(DEFAULT_UI_LABELS.durationFieldAtMost).toBe('At most {max} h.');
        expect(DEFAULT_UI_LABELS.durationFieldAtLeast).toBe('At least {min} h.');
        expect(DEFAULT_UI_LABELS.durationFieldUnreadable).toBe(
            'Type a duration such as 1:30, 1,5 or 90m.',
        );
    });

    it('ships the cron field wording, with its figures as templates', () => {
        expect(DEFAULT_UI_LABELS.cronFieldHour).toBe('Hour');
        expect(DEFAULT_UI_LABELS.cronErrorOutOfRange).toBe(
            '{field}: {value} is outside {min} to {max}.',
        );
        expect(DEFAULT_UI_LABELS.cronEveryMinutes).toBe('every {count} minutes');
        expect(DEFAULT_UI_LABELS.cronFieldBuilderTitle).toBe('Set the schedule');
        expect(DEFAULT_UI_LABELS.cronFieldApply).toBe('Apply');
        expect(DEFAULT_UI_LABELS.cronFieldNextRuns).toBe('Next runs ({zone})');
    });

    it('ships the money field wording, with the amount and the example as templates', () => {
        expect(DEFAULT_UI_LABELS.moneyFieldNegative).toBe('The amount cannot be negative.');
        expect(DEFAULT_UI_LABELS.moneyFieldAtMost).toBe('At most {amount}.');
        expect(DEFAULT_UI_LABELS.moneyFieldAtLeast).toBe('At least {amount}.');
        expect(DEFAULT_UI_LABELS.moneyFieldUnreadable).toBe('Type an amount such as {example}.');
    });

    it('ships the copy wording, with the shortcut as a template where it is named', () => {
        expect(DEFAULT_UI_LABELS.copy).toBe('Copy');
        expect(DEFAULT_UI_LABELS.copyCode).toBe('Copy the code');
        expect(DEFAULT_UI_LABELS.copied).toBe('Copied');
        expect(DEFAULT_UI_LABELS.copyFailed).toBe('Copying did not work.');
        expect(DEFAULT_UI_LABELS.copyPressKeys).toBe('Press {keys} to copy.');
        expect(DEFAULT_UI_LABELS.copyRevealFirst).toBe(
            'Show the value, then press {keys} to copy.',
        );
        expect(DEFAULT_UI_LABELS.copyReveal).toBe('Show the value');
        expect(DEFAULT_UI_LABELS.copyMasked).toBe('Hidden value');
        expect(DEFAULT_UI_LABELS.copyOnceTitle).toBe('Copy this value now.');
        expect(DEFAULT_UI_LABELS.copyOnceText).toBe('It is shown once and cannot be shown again.');
        expect(DEFAULT_UI_LABELS.codeSnippet).toBe('Code snippet');
    });

    it('ships twelve comment keys, and one warning that carries the level label inside it', () => {
        const keys = Object.keys(DEFAULT_UI_LABELS).filter((key) => key.startsWith('comments'));

        expect(keys).toHaveLength(12);
        expect(DEFAULT_UI_LABELS.commentsExternalWarning).toContain('{label}');
        expect(
            formatLabel(DEFAULT_UI_LABELS.commentsExternalWarning, { label: 'Everyone involved' }),
        ).toBe('Leaves the house. Everyone involved sees this comment.');
    });

    it('ships the stored text container’s two names in both languages', async () => {
        expect(DEFAULT_UI_LABELS.proseTable).toBe('Table');
        expect(DEFAULT_UI_LABELS.proseCode).toBe('Code');
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.proseTable).toBe('Tabelle');
        expect(de.proseCode).toBe('Code');
    });

    it('ships the blocking screen wording in both languages, the countdown as a template', async () => {
        expect(DEFAULT_UI_LABELS.blockingRetry).toBe('Try now');
        expect(DEFAULT_UI_LABELS.blockingReconnecting).toBe('Reconnecting…');
        expect(DEFAULT_UI_LABELS.blockingConnected).toBe('Connected');
        expect(formatLabel(DEFAULT_UI_LABELS.blockingRetryIn, { seconds: 12 })).toBe(
            'Trying again in 12 s',
        );
        const de = (await import('./catalogues/de.json')).default as Record<string, string>;
        expect(de.blockingRetry).toBe('Jetzt versuchen');
        expect(de.blockingRetryIn).toBe('Neuer Versuch in {seconds} s');
        expect(de.blockingReconnecting).toBe('Verbindung wird hergestellt…');
        expect(de.blockingConnected).toBe('Verbunden');
    });

    it('ships no German in the defaults', () => {
        expect(Object.values(DEFAULT_UI_LABELS).join(' ')).not.toMatch(/[äöüß]/i);
    });
});

describe('formatLabel', () => {
    it('fills every placeholder, repeats included', () => {
        expect(formatLabel('{from}–{to} of {total}', { from: 26, to: 50, total: 312 })).toBe(
            '26–50 of 312',
        );
        expect(formatLabel('{n}/{n}', { n: 1 })).toBe('1/1');
    });

    it('leaves an unknown placeholder as written', () => {
        expect(formatLabel('{size} per page', {})).toBe('{size} per page');
    });

    it('does not resolve a placeholder from the prototype chain', () => {
        expect(formatLabel('{toString}|{constructor}', {})).toBe('{toString}|{constructor}');
    });

    it('does not expand a placeholder that a value itself contains', () => {
        expect(formatLabel('{a} {b}', { a: '{b}', b: 'x' })).toBe('{b} x');
    });

    it('fills the shipped templates', () => {
        expect(formatLabel(DEFAULT_UI_LABELS.pagerRange, { from: 1, to: 25, total: 40 })).toBe(
            '1–25 of 40',
        );
        expect(
            formatLabel(DEFAULT_UI_LABELS.uploadTooLarge, {
                name: 'a.png',
                size: '9 MB',
                max: '5 MB',
            }),
        ).toBe('“a.png” is too large (9 MB) – the maximum is 5 MB.');
    });
    it('ships the multi-select wording, every count and label a placeholder', () => {
        expect(
            formatLabel(DEFAULT_UI_LABELS.multiSelectListName, { label: 'Chosen', count: 3 }),
        ).toBe('Chosen: 3');
        expect(formatLabel(DEFAULT_UI_LABELS.multiSelectMore, { count: 2 })).toBe('+2 more');
        expect(formatLabel(DEFAULT_UI_LABELS.multiSelectMaxReason, { max: 3 })).toBe(
            'Up to 3. Remove one to choose another.',
        );
        expect(
            formatLabel(DEFAULT_UI_LABELS.multiSelectAdded, { label: 'Hannah Voss', count: 3 }),
        ).toBe('Hannah Voss added. 3 chosen.');
        expect(
            formatLabel(DEFAULT_UI_LABELS.multiSelectRemoved, { label: 'Hannah Voss', count: 2 }),
        ).toBe('Hannah Voss removed. 2 chosen.');
        expect(
            formatLabel(DEFAULT_UI_LABELS.multiSelectUnfolded, { count: 5, label: 'Hannah Voss' }),
        ).toBe('All 5 chosen are shown. Backspace again removes Hannah Voss.');
    });

    it('ships the tag input wording, every tag and count a placeholder', () => {
        const tag = { tag: 'warranty' };
        expect(DEFAULT_UI_LABELS.tagInputListLabel).toBe('Tags');
        expect(formatLabel(DEFAULT_UI_LABELS.tagInputRemove, tag)).toBe('Remove tag warranty');
        expect(formatLabel(DEFAULT_UI_LABELS.tagInputAdded, tag)).toBe('Tag warranty added');
        expect(formatLabel(DEFAULT_UI_LABELS.tagInputRemoved, tag)).toBe('Tag warranty removed');
        expect(formatLabel(DEFAULT_UI_LABELS.tagInputDuplicate, tag)).toBe(
            'warranty is already a tag.',
        );
        expect(formatLabel(DEFAULT_UI_LABELS.tagInputPasted, { added: 2, refused: 1 })).toBe(
            'Tags added: 2, refused: 1',
        );
        expect(formatLabel(DEFAULT_UI_LABELS.tagInputPasteDropped, { count: 9, max: 200 })).toBe(
            '9 more not read: one paste adds at most 200.',
        );
        expect(formatLabel(DEFAULT_UI_LABELS.tagInputCount, { count: 3, max: 3 })).toBe(
            'Tags: 3 of 3',
        );
        expect(formatLabel(DEFAULT_UI_LABELS.tagInputSuggestionHint, { term: 'wh' })).toBe(
            'Enter adds "wh" as typed; ↓ picks a suggestion.',
        );
    });
});
