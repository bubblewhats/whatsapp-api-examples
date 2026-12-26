"""Send a WhatsApp text message with BubbleWhats (Python 3.8+, standard library only).

BUBBLEWHATS_ID=4507 BUBBLEWHATS_TOKEN=... python send_message.py 5511999999999 "Hello from Python"
"""
import json
import os
import sys
import urllib.request

device_id = os.environ.get("BUBBLEWHATS_ID")
token = os.environ.get("BUBBLEWHATS_TOKEN")
if not device_id or not token or len(sys.argv) < 2:
    sys.exit("Usage: BUBBLEWHATS_ID=<id> BUBBLEWHATS_TOKEN=<token> python send_message.py <number> [text]")

to = sys.argv[1]
text = sys.argv[2] if len(sys.argv) > 2 else "Hello from BubbleWhats"
request = urllib.request.Request(
    f"https://{device_id}.bubblewhats.com/send-message",
    data=json.dumps({"jid": to, "message": text}).encode(),
    headers={"Authorization": token, "Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(request, timeout=30) as response:
    data = json.load(response)
print("Sent, message id:", data.get("response", {}).get("key", {}).get("id"))
