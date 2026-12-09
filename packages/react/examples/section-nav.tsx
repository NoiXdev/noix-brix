import { SectionNav, type SectionNavEntry } from '@noix-dev/brix-react';

const sections: SectionNavEntry[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'brakes', label: 'Brakes' },
    {
        id: 'drivetrain',
        label: 'Drivetrain',
        badge: { text: '2', tone: 'warning', label: '2 open questions' },
    },
];

export function Example() {
    return (
        <>
            <SectionNav sections={sections} />
            <section id="overview">
                <h2>Overview</h2>
            </section>
            <section id="brakes">
                <h2>Brakes</h2>
            </section>
            <section id="drivetrain">
                <h2>Drivetrain</h2>
            </section>
        </>
    );
}
