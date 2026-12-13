export const PAGES = {
  events: {
    path: '/', label: 'Discover', title: 'Discover events',
    description: 'Find upcoming concerts, workshops, sports, and more. Browse and book tickets with Gather.',
    private: true,
  },
  bookings: {
    path: '/bookings', label: 'My bookings', title: 'My bookings',
    description: 'View your Gather ticket bookings and manage your reservations.',
    private: true,
  },
  manage: {
    path: '/manage', label: 'Manage events', title: 'Manage events',
    description: 'Create events and manage tickets, pricing, and seat availability on Gather.',
    private: true, admin: true,
  },
  account: {
    path: '/account', label: 'Account', title: 'Account',
    description: 'Manage your Gather account and booking data.', private: true,
  },
  privacy: {
    path: '/privacy', label: 'Privacy', title: 'Privacy',
    description: 'How Gather uses account and booking data.',
  },
  terms: {
    path: '/terms', label: 'Terms', title: 'Terms',
    description: 'Terms for the Gather booking preview.',
  },
  signIn: {
    path: '/sign-in', label: 'Sign in', title: 'Sign in',
    description: 'Sign in to Gather to book event tickets and manage your bookings.',
  },
  register: {
    path: '/register', label: 'Create an account', title: 'Create an account',
    description: 'Create a Gather account to discover events, book tickets, and keep track of your plans.',
  },
  forbidden: {
    title: 'Access restricted', description: 'This Gather page requires an administrator account.',
  },
  notFound: {
    title: 'Page not found', description: 'This Gather page could not be found. Return home to find upcoming events.',
  },
};

export const NAVIGATION_PAGES = ['events', 'bookings', 'manage'];

export function pageForPath(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  return Object.keys(PAGES).find((key) => PAGES[key].path === path) ?? 'notFound';
}

export function authPath(page, destination = '/') {
  if (destination === '/') return PAGES[page].path;
  return `${PAGES[page].path}?${new URLSearchParams({ next: destination })}`;
}

export function returnPath(location) {
  const next = location.searchParams.get('next');
  if (!next?.startsWith('/')) return '/';
  try {
    const destination = new URL(next, location.origin);
    const page = pageForPath(destination.pathname);
    if (destination.origin === location.origin && PAGES[page].private) {
      return destination.pathname + destination.search + destination.hash;
    }
  } catch {
    // A malformed return URL falls back to Discover.
  }
  return '/';
}
