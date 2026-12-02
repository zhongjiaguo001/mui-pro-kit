import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Box, LinearProgress } from '@mui/material';
import { MessageGlobalHost } from './components/Message';
import { DocsThemeProvider } from './docs-site/themeContext';
import {
  getNavItem,
  resolveRouteFromHash,
  type DocsRouteId,
} from './docs-site/navigation';
import { DocsLayout } from './docs-site/components/DocsLayout';
import { HomePage } from './docs-site/pages/HomePage';

const GettingStartedPage = React.lazy(() =>
  import('./docs-site/pages/GettingStartedPage').then((m) => ({
    default: m.GettingStartedPage,
  })),
);
const DataGridDocsPage = React.lazy(() =>
  import('./docs-site/pages/DataGridDocsPage').then((m) => ({
    default: m.DataGridDocsPage,
  })),
);
const DatePickerDocsPage = React.lazy(() =>
  import('./docs-site/pages/DatePickerDocsPage').then((m) => ({
    default: m.DatePickerDocsPage,
  })),
);
const MessageDocsPage = React.lazy(() =>
  import('./docs-site/pages/MessageDocsPage').then((m) => ({
    default: m.MessageDocsPage,
  })),
);
const NavMenuDocsPage = React.lazy(() =>
  import('./docs-site/pages/NavMenuDocsPage').then((m) => ({
    default: m.NavMenuDocsPage,
  })),
);
const SplitterDocsPage = React.lazy(() =>
  import('./docs-site/pages/SplitterDocsPage').then((m) => ({
    default: m.SplitterDocsPage,
  })),
);
const SelectDocsPage = React.lazy(() =>
  import('./docs-site/pages/SelectDocsPage').then((m) => ({
    default: m.SelectDocsPage,
  })),
);
const TreeDocsPage = React.lazy(() =>
  import('./docs-site/pages/TreeDocsPage').then((m) => ({
    default: m.TreeDocsPage,
  })),
);
const WorkbenchPage = React.lazy(() =>
  import('./docs-site/pages/WorkbenchPage').then((m) => ({
    default: m.WorkbenchPage,
  })),
);
const InteractiveLabsPage = React.lazy(() =>
  import('./docs-site/pages/InteractiveLabsPage').then((m) => ({
    default: m.InteractiveLabsPage,
  })),
);
const ArchitecturePage = React.lazy(() =>
  import('./docs-site/pages/ArchitecturePage').then((m) => ({
    default: m.ArchitecturePage,
  })),
);

const ROUTE_FALLBACK = (
  <Box sx={{ width: '100%', py: 1 }}>
    <LinearProgress sx={{ borderRadius: 1 }} />
  </Box>
);

function DocsAppRouter() {
  const [route, setRoute] = useState<DocsRouteId>(() =>
    typeof window !== 'undefined'
      ? resolveRouteFromHash(window.location.hash)
      : 'home',
  );
  const scrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(resolveRouteFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const item = getNavItem(route);
    document.title =
      route === 'home'
        ? 'mui-pro-kit — 企业级 React MUI 组件库文档与在线示例'
        : `${item.title} · mui-pro-kit`;
  }, [route]);

  const navigate = useCallback((nextRoute: DocsRouteId, sectionId?: string) => {
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
    const item = getNavItem(nextRoute);
    const targetHash = `#${item.path}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(nextRoute);

    if (sectionId) {
      scrollTimerRef.current = window.setTimeout(() => {
        scrollTimerRef.current = null;
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return (
    <DocsLayout activeRoute={route} onNavigate={navigate}>
      <Suspense fallback={ROUTE_FALLBACK}>
        {route === 'home' && <HomePage onNavigate={navigate} />}
        {route === 'getting-started' && <GettingStartedPage onNavigate={navigate} />}
        {route === 'data-grid' && <DataGridDocsPage onNavigate={navigate} />}
        {route === 'date-picker' && <DatePickerDocsPage onNavigate={navigate} />}
        {route === 'message' && <MessageDocsPage onNavigate={navigate} />}
        {route === 'nav-menu' && <NavMenuDocsPage onNavigate={navigate} />}
        {route === 'splitter' && <SplitterDocsPage onNavigate={navigate} />}
        {route === 'select' && <SelectDocsPage onNavigate={navigate} />}
        {route === 'tree' && <TreeDocsPage onNavigate={navigate} />}
        {route === 'workbench' && <WorkbenchPage onNavigate={navigate} />}
        {route === 'labs' && <InteractiveLabsPage onNavigate={navigate} />}
        {route === 'architecture' && <ArchitecturePage onNavigate={navigate} />}
      </Suspense>
      <MessageGlobalHost />
    </DocsLayout>
  );
}

export default function App() {
  return (
    <DocsThemeProvider>
      <DocsAppRouter />
    </DocsThemeProvider>
  );
}
