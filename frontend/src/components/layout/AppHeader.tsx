import {
    Group,
    Text,
    ActionIcon,
    useMantineColorScheme,
    useComputedColorScheme,
} from '@mantine/core';
import type { ReactElement } from 'react';

import { Sun, Moon } from 'lucide-react';

import githubIconBlack from '../../assets/github-black.svg';
import githubIconWhite from '../../assets/github-white.svg';
import logoDark from '../../assets/brand/kaipso-logo-dark.svg';
import logoLight from '../../assets/brand/kaipso-logo-light.svg';

const Header = (): ReactElement => {
    const { toggleColorScheme } = useMantineColorScheme();
    const colorScheme = useComputedColorScheme('dark');
    const isDarkTheme = colorScheme === 'dark';

    return (
        <Group h="100%" px="lg" justify="space-between">
            <Group gap="md">
                <Text size="xl" fw="800" tt="uppercase">
                    <img
                        src={isDarkTheme ? logoDark : logoLight}
                        alt="KAIPSO"
                        height={40}
                        style={{ display: 'block', width: 'auto' }}
                    />
                </Text>
            </Group>

            <Group gap="xs">
                <ActionIcon
                    size="xl"
                    component="a"
                    href="https://github.com/h0lst3n/KAIPSO"
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="subtle"
                    aria-label="GitHub repository"
                >
                    <img
                        src={isDarkTheme ? githubIconWhite : githubIconBlack}
                        width={30}
                        height={30}
                        alt=""
                    />
                </ActionIcon>

                <ActionIcon
                    size="xl"
                    component="button"
                    variant="subtle"
                    aria-label={isDarkTheme ? 'Switch to light mode' : 'Switch to dark mode'}
                    onClick={toggleColorScheme}
                >
                    {isDarkTheme ? <Sun size={30} /> : <Moon size={30} />}
                </ActionIcon>
            </Group>
        </Group>
    );
};

export default Header;
