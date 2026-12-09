import { useState } from 'react';
import { BuildStamp, FormField, Input, StatusDot } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

export function BuildStampView() {
    const [tag, setTag] = useState('T-1042');

    return (
        <FamilyPage
            family="build-stamp"
            crumb="Application · Build stamp"
            title="Build stamp"
            lead="Which build is on screen, as one small line for the foot of a navigation. The
              application hands the build in as props; with none, the line says DEV rather than
              borrowing a number."
            variants={
                <>
                    <DemoBlock
                        title="A build with a commit"
                        note="The version, then the commit in a mono face. Hover the line for the tooltip."
                    >
                        <BuildStamp version="1.4.0" commit="9c7faf4" />
                    </DemoBlock>
                    <DemoBlock
                        title="A build without a commit"
                        note="A build cut where git was not there to ask. The version stands alone, with no
                      separator."
                    >
                        <BuildStamp version="1.4.0" commit={null} />
                    </DemoBlock>
                    <DemoBlock
                        title="With status items"
                        note="Status dots handed in as one group after the build. In a 216px column they move under the version together; in a page footer they stay on one line."
                    >
                        <div className="grid gap-4">
                            <div className="bg-sidebar border-border w-[216px] rounded-lg border">
                                <BuildStamp
                                    version="1.8.2"
                                    commit="4f2a91c"
                                    status={
                                        <>
                                            <StatusDot label="Server" tone="success" size="sm" />
                                            <StatusDot
                                                label="Live updates"
                                                tone="danger"
                                                size="sm"
                                            />
                                        </>
                                    }
                                />
                            </div>
                            <BuildStamp
                                version="1.8.2"
                                commit="4f2a91c"
                                status={
                                    <>
                                        <StatusDot label="Server" tone="success" size="sm" />
                                        <StatusDot label="Live updates" tone="danger" size="sm" />
                                    </>
                                }
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="No build"
                    note="A dev server has no version to be honest about. The mark is a 10% wash of the
                      warning role with its on-wash ink."
                >
                    <BuildStamp />
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="At the foot of a navigation, beside a form"
                    note="The stamp is not a form control; its neighbour in an application is the
                      navigation it ends, and the page next to that. Here it closes a narrow
                      sidebar, left-aligned with the links above it, with a form in the page
                      beside it."
                >
                    <div className="border-border flex max-w-2xl overflow-hidden rounded-lg border">
                        <nav className="bg-sidebar border-border flex w-40 flex-col border-r py-2">
                            <span className="px-2.5 py-1.5 text-xs font-medium">Jobs</span>
                            <span className="text-muted-foreground px-2.5 py-1.5 text-xs">
                                Parts
                            </span>
                            <span className="flex-1" />
                            <BuildStamp version="1.4.0" commit="9c7faf4" />
                        </nav>
                        <div className="grid flex-1 gap-3 p-4">
                            <FormField label="Tag number">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        value={tag}
                                        onChange={(event) => setTag(event.target.value)}
                                    />
                                )}
                            </FormField>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {'<BuildStamp version={build?.version} commit={build?.commit} />'}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
