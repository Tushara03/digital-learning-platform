# Production Cloud Deployment Guide

This guide describes how the **Rural Digital Learning Platform** is configured for production cloud hosting using **MongoDB Atlas** (Database), **Render** (PHP 8.2 + Apache Docker Backend), and **Vercel** (React + Vite Frontend).

---

## 1. Production Architecture

```text
User Browser (HTTPS)
   │
   ▼
Vercel (React + Vite SPA)
   │  VITE_API_BASE_URL=https://<backend>.onrender.com
   ▼
Render (Docker: PHP 8.2 + Apache + ext-mongodb + Composer)
   │  MONGODB_URI=mongodb+srv://...
   ▼
MongoDB Atlas (Free M0 Managed Cluster: rural_learning_platform)
```

---

## 2. Step 1 — MongoDB Atlas Setup (Free M0)

1. Sign in at https://cloud.mongodb.com/ and create a free **M0** cluster.
2. Under **Security → Database Access**, create a database user (e.g. `dlp_app`) with **Read and write to any database** permissions and save the password.
3. Under **Security → Network Access**, click **Add IP Address** and select **Allow Access from Anywhere** (`0.0.0.0/0`) so Render containers can connect.
4. Click **Database → Connect → Drivers (PHP)** and copy the SRV connection string:
   ```text
   mongodb+srv://<username>:<password>@<cluster-url>/?retryWrites=true&w=majority
   ```
   *(If your password contains `@`, `#`, `$`, or `%`, URL-encode those characters.)*

---

## 3. Step 2 — Deploy PHP + MongoDB Backend on Render (Free Tier)

1. Sign in at https://dashboard.render.com/ (connect your GitHub account).
2. Click **New + → Blueprint** and select repository **`Tushara03/digital-learning-platform`**.
3. Render automatically reads `render.yaml` and configures:
   - **Runtime**: Docker (`backend/Dockerfile` with PHP 8.2, Apache, `ext-mongodb`, `CGIPassAuth On`, and Composer).
   - **Health Check**: `/index.php?action=health`
   - **Auto-Seeding**: `AUTO_SEED=true` automatically creates unique email indexes and seeds classes, subjects, and initial accounts (`admin@rurallearn.in` / `hammad@rurallearn.in`) idempotently on boot.
4. When prompted for secret environment variables, set:
   - `MONGODB_URI`: your MongoDB Atlas SRV connection string.
   - `CORS_ALLOWED_ORIGINS`: `*` initially, then restrict to your final Vercel URL (e.g. `https://digital-learning-platform.vercel.app`) once deployed.
   - `GROK_API_KEY`: optional xAI API key (if omitted, the AI Tutor automatically uses the open-source GPT / offline teacher fallback).
5. Once live, note your backend URL (e.g. `https://digital-learning-platform-api.onrender.com`) and verify:
   `GET https://<your-backend>.onrender.com/index.php?action=health` returns `"database": "connected"`.

---

## 4. Step 3 — Deploy React Frontend on Vercel (Free Hobby Tier)

1. Sign in at https://vercel.com/new (or via `npx vercel` CLI).
2. Import **`Tushara03/digital-learning-platform`**.
3. Configure project settings:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://<your-backend>.onrender.com` *(no trailing slash)*
5. Click **Deploy**. SPA routing (`vercel.json`) and security headers are applied automatically.
6. After Vercel gives you the live domain (e.g. `https://rural-learn.vercel.app`), update `CORS_ALLOWED_ORIGINS` on Render to include your exact Vercel domain.

---

## 5. How to Update the Website in the Future

Both **Vercel** and **Render** auto-deploy whenever changes are pushed to the `main` branch on GitHub:

```bash
# 1. Make your code edits locally and test:
cd frontend && npm run build

# 2. Commit and push to GitHub (never commit .env files or secrets):
git add .
git commit -m "Describe your update"
git push origin main
```

- **Frontend updates** go live on Vercel in ~30 seconds.
- **Backend updates** rebuild the PHP Docker image on Render automatically.
- **Database migrations / re-seeding**: `backend/seed.php` runs idempotently on container startup if `AUTO_SEED=true`.
