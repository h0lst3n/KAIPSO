import { useEffect, useState } from 'react';
import { Button, Group, Modal, Paper, Stack, Switch, Text } from '@mantine/core';
import {
    analyticsApproved,
    disableAnalytics,
    enableAnalytics,
    preferenceKey,
    readPreference,
    savePreference,
    type Preference,
} from './analytics';

export function AnalyticsPreferences() {
    const [choice, setChoice] = useState(readPreference);
    const [opened, setOpened] = useState(false);
    const [enabled, setEnabled] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        function sync() {
            const saved = readPreference();
            setChoice(saved);
            if (saved === 'accepted') enableAnalytics();
            else disableAnalytics();
        }
        function onStorage(event: StorageEvent) {
            if (event.key === preferenceKey || event.key === null) sync();
        }
        sync();
        window.addEventListener('storage', onStorage);
        window.addEventListener('pageshow', sync);
        return () => {
            window.removeEventListener('storage', onStorage);
            window.removeEventListener('pageshow', sync);
        };
    }, []);

    function manage() {
        setEnabled(choice === 'accepted');
        setOpened(true);
    }

    function choose(value: Preference) {
        const stored = savePreference(value);
        setChoice(stored ? value : 'rejected');
        setFailed(!stored);
        setOpened(false);
    }

    return (
        <>
            <Group className="site-width" justify="space-between" gap="sm">
                <Group gap="lg">
                    <a href="/privacy/">Privacy Policy</a>
                    <a href="/rss.xml">RSS</a>
                </Group>
                {analyticsApproved ? (
                    <Button variant="subtle" onClick={manage}>
                        Manage Preferences
                    </Button>
                ) : (
                    <Text size="sm" c="dimmed">
                        Analytics is off
                    </Text>
                )}
                {failed && (
                    <Text role="status" size="sm">
                        Browser storage is unavailable. Analytics is off.
                    </Text>
                )}
            </Group>
            {analyticsApproved && choice === null && !opened && (
                <Paper
                    component="aside"
                    aria-label="Analytics consent"
                    className="consent"
                    withBorder
                    shadow="lg"
                    p="lg"
                    radius="lg"
                >
                    <Stack gap="sm">
                        <Text fw={700}>Optional analytics</Text>
                        <Text size="sm">
                            With your permission, Google Analytics measures page and article views
                            and clicks to GitHub and documentation. Analytics cookies expire after
                            60 days. Your choice stays in this browser until you change it or clear
                            site data. <a href="/privacy/">Privacy Policy</a>
                        </Text>
                        <Group gap="xs">
                            <Button variant="default" onClick={() => choose('accepted')}>
                                Accept
                            </Button>
                            <Button variant="default" onClick={() => choose('rejected')}>
                                Reject
                            </Button>
                            <Button variant="subtle" onClick={manage}>
                                Manage Preferences
                            </Button>
                        </Group>
                    </Stack>
                </Paper>
            )}
            <Modal
                opened={opened}
                onClose={() => setOpened(false)}
                title="Privacy preferences"
                centered
            >
                <Stack>
                    <Switch
                        checked={enabled}
                        onChange={(event) => setEnabled(event.currentTarget.checked)}
                        label="Google Analytics"
                        description="Measure visits, article views and outbound GitHub and documentation clicks."
                    />
                    <Text size="sm">
                        Your browser stores your choice until you change it or clear site data. Turn
                        analytics off and save to withdraw consent.
                    </Text>
                    <Group>
                        <Button onClick={() => choose(enabled ? 'accepted' : 'rejected')}>
                            Save preferences
                        </Button>
                        <Button variant="default" onClick={() => choose('rejected')}>
                            {choice === 'accepted' ? 'Withdraw consent' : 'Reject'}
                        </Button>
                    </Group>
                </Stack>
            </Modal>
        </>
    );
}
