---
slug: personal-finance-ai
title: Personal Finance AI
status: building
domains: [finance, ai-agents]
summary: A personal finance app for people with irregular income. Upload bank statements, see one dashboard, and ask "Can I afford a trip to Bali in March?" to get 2–3 savings plans that keep adjusting as new statements arrive.
started: 2026-11-10
---

Personal Finance AI is a multi-agent system for people whose income is not steady. You upload your bank statements, the app organises every transaction, and one dashboard shows where the money went. You can also ask about the future, and it answers with two or three savings plans you could actually stick to.

**Where it is today.** The project is in its implementation phase. Milestones M0 and M1 are merged, along with M2 (login and sessions), M3 (the money core and a statement generator), M4 (reading statements) and M5 (organising transactions). M6, the dashboard, is in progress. The repository is private.

**How it is built.** The backend is Python with FastAPI and Pydantic, on PostgreSQL with row-level security. The app is Expo (React Native), with an Android build and a web build. The AI calls go through one gateway that keeps the model choice in a single place.

**Planned for version 1, not built yet.** Statement upload in PDF, CSV, Excel, OFX/QFX and QIF, each checked against its closing balance. Categorisation that learns from your own corrections. Plans that re-optimise after every upload. The app never moves money or books anything for you.
