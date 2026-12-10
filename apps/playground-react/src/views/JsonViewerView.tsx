import { FormField, Input, JsonViewer, type JsonPath } from '@noix-dev/brix-react';
import { useState } from 'react';
import { jobPayload, largeStock, oddKeys } from '../../../playground/src/fixtures/payloads';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const stock = largeStock();
const pin = (path: JsonPath) => String(path.at(-1)).endsWith('_pin');
const MASKED = ['customer.phone', 'customer.pickup_pin'];

export function JsonViewerView() {
    const [status, setStatus] = useState('ready');
    const [term, setTerm] = useState('brake');
    const [expression, setExpression] = useState('.parts[] | select(.quantity > 1) | .name');
    return (
        <FamilyPage
            family="json-viewer"
            crumb="Data · JSON viewer"
            title="JSON viewer"
            lead="A parsed value on the code surface, in the code editor's colours: every object and array folds, values a page must not show are never drawn, and each line copies its value or its path."
            variants={
                <>
                    <DemoBlock
                        title="A job payload"
                        note="The phone number and the pick-up PIN are masked, so no line above them offers Copy value, the root included; the parts start folded. Hover or focus a line for its copy buttons."
                    >
                        <JsonViewer
                            value={jobPayload}
                            maskedPaths={MASKED}
                            initiallyCollapsed={['parts']}
                            label="Job payload, JSON"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Folded by depth"
                        note="initiallyCollapsed as a number: 1 folds every node below the root."
                    >
                        <JsonViewer
                            value={jobPayload}
                            initiallyCollapsed={1}
                            label="Job payload, folded"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Masked by a predicate"
                        note="isMasked hides every key that ends in _pin, wherever it sits."
                    >
                        <JsonViewer
                            value={jobPayload}
                            isMasked={pin}
                            label="Job payload, PINs hidden"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Fold all"
                        note="foldAll draws Expand all and Collapse all; Collapse all folds every node below the root."
                    >
                        <JsonViewer value={jobPayload} foldAll label="Job payload, fold all" />
                    </DemoBlock>
                    <DemoBlock
                        title="Search"
                        note="searchable marks keys and values. Enter or ArrowDown goes to the next hit, Shift+Enter or ArrowUp to the previous, and the path to the current hit unfolds. The phone number is masked, so it is never searched."
                    >
                        <JsonViewer
                            value={jobPayload}
                            maskedPaths={MASKED}
                            initiallyCollapsed={1}
                            searchable
                            search={term}
                            onSearchChange={setTerm}
                            label="Job payload, searchable"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Filter"
                        note="filterable reads a subset of jq: fields, indices, [], .., |, select() with comparisons, keys and length. An expression that does not read draws an error line and keeps the last result."
                    >
                        <JsonViewer
                            value={jobPayload}
                            maskedPaths={MASKED}
                            filterable
                            filter={expression}
                            onFilterChange={setExpression}
                            label="Job payload, filterable"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Search, filter and fold all"
                        note="With both fields on, one field and a Search | Filter switch: the search runs over what the filter shows."
                    >
                        <JsonViewer
                            value={stock}
                            initiallyCollapsed={1}
                            className="max-h-96"
                            foldAll
                            searchable
                            filterable
                            label="Stock list, with every tool"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Odd keys"
                        note="A key with a dot, a space, a quote, only digits or nothing at all is written in brackets in its path."
                    >
                        <JsonViewer value={oddKeys} label="Keys a path brackets" />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="A large document"
                    note="2 000 parts, folded at depth 1: a folded subtree is not mounted. Unfold the parts and every line is drawn; nothing is windowed."
                >
                    <JsonViewer
                        value={stock}
                        initiallyCollapsed={1}
                        className="max-h-96"
                        label="Stock list"
                    />
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="What a save sends"
                    note="The field edits the status, and the viewer shows the payload a save would send, without line numbers."
                >
                    <FormField label="Status">
                        {({ id, describedBy }) => (
                            <Input
                                id={id}
                                value={status}
                                onValueChange={setStatus}
                                aria-describedby={describedBy}
                            />
                        )}
                    </FormField>
                    <JsonViewer
                        className="mt-3"
                        value={{ ...jobPayload, status }}
                        maskedPaths={MASKED}
                        initiallyCollapsed={['parts', 'bike']}
                        lineNumbers={false}
                        label="The payload a save sends"
                    />
                </DemoBlock>
            }
        />
    );
}
