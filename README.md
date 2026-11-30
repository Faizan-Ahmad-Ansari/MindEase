# MindEase

MindEase is a mental wellness app built with Next.js 16 App Router, React 19, JavaScript, Tailwind CSS 4, MongoDB Atlas with Mongoose, and Auth.js credentials authentication.

## Run locally

1. Install packages with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Create a MongoDB Atlas database, database user, and network access rule for your development IP.
4. Set `MONGODB_URI` and a private random `AUTH_SECRET` in `.env.local`. Keep these values out of source control and chat.
5. Start with `npm run dev` and open `http://localhost:3000`.
6. Register as a patient or therapist at `/register`. Email verification is disabled. Therapist profiles and workspaces are available immediately after signup.

To add the starter exercises and learning guides to a fresh Atlas database, run `npm run content:seed` once after configuring `.env.local`.

## Features

- Patient and therapist workspaces.
- Patient mood check-ins, private journal, wellness goals, exercises, and progress dashboard.
- Therapist directory, appointment requests, anonymous text consultation chat, and therapist-authorized written session summaries.
- Appointment overlap prevention enforced by a unique MongoDB index.
- Private credentials authentication with bcrypt password hashes and role-based server checks.
- Verified crisis support directory link. Audio and video calls are gated until a provider is selected; calls are not recorded.

Email password recovery is not configured. Users can change passwords while signed in from Settings. Add a mail provider before offering recovery email. Do not enable email verification without implementing its delivery and confirmation flow.

## Local checks

```bash
npm run lint
npm run build
```

Live registration, authentication, booking, messaging, and dashboard checks require a reachable MongoDB Atlas database configured in `.env.local`.
