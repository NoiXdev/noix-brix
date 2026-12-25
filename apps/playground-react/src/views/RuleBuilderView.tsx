import { ruleProblems, ruleWords, RULE_BUILDER_LABELS, type RuleGroup } from '@noix-dev/brix-core';
import { useState, type FormEvent } from 'react';
import { Button, Card, CardContent, Input } from '@noix-dev/brix-react';
import { RuleBuilder } from '@noix-dev/brix-react/rule-builder';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    jobFields,
    keptRules,
    narrowRules,
    pickUpRules,
} from '../../../playground/src/fixtures/jobRules';

const shown = pickUpRules();

export function RuleBuilderView() {
    const [main, setMain] = useState<RuleGroup>(pickUpRules);
    const [card, setCard] = useState<RuleGroup>(pickUpRules);
    const [rtl, setRtl] = useState<RuleGroup>(narrowRules);
    const [narrow, setNarrow] = useState<RuleGroup>(narrowRules);
    const [kept, setKept] = useState<RuleGroup>(keptRules);
    const [deep, setDeep] = useState<RuleGroup>(pickUpRules);
    const [own, setOwn] = useState<RuleGroup>({
        key: 'g1',
        match: 'all',
        rules: [{ key: 'r1', field: 'job.note', operator: 'contains', value: 'brake' }],
    });
    const [form, setForm] = useState<RuleGroup>(pickUpRules);
    const [checked, setChecked] = useState(false);
    const [saved, setSaved] = useState('');
    const problems = ruleProblems(form, jobFields);

    function save(event: FormEvent): void {
        event.preventDefault();
        setChecked(true);
        setSaved(problems.length > 0 ? `${problems.length} to fix` : 'Saved');
    }

    return (
        <FamilyPage
            family="rule-builder"
            crumb="Data · Rule builder"
            title="Rule builder"
            lead="Rows of field, operator and value, joined by all or any, with one level of nesting by
              default. Each part is a field of its own and in the tab order; a rule is named by its
              words. The model is a plain group the caller keeps, and a rule the fields do not know
              is kept as it is."
            variants={
                <>
                    <DemoBlock
                        title="On the page"
                        note="The approved sample: two rules joined by and, and a nested any-of group whose
                      last rule has no value yet. The line below is the rules in words."
                    >
                        <div className="grid max-w-3xl gap-3">
                            <RuleBuilder
                                value={main}
                                onValueChange={setMain}
                                fields={jobFields}
                                label="Tell the customer when"
                            />
                            <p data-testid="rule-builder-words" className="text-sm">
                                {ruleWords(main, jobFields, RULE_BUILDER_LABELS)}
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="In a card"
                        note="On `--card`: the parts and the group's edge read on the card."
                    >
                        <Card className="max-w-3xl">
                            <CardContent>
                                <RuleBuilder
                                    value={card}
                                    onValueChange={setCard}
                                    fields={jobFields}
                                    label="Ready for pick-up when"
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Right to left"
                        note="The group's edge and the parts follow the reading direction."
                    >
                        <div dir="rtl" className="max-w-3xl">
                            <RuleBuilder
                                value={rtl}
                                onValueChange={setRtl}
                                fields={jobFields}
                                label="Send a text when"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Narrow, at the touch size"
                        note="Below 520px of its own width a rule stacks its three parts beside the remove
                      button. Under `data-brix-control-size='touch'` the fields take the touch size."
                    >
                        <div data-brix-control-size="touch" className="max-w-[360px]">
                            <RuleBuilder
                                value={narrow}
                                onValueChange={setNarrow}
                                fields={jobFields}
                                label="Send a text when"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="What the fields do not know"
                        note="A field that has left the list and an operator the table does not hold are kept
                      as written, and shown so."
                    >
                        <div className="max-w-3xl">
                            <RuleBuilder
                                value={kept}
                                onValueChange={setKept}
                                fields={jobFields}
                                label="Older rules"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Two levels of nesting"
                        note="`maxDepth` 3: a nested group offers a group of its own."
                    >
                        <div className="max-w-3xl">
                            <RuleBuilder
                                value={deep}
                                onValueChange={setDeep}
                                fields={jobFields}
                                maxDepth={3}
                                label="Deep rules"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A value of the caller's"
                        note="`renderValue` draws a rule's value; a rule it leaves out keeps the builder's own."
                    >
                        <div className="max-w-3xl">
                            <RuleBuilder
                                value={own}
                                onValueChange={setOwn}
                                fields={jobFields}
                                label="Notes"
                                renderValue={({ rule, update, label, invalid, describedBy }) =>
                                    rule.field === 'job.note' ? (
                                        <Input
                                            data-testid="rule-builder-own-value"
                                            value={String(rule.value ?? '')}
                                            aria-label={label}
                                            aria-invalid={invalid || undefined}
                                            aria-describedby={describedBy}
                                            placeholder="Words in the note"
                                            onValueChange={(v) => update(v === '' ? undefined : v)}
                                        />
                                    ) : undefined
                                }
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Read only"
                        note="Every rule in words, at full strength, no buttons."
                    >
                        <div className="max-w-3xl">
                            <RuleBuilder
                                value={shown}
                                fields={jobFields}
                                readonly
                                label="Shown rules"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Rules in a form"
                    note="Save shows what is missing with `invalid`; the builder itself never blocks a
                      save, the form decides."
                >
                    <form className="grid max-w-3xl gap-3" onSubmit={save}>
                        <RuleBuilder
                            value={form}
                            onValueChange={setForm}
                            fields={jobFields}
                            invalid={checked && problems.length > 0}
                            label="Send a text when"
                        />
                        <div className="flex items-center gap-2">
                            <Button type="submit" size="sm">
                                Save
                            </Button>
                            <span
                                data-testid="rule-builder-saved"
                                className="text-xs text-muted-foreground"
                            >
                                {saved}
                            </span>
                        </div>
                    </form>
                </DemoBlock>
            }
        />
    );
}
