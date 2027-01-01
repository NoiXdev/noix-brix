import { useState } from 'react';
import {
    Button,
    FormField,
    WebAddressField,
    type WebAddressFieldProps,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

interface Demo {
    label: string;
    hint: string | undefined;
    start: string;
    options: WebAddressFieldProps;
}

const KINDS: Demo[] = [
    { label: 'Shop', hint: undefined, start: 'https://shop.example.com/parts', options: {} },
    {
        label: 'Printer page',
        hint: undefined,
        start: 'http://printer.example.com',
        options: { schemes: ['https', 'http'] },
    },
    {
        label: 'Supplier domain',
        hint: 'Paste a whole address.',
        start: 'example.org',
        options: { kind: 'domain' },
    },
];
const LEVELS: Demo[] = [
    {
        label: 'Branch page',
        hint: undefined,
        start: 'kiel.shop.example.com',
        options: { kind: 'domain', within: 'example.com', maxLevels: 2 },
    },
    {
        label: 'Choose your subdomain',
        hint: undefined,
        start: 'kiel.example.com',
        options: { kind: 'domain', within: 'example.com', suffix: true, maxLevels: 1 },
    },
    {
        label: 'Certificate name',
        hint: undefined,
        start: '*.example.com',
        options: { kind: 'domain', wildcard: true },
    },
];
const LIMITS: Demo[] = [
    {
        label: 'Secure only',
        hint: 'Try http://example.com.',
        start: 'https://example.com',
        options: {},
    },
    {
        label: 'No path',
        hint: 'Try example.com/parts.',
        start: 'https://example.com',
        options: { path: false, port: false },
    },
    {
        label: 'No subdomain',
        hint: 'Try www.example.com.',
        start: 'example.com',
        options: { kind: 'domain', within: 'example.com', maxLevels: 0 },
    },
    {
        label: 'Letters beyond ASCII',
        hint: 'Try fahrräder.example.',
        start: '',
        options: { kind: 'domain' },
    },
];

function Field({ demo }: { demo: Demo }) {
    const [value, setValue] = useState(demo.start);
    return (
        <div>
            <FormField label={demo.label} hint={demo.hint}>
                {(field) => (
                    <WebAddressField
                        {...field.attrs}
                        {...demo.options}
                        value={value}
                        onValueChange={setValue}
                    />
                )}
            </FormField>
            <p className="text-muted-foreground mt-1 font-mono text-xs wrap-anywhere">
                Value: {value || 'empty'}
            </p>
        </div>
    );
}

function Fields({ demos }: { demos: Demo[] }) {
    return (
        <div className="grid max-w-3xl items-start gap-4 sm:grid-cols-2">
            {demos.map((demo) => (
                <Field key={demo.label} demo={demo} />
            ))}
        </div>
    );
}

export function WebAddressFieldView() {
    const [kept, setKept] = useState('https://example.com');
    const [saved, setSaved] = useState('none yet');
    return (
        <FamilyPage
            family="web-address-field"
            crumb="Controls · Web address field"
            title="Web address field"
            lead="A text field for a domain or a whole web address. It reads the text when the field is left, writes it in one clean form, and says how the domain is built where it knows it."
            variants={
                <>
                    <DemoBlock
                        title="What it takes"
                        note="A whole address with its scheme in front, a choice of scheme where both are taken, or a domain alone."
                    >
                        <Fields demos={KINDS} />
                    </DemoBlock>
                    <DemoBlock
                        title="Subdomains"
                        note="With a domain of your own the field counts the levels in front of it, or takes the front part alone."
                    >
                        <Fields demos={LEVELS} />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Limits"
                        note="Each refusal names the rule, keeps the text and leaves the value empty. A scheme that is not taken is changed, and the field says so."
                    >
                        <Fields demos={LIMITS} />
                    </DemoBlock>
                    <DemoBlock title="Disabled" note="The box fades to half; the value stays.">
                        <div className="grid max-w-sm">
                            <FormField label="Page of the workshop" disabled>
                                {(field) => (
                                    <WebAddressField {...field.attrs} value="https://example.com" />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="An address in a form"
                    note="Enter reads the text, as leaving the field does. While it is refused, Save is blocked."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved(kept || 'empty');
                        }}
                    >
                        <FormField label="Page of the workshop" required>
                            {(field) => (
                                <WebAddressField
                                    {...field.attrs}
                                    value={kept}
                                    onValueChange={setKept}
                                    name="page"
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
                        <code>{`import { FormField, WebAddressField } from '@noix-dev/brix-react';
import { readWebAddress } from '@noix-dev/brix-core';

<FormField label="Page of the workshop">
    {(field) => (
        <WebAddressField {...field.attrs} value={page} onValueChange={setPage}
            schemes={['https', 'http']} />
    )}
</FormField>

The value is one clean text, or '' while there is none. Core's \`readWebAddress\` reads the same
texts, for a table or a server. No server is asked whether a domain exists.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
