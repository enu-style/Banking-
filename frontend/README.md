# Banking frontend

React 18 + Vite + Tailwind CSS 3 + shadcn/ui-style components.

```bash
npm install
npm run dev      # http://localhost:5173  (the API must run on http://localhost:5000)
npm test         # unit tests for the utilities and the role-based navigation
npm run build    # production build into dist/
```

`VITE_API_URL` (optional, see `.env.example`) points to the API. Default: `http://localhost:5000/api`.

## Structure

```
src/
  components/ui/       shadcn/ui-style building blocks (button, input, card, dialog...)
  components/layout/   sidebar, top bar, user menu, breadcrumbs, recent activity
  components/common/   logo, page header, empty state, loaders
  config/              roles and the navigation list (drives sidebar, routes and shortcuts)
  context/             AuthContext (login, logout, session restore)
  hooks/               useAuth
  layouts/             AppLayout (the frame around every signed-in page)
  pages/               Login, Dashboard, and pages for later phases
  routes/              route guards (login required, role required) and the route table
  services/            Axios client, token storage, auth calls
  utils/               formatting and API error helpers
```
