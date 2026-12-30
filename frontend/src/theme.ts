import { createTheme, Loader } from '@mantine/core';

export const theme = createTheme({
    primaryColor: 'kaipso',

    components: {
        Loader: Loader.extend({
            defaultProps: { type: 'bars', size: 'lg' },
        }),
    },

    primaryShade: {
        light: 7,
        dark: 5,
    },

    colors: {
        kaipso: [
            '#edf3ef',
            '#dce7df',
            '#c5d5cb',
            '#afc3b6',
            '#a3b8ad',
            '#88AAA0',
            '#6b8e7d',
            '#55796E',
            '#395848',
            '#293f34',
        ],

        dark: [
            '#d7d9dc',
            '#b9bdc2',
            '#a3a6ac',
            '#848990',
            '#62676d',
            '#474c51',
            '#34383c',
            '#202326',
            '#17191c',
            '#101214',
        ],

        sand: [
            '#f6f1e7',
            '#ebe2d0',
            '#e0d1b6',
            '#d3bf99',
            '#c1a477',
            '#ad9062',
            '#94784e',
            '#795f3c',
            '#604a2d',
            '#483720',
        ],
    },

    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',

    headings: {
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
        fontWeight: '700',
    },

    defaultRadius: 'md',
    autoContrast: true,
});
