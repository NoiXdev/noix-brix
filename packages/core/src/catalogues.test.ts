import { describe, expect, it } from 'vitest';
import de from './catalogues/de.json';
import en from './catalogues/en.json';
import { DEFAULT_UI_LABELS, type UiLabels } from './labels';

const german: Record<string, string> = de;
const english: Record<string, string> = en;

/**
 * Keys whose German and English wording genuinely coincide. Every entry needs a reason:
 * this list is how an untranslated key would otherwise hide, so it stays short and
 * explained.
 */
const SAME_IN_BOTH_LANGUAGES: Record<string, string> = {
    idleTimerMinutes: 'The unit abbreviation "min" is the same in German and English.',
    jsonViewerModeFilter: 'The switch\'s side "Filter" is the same word in German and English.',
    proseCode: 'A scrolling code block is named "Code", the same word in German and English.',
    idleTimerSeconds: 'The unit symbol "s" is the same in German and English.',
    appearanceModeSystem: 'The option "System" is the same word in German and in English.',
    appearanceDensityNormal: 'The density step "Normal" is the same word in German and English.',
    timePickerMinute: 'The column heading "Minute" is the same word in German and English.',
    tableSortAscending: 'The sort menu\'s "A–Z" is the same notation in German and English.',
    tableSortDescending: 'The sort menu\'s "Z–A" is the same notation in German and English.',
    iconPickerGroupSport: 'The group heading "Sport" is the same word in German and English.',
    datePlaceholderMonth: 'The month placeholder "MM" is the same letters in German and English.',
    datePlaceholderTime: 'The time placeholder "HH:MM" is the same notation in German and English.',
    lineChartReadout:
        'The readout line is only its two placeholders and a colon in both languages.',
    segmentedBarPart:
        "A bar part's name is only its three placeholders and commas in both languages.",
    multiSelectListName: "The chip list's name is the list label and a count, in either language.",
    repeatableRowsViewText: 'The view switch\'s "Text" is the same word in German and English.',
    keyValueRowsKey: 'The column heading "Name" is the same word in German and English.',
    formFieldOptional: 'The word "(optional)" is spelled the same in German and English.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    filterBarFold: 'The button word "Filter" is the same word in German and English.',
    cronFieldMinute: 'The field name "Minute" is the same word in German and English.',
    cronSentenceAt: 'The sentence is only its day and time clauses in both languages.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
};

const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();

describe('label catalogues', () => {
    it('covers every contract key in both languages', () => {
        const keys = Object.keys(DEFAULT_UI_LABELS).sort();
        expect(Object.keys(en).sort()).toEqual(keys);
        expect(Object.keys(de).sort()).toEqual(keys);
    });

    it('leaves no English string in the German catalogue', () => {
        for (const key of Object.keys(de)) {
            if (key in SAME_IN_BOTH_LANGUAGES) continue;
            expect(german[key], key).not.toBe(english[key]);
        }
    });

    it('gives every allow-set entry a reason and keeps it free of stale keys', () => {
        for (const [key, reason] of Object.entries(SAME_IN_BOTH_LANGUAGES)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(german[key], `${key} really coincides`).toBe(english[key]);
        }
    });

    it('mirrors the English defaults exactly', () => {
        expect(en).toEqual(DEFAULT_UI_LABELS);
    });

    it('keeps the same placeholders in both languages', () => {
        for (const key of Object.keys(DEFAULT_UI_LABELS) as (keyof UiLabels)[]) {
            expect(placeholders(german[key] ?? ''), key).toEqual(placeholders(english[key] ?? ''));
        }
    });

    it("words a select's resting text in both languages", () => {
        expect((en as Record<string, string>).selectPlaceholder).toBe('Select…');
        expect((de as Record<string, string>).selectPlaceholder).toBe('Auswählen…');
    });

    it('has no empty string in either catalogue', () => {
        for (const catalogue of [german, english]) {
            for (const [key, value] of Object.entries(catalogue)) {
                expect(value.trim(), key).not.toBe('');
            }
        }
    });
});

describe('the line chart summary', () => {
    it('reads with one series as with many in German, where the noun would have to agree', () => {
        // "1 Reihen" is wrong German: the count follows a colon, which reads for one and many.
        expect(german.lineChartSummary).toBe('{start} bis {end}, Reihen: {count}');
    });
});
