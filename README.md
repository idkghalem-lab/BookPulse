# LeadFlow AI

A 24/7 AI Receptionist & Appointment Booking system for local US service businesses (plumbers, HVAC, dentists, etc.). Built with Next.js (App Router), Tailwind CSS, and the Google Gemini API.

## Features

- **Interactive Live Demo (`/`)** — configure the business (name, type, services & pricing, hours) and chat with the AI receptionist exactly as a customer would. The agent answers questions from your business info and guides customers through booking.
- **Bookings Dashboard (`/dashboard`)** — table of all captured leads (name, phone, service, preferred date/time, status). Click a status badge to toggle New ↔ Confirmed. Auto-refreshes every 10s.
- **Embeddable Widget** — copy-paste `<script>` or `<iframe>` snippet from the dashboard to add the chat to any website. Served chromeless at `/widget` via `public/widget.js`.
- **Zero-setup storage** — bookings and business config persist to local JSON files in `data/` (gitignored). Swap `src/lib/store.ts` for Postgres/Supabase later without touching routes or UI.

## Getting started

```bash
npm install
cp .env.local.example .env.local   # optional: add your Gemini key
npm run dev
```

Open http://localhost:3000.

### Gemini API key (optional)

Set `GEMINI_API_KEY` in `.env.local` (free key: https://aistudio.google.com/app/apikey) to power the chat with Gemini. Without a key, a built-in rule-based receptionist handles the demo so everything works out of the box.

The chat instructs Gemini to emit a `[[BOOKING]]{...}` marker once it has collected name, phone, service, and preferred date/time; `/api/chat` strips the marker and returns it as structured data, which the widget POSTs to `/api/bookings`.

## Project structure

```
src/
  app/
    (site)/            # pages with header/footer
      page.tsx         # live demo
      dashboard/       # bookings dashboard + embed modal
    widget/            # chromeless embeddable chat page
    api/
      chat/route.ts    # Gemini + fallback receptionist
      bookings/route.ts# GET/POST/PATCH bookings (JSON storage)
      business/route.ts# GET/PUT active business config
  components/          # ChatWidget, BusinessSetupForm
  lib/                 # types, JSON store, fallback receptionist
data/                 # runtime JSON storage (gitignored)
public/widget.js      # embeddable loader script
```

## Scripts

- `npm run dev` — dev server
- `npm run build` / `npm start` — production build & serve
- `npm run lint` — ESLint
