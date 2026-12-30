import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { ColorSchemeScript, MantineProvider } from '@mantine/core';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { generatePages } from './scripts/pages.ts';
import { theme } from './src/theme.ts';
import AppHeader from './src/components/layout/AppHeader.tsx';

const scheme = renderToStaticMarkup(
    createElement(ColorSchemeScript, { defaultColorScheme: 'dark' }),
);
const styles = renderToStaticMarkup(createElement(MantineProvider, { theme }));

function renderShell(html: string, pathname: string) {
    const app = renderToString(
        createElement(
            MantineProvider,
            {
                theme,
                defaultColorScheme: 'dark',
                withCssVariables: false,
                withGlobalClasses: false,
            },
            createElement(AppHeader, { path: pathname }),
        ),
    );
    return html
        .replace('<head>', () => '<head>' + scheme)
        .replace('</head>', () => styles + '</head>')
        .replace('<div id="root"></div>', () => '<div id="root">' + app + '</div>');
}

const publicFiles = [
    'favicon.ico',
    'favicon.svg',
    'kaipso-social.png',
    'kaipso-blog.png',
    'robots.txt',
    'data/benchmarks.json',
];

export default defineConfig({
    base: '/',
    envDir: false,
    css: {
        postcss: {
            plugins: [
                {
                    postcssPlugin: 'kaipso-inter-latin',
                    Declaration(declaration) {
                        if (
                            declaration.prop === 'src' &&
                            declaration.source?.input.file?.includes('@fontsource/inter/')
                        ) {
                            // Keep Latin glyphs in the render-blocking CSS across cold navigations.
                            const embedded = declaration.value.replace(
                                /(inter-latin-\d+-normal\.woff2)\)/,
                                '$1?inline)',
                            );
                            if (embedded === declaration.value) return;
                            declaration.value = embedded;
                            declaration.parent?.walkDecls('font-display', (display) => {
                                display.value = 'block';
                            });
                        }
                    },
                },
            ],
        },
    },
    build: { copyPublicDir: false },
    devtools: {
        apply: 'serve',
    },
    plugins: [
        react(),
        {
            name: 'kaipso-public-assets',
            enforce: 'post',
            transformIndexHtml: {
                order: 'post',
                handler(html, context) {
                    if (context.server) return renderShell(html, context.path);
                    return html;
                },
            },
            configureServer(server) {
                server.middlewares.use(async (request, response, next) => {
                    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
                    if (!/^\/(blog|privacy)(\/|$)|^\/(rss|sitemap)\.xml$/.test(pathname))
                        return next();
                    try {
                        const template = readFileSync(
                            new URL('./index.html', import.meta.url),
                            'utf8',
                        );
                        const { pages, assets } = generatePages(template);
                        const key = pathname.slice(1);
                        const asset = assets.get(key);
                        if (asset) {
                            response.setHeader(
                                'Content-Type',
                                'image/' + (key.endsWith('.jpg') ? 'jpeg' : key.split('.').at(-1)),
                            );
                            return response.end(asset);
                        }
                        const page =
                            pages.get(key) ?? pages.get(key.replace(/\/?$/, '/index.html'));
                        if (!page) {
                            response.statusCode = 404;
                            return response.end('Not found');
                        }
                        if (key.endsWith('.xml')) {
                            response.setHeader('Content-Type', 'application/xml; charset=utf-8');
                            return response.end(page);
                        }
                        response.setHeader('Content-Type', 'text/html; charset=utf-8');
                        return response.end(await server.transformIndexHtml(pathname, page));
                    } catch (error) {
                        next(error);
                    }
                });
            },
            generateBundle(_, bundle) {
                const index = bundle['index.html'];
                if (index?.type !== 'asset') throw new Error('Missing built index.html');
                const { pages, assets } = generatePages(index.source.toString());
                index.source = renderShell(index.source.toString(), '/');
                for (const [fileName, source] of pages) {
                    if (fileName.endsWith('index.html')) {
                        pages.set(
                            fileName,
                            renderShell(source, '/' + fileName.slice(0, -'index.html'.length)),
                        );
                    }
                }
                for (const [fileName, source] of [...pages, ...assets]) {
                    this.emitFile({ type: 'asset', fileName, source });
                }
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
