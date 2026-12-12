# Halston — Verified Short Stays Across Abuja

> **Don’t search. Tell Halston.**

Curated, physically verified short-stay platform for Abuja, Nigeria — combining natural-language intent matching, transparent explanations, guest-first booking, direct WhatsApp concierge handoff, and an internal Admin & Agent Operations Control Room.

## Stack
- **Frontend:** React + TypeScript + Vite (`frontend/`), self-hosted `Cormorant Garamond` & `IBM Plex Sans`, WCAG 2.2 AA cool palette.
- **Backend:** FastAPI + SQLAlchemy + SQLite/PostgreSQL (`backend/`), pluggable NLP parser (`NLP_PROVIDER=local | gemini | openai`).

## Local Setup

### 1. Backend
```bash
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python seed.py --reset
uvicorn main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

- **Customer website:** `http://localhost:5173`
- **Admin & Agent Control Room:** `http://localhost:5173/?admin=1` (Default local PIN: `HALSTON-ADMIN`)
- **API Docs:** `http://localhost:8000/docs`

## Live Demo Deployment (100% Free — No Dollar Card Needed)
Both backend and frontend deploy free on [Vercel](https://vercel.com) with GitHub sign-in only (no credit/debit card required):

1. **Backend Project on Vercel:** Import this repo → set **Root Directory** to `backend` → Vercel detects FastAPI (`main.py` + `requirements.txt`) automatically. Copy the live URL (e.g. `https://halston-api.vercel.app`).
2. **Frontend Project on Vercel:** Import the same repo again → set **Root Directory** to `frontend` → add one environment variable:
   - `VITE_API_BASE` = `https://halston-api.vercel.app/api`
3. Click **Deploy** and share the live link with partners!

*(Optional: For permanent cloud database persistence across serverless restarts, attach a free [Neon](https://neon.tech) or [Supabase](https://supabase.com) Postgres URL as `DATABASE_URL` on the backend project — also no card required.)*
