"""Receive WhatsApp messages from BubbleWhats (Python 3.8+, standard library only).

Set the device's receiveMessagesWebhook to https://<your-domain>/webhooks/whatsapp
python webhook_server.py
"""
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer


class Webhook(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/webhooks/whatsapp":
            self.send_response(404)
            self.end_headers()
            return
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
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
