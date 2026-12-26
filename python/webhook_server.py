"""Receive WhatsApp messages from BubbleWhats (Python 3.8+, standard library only).

Set the device's receiveMessagesWebhook to https://<your-domain>/webhooks/whatsapp
python webhook_server.py
"""
import hashlib
import hmac
import json
import os
import time
from http.server import BaseHTTPRequestHandler, HTTPServer


SECRET = os.environ.get("BUBBLEWHATS_WEBHOOK_SECRET", "").encode()


def valid_signature(headers, body):
    """With a webhook secret set in the dashboard, every delivery is signed: check it before trusting the event."""
    if not SECRET:
        return True
    timestamp = headers.get("X-BubbleWhats-Timestamp", "")
    expected = "sha256=" + hmac.new(SECRET, timestamp.encode() + b"." + body, hashlib.sha256).hexdigest()
    recent = timestamp.isdigit() and abs(time.time() - int(timestamp)) < 300
    return recent and hmac.compare_digest(headers.get("X-BubbleWhats-Signature", ""), expected)


class Webhook(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/webhooks/whatsapp":
            self.send_response(404)
            self.end_headers()
            return
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        if not valid_signature(self.headers, body):
            self.send_response(401)
            self.end_headers()
            return
        self.send_response(200)  # answer first, then process
        self.end_headers()
        try:
            event = json.loads(body)
        except ValueError:
            return
        if event.get("isGroup") or event.get("isHistory"):
            return
        print(f"{event.get('fromNumber')} ({event.get('messageType')}): {event.get('body') or event.get('caption') or ''}")
        if event.get("url"):
            print("Media (available for 24 hours, save it now):", event["url"], event.get("mimetype"))


HTTPServer(("", int(os.environ.get("PORT", 3000))), Webhook).serve_forever()
