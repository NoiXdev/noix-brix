import { Box, Section, SectionContent, SectionHeader, SectionTitle } from '@noix-dev/brix-react';

export function Example() {
    return (
        <Section>
            <SectionHeader>
                <SectionTitle>Today on the bench</SectionTitle>
            </SectionHeader>
            <SectionContent>
                <Box>Three repair jobs are open.</Box>
            </SectionContent>
        </Section>
    );
}
