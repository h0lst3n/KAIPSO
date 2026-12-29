import type { ReactElement } from 'react';
import { Stack, Paper, Text } from '@mantine/core';

type MetricCardProps = {
    label: string;
    value: string | number;
    description?: string;
    unit?: string;
};

const MetricCard = ({ label, value, description, unit }: MetricCardProps): ReactElement => {
    return (
        <Paper withBorder radius="md" p="lg">
            <Stack gap="xs">
                <Text c="dimmed" size="sm">
                    {label}
                </Text>
                <Text fz={32} fw={800} lh={1.2}>
                    {`${value}${unit ?? ''}`}
                </Text>
                {description && (
                    <Text c="dimmed" size="sm">
                        {description}
                    </Text>
                )}
            </Stack>
        </Paper>
    );
};

export default MetricCard;
