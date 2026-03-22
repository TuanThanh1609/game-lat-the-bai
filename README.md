# Lật Thẻ Bài 8×8 — Game Marketing 30/4–1/5

Mini-game lật thẻ bài ghép đôi, thu lead SĐT + lưu kết quả lên NocoDB.

## Tính năng

- ✅ Game 8×8 grid (32 cặp) với animation Anime.js
- ✅ Đăng nhập bằng SĐT VN trước khi chơi (lead-first)
- ✅ Bảng xếp hạng Ngày / Tuần / Tất cả
- ✅ Viral sharing: Telegram, WhatsApp, Facebook, Screenshot kết quả
- ✅ Lưu NocoDB qua Vercel Serverless Proxy (không lộ token)
- ✅ Facebook Ads tracking: fbclid, fbpageid, fbid, name, fbadid
- ✅ Messenger WebView tối ưu mobile

## Cấu trúc

```
├── index.html              # Game (HTML/CSS/JS + Anime.js + html2canvas)
├── api/
│   ├── save-player.js     # POST — lưu kết quả
│   └── leaderboard.js     # GET — bảng xếp hạng
├── webhook/
│   ├── server.js          # Facebook Messenger webhook (Node.js)
│   └── .env.example       # Template env vars
├── vercel.json
├── .github/workflows/deploy.yml
└── README.md
```

## Setup

### 1. Clone repo
```bash
git clone https://github.com/TuanThanh1609/game-lat-the-bai.git
cd game-lat-the-bai
```

### 2. Import lên Vercel
```bash
npm i -g vercel
npx vercel --prod
```

### 3. Set Environment Variables trên Vercel Dashboard

| Name | Value |
|---|---|
| `NOCODB_BASE_URL` | `https://nocodb.smax.in/api/v2` |
| `NOCODB_TABLE_ID` | `m20x4pkcae7g5ny` |
| `NOCODB_TOKEN` | `qEV0I3737qwo241Bvmi-L2pGSJ-kR5ih7zh4vdRP` |

### 4. NocoDB Schema

Tạo bảng `game_results` với columns:
`phone`, `score`, `moves`, `time_seconds`, `matched_pairs`, `status`, `fbpageid`, `fbid`, `fb_name`, `fbadid`, `played_at`

## Deployment

```bash
# Preview
npx vercel

# Production
npx vercel --prod

# Auto-deploy on push (GitHub Actions)
git push origin main
```

## Facebook Messenger Integration

1. Tạo Facebook App + Messenger Product
2. Setup webhook server (Railway/Render/VPS):
   ```bash
   cp webhook/.env.example webhook/.env
   # Điền FB_PAGE_TOKEN, FB_VERIFY_TOKEN, GAME_BASE_URL
   node webhook/server.js
   ```
3. Register webhook URL: `https://your-server.com/webhook`
4. Đăng ký webhook với Verify Token

## Game Flow

```
[Facebook Messenger] → [Lead: Nhập SĐT] → [Chơi game] → [Lưu NocoDB] → [Share kết quả]
```

## Tech Stack

- HTML/CSS/JS thuần (không build tool)
- Anime.js 3.2.2 (CDN)
- html2canvas 1.4.1 (CDN)
- Vercel Serverless Functions
- NocoDB
- Facebook Messenger API
