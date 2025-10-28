# Agent Guide: FMD Attendance Stack

## Mission Snapshot
- Deliver a single responsive **Next.js 15 dashboard** for attendance, leave, calendars, and approvals. There is **no separate mobile app** anymore; all flows must work on phones and desktops.
- Keep the login page at the root (`/`) with no marketing splash. Unauthenticated visitors should land directly on the sign-in form.
- Ensure RBAC-driven navigation: menus and pages must respect role & department scopes across both desktop sidebar and mobile drawer.
- Maintain Iran-specific scheduling defaults: working week **Saturday–Wednesday**, **Thursday/Friday closed**, with quick holiday overrides.
- Provide admin tooling for departments, user provisioning, role assignment, calendar setup, geofenced sites, and employee contract settings.

## Tech & Repo Map
- **Stack**: Next.js 15 (App Router, Server Actions), React 19, Tailwind, Turbopack dev, TypeScript, Prisma 6, PostgreSQL.
- **Package manager**: pnpm 9. Node >=18.
- **Monorepo** (Turborepo):
  - `apps/web` – the only actively maintained app.
  - `apps/docs` – ancillary docs site (lightly maintained).
  - `packages/db` – Prisma schema & generated client.
  - `packages/ui`, `packages/eslint-config`, `packages/typescript-config` – shared foundations.
- Fonts live in `apps/web/app/fonts`. Global CSS in `apps/web/app/globals.css`.

## Environment & Setup
1. **Install deps**: `pnpm install` at repo root.
2. **Env vars**:
   - Create `.env` at the repo root with `DATABASE_URL`, cookie name/secret, and `NEXT_PUBLIC_BASE_URL`.
   - `packages/db/.env` can mirror the DSN for Prisma CLI usage.
3. **Database**:
   - Ensure Postgres is running locally; no Docker orchestration is required (per owner request).
   - Apply migrations: `pnpm --filter @repo/db prisma migrate deploy`.
   - Reset (destructive) when you need a clean slate: `pnpm --filter @repo/db prisma migrate reset --force --skip-seed`. Follow up by running the super-admin seed (below).
4. **Seeding**:
   - Primary seed (sample org/users): `pnpm --filter web run seed` (optional; owner currently prefers a clean DB).
   - Super admin only (required): `pnpm --filter web run seed:super-admin`. Creates org “Fourmind” and user `ali.goli@fourmind.co / 12345678` with `SUPER_ADMIN` role.
5. **Dev server**: `pnpm dev` (alias for `turbo run dev --filter=web`). App listens on `http://localhost:3000` with Turbopack.

## Run / Lint / Check
- Unit/type safety: `pnpm --filter web run check-types`.
- Lint: `pnpm lint` (delegates via turbo to Next.js ESLint config).
- Build verification: `pnpm --filter web build`.
- Prisma client regen (after schema edits): `pnpm --filter web run prisma:generate`.

## Application Architecture
- **App Router** structure:
  - `/login` inside `apps/web/app/(auth)`; root `page.tsx` redirects there.
  - Protected content lives under `apps/web/app/(dashboard)` with its own layout that enforces session via `requireUser()`.
  - API routes under `apps/web/app/api/*` use Server Actions / Route Handlers. Many rely on direct Prisma access; keep them lean and role-checked.
- **Layouts**:
  - Root `app/layout.tsx` only wires fonts + `<html>`. Do not reintroduce marketing shells.
  - Dashboard layout renders desktop sidebar + mobile drawer, both powered by `buildNavGroups(me)` to stay permission-aware.
- **Styling**: Tailwind utility classes; prefer existing component patterns (rounded cards, translucent backgrounds) for UI consistency.
- **Data access**: Direct Prisma client (`@repo/db`). Server Actions handle mutations (`'use server'` annotated functions tied to `<form action={...}>`).
- **Routing nuance (Next 15)**: `searchParams` is a Promise; pages unwrap via `const params = await searchParams;`—copy that pattern when adding new routes.

## Authentication & RBAC
- Sessions: email/password, hashed with Argon2 (`apps/web/lib/password.ts`). `issueSession` stores a hashed token in `Session` table and sets an httpOnly cookie.
- `getCurrentUser()` returns the user with roles + department; `requireUser()` throws `401` if missing.
- Roles (`apps/web/lib/rbac.ts`): `SUPER_ADMIN`, `IT_MANAGER`, `HR_MANAGER`, `DIRECTOR`, `MANAGER`, `EMPLOYEE`, `CEO`.
  - `hasAnyRole(user, roles, departmentId?)` handles scoped vs global assignments.
  - Navigation + access control rely on this helper, so keep assignments consistent when seeding or mutating users.
- Users can change their own passwords under `/me/account` (Account security card).

## Feature Catalogue & Key Files
- **Login (`apps/web/app/(auth)/login/page.tsx`)**: Client component with inline status messaging. Defaults to super-admin credentials for QA—update before release if needed.
- **Dashboard shell (`apps/web/app/(dashboard)/layout.tsx`)**: Statically sized desktop sidebar (`Sidebar.tsx`) and `MobileDrawer.tsx` for mobile; both respect RBAC groups.
- **Departments (`apps/web/app/(dashboard)/admin/departments/page.tsx`)**:
  - Server Action `createDepartment`. Handles duplicate (`P2002`) errors with inline flash messages.
  - Lists counts of users and role assignments per department.
- **User provisioning (`apps/web/app/(dashboard)/admin/users/page.tsx`)**:
  - Server Action `createUser` creates user, assigns roles (defaults to `EMPLOYEE`), scopes department roles when selected, and optionally assigns a primary calendar.
  - Catches duplicate emails (`P2002`) and redirects with query flag for UI message.
- **Calendars**:
  - List & detail pages under `/admin/calendars/*`.
  - `CalendarForm.tsx`: creation wizard with **Iran default template** (Sat–Wed working, Thu/Fri weekend). Uses `FancyTimeInput` selectors.
  - `RulesEditor.tsx`: ensures Thu/Fri remain `isOff`; start/end controlled via dropdown selectors. Persisted via `updateCalendar` Server Action.
  - Holiday management in the edit page uses `FancyDateInput` quick picks; holidays apply org-wide.
- **Fancy Date/Time inputs (`apps/web/components/ui/`)**:
  - `FancyDateInput`, `FancyTimeInput`, and `FancyDateTimeInput` replace raw `<input type="date/time">` across forms.
  - Quick actions accept strings or functions in client components; when used in server components, precompute string values to avoid the “Functions cannot be passed to Client Components” error.
- **Timesheets**:
  - My/Team/Company pages use accordion summaries (`me/timesheet`, `dept/timesheets`, `admin/timesheets`). Filters rely on the new fancy date pickers.
  - API pipeline in `apps/web/app/api/timesheets/*/route.ts` delegates to `lib/timesheet.ts` for expected/actual minute calculations with timezone-aware clipping.
- **Leave workflow** (`/me/leave`, `/dept/approvals`, `/admin/approvals`): uses fancy pickers, enforces range sanity client-side, and persists via server actions + Prisma.
- **Attendance corrections** (`/me/corrections` + approvals): same pattern as leave; uses `FancyDateTimeInput` for punch adjustments.
- **Sites** (`/admin/sites`): manage geofencing (lat/lng, radius, Wi-Fi SSIDs). Keep decimals as `@db.Decimal(9,6)` in schema.
- **Employee contracts** (`/admin/employees` + `EmployeeContractForm`): adjust leave allowances, carry-over minutes, and primary calendar per user.
- **Access control page**: surfaces current role assignments for auditing; ensure it stays in sync with new roles if added.

## Date/Time Input Strategy
- Prefer the `Fancy*` components for any new date/time entry.
- They emit ISO strings (`YYYY-MM-DD`, `HH:MM`, or combined) via hidden `<input>` fields for easy Server Action parsing.
- Provide quick actions tailored to context (e.g., “Today”, “7 days ago”). For server-rendered components, compute values on the server before passing them down.

## End-to-End Workflow (Owner Requested)
1. **Organisation creation**: Seed script creates “Fourmind”; additional orgs can be created manually via Prisma if needed.
2. **Super admin login**: Use seeded credentials → access full Admin menu.
3. **Department planning**: `/admin/departments` → create department records (e.g., HR, Operations). Mandatory for scoped roles.
4. **Calendar configuration**:
   - `/admin/calendars` → create or edit calendars. Default template sets Sat–Wed working 09:00–17:00, Thu/Fri closed. Add special holidays as needed.
   - Assign calendars to users either during user creation or via `/admin/employees`.
5. **User onboarding**:
   - `/admin/users` → create accounts, choose department, assign roles (global or departmental). Set temporary password; user can rotate later.
6. **Site/geofence setup**: `/admin/sites` → configure work locations (Wi-Fi SSIDs + GPS fallback) for attendance validation.
7. **Daily operations**:
   - Employees punch in/out (`/me/attendance`). System validates against configured sites/geofence.
   - Calendar + assignments determine expected minutes. Holidays and leave requests zero out or adjust expectations automatically.
8. **Leave & corrections**:
   - Employee submits leave `/me/leave` or correction `/me/corrections` using selector-based UI.
   - Team approvers (department-scoped MANAGER/DIRECTOR/etc.) see items under `/dept/approvals`.
   - Org approvers (HR/IT/SUPER_ADMIN) handle queue in `/admin/approvals`.
9. **Timesheets & reporting**:
   - Individuals view `/me/timesheet` for expected vs actual with late/overtime tallies.
   - Managers: `/dept/timesheets` for scoped staff.
   - Company: `/admin/timesheets` aggregates all employees.
10. **Auditing**:
    - Role assignments → `/admin/access-control`.
    - Employee allowances/calendars → `/admin/employees`.
    - Work calendars/holidays → `/admin/calendars`.

Items marked mandatory: departments (for scoped roles), calendars (for accurate expectations), and role assignment. Optional but recommended: site geofencing, carry-over leave tracking.

## Mobile Responsiveness Expectations
- Navigation: `MobileDrawer` provides full menu on small screens. Any new nav groups must work in both sidebar and drawer.
- Cards & grids switch to single-column on small breakpoints (`sm`, `md` utility usage already in place). Mirror this pattern when adding forms or tables.
- Avoid fixed widths; use `max-w-*` utilities and responsive grid definitions like `grid-cols-1 md:grid-cols-2`.
- Test critical flows on narrow viewport: login, attendance punch, leave request, timesheets filters, admin forms.

## Outstanding Work & Known Risks
- **Automated tests missing**: Server Actions (department/user/calendar mutations) have no Jest/Playwright coverage. Add regression tests when touching these flows.
- **Timesheet validation**: After simplifying UI, run manual QA with edge cases (late arrivals, overtime, holidays) to ensure `lib/timesheet` calculations stay accurate.
- **Holiday quick actions**: Currently precomputed to strings. If you reintroduce function-valued quick actions in server components, wrap them in client components to avoid Next serialization errors.
- **Error messaging**: Department/user forms rely on querystring flags. Consider inline error summaries if UX needs polish.
- **Docs parity**: `GEMINI.md` still mentions a mobile app; keep `agent.md` authoritative and update/remove outdated references if time permits.

## Troubleshooting Notes
- **Prisma duplicate (`P2002`)**: surfaces as redirect to `?error=duplicate`. If you need inline messaging, adjust the page to read `searchParams` and render a toast/banner (pattern already in departments/users pages).
- **Session issues**: Check `Session` table for stale entries; `issueSession` logs to console with `[web][session]` prefix to aid debugging.
- **Next serialization error (“Functions cannot be passed to Client Components”)**: Happens when server-rendered props include functions. Fix by precomputing values or moving the logic into a client component.
- **Time math**: `lib/timesheet.ts` converts between org timezone and UTC; when adding new calculations, reuse helpers like `dayUtcRangeForTzDay` and `clipIntervalToDay` to stay DST-safe.

## Key Reference Paths
- Routing & layouts: `apps/web/app/(dashboard)/**/*`, `apps/web/app/(auth)/login/page.tsx`.
- Navigation: `apps/web/components/dashboard/{Sidebar.tsx,SidebarClient.tsx,MobileDrawer.tsx}`.
- Date/time UI: `apps/web/components/ui/Fancy{Date,Time,DateTime}Input.tsx`.
- Calendars: `apps/web/components/calendars/{CalendarForm.tsx,RulesEditor.tsx}` and `apps/web/app/(dashboard)/admin/calendars/[id]/edit/page.tsx`.
- Seeds: `apps/web/scripts/{seed.ts,seed-super-admin.ts}`.
- Prisma schema: `packages/db/prisma/schema.prisma`.
- Auth/session helpers: `apps/web/lib/{password.ts,session.ts,rbac.ts}`.
- Timesheet logic: `apps/web/lib/timesheet.ts` + API routes in `apps/web/app/api/timesheets/*`.

## Working Agreement Highlights
- Stick to ASCII in source files; add concise comments only where logic is non-obvious.
- Prefer `rg` for searches. Avoid `cd`; pass `workdir` in CLI (already enforced here).
- Respect existing dirty git state—never revert user changes unless directed.
- Keep responses concise when collaborating; summarize changes and suggest next steps (tests, commits) without dumping files.

With this guide, an incoming agent should be able to bootstrap the project, understand the current architecture, honor the owner’s constraints, and continue iterating on the responsive web dashboard confidently.
