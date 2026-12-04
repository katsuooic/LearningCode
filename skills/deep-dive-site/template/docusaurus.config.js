// @ts-check
// __TITLE__（deep-dive-site skill で作成した学習サイト。ローカル専用）

import {themes as prismThemes} from 'prism-react-renderer';

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: '__TITLE__',
  tagline: '__TAGLINE__',
  favicon: 'img/favicon.svg',
  // v4 の準備の設定のうち、CSS のカスケードレイヤーだけは使わない（テーマの !important を custom.css で上書きできなくなるため）
  future: {v4: {removeLegacyPostBuildHeadAttribute: true, useCssCascadeLayers: false}},
  url: 'http://localhost',
  baseUrl: '/',
  onBrokenLinks: 'throw',
  markdown: {format: 'detect', mermaid: true},
  themes: ['@docusaurus/theme-mermaid'],
  plugins: ['./plugins/quiz-index.js'],
  // Mermaid の図でマウスを重ねた・離したときのエラーを防ぐ（src/client/d3-transition.js）
  clientModules: ['./src/client/d3-transition.js'],
  // 実環境の端末の中継サーバーのポート（サイトのポート + 1000。scripts/start.mjs が起動する）
  customFields: {termPort: __PORT__ + 1000},
  i18n: {defaultLocale: 'ja', locales: ['ja']},
  stylesheets: [
    {
      href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Noto+Sans+Mono:wght@400;600&display=swap',
      type: 'text/css',
    },
  ],
  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          routeBasePath: '/',
          sidebarPath: './sidebars.js',
          exclude: ['**/CLAUDE.md', '**/node_modules/**', '**/_*.{js,jsx,ts,tsx,md,mdx}', '**/_*/**'],
        },
        blog: false,
        theme: {customCss: ['./node_modules/@vscode/codicons/dist/codicon.css', './src/css/custom.css']},
      }),
    ],
  ],
  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: {defaultMode: 'dark', disableSwitch: false, respectPrefersColorScheme: false},
      navbar: {title: '__TITLE__', items: []},
      docs: {sidebar: {hideable: true, autoCollapseCategories: false}},
      tableOfContents: {minHeadingLevel: 2, maxHeadingLevel: 3},
      mermaid: {theme: {light: 'default', dark: 'dark'}},
      prism: {
        theme: prismThemes.vsLight,
        darkTheme: prismThemes.vsDark,
        additionalLanguages: ['bash', 'hcl', 'json', 'yaml', 'diff'],
      },
    }),
};

export default config;
