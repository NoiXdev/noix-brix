import { useState } from 'react';
import { Button, FormField, MoneyField } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const minor = (value: number | null) => (value === null ? 'empty' : `${value} minor units`);

export function MoneyFieldView() {
    const [price, setPrice] = useState<number | null>(123450);
    const [priceRefusal, setPriceRefusal] = useState<string | null>(null);
    const [pound, setPound] = useState<number | null>(4999);
    const [poundRefusal, setPoundRefusal] = useState<string | null>(null);
    const [credit, setCredit] = useState<number | null>(-1200);
    const [creditRefusal, setCreditRefusal] = useState<string | null>(null);

    const [unreadable, setUnreadable] = useState<number | null>(1250);
    const [unreadableRefusal, setUnreadableRefusal] = useState<string | null>(null);
    const [negative, setNegative] = useState<number | null>(500);
    const [negativeRefusal, setNegativeRefusal] = useState<string | null>(null);
    const [capped, setCapped] = useState<number | null>(45000);
    const [cappedRefusal, setCappedRefusal] = useState<string | null>(null);

    const [part, setPart] = useState<number | null>(2990);
    const [partRefusal, setPartRefusal] = useState<string | null>(null);
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="money-field"
            crumb="Controls · Money field"
            title="Money field"
            lead="A text field for an amount of money. It takes either decimal separator and ignores
              grouping while typing, and writes the locale's form when the field is left, with the
              currency's mark on the side the locale puts it. The model is an integer of the
              currency's minor units, or null while the field is empty."
            variants={
                <DemoBlock
                    title="Price"
                    note="The same field in de-DE and en-GB: the mark follows the locale, after the number
                      in German and before it in British English. A credit takes a negative with a
                      true minus sign and no colour of its own."
                >
                    <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
                        <FormField label="Price" error={priceRefusal ?? undefined}>
                            {(field) => (
                                <MoneyField
                                    {...field.attrs}
                                    value={price}
                                    onValueChange={setPrice}
                                    currency="EUR"
                                    locale="de-DE"
                                    onRefusalChange={setPriceRefusal}
                                />
                            )}
                        </FormField>
                        <FormField label="Price in pounds" error={poundRefusal ?? undefined}>
                            {(field) => (
                                <MoneyField
                                    {...field.attrs}
                                    value={pound}
                                    onValueChange={setPound}
                                    currency="GBP"
                                    locale="en-GB"
                                    onRefusalChange={setPoundRefusal}
                                />
                            )}
                        </FormField>
                        <FormField label="Credit" error={creditRefusal ?? undefined}>
                            {(field) => (
                                <MoneyField
                                    {...field.attrs}
                                    value={credit}
                                    onValueChange={setCredit}
                                    currency="EUR"
                                    locale="de-DE"
                                    allowNegative
                                    onRefusalChange={setCreditRefusal}
                                />
                            )}
                        </FormField>
                    </div>
                    <p className="text-muted-foreground mt-2 text-xs">
                        Price: {minor(price)} · In pounds: {minor(pound)} · Credit: {minor(credit)}
                    </p>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="Refused"
                        note="A refusal keeps the text as typed and the value as it was, draws the invalid edge
                      and hands the message to the form field. Leave each field to see it. Nothing is
                      ever rounded: more minor digits than the currency has is refused."
                    >
                        <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
                            <FormField
                                label="Unreadable"
                                hint="Try 12,3,4."
                                error={unreadableRefusal ?? undefined}
                            >
                                {(field) => (
                                    <MoneyField
                                        {...field.attrs}
                                        value={unreadable}
                                        onValueChange={setUnreadable}
                                        currency="EUR"
                                        locale="de-DE"
                                        onRefusalChange={setUnreadableRefusal}
                                    />
                                )}
                            </FormField>
                            <FormField
                                label="No negative"
                                hint="Try -5."
                                error={negativeRefusal ?? undefined}
                            >
                                {(field) => (
                                    <MoneyField
                                        {...field.attrs}
                                        value={negative}
                                        onValueChange={setNegative}
                                        currency="EUR"
                                        locale="de-DE"
                                        onRefusalChange={setNegativeRefusal}
                                    />
                                )}
                            </FormField>
                            <FormField
                                label="At most 500 euros"
                                hint="Try 600."
                                error={cappedRefusal ?? undefined}
                            >
                                {(field) => (
                                    <MoneyField
                                        {...field.attrs}
                                        value={capped}
                                        onValueChange={setCapped}
                                        currency="EUR"
                                        locale="de-DE"
                                        max={50000}
                                        onRefusalChange={setCappedRefusal}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock title="Disabled" note="The box fades to half; the amount stays.">
                        <div className="grid max-w-xs">
                            <FormField label="List price" disabled>
                                {(field) => (
                                    <MoneyField
                                        {...field.attrs}
                                        value={8900}
                                        currency="EUR"
                                        locale="de-DE"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A price in a form"
                    note="Enter writes the amount, as a blur does. While the amount is refused, Save is
                      blocked: the field never posts the amount it showed before."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved(minor(part));
                        }}
                    >
                        <FormField
                            label="Brake pads, per pair"
                            required
                            error={partRefusal ?? undefined}
                        >
                            {(field) => (
                                <MoneyField
                                    {...field.attrs}
                                    value={part}
                                    onValueChange={setPart}
                                    currency="EUR"
                                    locale="de-DE"
                                    name="brakePads"
                                    onRefusalChange={setPartRefusal}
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
                        <code>{`import { FormField, MoneyField } from '@noix-dev/brix-react';
import { formatMoney, parseMoney } from '@noix-dev/brix-core';

<FormField label="Price" error={refusal ?? undefined}>
    {(field) => (
        <MoneyField {...field.attrs} value={cents} onValueChange={setCents}
            currency="EUR" onRefusalChange={setRefusal} />
    )}
</FormField>

The value is an integer of minor units or null; \`min\` and \`max\` are minor units. Without
\`locale\` the field takes the document's \`lang\`. Core's \`parseMoney\` and \`formatMoney\` read and
write the same forms, for a table cell.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
