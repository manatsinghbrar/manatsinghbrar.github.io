import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';

// Code blocks and tables scroll sideways on phones; Safari won't focus a scroll box on its
// own, so each one becomes a named, focusable region keyboard users can scroll (WCAG 2.1.1).
const focusableScrollers = {
  name: 'focusable-scrollers',
  element: {
    filter: ['pre', 'table'],
    visit(node, ctx) {
      const lang = node.tagName === 'pre' && node.children
        ?.find((c) => c.tagName === 'code')?.properties?.className
        ?.find((c) => String(c).startsWith('language-'))?.slice(9);
      ctx.setProperty(node, 'tabIndex', 0);
      ctx.setProperty(node, 'role', 'region');
      ctx.setProperty(node, 'ariaLabel',
        node.tagName === 'table' ? 'Table' : lang ? `Code example, ${lang}` : 'Code example');
    },
  },
};

// Served from the root of manatsinghbrar.pages.dev (Cloudflare Pages), so base stays '/'.
// A custom domain later only changes `site` and adds public/CNAME.
export default defineConfig({
  site: 'https://manatsinghbrar.pages.dev',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (page) => !page.includes('/v2/') })],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  build: { inlineStylesheets: 'auto' },
  // Plain code blocks: syntax colours would break the palette. See DESIGN.md.
  markdown: { syntaxHighlight: false, processor: satteri({ hastPlugins: [focusableScrollers] }) },
});
