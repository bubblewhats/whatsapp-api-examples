// Receive WhatsApp messages from BubbleWhats (Node 18+, no dependencies) and auto-reply.
// Set the device's receiveMessagesWebhook to https://<your-domain>/webhooks/whatsapp
// BUBBLEWHATS_ID=4507 BUBBLEWHATS_TOKEN=... BUBBLEWHATS_WEBHOOK_SECRET=whsec_... node webhook-server.mjs
import { createServer } from 'node:http';
import crypto from 'node:crypto';

const { BUBBLEWHATS_ID: id, BUBBLEWHATS_TOKEN: token, BUBBLEWHATS_WEBHOOK_SECRET: secret, PORT = 3000 } = process.env;

// With a webhook secret set in the dashboard, every delivery is signed: check it before trusting the event.
function validSignature(req, body) {
  if (!secret) return true;
  const timestamp = req.headers['x-bubblewhats-timestamp'] ?? '';
  const signature = String(req.headers['x-bubblewhats-signature'] ?? '');
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  const recent = Math.abs(Date.now() / 1000 - Number(timestamp)) < 300;
  return recent && signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

async function sendText(to, text) {
  await fetch(`https://${id}.bubblewhats.com/send-message`, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ jid: to, message: text })
  });
}

createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/webhooks/whatsapp') return res.writeHead(404).end();
  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', async () => {
    if (!validSignature(req, body)) return res.writeHead(401).end();
    res.writeHead(200).end(); // answer first, then process
    let event;
    try { event = JSON.parse(body); } catch { return; }
    if (event.isGroup || event.isHistory) return;
    console.log(`${event.fromNumber} (${event.messageType}): ${event.body ?? event.caption ?? ''}`);
    if (event.messageType === 'text' && /^(hi|hello|oi|ol[aá])$/i.test(event.body ?? '')) {
      await sendText(event.fromNumber, 'Hi! How can we help?');
    }
    if (event.url) console.log('Media (available for 24 hours, save it now):', event.url, event.mimetype);
  });
}).listen(PORT, () => console.log(`Listening on :${PORT}/webhooks/whatsapp`));
