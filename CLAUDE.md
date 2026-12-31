# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a personal portfolio and blog website built with Astro, deployed to GitHub Pages and served from the custom domain https://barrientos.io (set via `public/CNAME`; the github.io host 301-redirects there). The site features technical blog posts, project showcases, and is built using modern web technologies.

## Development Commands

```bash
# Install dependencies
npm install

# Start development server (http://localhost:4321)
npm run dev

# Build for production (includes TypeScript checking)
npm run build

# Preview production build locally
npm run preview

# Start development server on specific host
npm run dev -- --host
```

## Architecture & Key Directories

### Content Management
- **`src/content/blog/`**: Blog posts in Markdown/MDX format with frontmatter metadata
- **`src/content/projects/`**: Project descriptions with metadata (title, description, link, github, updatedDate)
- **`src/content/authors/`**: Author data in JSON format
- **`public/blog/`**: Blog post images and assets

### Core Components Structure
- **`src/layouts/`**: `Layout.astro` (document, header, footer, search), `BlogPost.astro`, `ProjectLayout.astro`
- **`src/components/`**: Reusable Astro components
  - `BaseHead.astro`, `SchemaOrg.astro`: SEO meta tags, schema.org markup, the no-flash theme script. `BaseHead` appends the site name to titles, so pages pass only their own
  - `Header.astro`, `NavBar.astro`, `HeaderLink.astro`, `ThemeToggle.astro`, `Footer.astro`, `Brand.astro`: site chrome
  - `SearchDialog.astro`: site-wide search over posts and projects (`blog/search.json.ts`). Any button with `data-search` opens it
  - `PageHero.astro`: title block of every page except home; `variant` picks the layout, the `above` slot holds a trail
  - `Archive.astro`: article list shared by `/blog`, its later pages and topic pages (uses `TopicFilter`, `PostRow`, `Pagination`)
  - `Reader.astro`: body of posts and projects with contents menu, text size, copy link, code tools, image zoom and progress bar (`src/scripts/reader.ts`)
  - `SocialShare.astro`: share links in a post's byline (X, LinkedIn, WhatsApp, device share menu, `CopyLink.astro`). Projects show only `CopyLink`, in the reader's toolbar
  - `HeroLights.astro` + `scene/`: interactive home scene. Code is in `src/scripts/scene/` (Three.js, home page only), artwork in `public/relay/`
  - `GitHubActivity.astro`: home-page contribution calendar. Account from `src/data/profile.json` (`social.github`); data fetched in the browser from github-contributions-api.jogruber.de (public proxy, no token). It hides itself if the request fails. Props `months` (3, 6, 12), `view` (calendar, weekly) and `color` (sky, green, violet, amber) set the defaults; the visitor's choices are remembered
  - `Icon.astro`: inline icons, paths in `src/data/icons.ts`
- **`src/data/`**: `profile.json`, `about.json` (About page copy), `lines.ts` (blog topics: names, order, leads)

### Page Routing
- **`src/pages/`**: File-based routing
  - `index.astro`: Homepage
  - `about.astro`: About page
  - `blog/index.astro`: Blog listing (page 1)
  - `blog/page/[page].astro`: Blog listing pages 2+ (built with `paginate()`; page 1 is `blog/index.astro`)
  - `blog/[...slug].astro`: Individual blog posts
  - `projects/index.astro`: Projects listing
  - `projects/[...slug].astro`: Individual project pages
  - `404.astro`: Not-found page
  - `rss.xml.js`: RSS feed generation

### Styling
- **`src/styles/main.css`**: Global styles, Tailwind v4 `@theme` tokens, shared classes and `.prose`. It imports `scene.css`, `activity.css` (home page) and `about.css`
- Utilities first. Plain CSS is only for what utilities cannot express; no `<style>` blocks in components
- Fonts come from Fontsource npm packages: DM Sans (text), Bricolage Grotesque (headings), Instrument Serif (About accents), JetBrains Mono (code)

## Content Collections Schema

Blog posts require:
```typescript
{
  title: string
  description: string
  pubDate: Date
  updatedDate?: Date
  heroImage?: string           // public-root path, e.g. '/blog/foo.png'
  author: reference<'authors'>  // defaults to 'tavobarrientos'
  relatedPosts?: reference<'blog'>[]
  line?: LineId | LineId[]      // topics from src/data/lines.ts, main one first
  lang?: 'en' | 'es'            // language of the post, defaults to 'en'
  hidden?: boolean
  showAuthor?: boolean          // defaults to true
}
```

Projects require:
```typescript
{
  title: string
  description: string
  heroImage?: string
  heroPosition?: string         // CSS object-position when the card crops the image badly
  images?: string[]
  links?: { github?: string; website?: string; demo?: string }
  tags?: string[]
  hidden?: boolean
}
```

## Deployment

The site automatically deploys to GitHub Pages via GitHub Actions when pushing to the master branch. The workflow:
1. Builds the site using Astro's official GitHub Action
2. Deploys to GitHub Pages
3. No manual deployment needed

## Key Technical Details

- **Astro Configuration**: MDX support, sitemap generation, GitHub Dark syntax highlighting theme, Tailwind CSS v4 through its Vite plugin
- **TypeScript**: Strict mode enabled via Astro's preset
- **Images**: `OptimizedImage.astro` renders files from `public/` with their real dimensions, cropped to a frame or at their natural ratio
- **SEO**: Automatic sitemap, RSS feed, and schema.org structured data
- **Design system**: light and dark themes, dark by default, defined in `src/styles/main.css`
  - `data-theme` on `<html>` selects the theme; the choice is stored in localStorage as `relay-tone`, the home lamp as `relay-lamp`
  - Colour tokens: `page`, `ink`, `copy`, `soft`, `edge`, `tint`, `surface`, `action`, `orange` (`bg-tint`, `text-soft`, ...)
  - Tailwind v4 is CSS-first: tokens live in `@theme` / `@theme inline`, not a JS config
  - The `.prose` rules are deliberately UNLAYERED so they win over layered rules; do not wrap them in `@layer`
- **Client-side navigation**: ClientRouter is on. Scripts start on `astro:page-load` and must clean up on `astro:before-swap`
- **No testing framework or linter**: Currently no automated tests or linting setup