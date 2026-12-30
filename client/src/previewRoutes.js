const paths = {
  landing: '/',
  templates: '/templates',
  account: '/account',
  dashboard: '/workspace/dashboard',
  forms: '/workspace/forms',
  formSettings: '/workspace/form-settings',
  workspaceTemplates: '/workspace/templates',
  submissions: '/workspace/submissions',
  integration: '/workspace/integration',
  profile: '/workspace/account',
};

const protectedPages = new Set([
  'dashboard',
  'forms',
  'formSettings',
  'workspaceTemplates',
  'submissions',
  'integration',
  'profile',
]);

export function isProtectedPage(page) {
  return protectedPages.has(page);
}

export function previewPath(page, mode = 'login') {
  if (page === 'publicForm') return `/f/${mode}`;
  return page === 'account' && mode === 'register' ? '/register' : (paths[page] ?? '/');
}

export function previewRoute(pathname) {
  if (pathname === '/register') return { page: 'account', mode: 'register' };
  if (pathname.startsWith('/f/') && pathname.length > 3) {
    const formId = pathname.slice(3).replace(/\/+$/, '');
    return { page: 'publicForm', formId, mode: 'login' };
  }
  const page = Object.keys(paths).find((key) => paths[key] === pathname) ?? 'landing';
  return { page, mode: 'login' };
}

