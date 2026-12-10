import { DetailLayout, SectionNav } from '@noix-dev/brix-react';

const sections = [
    { id: 'contact', label: 'Contact' },
    { id: 'bikes', label: 'Bikes' },
];

export function Example() {
    return (
        <DetailLayout nav={<SectionNav sections={sections} />}>
            <section id="contact">
                <h2>Contact</h2>
            </section>
            <section id="bikes">
                <h2>Bikes</h2>
            </section>
        </DetailLayout>
    );
}
