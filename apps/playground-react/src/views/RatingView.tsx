import { useState } from 'react';
import { Button, FormField, Input, Rating } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

export function RatingView() {
    const [none, setNone] = useState<number | null>(null);
    const [some, setSome] = useState<number | null>(7);
    const [five, setFive] = useState<number | null>(3);
    const [focus, setFocus] = useState<number | null>(4);
    const [custom, setCustom] = useState<number | null>(2);

    const [service, setService] = useState<number | null>(null);
    const [wait, setWait] = useState<number | null>(8);
    const [comment, setComment] = useState('');

    return (
        <FamilyPage
            family="rating"
            crumb="Controls · Rating"
            title="Rating"
            lead="A score from one star to the last, given with the pointer or the keyboard. It is a
              single tab stop; the stars inside it are for the pointer. Read-only it is a picture of
              the score, not a control."
            variants={
                <DemoBlock
                    title="Ten stars, five, and none given yet"
                    note="A given star is `--brand-alt` and a star not yet given is `--muted-foreground`.
                      They also differ in shape, filled against outline, so the score survives
                      without colour. The accent is orange in Kingfisher and violet in Noix; switch
                      themes to see both."
                >
                    <div className="grid gap-3">
                        <div className="flex items-center gap-4">
                            <Rating
                                value={some}
                                onValueChange={setSome}
                                label="Bench rating, ten stars"
                            />
                            <span className="text-muted-foreground text-xs">{some} of 10</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <Rating
                                value={five}
                                onValueChange={setFive}
                                stars={5}
                                label="Bench rating, five stars"
                            />
                            <span className="text-muted-foreground text-xs">{five} of 5</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <Rating
                                value={none}
                                onValueChange={setNone}
                                stars={5}
                                label="Bench rating, not yet given"
                            />
                            <span className="text-muted-foreground text-xs">
                                {none ?? 'not given'}
                            </span>
                        </div>
                    </div>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Focus, read-only, and a glyph of your own"
                    note="Tab to the first rating: the whole row takes a `--ring` outline, 2px off the
                      stars on a gap of `--background`. Left and Down take a star away, Right and Up
                      add one, End goes to the last, and Left at one star, Home, Backspace and Delete
                      take it back to none, which the slider reports as `Not rated`. With the
                      pointer, clicking the chosen star again does the same. The read-only rows have no tab stop. The last row passes its own glyph
                      through the `icon` prop, which is told which star it is drawing and whether it is
                      given."
                >
                    <div className="grid gap-3">
                        <div className="flex items-center gap-4">
                            <Rating
                                value={focus}
                                onValueChange={setFocus}
                                stars={5}
                                label="Focus me with the Tab key"
                            />
                            <span className="text-muted-foreground text-xs">
                                Focus me with the Tab key
                            </span>
                        </div>
                        <div className="flex items-center gap-4">
                            <Rating value={8} readonly label="Read-only, eight of ten" />
                            <span className="text-muted-foreground text-xs">
                                read-only, 8 of 10
                            </span>
                        </div>
                        <div className="flex items-center gap-4">
                            <Rating value={null} stars={5} readonly label="Read-only, none" />
                            <span className="text-muted-foreground text-xs">
                                read-only, not given
                            </span>
                        </div>
                        <div className="flex items-center gap-4">
                            <Rating
                                value={custom}
                                onValueChange={setCustom}
                                stars={5}
                                label="Custom glyph"
                                icon={({ filled }) => (
                                    <span className="size-4 text-center text-sm leading-4">
                                        {filled ? '●' : '○'}
                                    </span>
                                )}
                            />
                            <span className="text-muted-foreground text-xs">
                                own glyph through `icon`
                            </span>
                        </div>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Ratings among fields"
                    note="A rating is a slider, not an input, so a `<label for>` cannot name it and a form
                      field is the wrong wrapper. The visible label is a text element and the rating
                      points at it with `aria-labelledby`, so the name a screen reader reads is the
                      one on the screen. Try clearing them."
                >
                    <div className="grid max-w-xl gap-3">
                        <div className="grid gap-1.5">
                            <span id="rating-service" className="text-sm leading-none font-medium">
                                Service quality
                            </span>
                            <Rating
                                value={service}
                                onValueChange={setService}
                                stars={5}
                                aria-labelledby="rating-service"
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <span id="rating-wait" className="text-sm leading-none font-medium">
                                Waiting time
                            </span>
                            <Rating
                                value={wait}
                                onValueChange={setWait}
                                aria-labelledby="rating-wait"
                            />
                        </div>
                        <FormField label="Comment on the repair">
                            {({ id }) => (
                                <Input
                                    id={id}
                                    value={comment}
                                    onValueChange={setComment}
                                    placeholder="Brakes feel great"
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Cancel</Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<Rating value={service} onValueChange={setService} stars={5} label="Service quality" />
<Rating value={8} readonly label="Waiting time" />`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
