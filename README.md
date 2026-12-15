<div align="center">

# VectorAlpha

**Real-time market intelligence, interactive technical charting, watchlist tracking, and AI-curated daily news digests.**

Built with Next.js 16, React 19, TypeScript, Tailwind CSS v4, MongoDB, BetterAuth, Finnhub, TradingView, Inngest, and Gemini.

[![Live Demo](https://img.shields.io/badge/Live_Demo-vector--alpha--alpha.vercel.app-0FEDBE?style=for-the-badge&logo=vercel&logoColor=black)](https://vector-alpha-alpha.vercel.app/)

[![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![BetterAuth](https://img.shields.io/badge/Auth-BetterAuth-18181B?style=flat-square)](https://www.better-auth.com/)
[![Inngest](https://img.shields.io/badge/Workflows-Inngest-6366F1?style=flat-square)](https://www.inngest.com/)

[Live Demo](https://vector-alpha-alpha.vercel.app/) · [Features](#features) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Project Structure](#project-structure) · [Getting Started](#getting-started) · [Environment Variables](#environment-variables)

</div>

---

## Overview

VectorAlpha is a full-stack stock market dashboard and research workspace. It combines live TradingView charting and sector heatmaps with Finnhub market data, persistent user watchlists stored in MongoDB, and event-driven Inngest workflows that summarize watchlist news with Gemini and deliver HTML briefings over email.

---

## Features

- **Market Command Center (`/`)**: Combines a multi-sector Market Overview chart (Financial, Technology, Services), an S&P 500 sector Stock Heatmap, a live Top Stories timeline, and a Market Quotes table in one responsive grid.
- **Deep Stock Research (`/stocks/[symbol]`)**: Displays a Symbol Info header, interactive Advanced Candlestick and Baseline charts, an interval-selectable Technical Analysis gauge, Company Profile, and Company Financials (valuation, cash flow, margins, and income statement metrics).
- **Command Palette Stock Search (`Ctrl+K` / `Cmd+K`)**: Instant modal search powered by `cmdk` and Finnhub, preloaded with top tech tickers (`AAPL`, `MSFT`, `GOOGL`, `AMZN`, `TSLA`, `META`, `NVDA`, `NFLX`, `ORCL`, `CRM`), 300ms debounced queries, and inline optimistic watchlist toggles.
- **Persistent Watchlist (`/watchlist`)**: Stores user-specific symbols in MongoDB with a compound unique index (`userId + symbol`), enriches rows in parallel from Finnhub (`quote`, `profile2`, `metric`), and formats prices and market capitalization in INR (`₹`) with color-coded daily change percentages.
- **Authentication & Investor Onboarding (`/sign-in`, `/sign-up`)**: Email and password authentication via BetterAuth backed by MongoDB, paired with an onboarding profile capturing country, investment goals, risk tolerance, and preferred industry.
- **AI Welcome & Daily News Digests (`/api/inngest`)**:
  - `sign-up-email`: Triggered on `app/user.created`, calls Gemini (`gemini-3.8-flash`) to craft a personalized onboarding intro and delivers an HTML welcome email via Nodemailer.
  - `daily-news-summary`: Runs daily at `12:00 PM IST` (`TZ=Asia/Kolkata 0 12 * * *`) or on `app/send.daily.news`, pulls up to 6 relevant Finnhub news articles per user's watchlist (falling back to general market news), summarizes them via Gemini (`gemini-2.5-flash-lite-preview-06-17`), and emails the formatted briefing.

---

## Screenshots

### 1. Market Dashboard (`/`)

Live Market Overview across sectors, interactive S&P 500 Stock Heatmap, Top Stories feed, and multi-sector Market Quotes.

![VectorAlpha Dashboard](./docs/screenshots/dashboard.png)

### 2. Stock Details Page (`/stocks/[symbol]`)

Full ticker research view featuring Symbol Info, Advanced Candlestick and Baseline charts, one-click Watchlist toggle, Technical Analysis consensus gauge, Company Profile, and Financial Statements.

![VectorAlpha Stock Details](./docs/screenshots/stock-details.png)

### 3. Watchlist Page (`/watchlist`)

Real-time watchlist table enriched with live quotes, daily change indicators, Market Cap, P/E Ratio, quick-add modal trigger, and row deletion.

![VectorAlpha Watchlist](./docs/screenshots/watchlist.png)

---

## Architecture

```mermaid
flowchart LR
    User["Browser Client"] --> App["Next.js 16 App Router & Server Actions"]
    User --> TV["TradingView Embedded Widgets"]
    App --> Auth["BetterAuth (Sessions & Accounts)"]
    App --> DB["MongoDB + Mongoose"]
    Auth --> DB
    App --> Finnhub["Finnhub REST API"]
    App --> Inngest["Inngest Workflows (/api/inngest)"]
    Inngest --> Finnhub
    Inngest --> DB
    Inngest --> Gemini["Google Gemini AI"]
    Inngest --> Mail["Nodemailer (Gmail SMTP)"]
```

### Route Map

| Route | Purpose | Auth Required |
| :--- | :--- | :--- |
| `/` | Market overview, sector heatmap, news timeline, and quotes | Yes |
| `/stocks/[symbol]` | Candlestick/baseline charts, technical gauge, profile, financials | Yes |
| `/watchlist` | Enriched watchlist table with live quotes and quick-add dialog | Yes |
| `/sign-in` | Email and password login | No |
| `/sign-up` | Account registration and investor preference onboarding | No |
| `/api/auth/[...all]` | BetterAuth authentication endpoints | Public API |
| `/api/inngest` | Inngest webhook and background function handler | Webhook |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Runtime** | Next.js 16.4 (Turbopack, App Router, `cacheComponents`, `partialPrefetching`), React 19.3, TypeScript 5 |
| **Styling & UI** | Tailwind CSS v4, shadcn/ui (`radix-nova`), Radix UI, Lucide Icons, `cmdk`, Sonner |
| **Forms** | React Hook Form, `react-select-country-list` |
| **Market Data & Charts** | TradingView Embed Widgets, Finnhub REST API |
| **Database & Auth** | MongoDB, Mongoose 9, BetterAuth (`mongodbAdapter`, `nextCookies`) |
| **Background Jobs & AI** | Inngest v4, Gemini (`gemini-3.8-flash` and `gemini-2.5-flash-lite-preview-06-17`), Nodemailer |

---

## Project Structure

```text
vector-alpha/
├── app/
│   ├── (auth)/
│   │   ├── layout.tsx              # Split auth shell with testimonial and preview
│   │   ├── sign-in/page.tsx        # Email/password sign-in form
│   │   └── sign-up/page.tsx        # Registration + investor profile onboarding
│   ├── (root)/
│   │   ├── layout.tsx              # Protected shell with session check and Header
│   │   ├── page.tsx                # Market Dashboard (4 TradingView widgets)
│   │   ├── stocks/[symbol]/page.tsx# Stock Details (charts, technicals, financials)
│   │   └── watchlist/page.tsx      # Watchlist table & empty state with Suspense
│   └── api/
│       ├── auth/[...all]/route.ts  # BetterAuth route handler
│       └── inngest/route.ts        # Inngest serve endpoint
├── components/
│   ├── forms/                      # Reusable form inputs, select, country picker
│   ├── ui/                         # shadcn/ui primitives
│   ├── Header.tsx                  # Sticky nav bar with initial search preloading
│   ├── NavItems.tsx                # Navigation links and Search trigger
│   ├── SearchCommand.tsx           # Ctrl+K stock search dialog with star toggles
│   ├── TradingViewWidget.tsx       # Client wrapper for TradingView embed scripts
│   ├── UserDropdown.tsx            # Profile menu and logout action
│   ├── WatchlistButton.tsx         # Optimistic add/remove button and icon toggle
│   └── WatchlistTable.tsx          # Sortable-style data table with INR formatting
├── database/
│   ├── mongoose.ts                 # Cached Mongoose connection helper
│   └── models/watchlist.model.ts   # Watchlist schema and unique userId+symbol index
├── hooks/
│   ├── useDebounce.ts
│   └── useTradingViewWidget.tsx    # Dynamic script injection & cleanup hook
├── lib/
│   ├── actions/
│   │   ├── auth.actions.ts         # Sign-up, sign-in, sign-out, and event dispatch
│   │   ├── finnhub.actions.ts      # Search, profiles, quotes, metrics, and news
│   │   ├── user.actions.ts         # User lookup for daily digest jobs
│   │   └── watchlist.actions.ts    # CRUD actions and enriched watchlist queries
│   ├── better-auth/auth.ts         # BetterAuth configuration
│   ├── inngest/
│   │   ├── client.ts               # Inngest client with Gemini AI integration
│   │   ├── functions.ts            # Welcome email and daily news summary jobs
│   │   └── prompts.ts              # Structured HTML prompts for Gemini
│   ├── nodemailer/
│   │   ├── index.ts                # Gmail SMTP transporter and mailers
│   │   └── templates.ts            # Responsive dark-themed HTML email templates
│   ├── constants.ts                # Widget configs, popular symbols, form options
│   ├── utils.ts                    # INR currency, IST dates, percent formatting
│   └── watchlist.ts                # User ID resolution and symbol lookups
├── docs/screenshots/               # README preview screenshots
├── proxy/index.ts                  # Route cookie guard helper
└── types/global.d.ts               # Shared TypeScript definitions
```

---

## Getting Started

### Prerequisites

- Node.js 20+ (tested on Node 24) and npm
- A MongoDB database (local or MongoDB Atlas)
- API keys for [Finnhub](https://finnhub.io/) and [Google Gemini](https://ai.google.dev/)
- A Gmail account with an App Password for Nodemailer SMTP

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/ArchitDash12/vector-alpha.git
   cd vector-alpha
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   Create a `.env` file in the project root using the variables listed in [Environment Variables](#environment-variables).

4. **Start the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser and create an account on `/sign-up` to access the dashboard.

5. **Run Inngest locally (optional, for testing email workflows)**

   In a separate terminal, start the Inngest Dev Server so `app/user.created` and `app/send.daily.news` events execute against `/api/inngest`:

   ```bash
   npx inngest-cli@latest dev
   ```

---

## Environment Variables

Create a `.env` file at the root of the project with the following keys:

```env
# Database
MONGODB_URI=your_mongodb_connection_string

# BetterAuth
BETTER_AUTH_SECRET=your_random_32_plus_char_secret
BETTER_AUTH_URL=http://localhost:3000

# Market Data (Finnhub)
FINNHUB_API_KEY=your_finnhub_api_key
NEXT_PUBLIC_FINNHUB_API_KEY=your_finnhub_api_key

# AI Summaries (Google Gemini via Inngest)
GEMINI_API_KEY=your_gemini_api_key

# Email Delivery (Nodemailer Gmail SMTP)
NODEMAILER_EMAIL=your_gmail_address
NODEMAILER_PASSWORD=your_gmail_app_password
```

| Variable | Required | Description |
| :--- | :--- | :--- |
| `MONGODB_URI` | Yes | Connection URI used by Mongoose and the BetterAuth MongoDB adapter. |
| `BETTER_AUTH_SECRET` | Yes | Secret used to sign session tokens and cookies. |
| `BETTER_AUTH_URL` | Yes | Base URL of the app (e.g. `http://localhost:3000` locally or your production domain). |
| `FINNHUB_API_KEY` | Yes | Finnhub token used by server actions for search, quotes, profiles, metrics, and news. |
| `NEXT_PUBLIC_FINNHUB_API_KEY` | Optional | Fallback Finnhub key read in `lib/actions/finnhub.actions.ts`. |
| `GEMINI_API_KEY` | For AI Jobs | Used by Inngest (`step.ai.infer`) to generate welcome intros and news digests. |
| `NODEMAILER_EMAIL` | For Emails | Sender Gmail address for welcome and daily news emails. |
| `NODEMAILER_PASSWORD` | For Emails | Gmail App Password authenticating the Nodemailer SMTP transport. |

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Next.js development server with Turbopack. |
| `npm run build` | Builds the production application. |
| `npm run start` | Serves the compiled production build. |
| `npm run lint` | Runs ESLint across the repository. |
