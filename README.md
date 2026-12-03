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
  app/                  Composition: App (providers), router, paths, role navigation
  api/                  Typed 1:1 mirror of the backend REST API
    http.ts             fetch wrapper, ApiError, token attach + refresh-on-401
    auth.ts users.ts cafeterias.ts admin.ts items.ts
  auth/                 Session (in-memory token, refresh), AuthProvider/useAuth, guards, permissions
  components/
    layout/             Centralized, reusable page building blocks
      AppLayout.tsx     Signed-in shell (role-based sidebar)
      AuthLayout.tsx    Login / register card
      ResourcePage      Header + list (loading/error) + slot for the page's dialogs
      ResourceTable     Search, filters, table, row actions, pagination, empty states
      ResourceFormDialog    Create/edit form described by a FormField[] config
      ResourceDetailsDialog Full record view: details, extra sections, actions
      resource.ts       Shared types (Action, RowAction, FilterConfig, FormField, DetailItem)
    ui/                 Primitives: Dialog, FormDialog, ConfirmDialog, Field, DataTable, Toast, ...
  lib/                  Hooks and helpers: useAsync, useMutation, useListQuery, useViewParam, ...
  pages/
    admin/Cafeteria.tsx  Cafeteria config + state (all roles; management for admins)
    admin/Employee.tsx   Employee config + state (admin)
    admin/Customer.tsx   Customer config + state (admin)
    admin/Item.tsx       Item config + state (admin)
    admin/AdminOverviewPage.tsx, auth/, ProfilePage, NotFoundPage
```

### Resource pages

`components/layout/` holds the behaviour; each `pages/admin/*.tsx` file holds only what is specific
to its entity:

- **data:** `useAsync` calls to its `api/*` module
- **configuration:** `columns`, form `fields`, `filters`, row and detail `actions`
- **state:** one `dialog` state (`create | edit | delete | …`) and the viewed record (`?view=<id>`)
- **functions:** submit handlers that map form values to the backend request, plus `done()` (toast, close, reload)

Record details open as a dialog on the list page (`/customers?view=12`), so every view is a single
component and stays linkable. Cross-entity navigation also uses URLs: `/employees?cafeteria=3`
filters the list, and the create form preselects that cafeteria.

### Who can do what

| Area | ADMIN | EMPLOYEE | CUSTOMER |
| --- | --- | --- | --- |
| Cafeterias | list, view, create, edit, delete | own cafeteria only (backend-enforced) | list, view |
| Employees | full management | — | — |
| Customers | list, view, delete | — | — |
| Items | list, view, create, edit, delete | — | — |
| Profile | edit name/phone, change password | same | same |

Rules live in `auth/permissions.ts`, each citing the backend restriction it mirrors.

### Conventions

- **The backend is the source of truth.** Each `api/*.ts` file maps to one backend controller and declares
  its request/response DTOs exactly as serialized. Change these only when the backend changes.
- Views call `api/*` directly; there is no extra service layer between them.
- Import with the `@/` alias (configured once in `tsconfig.app.json`; Vite reads it via `resolve.tsconfigPaths`).
- Route URLs come from `app/paths.ts`; never hard-code path strings.
- **Validation:** forms use native constraints that mirror the DTO annotations (`@NotBlank` → `required`,
  `@Size` → `minLength`/`maxLength`). Format rules (regexes, domain rules, uniqueness) stay on the backend;
  its per-field messages appear under each field, and hints describe the format in words.
- **Lists:** no backend endpoint accepts paging or search parameters, so search, filters and pagination are
  client-side over the full list (`useListQuery`), with their state stored in the URL.
- After a successful write: show a toast, close the dialog, reload the affected data.

### Authentication

- `POST /api/auth/login` returns an access token and sets an httpOnly `refreshToken` cookie (`Path=/api/auth`).
- The access token is held **in memory only**. On page load, `AuthProvider` calls `/api/auth/refresh` to
  restore the session, then loads the user from `/api/users/me` + `/api/auth/me` (the only source of `cafeteriaId`).
- The backend rotates the refresh token on every call, so refreshes are single-flight (`auth/session.ts`).
- Any 401 triggers one refresh + retry; if that fails, the session ends and guards redirect to `/login`.

## Backend notes that affect the UI

- **Items:** every item endpoint is ADMIN only (`/api/admin/items`); `/api/employees/items` and
  `/api/customers/items` are also restricted to ADMIN, so other roles have no menu. Only active items are
  returned, and deleting is a soft delete: the item leaves the list and its name can be reused.
- **Cascading deletes:** deleting a cafeteria soft-deletes every employee assigned to it and ends their sessions.
  The delete dialog loads the cafeteria first and states how many accounts are affected.
- **Employees** must be created inside a cafeteria. An admin can't change an employee's password; only the
  employee can, from their profile. Reassigning to the current cafeteria returns 409, so the UI doesn't offer it.
- **`/api/employees`** (assignment controller) duplicates the admin employee endpoints and fails if any
  employee has no cafeteria, so it isn't used. **`/api/admin/cafeterias`** and **`/api/roles`** aren't mirrored either.
- **Cafeteria staff contacts** (name, email, phone) are returned by `GET /api/cafeterias/{id}` to every role,
  customers included, and the UI shows what the backend returns.
- **Customers** have no data beyond their account (no orders or history exist in the backend).
