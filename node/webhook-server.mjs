// Receive WhatsApp messages from BubbleWhats (Node 18+, no dependencies) and auto-reply.
// Set the device's receiveMessagesWebhook to https://<your-domain>/webhooks/whatsapp
// BUBBLEWHATS_ID=4507 BUBBLEWHATS_TOKEN=... node webhook-server.mjs
import { createServer } from 'node:http';

const { BUBBLEWHATS_ID: id, BUBBLEWHATS_TOKEN: token, PORT = 3000 } = process.env;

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
