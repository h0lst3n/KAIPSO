import { readFileSync, lstatSync } from 'node:fs';
import MarkdownIt from 'markdown-it';

const origin = 'https://kaipso.com';
const content = new URL('../content/', import.meta.url);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imagePattern = /^[a-z0-9-]+\.(?:png|webp|jpg)$/;
const escape = (text: string) =>
    text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');

type Article = {
    slug: string;
    published: boolean;
    title: string;
    description: string;
    author: string;
    date: string;
    language: string;
    tags: string[];
    cover: string;
    socialImage: string;
    coverAlt: string;
};

function readContent(path: string) {
    const file = new URL(path, content);
    if (!lstatSync(new URL('.', file)).isDirectory())
        throw new Error('Expected a regular content directory');
    if (!lstatSync(file).isFile()) throw new Error('Expected a regular content file');
    return readFileSync(file);
}

function loadArticles() {
    const records: Article[] = JSON.parse(readContent('articles.json').toString());
    const articles = records.filter((article) => article.published === true);
    const seen = new Set<string>();
    for (const article of articles) {
        const { slug, title, author, description, date, language, tags, cover, coverAlt } = article;
        if (
            ![title, author, description, coverAlt].every(
                (value) => typeof value === 'string' && value.trim(),
            ) ||
            !slugPattern.test(slug) ||
            seen.has(slug) ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            new Date(date).toISOString().slice(0, 10) !== date ||
            !/^[a-z]{2}(?:-[A-Z]{2})?$/.test(language) ||
            !Array.isArray(tags) ||
            !tags.every((tag) => typeof tag === 'string' && tag.trim()) ||
            !imagePattern.test(cover) ||
            !imagePattern.test(article.socialImage) ||
            !article.socialImage.endsWith('.png')
        ) {
            throw new Error('Invalid article metadata: ' + slug);
        }
        seen.add(slug);
    }
    return articles.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

const markdown = new MarkdownIt({ html: false, linkify: false });
markdown.renderer.rules.table_open = () => '<div class="table-wrap"><table>';
markdown.renderer.rules.table_close = () => '</table></div>';

function imageDimensions(image: Buffer) {
    // PNG stores its intrinsic dimensions in the first IHDR chunk.
    if (image.length < 24 || image.toString('ascii', 12, 16) !== 'IHDR') return null;
    return { width: image.readUInt32BE(16), height: image.readUInt32BE(20) };
}

function coverImage(article: Article, assets: Map<string, Buffer>) {
    const path = 'blog/' + article.slug + '/' + article.cover;
    const size = imageDimensions(assets.get(path)!);
    const dimensions = size ? ' width="' + size.width + '" height="' + size.height + '"' : '';
    return '<img src="/' + path + '" alt="' + escape(article.coverAlt) + '"' + dimensions + '>';
}

function renderArticle(article: Article, assets: Map<string, Buffer>) {
    const { slug, title, cover } = article;
    const source = readContent(slug + '/article.md').toString();
    const tokens = markdown.parse(source, {});
    if (!source.trim()) throw new Error('Empty article: ' + slug);
    const imagePath = (name: string) => {
        if (!imagePattern.test(name)) throw new Error('Invalid article image: ' + name);
        const path = 'blog/' + slug + '/' + name;
        assets.set(path, readContent(slug + '/' + name));
        return '/' + path;
    };
    imagePath(cover);
    imagePath(article.socialImage);
    if (tokens[0]?.tag === 'h1' && tokens[1]?.content === title) tokens.splice(0, 3);
    for (const token of tokens) {
        for (const child of token.children ?? []) {
            if (child.type === 'image') {
                const path = imagePath(String(child.attrGet('src')));
                child.attrSet('src', path);
                const size = imageDimensions(assets.get(path.slice(1))!);
                if (size) {
                    child.attrSet('width', String(size.width));
                    child.attrSet('height', String(size.height));
                }
            }
            if (child.type === 'link_open') {
                const href = String(child.attrGet('href'));
                if (
                    !href.startsWith('https://') &&
                    !href.startsWith('#') &&
                    !/^\/(?!\/)/.test(href)
                )
                    throw new Error('Unsupported article link');
            }
        }
    }
    const body = markdown.renderer.render(tokens, markdown.options, {});
    const image = '/blog/' + slug + '/' + cover;
    const header = '<h1>' + escape(title) + '</h1>' + byline(article);
    const banner = body.includes('src="' + image + '"') ? '' : coverImage(article, assets);
    return (
        '<article class="prose" lang="' +
        article.language +
        '"><a href="/blog/">Engineering Blog</a>' +
        header +
        banner +
        body +
        '</article>'
    );
}

function byline({ author, date, tags }: Article) {
    return (
        '<p class="byline">' +
        escape(author) +
        ' · <time datetime="' +
        date +
        '">' +
        date +
        '</time></p>' +
        '<ul class="tags">' +
        tags.map((tag) => '<li>' + escape(tag) + '</li>').join('') +
        '</ul>'
    );
}

function blogIndex(articles: Article[], assets: Map<string, Buffer>) {
    const cards = articles.map((article) => {
        const path = '/blog/' + article.slug + '/';
        return (
            '<article class="post" lang="' +
            article.language +
            '"><a href="' +
            path +
            '">' +
            coverImage(article, assets) +
            '</a>' +
            '<h2><a href="' +
            path +
            '">' +
            escape(article.title) +
            '</a></h2>' +
            byline(article) +
            '<p>' +
            escape(article.description) +
            '</p></article>'
        );
    });
    return (
        '<section class="prose"><h1>Engineering Blog</h1>' +
        (cards.join('') || '<p>No articles published yet.</p>') +
        '</section>'
    );
}

function rss(articles: Article[]) {
    const items = articles.map((article) => {
        const url = origin + '/blog/' + article.slug + '/';
        return (
            '<item><title>' +
            escape(article.title) +
            '</title><link>' +
            url +
            '</link><guid>' +
            url +
            '</guid><description>' +
            escape(article.description) +
            '</description><pubDate>' +
            new Date(article.date).toUTCString() +
            '</pubDate>' +
            article.tags.map((tag) => '<category>' + escape(tag) + '</category>').join('') +
            '</item>'
        );
    });
    return (
        '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>KAIPSO Engineering Blog</title><link>' +
        origin +
        '/blog/</link><description>Engineering articles from KAIPSO</description>' +
        items.join('') +
        '</channel></rss>'
    );
}

function renderPage(
    template: string,
    path: string,
    title: string,
    description: string,
    body: string,
    article?: Article,
) {
    const url = origin + path;
    const isBlog = path === '/blog/';
    const image = article
        ? url + article.socialImage
        : origin + (isBlog ? '/kaipso-blog.png' : '/kaipso-social.png');
    const imageAlt =
        article?.coverAlt ??
        (isBlog
            ? 'KAIPSO Engineering Blog — Incident investigation, evidence and evaluation'
            : 'KAIPSO Evaluation Dashboard — Quality scores, latency and token usage');
    const meta = (key: string, value: string) =>
        '<meta property="' + key + '" content="' + escape(value) + '">';
    const twitter = (key: string, value: string) =>
        '<meta name="twitter:' + key + '" content="' + escape(value) + '">';
    const extras = article
        ? [
              '<meta name="author" content="' + escape(article.author) + '">',
              meta('article:published_time', article.date),
              ...article.tags.map((tag) => meta('article:tag', tag)),
          ]
        : [];
    const head = [
        '<title>' + escape(title) + '</title>',
        '<meta name="description" content="' + escape(description) + '">',
        '<link rel="canonical" href="' + url + '">',
        meta('og:type', article ? 'article' : 'website'),
        meta('og:site_name', 'KAIPSO'),
        meta('og:title', title),
        meta('og:description', description),
        meta('og:url', url),
        meta('og:image', image),
        meta('og:image:type', 'image/png'),
        meta('og:image:width', '1200'),
        meta('og:image:height', '630'),
        meta('og:image:alt', imageAlt),
        twitter('card', 'summary_large_image'),
        twitter('title', title),
        twitter('description', description),
        twitter('image', image),
        twitter('image:alt', imageAlt),
        ...extras,
    ].join('\n');
    return template
        .replace('<html lang="en"', '<html lang="' + (article?.language ?? 'en') + '"')
        .replace(
            /<meta\s+name="description"[\s\S]*?<\/title>/,
            () =>
                head +
                '\n<link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="alternate icon" href="/favicon.ico">',
        )
        .replace(
            /<main id="content">[\s\S]*?<\/main>/,
            () => '<main id="content">' + body + '</main>',
        );
}

export function generatePages(template: string) {
    const articles = loadArticles();
    const assets = new Map<string, Buffer>();
    const pages = new Map<string, string>();
    const privacy = markdown.render(readContent('privacy.md').toString());
    pages.set(
        'privacy/index.html',
        renderPage(
            template,
            '/privacy/',
            'Privacy Policy — KAIPSO',
            'Privacy and analytics preferences for the KAIPSO website.',
            '<article class="prose">' + privacy + '</article>',
        ),
    );
    for (const article of articles) {
        const path = '/blog/' + article.slug + '/';
        pages.set(
            path.slice(1) + 'index.html',
            renderPage(
                template,
                path,
                article.title + ' — KAIPSO',
                article.description,
                renderArticle(article, assets),
                article,
            ),
        );
    }
    pages.set(
        'blog/index.html',
        renderPage(
            template,
            '/blog/',
            'Engineering Blog — KAIPSO',
            'Engineering articles about incident investigation, evidence and evaluation.',
            blogIndex(articles, assets),
        ),
    );
    const urls = ['/', ...Array.from(pages.keys(), (k) => '/' + k.replace(/index\.html$/, ''))];
    pages.set(
        'sitemap.xml',
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            urls.map((url) => '<url><loc>' + origin + url + '</loc></url>').join('') +
            '</urlset>',
    );
    pages.set('rss.xml', rss(articles));
    return { pages, assets };
}
