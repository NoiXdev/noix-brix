import { FormField, SearchField } from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

export function SearchFieldView() {
    const [empty, setEmpty] = useState('');
    const [filled, setFilled] = useState('chain 11');
    const [customer, setCustomer] = useState('Voss');
    const [searched, setSearched] = useState<string | null>(null);

    return (
        <FamilyPage
            family="search-field"
            crumb="Controls · Search field"
            title="Search field"
            lead="A search input in the field box every text field draws, with a clear button while
              there is text. It asks for a search a moment after the last key, at once on Enter,
              and at once when the text is cleared; Escape clears it and is left alone on an
              empty field."
            variants={
                <DemoBlock
                    title="Empty and with a value"
                    note="The clear button exists only while there is text. Type, wait a quarter of a
                      second, and the search below is asked for."
                >
                    <div className="flex flex-wrap items-start gap-6">
                        <SearchField
                            value={empty}
                            onValueChange={setEmpty}
                            className="w-[260px]"
                            label="Search parts"
                            placeholder="Search parts"
                            onSearch={setSearched}
                        />
                        <SearchField
                            value={filled}
                            onValueChange={setFilled}
                            className="w-[260px]"
                            label="Search parts"
                            placeholder="Search parts"
                            onSearch={setSearched}
                        />
                    </div>
                    <p className="text-muted-foreground mt-3 text-sm" data-testid="searched">
                        {searched === null ? 'No search yet.' : `Searched for “${searched}”.`}
                    </p>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Disabled and invalid"
                    note="Disabled fades the whole box; invalid draws the destructive edge, which stays
                      while the field has focus."
                >
                    <div className="flex flex-wrap items-start gap-6">
                        <SearchField
                            className="w-[260px]"
                            label="Search parts, disabled"
                            placeholder="Search parts"
                            disabled
                        />
                        <SearchField
                            defaultValue="chain 11"
                            className="w-[260px]"
                            label="Search parts, invalid"
                            aria-invalid="true"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Inside a form field"
                    note="Outside a table, with a visible label: the field's attributes reach the input."
                >
                    <FormField label="Find a customer" className="max-w-[260px]">
                        {({ attrs }) => (
                            <SearchField {...attrs} value={customer} onValueChange={setCustomer} />
                        )}
                    </FormField>
                </DemoBlock>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>
                        {
                            '<SearchField value={query} onValueChange={setQuery} label="Search parts" onSearch={load} />'
                        }
                    </code>
                </pre>
            }
        />
    );
}
