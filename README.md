# Luqmatna — Frontend

Campus cafeteria management UI for the Spring Boot backend (`../backend`, port 8080).
Roles: **ADMIN**, **EMPLOYEE**, **CUSTOMER**.

React 19 · React Router 7 · TypeScript 7 (strict) · Vite 8 · Tailwind CSS 4

## Run

```bash
npm install
npm run dev        # http://localhost:5173 — /api is proxied to http://localhost:8080
npm run typecheck  # tsc -b (strict); also runs as part of `npm run build`
npm run build
```

Set `VITE_API_BASE_URL` only when the frontend is served from a different origin than the API.
The backend's CORS policy allows `http://localhost:5173` and `http://localhost:3000`.

## Structure

```
src/
  main.tsx              Entry point
  styles.css            Tailwind + Luqmatna theme tokens
  app/                  Composition: App, router (route tree), paths, role navigation
  api/                  Typed 1:1 mirror of the backend REST API
    http.ts             fetch wrapper, ApiError, token attach + refresh-on-401
    auth.ts users.ts cafeterias.ts admin.ts assignments.ts items.ts
  auth/                 Session: in-memory token, refresh, AuthProvider/useAuth, route guards
  components/
    layout/             AppLayout (signed-in shell), AuthLayout (login/register)
    ui/                 Small shared primitives (Button, TextField, DataTable, AsyncView, …)
  lib/                  Framework-free helpers (useAsync, error and format helpers)
  pages/                One component per route, grouped by who can reach it
    auth/ admin/ employee/ customer/  + ProfilePage, NotFoundPage
```

### Conventions

- **The backend is the source of truth.** Each `api/*.ts` file maps to one backend controller and declares
  its request/response DTOs exactly as serialized. Change these only when the backend changes.
- Pages call `api/*` directly; there is no extra service layer between them.
- Import with the `@/` alias (configured once in `tsconfig.app.json`; Vite reads it via `resolve.tsconfigPaths`).
- Route URLs come from `app/paths.ts`; never hard-code path strings.
- Field validation is enforced by the backend. Forms show `ApiError.fieldErrors` next to each field
  instead of duplicating the backend's regexes.

### Authentication

- `POST /api/auth/login` returns an access token and sets an httpOnly `refreshToken` cookie (`Path=/api/auth`).
- The access token is held **in memory only**. On page load, `AuthProvider` calls `/api/auth/refresh` to
  restore the session, then loads the user from `/api/users/me` + `/api/auth/me` (the only source of `cafeteriaId`).
- The backend rotates the refresh token on every call, so refreshes are single-flight (`auth/session.ts`).
- Any 401 triggers one refresh + retry; if that fails, the session ends and guards redirect to `/login`.

## Backend notes that affect the UI

- No `POST /api/items` yet: the item catalog can be listed, updated and soft-deleted, not created.
- `/api/items` update/delete are not role-restricted on the backend; the UI exposes them to admins only.
- Employees appear in two shapes: `/api/admin/employees` (`fullName`, `cafeteriaName`) and
  `/api/employees` (`name`, nested `cafeteria`). Both are typed in `api/admin.ts` and `api/assignments.ts`.
- `/api/admin/cafeterias` duplicates `/api/cafeterias` reads/delete and is not mirrored.
- `/api/roles` (admin) is not mirrored; roles are the fixed `Role` union in `api/auth.ts`.
- An EMPLOYEE can only read their own cafeteria; other ids return 403.
