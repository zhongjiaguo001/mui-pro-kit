export type DocsRouteId =
  | 'home'
  | 'getting-started'
  | 'data-grid'
  | 'date-picker'
  | 'message'
  | 'nav-menu'
  | 'splitter'
  | 'select'
  | 'tree'
  | 'workbench'
  | 'labs'
  | 'architecture';

export interface DocsNavItem {
  id: DocsRouteId;
  path: string;
  title: string;
  subtitle?: string;
  group: 'guide' | 'components' | 'playground';
  importPath?: string;
  badge?: string;
  keywords: string[];
}

export interface DocsNavGroup {
  key: 'guide' | 'components' | 'playground';
  label: string;
  items: DocsNavItem[];
}

export const PACKAGE_VERSION = '0.1.2';
export const GITHUB_REPO_URL = 'https://github.com/zhongjiaguo001/mui-pro-kit';

export const DOCS_NAV_ITEMS: DocsNavItem[] = [
  {
    id: 'home',
    path: '/',
    title: '概览首页',
    subtitle: '组件套件总览与在线体验',
    group: 'guide',
    keywords: ['home', 'overview', '首页', '概览', '介绍', 'mui-pro-kit'],
  },
  {
    id: 'getting-started',
    path: '/getting-started',
    title: '快速开始',
    subtitle: '安装、按需引入、主题同步与 AI 文档',
    group: 'guide',
    keywords: ['install', 'setup', 'theme', 'llms', '安装', '快速开始', '主题', '按需引入', 'ai'],
  },
  {
    id: 'data-grid',
    path: '/components/data-grid',
    title: 'DataGridPro',
    subtitle: '企业级数据表格',
    group: 'components',
    importPath: 'mui-pro-kit/data-grid',
    badge: 'Pro',
    keywords: [
      'datagrid',
      'table',
      'grid',
      'sort',
      'filter',
      'edit',
      'pivot',
      'tree',
      'virtual',
      'export',
      'xlsx',
      'apiRef',
      '数据表格',
      '透视表',
      '树形',
      '主从',
      '行内编辑',
    ],
  },
  {
    id: 'date-picker',
    path: '/components/date-picker',
    title: 'DatePicker',
    subtitle: '日期与范围选择',
    group: 'components',
    importPath: 'mui-pro-kit/date-picker',
    badge: '3 组件',
    keywords: [
      'date',
      'datepicker',
      'rangepicker',
      'calendar',
      'time',
      'week',
      'month',
      'quarter',
      'year',
      'presets',
      '日期',
      '时间',
      '范围选择',
      '日历',
    ],
  },
  {
    id: 'message',
    path: '/components/message',
    title: 'Message',
    subtitle: '全局轻量反馈',
    group: 'components',
    importPath: 'mui-pro-kit/message',
    keywords: [
      'message',
      'toast',
      'useMessage',
      'MessageGlobalHost',
      'loading',
      'success',
      'error',
      'warning',
      '全局提示',
      '消息',
      '反馈',
    ],
  },
  {
    id: 'nav-menu',
    path: '/components/nav-menu',
    title: 'NavMenu',
    subtitle: '多形态菜单导航',
    group: 'components',
    importPath: 'mui-pro-kit/nav-menu',
    keywords: [
      'menu',
      'navmenu',
      'sidebar',
      'inline',
      'horizontal',
      'vertical',
      'accordion',
      'overflow',
      '菜单',
      '导航',
      '侧边栏',
    ],
  },
  {
    id: 'splitter',
    path: '/components/splitter',
    title: 'Splitter',
    subtitle: '分隔面板布局',
    group: 'components',
    importPath: 'mui-pro-kit/splitter',
    keywords: [
      'splitter',
      'panel',
      'split',
      'resize',
      'collapsible',
      'lazy',
      'horizontal',
      'vertical',
      'nested',
      '分隔面板',
      '分割',
      '拖拽调整',
      '折叠',
    ],
  },
  {
    id: 'select',
    path: '/components/select',
    title: 'Select',
    subtitle: '选择器（单选/多选/标签）',
    group: 'components',
    importPath: 'mui-pro-kit/select',
    keywords: [
      'select',
      'dropdown',
      'combobox',
      'multiple',
      'tags',
      'search',
      'virtual',
      'optgroup',
      'tokenSeparators',
      '选择器',
      '下拉框',
      '多选',
      '标签',
      '搜索',
      '虚拟滚动',
    ],
  },
  {
    id: 'tree',
    path: '/components/tree',
    title: 'Tree',
    subtitle: '树形控件与目录树',
    group: 'components',
    importPath: 'mui-pro-kit/tree',
    badge: 'New',
    keywords: [
      'tree',
      'directorytree',
      'checkable',
      'draggable',
      'loaddata',
      'showline',
      'virtual',
      '树形',
      '树控件',
      '目录树',
      '勾选',
      '拖拽',
      '异步加载',
      '虚拟滚动',
    ],
  },
  {
    id: 'workbench',
    path: '/playground/data-grid',
    title: '企业订单演练场',
    subtitle: 'DataGridPro 全功能工作台 + 状态检视',
    group: 'playground',
    keywords: ['workbench', 'playground', 'orders', 'state', 'inspector', '演练场', '工作台', '状态检视', '订单台账'],
  },
  {
    id: 'labs',
    path: '/playground/interactive',
    title: '交互参数实验室',
    subtitle: 'DatePicker / Message / NavMenu / Splitter / Select / Tree 调试台',
    group: 'playground',
    keywords: ['lab', 'playground', 'showcase', 'debug', '实验室', '调试台', '参数'],
  },
  {
    id: 'architecture',
    path: '/architecture',
    title: '源码架构对照',
    subtitle: 'MUI X 与 TanStack Table v9 模块映射',
    group: 'playground',
    keywords: ['architecture', 'tanstack', 'muix', 'source', '源码', '架构', '原理'],
  },
];

export const DOCS_NAV_GROUPS: DocsNavGroup[] = [
  {
    key: 'guide',
    label: '指南',
    items: DOCS_NAV_ITEMS.filter((item) => item.group === 'guide'),
  },
  {
    key: 'components',
    label: '核心组件',
    items: DOCS_NAV_ITEMS.filter((item) => item.group === 'components'),
  },
  {
    key: 'playground',
    label: '演练场与架构',
    items: DOCS_NAV_ITEMS.filter((item) => item.group === 'playground'),
  },
];

export function resolveRouteFromHash(hash: string): DocsRouteId {
  const normalized = hash.replace(/^#/, '').split('?')[0].trim() || '/';
  const exact = DOCS_NAV_ITEMS.find((item) => item.path === normalized);
  return exact ? exact.id : 'home';
}

export function getNavItem(id: DocsRouteId): DocsNavItem {
  return DOCS_NAV_ITEMS.find((item) => item.id === id) ?? DOCS_NAV_ITEMS[0];
}

export function getAdjacentNavItems(id: DocsRouteId): {
  prev: DocsNavItem | null;
  next: DocsNavItem | null;
} {
  const idx = DOCS_NAV_ITEMS.findIndex((item) => item.id === id);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? DOCS_NAV_ITEMS[idx - 1] : null,
    next: idx < DOCS_NAV_ITEMS.length - 1 ? DOCS_NAV_ITEMS[idx + 1] : null,
  };
}
