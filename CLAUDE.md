# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Mini-game Lật Thẻ Bài 8×8 (Memory Matching Game) dịp 30/4–1/5. Single-file HTML game + Vercel Serverless Functions + NocoDB.

## Architecture

```
flip-card-game/
├── index.html               # Game: HTML/CSS/JS + Anime.js CDN + html2canvas CDN
├── api/
│   ├── save-player.js       # POST — lưu kết quả chơi lên NocoDB
│   └── leaderboard.js       # GET  — bảng xếp hạng top 10
├── webhook/
│   ├── server.js           # Facebook Messenger webhook (Node.js Express)
│   └── .env.example        # Template
├── vercel.json             # Vercel routing + CORS headers
├── .github/workflows/deploy.yml  # Auto-deploy on push
└── README.md
```

## Key Design Decisions

1. **HTML/CSS/JS trong 1 file `index.html`** — zero build tool, deploy nhanh
2. **Vercel Serverless Functions làm proxy NocoDB** — token không bao giờ lộ client
3. **Anime.js CDN** — stagger entrance, spring flip, elastic match bounce, shake wrong match
4. **Game State Machine** — `GameState` enum: IDLE → GAME_READY → PLAYING → FLIPPING → MATCHED/NO_MATCH → GAME_OVER
5. **Facebook tracking** — thu thập `fbclid`, `fbpageid`, `fbid`, `name`, `fbadid` từ URL params vào sessionStorage
6. **Viral sharing** — Telegram/WhatsApp/Facebook share URLs + html2canvas screenshot

## Game Logic

| | |
|---|---|
| Grid | 8×8 = 64 cards = 32 pairs |
| Symbols | 32 emoji VN 30/4–1/5 |
| Shuffle | Fisher-Yates |
| Timer | 5 phút (300s), auto-lose at 0 |
| Moves | Mỗi lật 2 lá = 1 move |
| Score | `max(0, 10000 - max(0,moves-32)*50 - (300-timeLeft)*10)` |
| Win | Tất cả 32 cặp trước khi hết giờ |

## API Endpoints

### POST /api/save-player
Body: `{ phone, score, moves, time_seconds, matched_pairs, status, fbpageid, fbid, fb_name, fbadid }`

### GET /api/leaderboard?period=day|week|all
Returns: `{ data: [{ rank, phone (masked), score, moves, time_seconds }]`

## Development Commands

```bash
npx vercel        # Preview deploy
npx vercel --prod # Production deploy
git push origin main  # Auto-deploy via GitHub Actions
```

## Environment Variables (set on Vercel Dashboard)

| Name | Value |
|---|---|
| `NOCODB_BASE_URL` | `https://nocodb.smax.in/api/v2` |
| `NOCODB_TABLE_ID` | `m20x4pkcae7g5ny` |
| `NOCODB_TOKEN` | Token từ NocoDB |

## NocoDB Table Schema

Bảng `game_results` cần columns:
`phone`, `score`, `moves`, `time_seconds`, `matched_pairs`, `status`, `fbpageid`, `fbid`, `fb_name`, `fbadid`, `played_at` (Date)

## Facebook Tracking URL Params

Được thu thập tự động khi user redirect từ Facebook Ads/Messenger:
`fbclid`, `fbpageid`, `fbid`, `name`, `fbadid` → `sessionStorage.fbData` → gửi kèm body POST /api/save-player
