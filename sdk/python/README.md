# BubbleWhats for Python

SDK for the [BubbleWhats](https://bubblewhats.com) WhatsApp API. Python 3.9+, standard library only.

```bash
pip install bubblewhats
```

## Send a message

```python
import os
from bubblewhats import BubbleWhats

bw = BubbleWhats(id=os.environ["BUBBLEWHATS_ID"], token=os.environ["BUBBLEWHATS_TOKEN"])
result = bw.send_message(jid="5511999999999", message="Hello!")
print(result["response"]["key"]["id"])
```

Every route of the API has a method in snake_case with the same fields as the
[documentation](https://app.bubblewhats.com/documentation): `send_image`, `send_document`, `send_buttons`,
`send_list`, `send_poll`, `send_pix_copy_paste`, `create_group`, `check_number` and so on.
For anything else: `bw.call("POST", "/route", field=value)`. Errors raise `BubbleWhatsError` with `status` and `body`.

## Manage numbers with the Plan Token

```python
from bubblewhats import BubbleWhatsAccount
account = BubbleWhatsAccount(os.environ["BUBBLEWHATS_PLAN_TOKEN"])
account.list()
```

## Verify signed webhooks

```python
from flask import Flask, request, abort
from bubblewhats import verify_webhook

@app.post("/webhook")
def webhook():
    if not verify_webhook(os.environ["BUBBLEWHATS_WEBHOOK_SECRET"], request.headers, request.get_data()):
        abort(401)
    event = request.get_json()
    return "", 200
```

MIT license.
