# CyberRakshak — Your Digital Safety Shield

Full-stack cyber crime prevention platform built with React, Vite, Tailwind CSS, Express, Supabase (Auth + PostgreSQL with RLS), and server-side Gemini AI.

## Features

- **AI Scam Link Checker**: Passive URL inspection with risk level, indicators, and recommendations.
- **AI Fake Message Detector**: Analyze SMS, WhatsApp, and email text for phishing, KYC, OTP, lottery, and job scams.
- **UPI Fraud Protection & Quizzes**: Six UPI fraud guides plus three independent 10-question quizzes (**UPI Safety Quiz**, **Phishing & Scams Quiz**, **Password & Cyber Safety Quiz**) with options A–D, fresh non-repeating AI-generated questions, `+1` mark per correct answer (`0` wrong, no negative marking), full post-submission review with explanations, and saved `answers_snapshot` history in Supabase.
- **AI Cyber Assistant**: Interactive cybersecurity guidance powered by server-side Gemini API.
- **Cyber Crime Reporting & Tracking**: Complaint submission with optional validated evidence upload and public tracking ID lookup (`1930` / `cybercrime.gov.in` emergency support).
- **Dashboard & Admin Console**: User activity charts, full **Quiz History**, report tracking, and role-protected admin analytics.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your environment variables:
   - `GEMINI_API_KEY` (server-side only)
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - Optional: `ADMIN_EMAIL`, `SUPABASE_SERVICE_ROLE_KEY`, `SAFE_BROWSING_API_KEY`, `APP_URL`
3. Run the database schema once in **Supabase Dashboard → SQL Editor** using `supabase_schema.sql` (sets up all 8 tables, triggers, RPCs, RLS policies, and seeded safety guides).
4. Start the development server:
   ```bash
   npm run dev
   ```
   The app and Express API run together at `http://localhost:3000`.

## Deploying via GitHub

1. Push this repository to GitHub (use the AI Studio **GitHub** button or `git push`). `.env*` files are excluded via `.gitignore`.
2. Note on hosting: **GitHub Pages** serves static files only and cannot run `/api/*` backend routes (Gemini AI link/message/quiz/assistant endpoints). Connect your GitHub repository to **Netlify** (already configured via `netlify.toml` and `netlify/functions/api.ts`) or any Node.js host (`npm run build && npm start`).
3. On **Netlify**, add the environment variables listed above under **Site configuration → Environment variables**. Build command (`npm run build`), publish directory (`dist`), and functions directory (`netlify/functions`) are detected automatically from `netlify.toml`.
