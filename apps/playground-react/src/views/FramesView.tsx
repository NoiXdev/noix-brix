import { useState, type FormEvent } from 'react';
import { Button, FrameSplit, Input, Label, PinField } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { LogoMark } from '../components/LogoMark';

/**
 * The five forms below are demonstrations, not published components: five authentication
 * screens are an application's own affordances. What the package ships is the frame that holds
 * any of them. Each demonstration is one record of `docs/design/index.html` under `#split`.
 */
type Form = 'sign-in' | 'forgot' | 'reset' | 'setup' | 'verify';
type Brand = 'brand' | 'image' | 'none';

interface Demo {
    name: string;
    form: Form;
    brand: Brand;
    title: string;
    note: string;
}

const demos: Demo[] = [
    {
        name: 'sign-in',
        form: 'sign-in',
        brand: 'brand',
        title: 'Sign in',
        note: 'Split 55/45, brand panel on the left.',
    },
    {
        name: 'forgot',
        form: 'forgot',
        brand: 'brand',
        title: 'Forgot password',
        note: 'The same split, one field.',
    },
    {
        name: 'reset',
        form: 'reset',
        brand: 'brand',
        title: 'Set a new password',
        note: 'Two fields and a three-segment strength meter.',
    },
    {
        name: 'setup',
        form: 'setup',
        brand: 'brand',
        title: 'Set up two-step sign-in',
        note: 'A code placeholder, the secret, and a confirm field.',
    },
    {
        name: 'verify',
        form: 'verify',
        brand: 'brand',
        title: 'Enter your code',
        note: 'Six single-character boxes and a resend link.',
    },
    {
        name: 'image',
        form: 'sign-in',
        brand: 'image',
        title: 'Sign in, with an image panel',
        note: 'The brand slot replaced by an image panel: the region is the same, the filling differs.',
    },
    {
        name: 'no-brand',
        form: 'sign-in',
        brand: 'none',
        title: 'Sign in, with no brand slot',
        note: 'No brand slot is passed, so no brand element is drawn and the form takes the whole frame. The muted surface is the demonstration’s, not the frame’s; the small logo appears because the brand panel is gone.',
    },
    {
        name: 'stacked',
        form: 'sign-in',
        brand: 'brand',
        title: 'Sign in, stacked',
        note: 'A 390px box. The frame binds its own width, not the window’s, so below 640px the brand slot becomes a band above the form, whatever the window is.',
    },
    {
        name: 'overflow',
        form: 'setup',
        brand: 'brand',
        title: 'A form taller than its frame',
        note: 'A 340px frame holds a form that does not fit. The form region scrolls on its own and its heading stays reachable; the brand region holds still.',
    },
];

const byName = (name: string): Demo => demos.find((demo) => demo.name === name) as Demo;

const secret = 'KQ4F 7TRX 2M9B';

const headingClass = 'font-heading text-3xl leading-[1.15] font-bold';
const linkButtonClass = 'text-primary-on-wash font-medium hover:underline';

/** The brand panel the variants and the stacked box draw: one filling, the same in both. */
function BrandPanel() {
    return (
        <div
            data-slot="brand-panel"
            className="bg-primary text-primary-foreground flex h-full flex-col justify-between p-12 @max-[640px]/frame-split:gap-4 @max-[640px]/frame-split:p-6"
        >
            <div className="font-heading flex items-center gap-3 text-xl font-bold">
                <LogoMark className="h-6 w-8" />
                brix
            </div>
            <div>
                <div className="font-heading max-w-[16ch] text-3xl leading-[1.15] font-bold @max-[640px]/frame-split:max-w-none @max-[640px]/frame-split:text-xl">
                    Every repair, in one place.
                </div>
                <p className="mt-3 max-w-[38ch] text-primary-foreground/85 text-base @max-[640px]/frame-split:hidden">
                    Track jobs, spare parts and customers for the whole workshop.
                </p>
            </div>
            <small className="text-primary-foreground/85 text-xs @max-[640px]/frame-split:hidden">
                &copy; 2026 brix &middot; Privacy &middot; Help
            </small>
        </div>
    );
}

/** The sign-in form of the image, no-brand and stacked demonstrations, which carry no links. */
function SignInFields({ prefix }: { prefix: string }) {
    return (
        <>
            <div>
                <h4 className={headingClass}>Sign in</h4>
                <p className="text-muted-foreground mt-2">
                    Welcome back. Enter your details to continue.
                </p>
            </div>
            <div className="grid gap-4">
                <div className="grid gap-2">
                    <Label htmlFor={`${prefix}-email`}>Email</Label>
                    <Input
                        id={`${prefix}-email`}
                        type="email"
                        size="lg"
                        defaultValue="mara@spokeandsprocket.test"
                    />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor={`${prefix}-password`}>Password</Label>
                    <Input
                        id={`${prefix}-password`}
                        type="password"
                        size="lg"
                        defaultValue="crankset-42"
                    />
                </div>
            </div>
            <Button type="submit" className="w-full">
                Sign in
            </Button>
        </>
    );
}

export function FramesView() {
    const [code, setCode] = useState('427');

    /** What each demonstration's own form last sent, by demo name; absent until it is submitted. */
    const [submitted, setSubmitted] = useState<Record<string, string>>({});
    const send = (name: string, label: string) => (event: FormEvent) => {
        event.preventDefault();
        setSubmitted((current) => ({ ...current, [name]: label }));
    };
    const readout = (name: string): string => submitted[name] ?? 'nothing sent yet';

    const readoutLine = (name: string) => (
        <p className="text-muted-foreground mt-2 text-xs" data-readout={name}>
            Last submitted: {readout(name)}
        </p>
    );

    const formFor = (demo: Demo) => (
        <form className="grid w-full max-w-[360px] gap-6" onSubmit={send(demo.name, demo.title)}>
            {demo.form === 'sign-in' ? (
                <>
                    <div>
                        <h4 className={headingClass}>Sign in</h4>
                        <p className="text-muted-foreground mt-2">
                            Welcome back. Enter your details to continue.
                        </p>
                    </div>
                    <div className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor={`${demo.name}-email`}>Email</Label>
                            <Input
                                id={`${demo.name}-email`}
                                type="email"
                                size="lg"
                                defaultValue="mara@spokeandsprocket.test"
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor={`${demo.name}-password`}>Password</Label>
                            <Input
                                id={`${demo.name}-password`}
                                type="password"
                                size="lg"
                                defaultValue="crankset-42"
                            />
                        </div>
                    </div>
                    <Button type="submit" className="w-full">
                        Sign in
                    </Button>
                    <p className="text-muted-foreground flex justify-center gap-2 text-sm">
                        Forgot your password?
                        <button type="button" className={linkButtonClass}>
                            Reset it
                        </button>
                    </p>
                </>
            ) : demo.form === 'forgot' ? (
                <>
                    <div>
                        <h4 className={headingClass}>Forgot password</h4>
                        <p className="text-muted-foreground mt-2">
                            We will email you a link to choose a new one.
                        </p>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor={`${demo.name}-email`}>Email</Label>
                        <Input
                            id={`${demo.name}-email`}
                            type="email"
                            size="lg"
                            defaultValue="mara@spokeandsprocket.test"
                        />
                    </div>
                    <Button type="submit" className="w-full">
                        Send reset link
                    </Button>
                    <p className="flex justify-center text-sm">
                        <button type="button" className={linkButtonClass}>
                            &larr; Back to sign in
                        </button>
                    </p>
                </>
            ) : demo.form === 'reset' ? (
                <>
                    <div>
                        <h4 className={headingClass}>Set a new password</h4>
                        <p className="text-muted-foreground mt-2">Use at least 12 characters.</p>
                    </div>
                    <div className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor={`${demo.name}-new`}>New password</Label>
                            <Input
                                id={`${demo.name}-new`}
                                type="password"
                                size="lg"
                                defaultValue="tandem-spokes"
                            />
                        </div>
                        <div className="grid gap-2">
                            <div
                                className="grid grid-cols-3 gap-1"
                                role="img"
                                aria-label="Password strength: medium"
                            >
                                <i className="bg-primary h-1 rounded-sm" />
                                <i className="bg-primary h-1 rounded-sm" />
                                <i className="bg-muted h-1 rounded-sm" />
                            </div>
                            <div className="text-muted-foreground flex justify-between text-xs">
                                <span>Strength: medium</span>
                                <span>12+ characters</span>
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor={`${demo.name}-repeat`}>Repeat password</Label>
                            <Input
                                id={`${demo.name}-repeat`}
                                type="password"
                                size="lg"
                                defaultValue="tandem-spokes"
                            />
                        </div>
                    </div>
                    <Button type="submit" className="w-full">
                        Save password
                    </Button>
                </>
            ) : demo.form === 'setup' ? (
                <>
                    <div>
                        <h4 className={headingClass}>Set up two-step sign-in</h4>
                        <p className="text-muted-foreground mt-2">
                            Scan the code with an authenticator app, then enter the code it shows.
                        </p>
                    </div>
                    <div className="grid grid-cols-[auto_1fr] items-center gap-4">
                        <div
                            role="img"
                            aria-label="Code placeholder"
                            className="border-border bg-card text-foreground grid size-[148px] place-items-center rounded-md border text-xs"
                        >
                            code
                        </div>
                        <div>
                            <div className="text-muted-foreground text-xs">Or enter this key</div>
                            <div className="bg-muted border-border mt-1 inline-block rounded border px-3 py-2 font-mono text-sm tracking-wider">
                                {secret}
                            </div>
                        </div>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor={`${demo.name}-code`}>6-digit code</Label>
                        <Input id={`${demo.name}-code`} size="lg" placeholder="000000" />
                    </div>
                    <Button type="submit" className="w-full">
                        Confirm and enable
                    </Button>
                </>
            ) : (
                <>
                    <div>
                        <h4 className={headingClass}>Enter your code</h4>
                        <p className="text-muted-foreground mt-2">
                            Open your authenticator app and type the 6-digit code.
                        </p>
                    </div>
                    <PinField
                        value={code}
                        onValueChange={setCode}
                        label="Verification code"
                        masked={false}
                    />
                    <Button type="submit" className="w-full">
                        Verify
                    </Button>
                    <p className="text-muted-foreground flex justify-center gap-2 text-sm">
                        No code yet?
                        <button type="button" className={linkButtonClass}>
                            Resend
                        </button>
                    </p>
                </>
            )}
        </form>
    );

    return (
        <FamilyPage
            family="frames"
            crumb="Structure & overlays · Frames"
            title="Frames"
            lead="The two-region entry layout: a brand region beside a form region, 55 to 45. The
              regions are props with replaceable filling, so the frame holds no brand and no form of
              its own. Below 640px of the frame's own width the brand region becomes a band above
              the form; a prop that renders nothing leaves no element behind, and the other region
              takes the whole frame. The frame takes its height from the box it sits in.
              FrameSidebar and FrameCentred are built too, but a frame cannot be shown inside this
              page's bordered column: they are drawn full-bleed on their own pages, /frame-sidebar
              and /frame-centred. This page shows FrameSplit."
            variants={
                <>
                    {[
                        byName('sign-in'),
                        byName('forgot'),
                        byName('reset'),
                        byName('setup'),
                        byName('verify'),
                    ].map((demo) => (
                        <DemoBlock key={demo.name} title={demo.title} note={demo.note}>
                            <div
                                data-demo={demo.name}
                                className="border-border bg-background h-[620px] overflow-hidden rounded-lg border"
                            >
                                <FrameSplit brand={<BrandPanel />} form={formFor(demo)} />
                            </div>
                            {readoutLine(demo.name)}
                        </DemoBlock>
                    ))}
                </>
            }
            states={
                <>
                    <DemoBlock title={byName('image').title} note={byName('image').note}>
                        <div
                            data-demo="image"
                            className="border-border bg-background h-[620px] overflow-hidden rounded-lg border"
                        >
                            <FrameSplit
                                brand={
                                    <div
                                        data-slot="image-panel"
                                        className="bg-brand-alt relative flex h-full items-end p-8 @max-[640px]/frame-split:hidden"
                                    >
                                        <span className="bg-card text-muted-foreground absolute top-4 left-4 rounded px-2 py-0.5 text-xs font-semibold tracking-wider uppercase">
                                            Image slot
                                        </span>
                                        <div className="bg-card text-card-foreground max-w-[30ch] rounded-md px-4 py-3 text-sm">
                                            <b className="block">Saturday morning at the stand</b>
                                            <span className="text-muted-foreground text-xs">
                                                Photograph stand-in (flat rectangle)
                                            </span>
                                        </div>
                                    </div>
                                }
                                form={
                                    <form
                                        className="grid w-full max-w-[360px] gap-6"
                                        onSubmit={send('image', byName('image').title)}
                                    >
                                        <SignInFields prefix="image" />
                                    </form>
                                }
                            />
                        </div>
                        {readoutLine('image')}
                    </DemoBlock>

                    <DemoBlock title={byName('no-brand').title} note={byName('no-brand').note}>
                        <div
                            data-demo="no-brand"
                            className="border-border bg-background h-[620px] overflow-hidden rounded-lg border"
                        >
                            <FrameSplit
                                className="bg-muted"
                                form={
                                    <form
                                        className="grid w-full max-w-[360px] gap-6"
                                        onSubmit={send('no-brand', byName('no-brand').title)}
                                    >
                                        <div
                                            data-slot="mini-logo"
                                            className="font-heading text-brand dark:text-brand-light flex items-center gap-2 font-bold"
                                        >
                                            <LogoMark className="h-5 w-6" />
                                            brix
                                        </div>
                                        <SignInFields prefix="single" />
                                    </form>
                                }
                            />
                        </div>
                        {readoutLine('no-brand')}
                    </DemoBlock>

                    <DemoBlock title={byName('stacked').title} note={byName('stacked').note}>
                        <div
                            data-demo="stacked"
                            style={{ width: '390px', height: '660px' }}
                            className="border-border bg-background max-w-full overflow-hidden rounded-lg border"
                        >
                            <FrameSplit
                                brand={<BrandPanel />}
                                form={
                                    <form
                                        className="grid w-full max-w-[360px] gap-6"
                                        onSubmit={send('stacked', byName('stacked').title)}
                                    >
                                        <SignInFields prefix="stacked" />
                                    </form>
                                }
                            />
                        </div>
                        {readoutLine('stacked')}
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock title={byName('overflow').title} note={byName('overflow').note}>
                    <div
                        data-demo="overflow"
                        style={{ height: '340px' }}
                        className="border-border bg-background overflow-hidden rounded-lg border"
                    >
                        <FrameSplit
                            brand={
                                <div className="bg-primary text-primary-foreground h-full p-12">
                                    <p className="font-heading text-xl font-bold">brix</p>
                                </div>
                            }
                            form={
                                <form
                                    className="grid w-full max-w-[360px] gap-6"
                                    onSubmit={send('overflow', byName('overflow').title)}
                                >
                                    <div>
                                        <h4 className={headingClass}>Set up two-step sign-in</h4>
                                        <p className="text-muted-foreground mt-2">
                                            Scroll this region: its heading is the first thing in
                                            it.
                                        </p>
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="overflow-key">Key</Label>
                                        <Input id="overflow-key" size="lg" defaultValue={secret} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="overflow-code">6-digit code</Label>
                                        <Input id="overflow-code" size="lg" placeholder="000000" />
                                    </div>
                                    <Button type="submit" className="w-full">
                                        Confirm and enable
                                    </Button>
                                </form>
                            }
                        />
                    </div>
                    {readoutLine('overflow')}
                </DemoBlock>
            }
            usage={
                <DemoBlock
                    title="Usage"
                    note="A prop with nothing to show leaves no element behind, but the frame can only judge what the prop holds before a component in it has rendered. Decide at the prop, not inside the component. The form region centres one child; wrap several root nodes in one element."
                >
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<FrameSplit
    className="bg-muted"
    brand={hasBrand ? <BrandPanel /> : null}
    form={<form>…</form>}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
