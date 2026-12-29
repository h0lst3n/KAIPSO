import { AppShell, Container } from '@mantine/core';
import type { PropsWithChildren } from 'react';

import AppHeader from './AppHeader';

export function AppLayout({ children }: PropsWithChildren) {
    return (
        <AppShell header={{ height: 64 }} padding="lg">
            <AppShell.Header>
                <AppHeader />
            </AppShell.Header>

            <AppShell.Main>
                <Container size={1440}>{children}</Container>
            </AppShell.Main>
        </AppShell>
    );
}
