# AGENTS.md

Guidance for developers and AI coding agents working in **unisole-lms** — the student Learning Management System and embedded Admin portal for the Unisole EdTech platform.

## Project Overview

- **Stack:** Vite 5, React 18, TypeScript, Redux Toolkit (RTK Query), React Router, Tailwind CSS, `lucide-react`, `hls.js`.
- **Backend:** Connects to `unisole-engine` (`VITE_API_URL` or `VITE_API_BASE_URL`, default `http://localhost:3000` locally).

## Commands

```bash
npm install          # install dependencies
npm run dev          # dev server on http://localhost:5174
npm run build        # tsc --noEmit && vite build -> dist/
npm run preview      # serve built dist/
```

Verification = `npm run build` (includes `tsc --noEmit`) + browser check.

## Key Conventions

- **Auth & Cache Isolation:**
  - Student login (`/login`, `src/features/auth/MobileOtpForm.tsx`) supports Phone OTP and optional Password login (when `/api/auth/methods` returns `passwordLoginEnabled: true`). Staff login is separate at `/admin/login`.
  - `src/store/index.ts` includes `authApiResetMiddleware` to reset RTK Query state on authenticated `logout` or user-ID change (without clearing unauthenticated `401` state on `/login`).
- **Courses & Dashboard Parity:** `EnrolledCoursesPage.tsx` uses `useGetMyPathwaysQuery` with `refetchOnMountOrArgChange: true` so the Courses list matches backend active enrollments and lesson access.
- **Admin Student Passwords:** `src/components/admin/StudentPasswordModal.tsx` handles single and bulk student password setup (`mustChangeOnFirstLogin` defaults to `false`, expiry defaults to `Never`). Modals use `z-[60]` to stay above sticky selection bars.
- **Environment Variables:** Copy `.env.example` to `.env.local` for local overrides. Never commit `.env` or `.env.local`.
