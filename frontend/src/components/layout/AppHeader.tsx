import { ActionIcon, Burger, Group, Menu, useMantineColorScheme } from '@mantine/core';
import { Moon, Sun } from 'lucide-react';

const links = [
    { href: '/', label: 'Benchmarks' },
    { href: '/blog/', label: 'Engineering Blog' },
    { href: 'https://github.com/h0lst3n/KAIPSO', label: 'GitHub' },
];

export default function AppHeader({ path }: { path: string }) {
    const { toggleColorScheme } = useMantineColorScheme();
    const route = path.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
    const current = route.startsWith('/blog/') ? '/blog/' : route;
    return (
        <header className="site-header">
            <Group className="site-width" justify="space-between" wrap="nowrap">
                <a href="/" aria-label="KAIPSO home">
                    <span className="site-logo" aria-hidden="true" />
                </a>
                <Group gap="sm" wrap="nowrap">
                    <Group component="nav" aria-label="Main" visibleFrom="sm" gap="xl">
                        {links.map(({ href, label }) => (
                            <a
                                key={href}
                                href={href}
                                aria-current={current === href ? 'page' : undefined}
                            >
                                {label}
                            </a>
                        ))}
                    </Group>
                    <ActionIcon
                        size="lg"
                        variant="subtle"
                        aria-label="Toggle color scheme"
                        onClick={toggleColorScheme}
                    >
                        <Sun size={22} className="mantine-light-hidden" />
                        <Moon size={22} className="mantine-dark-hidden" />
                    </ActionIcon>
                    <Menu id="site-navigation" position="bottom-end" shadow="md">
                        <Menu.Target>
                            <Burger hiddenFrom="sm" size="sm" aria-label="Navigation" />
                        </Menu.Target>
                        <Menu.Dropdown>
                            {links.map(({ href, label }) => (
                                <Menu.Item
                                    component="a"
                                    className="site-menu-link"
                                    key={href}
                                    href={href}
                                    aria-current={current === href ? 'page' : undefined}
                                >
                                    {label}
                                </Menu.Item>
                            ))}
                        </Menu.Dropdown>
                    </Menu>
                </Group>
            </Group>
        </header>
    );
}
