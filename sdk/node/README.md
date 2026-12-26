# BubbleWhats for Node.js

SDK and CLI for the [BubbleWhats](https://bubblewhats.com) WhatsApp API. Node 18+, no dependencies.

```bash
npm install bubblewhats
```

## Send a message

```js
import { BubbleWhats } from 'bubblewhats';

const bw = new BubbleWhats({ id: process.env.BUBBLEWHATS_ID, token: process.env.BUBBLEWHATS_TOKEN });
const { response } = await bw.sendMessage({ jid: '5511999999999', message: 'Hello!' });
console.log(response.key.id);
```

Every route of the API has a method with the same fields as the [documentation](https://app.bubblewhats.com/documentation):
`sendImage`, `sendDocument`, `sendButtons`, `sendList`, `sendPoll`, `sendPixCopyPaste`, `createGroup`, `checkNumber` and so on.
For anything else: `bw.call('POST', '/route', { ...fields })`. Errors throw `BubbleWhatsError` with `status` and `body`.

## Manage numbers with the Plan Token

```js
import { BubbleWhatsAccount } from 'bubblewhats';
const account = new BubbleWhatsAccount({ planToken: process.env.BUBBLEWHATS_PLAN_TOKEN });
await account.list();
```

## Verify signed webhooks

```js
import express from 'express';
import { verifyWebhook } from 'bubblewhats';

app.post('/webhook', express.raw({ type: '*/*' }), (req, res) => {
  if (!verifyWebhook({ secret: process.env.BUBBLEWHATS_WEBHOOK_SECRET, headers: req.headers, body: req.body })) return res.sendStatus(401);
  const event = JSON.parse(req.body);
  res.sendStatus(200);
});
```

## CLI

```bash
export BUBBLEWHATS_ID=4507 BUBBLEWHATS_TOKEN=...
npx bubblewhats send 5511999999999 "Hello"
npx bubblewhats image 5511999999999 https://example.com/photo.jpg --caption "Hi"
npx bubblewhats status
npx bubblewhats call send-poll --jid 5511999999999 --pollName "Lunch?" --json '{"options":["Pizza","Sushi"],"multipleAnswers":false}'
npx bubblewhats routes
```

MIT license.
