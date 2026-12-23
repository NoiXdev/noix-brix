import { useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Input,
    SearchSelect,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const suppliers = [
    { value: 'north', label: 'North Cycle Supply' },
    { value: 'harbour', label: 'Harbour Parts' },
];

export function InputView() {
    const [bike, setBike] = useState('Gravel 700c, frame 54');
    const [pickUp, setPickUp] = useState('Call before noon');
    const [tag, setTag] = useState('');
    const [hours, setHours] = useState('2.5');
    const [email, setEmail] = useState('not-an-address');
    const [search, setSearch] = useState('');
    const [part, setPart] = useState('Chain');
    const [partQuery, setPartQuery] = useState('');
    const [supplier, setSupplier] = useState<string | number | null>(null);

    return (
        <FamilyPage
            family="input"
            crumb="Controls · Input"
            title="Input"
            lead="One field in three geometries: the compact `default` for dense screens, `sm` for a
              filter bar beside a small `Button`, and `lg` for a full-width entry
              surface. Focus, invalid and disabled are the same tokens in all three, so a form keeps
              its behaviour when it changes shape."
            variants={
                <DemoBlock
                    title="Every size, every state"
                    note="Click into each one: the focus ring is the theme's `--ring`, and the invalid ring
                      is `--destructive` at a lower alpha. Disabled fields also tint their fill."
                >
                    <div className="grid gap-6 lg:grid-cols-3">
                        <div className="grid gap-3">
                            <span className="text-muted-foreground text-xs font-semibold">
                                {'size="default"'} — 32px high
                            </span>
                            <Input
                                value={bike}
                                onValueChange={setBike}
                                aria-label="Bike, default size"
                            />
                            <Input
                                placeholder="Empty, with a placeholder"
                                aria-label="Empty, default size"
                            />
                            <Input
                                value={email}
                                onValueChange={setEmail}
                                aria-invalid="true"
                                aria-label="Invalid, default size"
                                type="email"
                            />
                            <Input value="Disabled" disabled aria-label="Disabled, default size" />
                            <Input
                                value="Read only"
                                readOnly
                                aria-label="Read only, default size"
                            />
                            <Input
                                value={hours}
                                onValueChange={setHours}
                                type="number"
                                step="0.25"
                                aria-label="Booked hours"
                            />
                            {/* No `type="file"` here on purpose: the component binds its value
                                internally, and a file input is the one kind that cannot be driven
                                that way — its `file:*` classes are therefore not shown. */}
                        </div>
                        <div data-testid="input-sm-states" className="grid content-start gap-3">
                            <span className="text-muted-foreground text-xs font-semibold">
                                {'size="sm"'} — 28px high, for a filter bar
                            </span>
                            <Input
                                value={part}
                                onValueChange={setPart}
                                size="sm"
                                aria-label="Part, small"
                            />
                            <Input size="sm" placeholder="Search parts" aria-label="Empty, small" />
                            <Input
                                value={email}
                                onValueChange={setEmail}
                                size="sm"
                                aria-invalid="true"
                                aria-label="Invalid, small"
                                type="email"
                            />
                            <Input
                                value="Archived"
                                size="sm"
                                disabled
                                aria-label="Disabled, small"
                            />
                        </div>
                        <div className="grid gap-3">
                            <span className="text-muted-foreground text-xs font-semibold">
                                {'size="lg"'} — 48px high, for an entry surface
                            </span>
                            <Input
                                value={pickUp}
                                onValueChange={setPickUp}
                                size="lg"
                                aria-label="Pick-up note, large"
                            />
                            <Input
                                size="lg"
                                placeholder="Empty, with a placeholder"
                                aria-label="Empty, large"
                            />
                            <Input
                                value={email}
                                onValueChange={setEmail}
                                size="lg"
                                aria-invalid="true"
                                aria-label="Invalid, large"
                                type="email"
                            />
                            <Input
                                value="Disabled"
                                size="lg"
                                disabled
                                aria-label="Disabled, large"
                            />
                            <Input
                                value="Read only"
                                size="lg"
                                readOnly
                                aria-label="Read only, large"
                            />
                        </div>
                    </div>
                </DemoBlock>
            }
            states={
                <p className="text-muted-foreground max-w-3xl text-sm">
                    Focus, invalid, disabled and read-only are shown on the fields above, in both
                    sizes. Click into one to see the ring.
                </p>
            }
            form={
                <>
                    <DemoBlock
                        title="With a label, as a form field"
                        note="Each pair is a `form-field` with a `label`, inside the page's form section and page-shape card, so the page-density axis acts on it. On `dense`, from 1280px up, the label moves left of the control; on `compact` the gaps and heights shrink."
                    >
                        <div className="grid max-w-xl gap-3">
                            <FormField
                                label="Tag number"
                                note={
                                    <p className="text-muted-foreground text-xs">
                                        The number written on the tag that hangs off the handlebar.
                                    </p>
                                }
                            >
                                {({ id, describedBy }) => (
                                    <Input
                                        id={id}
                                        value={tag}
                                        onValueChange={setTag}
                                        aria-describedby={describedBy}
                                        placeholder="W-1054"
                                    />
                                )}
                            </FormField>
                            <FormField
                                label="Customer e-mail"
                                error="That is not an e-mail address."
                            >
                                {({ id, describedBy }) => (
                                    <Input
                                        id={id}
                                        value={email}
                                        onValueChange={setEmail}
                                        type="email"
                                        aria-describedby={describedBy}
                                        aria-invalid="true"
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="With a checkbox and a pair of buttons"
                        note="The same field among the neighbours it usually has."
                    >
                        <div className="grid max-w-xl gap-3">
                            <FormField label="Pick-up note">
                                {({ id }) => (
                                    <Input id={id} value={pickUp} onValueChange={setPickUp} />
                                )}
                            </FormField>
                            <label className="flex items-center gap-2 text-sm">
                                <input type="checkbox" defaultChecked />
                                Tell the customer when it is done
                            </label>
                            <div className="flex items-center gap-2">
                                <Button>Save</Button>
                                <Button variant="outline">Cancel</Button>
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            usage={
                <>
                    <DemoBlock
                        title="In a card, beside a button"
                        note="The field is full width by default, so pairing it with a button is a flex row and
                      nothing else."
                    >
                        <Card className="max-w-xl">
                            <CardHeader>
                                <CardTitle>Find a job</CardTitle>
                            </CardHeader>
                            <CardContent className="flex items-center gap-2">
                                <Input
                                    value={search}
                                    onValueChange={setSearch}
                                    placeholder="Tag number, customer or bike"
                                />
                                <Button>Search</Button>
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="A filter bar in a card"
                        note='`size="sm"` beside a `SearchSelect size="sm"`: one 28px row in the header of a
                      card. The text stays 16px below `md`, so a phone does not zoom on focus.'
                    >
                        <Card className="max-w-xl">
                            <CardHeader>
                                <div
                                    data-testid="input-filter-bar"
                                    className="flex flex-wrap items-center gap-2"
                                >
                                    <CardTitle className="me-auto">Parts on order</CardTitle>
                                    <Input
                                        value={partQuery}
                                        onValueChange={setPartQuery}
                                        size="sm"
                                        type="search"
                                        placeholder="Search parts"
                                        aria-label="Search parts"
                                        className="w-[150px]"
                                    />
                                    <SearchSelect
                                        value={supplier}
                                        onValueChange={setSupplier}
                                        size="sm"
                                        options={suppliers}
                                        placeholder="Any supplier"
                                        aria-label="Supplier"
                                        className="w-[160px]"
                                    />
                                </div>
                            </CardHeader>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="The entry surface"
                        note='`size="lg"` with the `brand` button at `xl`: the one pairing the two
                      larger geometries exist for.'
                    >
                        <Card className="max-w-sm">
                            <CardContent className="grid gap-3 py-2">
                                <Input
                                    size="lg"
                                    placeholder="you@example.org"
                                    aria-label="E-mail address"
                                />
                                <Input
                                    size="lg"
                                    type="password"
                                    placeholder="Password"
                                    aria-label="Password"
                                />
                                <Button variant="brand" size="xl" className="w-full">
                                    Sign in
                                </Button>
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {'<Input value={tag} onValueChange={setTag} placeholder="W-1054" />'}
                        </code>
                    </pre>
                </>
            }
        />
    );
}
