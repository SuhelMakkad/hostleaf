/** Centralized app routes so links/active-state matching share one source. */
export const routes = {
  home: '/projects',
  landing: '/',
  login: '/login',
  signup: '/signup',
  profile: '/profile',
  billing: '/billing',
  usage: '/usage',
  labels: '/labels',
  requests: '/requests',
  mcp: '/mcp',
  admin: '/admin',
  adminUsers: '/admin/users',
  adminProjects: '/admin/projects',
  adminFeedback: '/admin/feedback',
  project: (id: string) => `/projects/${id}`,
  projectEdit: (id: string) => `/projects/${id}/edit`,
} as const;

/** Max number of recent projects surfaced in the sidebar nav group. */
export const RECENT_PROJECTS_LIMIT = 6;
