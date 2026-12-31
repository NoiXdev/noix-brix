import { mergeUiLabels, type CronValidity } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { useState } from 'react';
import { Button, CronField, FormField, UiLabelsProvider } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { closeCronBuilder, openCronBuilder } from '../../../playground/src/lib/popoverDrive';

/** The moment every preview on this page counts from, so the page reads the same on every load. */
const NOW = new Date('2026-12-10T12:00:00Z');

/** The German catalogue for the one block that shows it; the rest of the page stays English. */
const GERMAN = mergeUiLabels(de);

/**
 * What the page hands the contrast instrument on top of the resting page. The builder's dialog is
 * drawn only while open and is portalled to `document.body`.
 *
 * - **On a preset**: the builder open on the weekly preset, its chips and its time row drawn.
 * - **On custom**: the builder open on an expression no preset fits, its five rows filled.
 *
 * Each opens by a click on the field's own builder button, found by the field's label, and
 * closes through the dialog's cross. A dialog that does not appear throws, naming it.
 */
const openStates: OpenState[] = [
    {
        name: 'the builder open on the weekly preset',
        open: () => openCronBuilder('Pick-up reminders'),
        close: () => closeCronBuilder(),
    },
    {
        name: 'the builder open on custom rows',
        open: () => openCronBuilder('Nightly parts stock count'),
        close: () => closeCronBuilder(),
    },
];

export function CronFieldView() {
    const [plain, setPlain] = useState('0 18 * * 1-5');
    const [described, setDescribed] = useState('30 7 * * 1-5');
    const [previewed, setPreviewed] = useState('0 2 * * *');
    const [built, setBuilt] = useState('');
    const [together, setTogether] = useState('0 6 1 * *');
    const [anyDay, setAnyDay] = useState('0 7 ? * 1-5');
    const [invalid, setInvalid] = useState('30 25 * * 1-5');
    const [unsupported, setUnsupported] = useState('0 0 L * *');
    const [german, setGerman] = useState('30 7 * * 1-5');
    const [germanInvalid, setGermanInvalid] = useState('30 25 * * 1-5');

    const [stockCount, setStockCount] = useState('0 22 * * *');
    const [stockValidity, setStockValidity] = useState<CronValidity | null>(null);
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="cron-field"
            crumb="Controls · Cron field"
            title="Cron field"
            openStates={openStates}
            lead="A text field for a cron expression: the classic five fields, minute, hour, day of the
              month, month and day of the week, or a shorthand such as @daily. It validates while
              typing and names the field that is wrong. Three parts are opt-in: the schedule in
              plain words, the next runs in a time zone, and a builder dialog of presets."
            variants={
                <>
                    <DemoBlock
                        title="A validated field"
                        note="With all three parts off it is a text field that checks what is typed. The
                      text is never rewritten."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Close the till" hint="Five fields">
                                {({ attrs }) => (
                                    <CronField {...attrs} value={plain} onValueChange={setPlain} />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="With the description"
                        note="The schedule in plain words under the box, from the label contract's wording
                      and the language's own names and times."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Send open job reminders">
                                {({ attrs }) => (
                                    <CronField
                                        {...attrs}
                                        value={described}
                                        onValueChange={setDescribed}
                                        describe
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="With the preview"
                        note="The next five runs in the zone named, counted from a fixed moment on this
                      page. 02:30 does not exist in Berlin on the last Sunday of March; a time the
                      clocks repeat in October runs once."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Back up the workshop ledger">
                                {({ attrs }) => (
                                    <CronField
                                        {...attrs}
                                        value={previewed}
                                        onValueChange={setPreviewed}
                                        preview
                                        timeZone="Europe/Berlin"
                                        locale="en-GB"
                                        now={NOW}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="With the builder"
                        note="The button at the end of the box opens the builder. An empty field opens on
                      the daily preset; Apply writes the normalised expression."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Pick-up reminders">
                                {({ attrs }) => (
                                    <CronField
                                        {...attrs}
                                        value={built}
                                        onValueChange={setBuilt}
                                        builder
                                        placeholder="30 7 * * 1-5"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="All together"
                        note="Builder, description and preview on one field. The builder shows the draft's
                      words and runs as they change."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Order brake pads">
                                {({ attrs }) => (
                                    <CronField
                                        {...attrs}
                                        value={together}
                                        onValueChange={setTogether}
                                        builder
                                        describe
                                        preview
                                        previewCount={3}
                                        timeZone="Europe/Berlin"
                                        locale="en-GB"
                                        now={NOW}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A server that writes a question mark"
                        note="`allowAny` reads a `?` alone in the day of the month or the day of the week
                      as a star, and keeps it as written, through the builder too. It is refused
                      by default and in every other field."
                    >
                        <div className="grid max-w-md">
                            <FormField label="Order inner tubes">
                                {({ attrs }) => (
                                    <CronField
                                        {...attrs}
                                        value={anyDay}
                                        onValueChange={setAnyDay}
                                        allowAny
                                        builder
                                        describe
                                        locale="en-GB"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Invalid"
                        note="An hour of 25, and the L of other cron dialects, which this field refuses by
                      name. The invalid edge is at full strength and the line names the field."
                    >
                        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                            <FormField label="Out of range">
                                {({ attrs }) => (
                                    <CronField
                                        {...attrs}
                                        value={invalid}
                                        onValueChange={setInvalid}
                                    />
                                )}
                            </FormField>
                            <FormField label="Not supported">
                                {({ attrs }) => (
                                    <CronField
                                        {...attrs}
                                        value={unsupported}
                                        onValueChange={setUnsupported}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Disabled and read-only"
                        note="Disabled fades the box and its button; read-only keeps the text and draws no
                      builder button."
                    >
                        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                            <FormField label="Locked schedule" disabled>
                                {({ attrs }) => (
                                    <CronField {...attrs} value="0 8 * * 1" builder disabled />
                                )}
                            </FormField>
                            <FormField label="Set by the head office">
                                {({ attrs }) => (
                                    <CronField
                                        {...attrs}
                                        value="0 8 * * 1"
                                        builder
                                        describe
                                        readOnly
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="German wording"
                        note="The same field under the German catalogue, with German names and times."
                    >
                        <UiLabelsProvider labels={GERMAN}>
                            <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                                <FormField label="Erinnerung an offene Aufträge">
                                    {({ attrs }) => (
                                        <CronField
                                            {...attrs}
                                            value={german}
                                            onValueChange={setGerman}
                                            builder
                                            describe
                                            preview
                                            previewCount={3}
                                            timeZone="Europe/Berlin"
                                            locale="de-DE"
                                            now={NOW}
                                        />
                                    )}
                                </FormField>
                                <FormField label="Ungültig">
                                    {({ attrs }) => (
                                        <CronField
                                            {...attrs}
                                            value={germanInvalid}
                                            onValueChange={setGermanInvalid}
                                            locale="de-DE"
                                        />
                                    )}
                                </FormField>
                            </div>
                        </UiLabelsProvider>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A schedule in a form"
                    note="The form reads the field's validity and refuses to save a schedule that is
                      not valid; it saves the normalised form."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved(
                                stockValidity?.valid
                                    ? (stockValidity.normalized ?? stockCount)
                                    : 'refused: the schedule is not valid',
                            );
                        }}
                    >
                        <FormField label="Nightly parts stock count" required>
                            {({ attrs }) => (
                                <CronField
                                    {...attrs}
                                    value={stockCount}
                                    onValueChange={setStockCount}
                                    builder
                                    describe
                                    locale="en-GB"
                                    onValidity={setStockValidity}
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button type="submit">Save</Button>
                        </div>
                        <p className="text-muted-foreground text-xs">Last saved: {saved}</p>
                    </form>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { CronField, FormField } from '@noix-dev/brix-react';
import { describeCron, nextCronRuns, parseCron } from '@noix-dev/brix-core';

<FormField label="Send pick-up reminders">
    {(field) => (
        <CronField {...field.attrs} value={schedule} onValueChange={setSchedule}
            builder describe preview timeZone="Europe/Berlin" />
    )}
</FormField>

The value is the text as typed. onValidity reports { valid, error?, normalized? }. Core's
parseCron, describeCron and nextCronRuns do the same work outside the field.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
