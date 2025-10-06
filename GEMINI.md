# Gemini Project Guide: attendance-stack

This document is a guide for the Gemini AI assistant to effectively contribute to the `attendance-stack` project.

## Project Overview

`attendance-stack` is a monorepo for a modern, IRL-friendly Attendance & Leave Management system. It supports features like punch in/out with geofencing, work calendars, holidays, leave requests, and timesheets. The project is built with a focus on a Jalali/Shamsi calendar-first approach.

## Technologies

- **Monorepo:** pnpm workspaces + Turborepo
- **Web App:** Next.js (App Router), React, Tailwind CSS
- **Mobile App:** Expo, React Native
- **Database:** PostgreSQL with Prisma ORM
- **Styling:** Tailwind CSS
- **Linting:** ESLint
- **Type Checking:** TypeScript

## Project Structure

The project is a monorepo with the following structure:

- `apps/`: Contains the applications.
  - `web/`: The main Next.js web application, including the dashboard and API routes.
  - `mobile/`: An Expo-based mobile application.
  - `docs/`: A Next.js application for documentation.
- `packages/`: Contains shared packages.
  - `db/`: Prisma schema, migrations, and the generated client.
  - `ui/`: Shared React components.
  - `eslint-config/`: Shared ESLint configuration.
  - `typescript-config/`: Shared TypeScript configuration.

## Development Workflow

### Installation

To install dependencies, run:

```sh
pnpm install
```

### Running the Project

To start the development servers for all apps, run:

```sh
pnpm dev
```

To run a specific app:

```sh
pnpm --filter <app-name> dev
```

### Database

The project uses PostgreSQL as the database.

- **Start the database:** Use the provided `docker-compose.yaml` file:
  ```sh
  docker-compose up -d
  ```
- **Run migrations:**
  ```sh
  pnpm -F @repo/db prisma migrate dev
  ```
- **Generate Prisma client:**
  ```sh
  pnpm -F @repo/db prisma generate
  ```
- **Seed the database:**
  ```sh
  pnpm --filter web run seed
  ```

### Linting and Type Checking

- **Linting:**
  ```sh
  pnpm lint
  ```
- **Type Checking:**
  ```sh
  pnpm run check-types
  ```

## Git Workflow

- **Branching:** Work should be done on feature branches, preferably prefixed with `feat/`, `fix/`, or `chore/`. The `main` branch should be kept clean. The current development branch is `dev`.
- **Commits:** Follow the conventional commit message format (e.g., `feat: add new feature`). After each self-contained piece of work, a commit should be made.

## Code Style and Conventions

- **Consistency:** All contributions should be consistent with the existing code style and patterns.
- **UI Components:** Use components from the `@repo/ui` package whenever possible.
- **RBAC:** Adhere to the Role-Based Access Control (RBAC) rules defined in `packages/db/prisma/schema.prisma` and documented in `README.md`.

## Gemini's Memory

- I will make a git commit after each request on the project.
