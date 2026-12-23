---
slug: stellarforge
title: StellarForge
status: live
domains: [health, ai-agents]
summary: An offline, 3D-body health tool for non-doctor astronauts, built by a team for the NASA Space Apps Challenge 2026. It learns each person's own normal, flags drift early, and guides a crew through an emergency one cited step at a time.
repo: https://github.com/Vedant-Kale/stellarforge
started: 2026-11-14
---

StellarForge was built by a team for the NASA Space Apps Challenge 2026 (the challenge: health monitoring software for astronauts on space missions) and submitted there. It is a hackathon prototype. It is decision support, not diagnosis, and its medical content has not been clinically reviewed.

The tool learns each person's own baseline, flags drift before it becomes a problem, and, if a crewmate collapses, walks the crew through the emergency one cited step per screen. It also builds a ground report that accounts for the Mars communication delay.

**My part.** I was the idea owner, the team lead for splitting the work, and the AI and detection lead. I built the detection and forecast core: personal baselines, drift and acute alerts, the daily briefing, the emergency trigger rule and cause ranking, and the readiness forecast. I wrote the medical content rules that require a citation on every step, and I integrated the pieces for the submission. I made about 76 commits, the second-highest on the team.

**How well it works, measured on datasets and not on astronauts.** The alert detectors gave 0.16 false alerts per crew-day across 567 crew-days. The readiness forecast was off by 1.12 points on average on a 0–10 scale. These are estimates and not validated; the known limits are in the repository's accuracy page.
