import { describe, expect, it } from 'vitest';
import de from './catalogues/de.json';
import en from './catalogues/en.json';
import fr from './catalogues/fr.json';
import pl from './catalogues/pl.json';
import { DEFAULT_UI_LABELS, type UiLabels } from './labels';
import { CHART_LABELS } from './labels/chart';

const german: Record<string, string> = de;
const english: Record<string, string> = en;
const polish: Record<string, string> = pl;
const french: Record<string, string> = fr;

/**
 * Keys whose German and English wording genuinely coincide. Every entry needs a reason:
 * this list is how an untranslated key would otherwise hide, so it stays short and
 * explained.
 */
const SAME_IN_BOTH_LANGUAGES: Record<string, string> = {
    treeNavLoadFailedReason:
        "A failed tree folder said with the caller's words is the name, a colon and the words.",
    availabilityGridOnDay:
        'A cell entry with its day is the day, a colon and the entry, in every language.',
    idleTimerMinutes: 'The unit abbreviation "min" is the same in German and English.',
    dashboardGridSize:
        'The size readout is two numbers and a multiplication sign, in every language.',
    dashboardGridSizeLimit:
        'The size readout at a limit is two numbers, a sign and a word filled in from another key.',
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
    meterValueText:
        "A meter's value text is only its two placeholders and a comma in both languages.",
    progressBarAnnounce:
        "A progress bar's announcement is only its two placeholders and a colon in both languages.",
    taskTrayName: "A tray's name is only its two placeholders and a comma in both languages.",
    multiSelectListName: "The chip list's name is the list label and a count, in either language.",
    repeatableRowsViewText: 'The view switch\'s "Text" is the same word in German and English.',
    keyValueRowsKey: 'The column heading "Name" is the same word in German and English.',
    formFieldOptional: 'The word "(optional)" is spelled the same in German and English.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    messageReaderCc: 'The recipient list\'s term "Cc" is the same in German and English mail.',
    messageReaderBcc: 'The recipient list\'s term "Bcc" is the same in German and English mail.',
    filterBarFold: 'The button word "Filter" is the same word in German and English.',
    cronFieldMinute: 'The field name "Minute" is the same word in German and English.',
    cronSentenceAt: 'The sentence is only its day and time clauses in both languages.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
    presenceName: "An avatar's name is only its two placeholders and a comma in both languages.",
    avatarGroupMore: "A stack's counter is only a plus sign and its count in both languages.",
    numericKeypadSubmit: 'A number pad\'s confirm key reads "OK" in German as in English.',
    calendarViewMoved: "A carried event's step is only its day and time, a comma between them.",
    chatListAuthor:
        "A preview's author part is only its placeholder and a colon in both languages.",
    chatMessageName: "A message's name is only its two placeholders and a comma in both languages.",
    chatArrivedOne: 'An arrival is only its two placeholders and a colon in both languages.',
};

/**
 * Keys whose Polish and English wording genuinely coincide, under the same rule as the German list
 * above: a reason each, because this is where an untranslated key would hide.
 */
const SAME_IN_POLISH_AND_ENGLISH: Record<string, string> = {
    treeNavLoadFailedReason:
        "A failed tree folder said with the caller's words is the name, a colon and the words.",
    availabilityGridOnDay:
        'A cell entry with its day is the day, a colon and the entry, in every language.',
    idleTimerMinutes: 'The unit abbreviation "min" is the same in Polish and English.',
    dashboardGridSize:
        'The size readout is two numbers and a multiplication sign, in every language.',
    dashboardGridSizeLimit:
        'The size readout at a limit is two numbers, a sign and a word filled in from another key.',
    idleTimerSeconds: 'The unit symbol "s" is the same in Polish and English.',
    datePlaceholderDay: 'The day placeholder "DD" is the same letters in Polish and English.',
    datePlaceholderMonth: 'The month placeholder "MM" is the same letters in Polish and English.',
    cropVariantAuto: 'A variant\'s "auto" is the word Polish interfaces use as well.',
    timeZoneRegionAustralia: 'The region "Australia" is spelled the same in Polish and English.',
    iconPickerGroupSport: 'The group heading "Sport" is the same word in Polish and English.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    calendarViewMoved: "A carried event's step is only its day and time, a comma between them.",
    tableSortAscending: 'The sort menu\'s "A–Z" is the same notation in Polish and English.',
    tableSortDescending: 'The sort menu\'s "Z–A" is the same notation in Polish and English.',
    navMenu: 'The button word "Menu" is the same word in Polish and English.',
    chatListAuthor:
        "A preview's author part is only its placeholder and a colon in both languages.",
    chatMessageName: "A message's name is only its two placeholders and a comma in both languages.",
    chatArrivedOne: 'An arrival is only its two placeholders and a colon in both languages.',
    lineChartReadout:
        'The readout line is only its two placeholders and a colon in both languages.',
    segmentedBarPart:
        "A bar part's name is only its three placeholders and commas in both languages.",
    meterValueText:
        "A meter's value text is only its two placeholders and a comma in both languages.",
    progressBarAnnounce:
        "A progress bar's announcement is only its two placeholders and a colon in both languages.",
    taskTrayName: "A tray's name is only its two placeholders and a comma in both languages.",
    multiSelectListName: "The chip list's name is the list label and a count, in either language.",
    cronSentenceAt: 'The sentence is only its day and time clauses in both languages.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
    presenceName: "An avatar's name is only its two placeholders and a comma in both languages.",
    avatarGroupMore: "A stack's counter is only a plus sign and its count in both languages.",
    numericKeypadSubmit: 'A number pad\'s confirm key reads "OK" in Polish as in English.',
};

// Polish values that are the German one as well. A value that is also the English one is left
// to the list above, because it is a notation every language shares rather than a German word.
const SAME_IN_POLISH_AND_GERMAN: Record<string, string> = {
    timeZoneRegionEurope: 'The region "Europa" is spelled the same in Polish and German.',
    iconPickerGroupSymbols: 'The group heading "Symbole" is the plural in Polish and in German.',
    cronDayOfMonth: 'A day of the month is an ordinal, a number and a full stop, in both.',
};

/**
 * Keys whose French and English wording genuinely coincide, under the same rule as the lists
 * above: a reason each, because this is where an untranslated key would hide. French sets a narrow
 * no-break space before a colon, so a template of placeholders round a colon is not on it.
 */
const SAME_IN_FRENCH_AND_ENGLISH: Record<string, string> = {
    idleTimerMinutes: 'The unit abbreviation "min" is the same in French and English.',
    idleTimerSeconds: 'The unit symbol "s" is the same in French and English.',
    pagerPages: 'The navigation\'s name "Pages" is the same word in French and English.',
    pagerPageButton: 'A page button\'s "Page {page}" is the same word in French and English.',
    datePlaceholderMonth: 'The month placeholder "MM" is the same letters in French and English.',
    datePlaceholderTime: 'The time placeholder "HH:MM" is the same notation in French and English.',
    appearanceMode: 'The setting\'s name "Mode" is the same word in French and English.',
    appearanceDensityPages: 'The density axis "Pages" is the same word in French and English.',
    appearanceDensityDense: 'The density step "Dense" is the same word in French and English.',
    timePickerMinute: 'The column heading "Minute" is the same word in French and English.',
    timeZoneRegionEurope: 'The region "Europe" is spelled the same in French and English.',
    iconPickerGroupSport: 'The group heading "Sport" is the same word in French and English.',
    iconPickerGroupCulture: 'The group heading "Culture" is the same word in French and English.',
    iconPickerGroupNature: 'The group heading "Nature" is the same word in French and English.',
    editorMentionList: 'The list\'s name "Suggestions" is the same word in French and English.',
    commentAttachmentName: 'An attachment link\'s "{name}, {size}" holds no word to translate.',
    tableActions: 'The column heading "Actions" is the same word in French and English.',
    tableSortAscending: 'The sort menu\'s "A–Z" is the same notation in French and English.',
    tableSortDescending: 'The sort menu\'s "Z–A" is the same notation in French and English.',
    notificationsName: 'The bell\'s name "Notifications" is the same word in French and English.',
    navMenu: 'The button word "Menu" is the same word in French and English.',
    stackedBarChartTotal: 'The stacked chart\'s "Total" is the same word in French and English.',
    segmentedBarPart:
        "A bar part's name is only its three placeholders and commas in both languages.",
    meterValueText:
        "A meter's value text is only its two placeholders and a comma in both languages.",
    taskTrayName: "A tray's name is only its two placeholders and a comma in both languages.",
    calendarViewAgenda: 'The view "Agenda" is the same word in French and English.',
    calendarViewMoved: "A carried event's step is only its day and time, a comma between them.",
    dashboardGridSize:
        'The size readout is two numbers and a multiplication sign, in every language.',
    dashboardGridSizeLimit:
        'The size readout at a limit is two numbers, a sign and a word filled in from another key.',
    durationFieldUnitShort: 'The unit symbol "h" is the same in French and English.',
    durationFieldReading: 'A duration\'s reading is an equals sign, the hours and the unit "h".',
    proseCode: 'A scrolling code block is named "Code", the same word in French and English.',
    cronFieldMinute: 'The field name "Minute" is the same word in French and English.',
    cronDayOfMonth: 'A day of the month is its bare number in French, as in English.',
    cronSentenceEvery: 'The sentence is only its day clause, a comma and its frequency in both.',
    cronBuilderExpression: 'The field "Expression" is the same word in French and English.',
    presenceName: "An avatar's name is only its two placeholders and a comma in both languages.",
    avatarGroupMore: "A stack's counter is only a plus sign and its count in both languages.",
    numericKeypadSubmit: 'A number pad\'s confirm key reads "OK" in French as in English.',
    locationFieldLatitude: 'The field "Latitude" is the same word in French and English.',
    locationFieldLongitude: 'The field "Longitude" is the same word in French and English.',
    messageReaderCc: 'The recipient list\'s term "Cc" is the same in French and English mail.',
    chatListOthers: 'The heading "Conversations" is the same word in French and English.',
    chatMessageName: "A message's name is only its two placeholders and a comma in both languages.",
};

const CATALOGUES: Record<string, Record<string, string>> = {
    de: german,
    en: english,
    fr: french,
    pl: polish,
};

const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();

describe('label catalogues', () => {
    it('covers every contract key in every language', () => {
        const keys = Object.keys(DEFAULT_UI_LABELS).sort();
        for (const [lang, catalogue] of Object.entries(CATALOGUES)) {
            expect(Object.keys(catalogue).sort(), lang).toEqual(keys);
        }
    });

    it("lists every translation's keys in the English catalogue's order", () => {
        for (const catalogue of [german, french, polish]) {
            expect(Object.keys(catalogue)).toEqual(Object.keys(english));
        }
    });

    it('leaves no English string in the German catalogue', () => {
        for (const key of Object.keys(de)) {
            if (key in SAME_IN_BOTH_LANGUAGES) continue;
            expect(german[key], key).not.toBe(english[key]);
        }
    });

    it('leaves no English string in the Polish catalogue', () => {
        for (const key of Object.keys(pl)) {
            if (key in SAME_IN_POLISH_AND_ENGLISH) continue;
            expect(polish[key], key).not.toBe(english[key]);
        }
    });

    it('leaves no English string in the French catalogue', () => {
        for (const key of Object.keys(fr)) {
            if (key in SAME_IN_FRENCH_AND_ENGLISH) continue;
            expect(french[key], key).not.toBe(english[key]);
        }
    });

    it('leaves no German string in the Polish catalogue', () => {
        for (const key of Object.keys(pl)) {
            if (key in SAME_IN_POLISH_AND_GERMAN) continue;
            if (polish[key] === english[key]) continue;
            expect(polish[key], key).not.toBe(german[key]);
        }
    });

    it('gives every allow-set entry a reason and keeps it free of stale keys', () => {
        for (const [key, reason] of Object.entries(SAME_IN_BOTH_LANGUAGES)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(german[key], `${key} really coincides`).toBe(english[key]);
        }
        for (const [key, reason] of Object.entries(SAME_IN_POLISH_AND_ENGLISH)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(polish[key], `${key} really coincides`).toBe(english[key]);
        }
        for (const [key, reason] of Object.entries(SAME_IN_FRENCH_AND_ENGLISH)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(french[key], `${key} really coincides`).toBe(english[key]);
        }
        for (const [key, reason] of Object.entries(SAME_IN_POLISH_AND_GERMAN)) {
            expect(reason.length, `${key} has a reason`).toBeGreaterThan(20);
            expect(polish[key], `${key} really coincides`).toBe(german[key]);
            expect(polish[key], `${key} is not an English notation`).not.toBe(english[key]);
        }
    });

    it('mirrors the English defaults exactly', () => {
        expect(en).toEqual(DEFAULT_UI_LABELS);
    });

    it('keeps the same placeholders in every language', () => {
        for (const key of Object.keys(DEFAULT_UI_LABELS) as (keyof UiLabels)[]) {
            expect(placeholders(german[key] ?? ''), key).toEqual(placeholders(english[key] ?? ''));
            expect(placeholders(polish[key] ?? ''), key).toEqual(placeholders(english[key] ?? ''));
            expect(placeholders(french[key] ?? ''), key).toEqual(placeholders(english[key] ?? ''));
        }
    });

    it("words a select's resting text in both languages", () => {
        expect((en as Record<string, string>).selectPlaceholder).toBe('Select…');
        expect((de as Record<string, string>).selectPlaceholder).toBe('Auswählen…');
    });

    it('has no empty string in any catalogue', () => {
        for (const catalogue of Object.values(CATALOGUES)) {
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

    it('reads with one series as with many in Polish, where the noun has three forms', () => {
        // Polish bends the noun for 1, for 2 to 4 and for 5 and more: a colon reads for all three.
        expect(polish.lineChartSummary).toBe('od {start} do {end}, serie: {count}');
    });

    it('reads with one series as with many in French, where 0 and 1 take the singular', () => {
        // "1 séries" is wrong French: the count follows a colon, which reads for one and many.
        expect(french.lineChartSummary).toBe('{start} – {end}, séries\u202f: {count}');
    });
});

describe("the stacked chart's total", () => {
    it("words the stacked chart's total in every catalogue", () => {
        expect(CHART_LABELS.stackedBarChartTotal).toBe('Total');
        expect(german.stackedBarChartTotal).toBe('Summe');
        expect(polish.stackedBarChartTotal).toBe('Suma');
        expect(french.stackedBarChartTotal).toBe('Total');
    });
});

describe("the avatar group's summary", () => {
    it('reads with one more person as with many in English, where "more" needs no plural', () => {
        expect(english.avatarGroupSummary).toBe('{names} and {count} more');
    });

    it('reads with one more person as with many in German, where the noun would have to agree', () => {
        // "und 1 weitere" is wrong German for one person: the count follows a colon instead.
        expect(german.avatarGroupSummary).toBe('{names} und weitere: {count}');
    });

    it('reads with one more person as with many in Polish, where the noun has three forms', () => {
        expect(polish.avatarGroupSummary).toBe('{names} i pozostali: {count}');
    });

    it('reads with one more person as with many in French, where "de plus" needs no plural', () => {
        expect(french.avatarGroupSummary).toBe('{names} et {count} de plus');
    });
});

describe('French typography', () => {
    it('sets a narrow no-break space before a colon, a semicolon, a question and an exclamation mark', () => {
        for (const [key, value] of Object.entries(french)) {
            // A colon inside a notation (`HH:MM`, `1:30`) follows no space and is left alone.
            expect(value, key).not.toMatch(/[ \u00a0][:;?!]/);
            expect(value.replace(/\{\w+\}/g, 'x'), key).not.toMatch(/[\p{L}\d)\]»…][;?!]/u);
            expect(value, key).not.toMatch(/[\p{L})}»]:(?:\s|$)/u);
        }
    });

    it('quotes with guillemets and a narrow no-break space inside them', () => {
        for (const [key, value] of Object.entries(french)) {
            expect(value, key).not.toMatch(/["“”]/);
            expect(value, key).not.toMatch(/«(?!\u202f)|(?<!\u202f)»/);
        }
    });
});
