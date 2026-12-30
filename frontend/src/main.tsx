import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';

import { theme } from './theme';

import App from './App';

hydrateRoot(
    document.getElementById('root')!,
    <StrictMode>
        <MantineProvider
            theme={theme}
            defaultColorScheme="dark"
            withCssVariables={false}
            withGlobalClasses={false}
        >
            <App path={location.pathname} />
        </MantineProvider>
    </StrictMode>,
);
