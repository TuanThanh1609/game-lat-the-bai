/**
 * webhook/server.js
 * Facebook Messenger Webhook + Game Redirect
 *
 * Env vars (xem .env.example):
 *   FB_PAGE_TOKEN, FB_VERIFY_TOKEN, GAME_BASE_URL
 *   NOCODB_URL, NOCODB_LEADS_TABLE, NOCODB_TOKEN
 *
 * Deploy: Railway / Render / VPS (không hỗ trợ Vercel cho webhook — cần server luôn chạy)
 */

import express from 'express';
import crypto from 'crypto';

const app = express();
app.use(express.json());

const PAGE_ACCESS_TOKEN = process.env.FB_PAGE_TOKEN;
const VERIFY_TOKEN     = process.env.FB_VERIFY_TOKEN;
const GAME_BASE_URL    = process.env.GAME_BASE_URL;

// ─── Facebook Webhook Setup ──────────────────────────────
app.get('/webhook', (req, res) => {
  const mode    = req.query['hub.mode'];
  const token  = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verified');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

app.post('/webhook', async (req, res) => {
  const entry = req.body.entry?.[0];
  const event = entry?.messaging?.[0];
  if (!event || event.message?.is_echo) return res.sendStatus(200);

  const senderId = event.sender.id;
  const message  = event.message?.text || '';
  const payload  = event.message?.quick_reply?.payload;

  if (payload === 'PLAY_GAME') {
    await sendLeadForm(senderId);
  } else if (payload === 'SUBMIT_PHONE') {
    const phone = message.trim();
    if (/^0[3-9]\d{8}$/.test(phone)) {
      await saveLeadToNocoDB(phone, senderId);
      await redirectToGame(senderId);
    } else {
      await sendText(senderId, 'SĐT không hợp lệ. Vui lòng nhập lại (09xxxxxxxx):');
    }
  }

  res.sendStatus(200);
});

// ─── Gửi form thu lead ─────────────────────────────────
async function sendLeadForm(senderId) {
  const messageData = {
    attachment: {
      type: 'template',
      payload: {
        template_type: 'button',
        text: '🎮 Nhập SĐT để bắt đầu chơi!',
        buttons: [{
          type: 'web_url',
          url: `${GAME_BASE_URL}/index.html?fb_sender=${senderId}&nocodb=true`,
          title: '📱 NHẬP SĐT & CHƠI NGAY',
          webview_height_ratio: 'compact',
          messenger_extensions: true,
          fallback_url: `${GAME_BASE_URL}/index.html?fb_sender=${senderId}`,
        }],
      },
    },
  };
  await sendFbMessage(senderId, messageData);
}

// ─── Redirect đến game ────────────────────────────────
async function redirectToGame(senderId) {
  await sendText(senderId, '⏳ Đang mở game...');
}

// ─── Gửi kết quả về Messenger ───────────────────────────
async function sendResultToMessenger(senderId, score, won) {
  const emoji = won ? '🎉' : '🎊';
  await sendText(senderId,
    `${emoji} KẾT QUẢ\n` +
    `Bạn đạt: ${score} điểm\n\n` +
    `Chơi lại: ${GAME_BASE_URL}\n` +
    `GAME 30/4 – 1/5 🎆`
  );
}

// ─── Helper: Send FB Message ──────────────────────────────
async function sendFbMessage(recipientId, messageData) {
  const url = `https://graph.facebook.com/v18.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`;
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { id: recipientId },
      ...messageData,
    }),
  });
}

async function sendText(recipientId, text) {
  await sendFbMessage(recipientId, {
    message: { text },
  });
}

// ─── Helper: NocoDB ──────────────────────────────────
async function saveLeadToNocoDB(phone, fbPsid) {
  const url = `${process.env.NOCODB_URL}/api/v2/tables/${process.env.NOCODB_LEADS_TABLE}/records`;
  await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xc-token': process.env.NOCODB_TOKEN,
    },
    body: JSON.stringify({
      phone,
      fb_psid: fbPsid,
      game_type: 'MEMORY_CARD',
      played_at: new Date().toISOString(),
      source: 'MESSENGER',
    }),
  });
}

// ─── Start ────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Webhook server running on :${PORT}`));
