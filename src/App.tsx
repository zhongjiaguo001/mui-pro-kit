import React, { useCallback, useEffect, useState } from 'react';
import { MessageGlobalHost } from './components/Message';
import { DocsThemeProvider } from './docs-site/themeContext';
import {
  getNavItem,
  resolveRouteFromHash,
  type DocsRouteId,
} from './docs-site/navigation';
import { DocsLayout } from './docs-site/components/DocsLayout';
import { HomePage } from './docs-site/pages/HomePage';
import { GettingStartedPage } from './docs-site/pages/GettingStartedPage';
import { DataGridDocsPage } from './docs-site/pages/DataGridDocsPage';
import { DatePickerDocsPage } from './docs-site/pages/DatePickerDocsPage';
import { MessageDocsPage } from './docs-site/pages/MessageDocsPage';
import { NavMenuDocsPage } from './docs-site/pages/NavMenuDocsPage';
import { WorkbenchPage } from './docs-site/pages/WorkbenchPage';
import { InteractiveLabsPage } from './docs-site/pages/InteractiveLabsPage';
import { ArchitecturePage } from './docs-site/pages/ArchitecturePage';

function DocsAppRouter() {
  const [route, setRoute] = useState<DocsRouteId>(() =>
    typeof window !== 'undefined'
      ? resolveRouteFromHash(window.location.hash)
      : 'home',
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(resolveRouteFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const item = getNavItem(route);
    document.title =
      route === 'home'
        ? 'mui-pro-kit — 企业级 React MUI 组件库文档与在线示例'
        : `${item.title} · mui-pro-kit`;
  }, [route]);

  const navigate = useCallback((nextRoute: DocsRouteId, sectionId?: string) => {
    const item = getNavItem(nextRoute);
    const targetHash = `#${item.path}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(nextRoute);

    if (sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return (
    <DocsLayout activeRoute={route} onNavigate={navigate}>
      {route === 'home' && <HomePage onNavigate={navigate} />}
      {route === 'getting-started' && <GettingStartedPage onNavigate={navigate} />}
      {route === 'data-grid' && <DataGridDocsPage onNavigate={navigate} />}
      {route === 'date-picker' && <DatePickerDocsPage onNavigate={navigate} />}
      {route === 'message' && <MessageDocsPage onNavigate={navigate} />}
      {route === 'nav-menu' && <NavMenuDocsPage onNavigate={navigate} />}
      {route === 'workbench' && <WorkbenchPage onNavigate={navigate} />}
      {route === 'labs' && <InteractiveLabsPage onNavigate={navigate} />}
      {route === 'architecture' && <ArchitecturePage onNavigate={navigate} />}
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
