/** Public templates repo and top-level directory links for /templates/. */
export type TemplateArea = {
  name: string;
  nameZh: string;
  blurb: string;
  blurbZh: string;
  repoUrl: string;
};

export const TEMPLATES_REPO = "https://github.com/lizliz404/design-templates";

export const TEMPLATES_PACK = {
  slug: "templates",
  name: "Design Templates",
  nameZh: "设计模板",
  tagline: "Design systems, UI patterns, decks, and reference studies on GitHub.",
  taglineZh: "设计系统、UI 模式、演示模板与参照研究，源码在 GitHub。",
  iconUrl: "/assets/icons/templates.svg",
  repoUrl: TEMPLATES_REPO,
  areas: [
    {
      name: "Design systems",
      nameZh: "设计系统与页面研究",
      blurb: "templates/design — DESIGN.md tokens and HTML/CSS/TSX references.",
      blurbZh: "templates/design — DESIGN.md token 与页面参考。",
      repoUrl: `${TEMPLATES_REPO}/tree/main/templates/design`,
    },
    {
      name: "UI patterns",
      nameZh: "UI 模式",
      blurb: "templates/ui-patterns — interaction and component contracts.",
      blurbZh: "templates/ui-patterns — 交互与组件模式。",
      repoUrl: `${TEMPLATES_REPO}/tree/main/templates/ui-patterns`,
    },
    {
      name: "Paper shaders",
      nameZh: "纸面与氛围动效",
      blurb: "templates/paper-shaders — mesh, fiber, and veil recipes.",
      blurbZh: "templates/paper-shaders — 背景纹理与 shader 配方。",
      repoUrl: `${TEMPLATES_REPO}/tree/main/templates/paper-shaders`,
    },
    {
      name: "Decks",
      nameZh: "演示 Deck",
      blurb: "templates/decks — standalone HTML slide templates.",
      blurbZh: "templates/decks — 单文件 HTML 演示模板。",
      repoUrl: `${TEMPLATES_REPO}/tree/main/templates/decks`,
    },
    {
      name: "Case studies",
      nameZh: "产品案例拆解",
      blurb: "cases — teardown notes and source captures.",
      blurbZh: "cases — 产品拆解与现场记录。",
      repoUrl: `${TEMPLATES_REPO}/tree/main/cases`,
    },
    {
      name: "Brand identity",
      nameZh: "品牌规范",
      blurb: "templates/brand-identity — logo, OG, and share-card specs.",
      blurbZh: "templates/brand-identity — Logo、OG 与分享名片规范。",
      repoUrl: `${TEMPLATES_REPO}/tree/main/templates/brand-identity`,
    },
    {
      name: "Telegram Web chat",
      nameZh: "Telegram Web 研究",
      blurb: "templates/telegram-web-chat — message/draft state notes.",
      blurbZh: "templates/telegram-web-chat — 消息与草稿状态机笔记。",
      repoUrl: `${TEMPLATES_REPO}/tree/main/templates/telegram-web-chat`,
    },
    {
      name: "Reading notes",
      nameZh: "设计读记",
      blurb: "templates/reading-notes — design and craft notes.",
      blurbZh: "templates/reading-notes — 设计与工艺阅读笔记。",
      repoUrl: `${TEMPLATES_REPO}/tree/main/templates/reading-notes`,
    },
  ] satisfies TemplateArea[],
};
