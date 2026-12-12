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

## Live Demo Deployment (Free Tier)
1. **Backend (Render):** Connect this GitHub repository on [render.com](https://render.com) using `render.yaml` (`rootDir: backend`, auto-seeds 11 verified Abuja residences on first boot). Copy your live backend URL (e.g. `https://halston-api.onrender.com`).
2. **Frontend (Vercel):** Import this GitHub repository on [vercel.com](https://vercel.com), set **Root Directory** to `frontend`, and add one environment variable:
   - `VITE_API_BASE` = `https://halston-api.onrender.com/api`
3. Deploy and share the live link with partners!
