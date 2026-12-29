import { readFileSync } from 'node:fs';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const publicFiles = [
    'favicon.ico',
    'favicon.svg',
    'kaipso-social.png',
    'robots.txt',
    'sitemap.xml',
    'data/benchmarks.json',
];

export default defineConfig({
    base: '/',
    envDir: false,
    build: { copyPublicDir: false },
    devtools: {
        apply: 'serve',
    },
    plugins: [
        react(),
        {
            name: 'kaipso-public-assets',
            apply: 'build',
            generateBundle() {
                for (const fileName of publicFiles) {
                    this.emitFile({
                        type: 'asset',
                        fileName,
                        source: readFileSync(new URL(`./public/${fileName}`, import.meta.url)),
                    });
                }
            },
        },
    ],
});
