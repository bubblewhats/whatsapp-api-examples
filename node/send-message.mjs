// Send a WhatsApp text message with BubbleWhats (Node 18+, no dependencies).
// BUBBLEWHATS_ID=4507 BUBBLEWHATS_TOKEN=... node send-message.mjs 5511999999999 "Hello from Node"
const [to, text = 'Hello from BubbleWhats'] = process.argv.slice(2);
const { BUBBLEWHATS_ID: id, BUBBLEWHATS_TOKEN: token } = process.env;
if (!id || !token || !to) {
  console.error('Usage: BUBBLEWHATS_ID=<id> BUBBLEWHATS_TOKEN=<token> node send-message.mjs <number> [text]');
  process.exit(1);
}

const response = await fetch(`https://${id}.bubblewhats.com/send-message`, {
  method: 'POST',
  headers: { Authorization: token, 'Content-Type': 'application/json' },
  body: JSON.stringify({ jid: to, message: text })
});
const data = await response.json();
if (!response.ok || !data.status) {
  console.error('Send failed', response.status, data);
  process.exit(1);
}
console.log('Sent, message id:', data.response?.key?.id);
