# BubbleWhats examples

Ready-to-run examples for the [BubbleWhats](https://bubblewhats.com) WhatsApp API: send messages and receive them on a webhook, in any language.

BubbleWhats is a hosted WhatsApp API for any system, including apps built with AI. Link a number with a QR code or a pairing code, send with a `POST` and receive every message on your webhook. No server to install, unlimited messages, flat price per connected number.

## Before you start

1. Create an account at [app.bubblewhats.com](https://app.bubblewhats.com) (7-day free trial).
2. Create a device and link your WhatsApp number (QR code or pairing code).
3. Copy the device **ID** and **token** from the device page.

```bash
export BUBBLEWHATS_ID=4507          # your device ID
export BUBBLEWHATS_TOKEN=your-token # your device token (keep it secret)
```

## Send a message

| Language | File | Run |
| --- | --- | --- |
| curl | below | |
| Node 18+ | [node/send-message.mjs](node/send-message.mjs) | `node node/send-message.mjs 5511999999999 "Hello"` |
| Python 3.8+ | [python/send_message.py](python/send_message.py) | `python python/send_message.py 5511999999999 "Hello"` |
| PHP 7.4+ | [php/send-message.php](php/send-message.php) | `php php/send-message.php 5511999999999 "Hello"` |

```bash
curl -X POST "https://$BUBBLEWHATS_ID.bubblewhats.com/send-message" \
  -H "Authorization: $BUBBLEWHATS_TOKEN" -H "Content-Type: application/json" \
  -d '{"jid": "5511999999999", "message": "Hello from BubbleWhats"}'
```

Numbers go in international format, digits only: country code + area code + number.

## Receive messages (webhook)

Set the device's `receiveMessagesWebhook` (device page > Device settings) to a public HTTPS URL of your server. Receiving messages needs a Pro device.

| Language | File |
| --- | --- |
| Node 18+ | [node/webhook-server.mjs](node/webhook-server.mjs) (also auto-replies to "hi") |
| Python 3.8+ | [python/webhook_server.py](python/webhook_server.py) |
| PHP | [php/webhook.php](php/webhook.php) |

### Signed webhooks

Generate a webhook secret in the dashboard (plan settings or device security settings) and set `BUBBLEWHATS_WEBHOOK_SECRET`: the examples above reject deliveries whose `X-BubbleWhats-Signature` does not match. The signature is `sha256=` + HMAC-SHA256 of `"<X-BubbleWhats-Timestamp>.<raw body>"`. Failed deliveries (no answer, timeout, 5xx or 429) are retried after 10 s, 1 min and 5 min with the same `X-BubbleWhats-Delivery`. Details: [Webhook security](https://app.bubblewhats.com/documentation/webhooks/security).

Each event is a JSON `POST` with fields such as `fromNumber`, `messageType`, `body`, `caption`, `url` and `isGroup`. Media URLs stay available for 24 hours: download and store the file in your system.

## SDKs and CLI

- [sdk/node](sdk/node): Node.js 18+ SDK and the `bubblewhats` command, no dependencies.
- [sdk/python](sdk/python): Python 3.9+ SDK, standard library only.

Both have one method per API route, signed webhook verification and the Plan Token calls.

```bash
cd sdk/node && BUBBLEWHATS_ID=4507 BUBBLEWHATS_TOKEN=... node cli.js send 5511999999999 "Hello"
```

## n8n

Import [n8n/auto-reply.json](n8n/auto-reply.json) in n8n (Workflows > Import from file), replace `YOUR_DEVICE_ID` and `YOUR_DEVICE_TOKEN` in the "Send WhatsApp reply" node, and use the webhook URL of the first node as the device's `receiveMessagesWebhook`.

## AI assistants

- Give your assistant the full documentation in Markdown: [llms-full.txt](https://app.bubblewhats.com/llms-full.txt?lang=en) (index: [llms.txt](https://app.bubblewhats.com/llms.txt)).
- Or connect the hosted MCP server so the assistant uses WhatsApp directly:

```bash
claude mcp add --transport http bubblewhats https://mcp.bubblewhats.com/$BUBBLEWHATS_ID \
  --header "Authorization: Bearer $BUBBLEWHATS_TOKEN"
```

## Links

- [Documentation](https://app.bubblewhats.com/documentation)
- [Pricing](https://app.bubblewhats.com/pricing)
- [Service status](https://app.bubblewhats.com/status)

Support in Portuguese, English and Spanish on WhatsApp and [Telegram](https://t.me/BubbleWhats).

## License

MIT
