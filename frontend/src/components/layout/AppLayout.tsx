import { createPortal } from 'react-dom';
import { lazy, Suspense, useSyncExternalStore } from 'react';
import { Center, Loader } from '@mantine/core';

import AppHeader from './AppHeader';
import { AnalyticsPreferences } from '../privacy/AnalyticsPreferences';

const Dashboard = lazy(async () => ({
    default: (await import('../../features/benchmarks/BenchmarkDashboard')).BenchmarkDashboard,
}));

const subscribe = () => () => {};

export function AppLayout({ path }: { path: string }) {
    // Portals target existing static elements only after the shared header hydrates.
    const client = useSyncExternalStore(
        subscribe,
        () => true,
        () => false,
    );
    const dashboard = client && document.getElementById('dashboard');
    return (
        <>
            <AppHeader path={path} />
            {dashboard &&
                createPortal(
                    <Suspense
                        fallback={
                            <Center mih={300}>
                                <Loader aria-label="Loading benchmarks" />
                            </Center>
                        }
                    >
                        <Dashboard />
                    </Suspense>,
                    dashboard,
                )}
            {client && createPortal(<AnalyticsPreferences />, document.getElementById('footer')!)}
        </>
    );
}
