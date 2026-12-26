"""BubbleWhats SDK for Python 3.9+ (standard library only).

    from bubblewhats import BubbleWhats
    bw = BubbleWhats(id=4507, token="...")
    bw.send_message(jid="5511999999999", message="Hello")

Docs: https://app.bubblewhats.com/documentation
"""
import hashlib
import hmac
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from importlib import resources

__all__ = ["BubbleWhats", "BubbleWhatsAccount", "BubbleWhatsError", "verify_webhook", "ENDPOINTS"]
__version__ = "1.0.0"

ENDPOINTS = json.loads(resources.files(__package__).joinpath("endpoints.json").read_text("utf-8"))
APP_URL = "https://app.bubblewhats.com"


def _snake(name):
    return re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()


class BubbleWhatsError(Exception):
    def __init__(self, message, status=None, body=None):
        super().__init__(message)
        self.status = status
        self.body = body


def _request(url, method, headers, params, timeout, opener):
    params = {k: v for k, v in (params or {}).items() if v is not None}
    data = None
    headers = dict(headers)
    if method == "GET":
        if params:
            url += "?" + urllib.parse.urlencode({k: str(v) for k, v in params.items()})
    else:
        headers["Content-Type"] = "application/json"
        data = json.dumps(params).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with opener(req, timeout=timeout) as resp:
            status, text = resp.status, resp.read().decode("utf-8")
    except urllib.error.HTTPError as err:
        status, text = err.code, err.read().decode("utf-8", "replace")
    try:
        body = json.loads(text) if text else None
    except ValueError:
        body = text
    if status >= 400 or (isinstance(body, dict) and body.get("status") is False):
        detail = body.get("response") or body.get("error") or body.get("message") if isinstance(body, dict) else body
        path = urllib.parse.urlparse(url).path
        raise BubbleWhatsError(f"{method} {path} failed ({status})" + (f": {detail}" if detail else ""), status, body)
    return body


class BubbleWhats:
    """Client for one connected number (device)."""

    def __init__(self, id=None, token=None, base_url=None, timeout=60, opener=urllib.request.urlopen):
        if not token or not (id or base_url):
            raise TypeError("BubbleWhats needs id and token")
        self.base_url = (base_url or f"https://{id}.bubblewhats.com").rstrip("/")
        self.token = token
        self.timeout = timeout
        self._opener = opener

    def call(self, method, path, params=None, **fields):
        """Calls any route, e.g. bw.call("POST", "/send-message", jid="...", message="...")."""
        return _request(self.base_url + path, method.upper(), {"Authorization": self.token},
                        {**(params or {}), **fields}, self.timeout, self._opener)


class BubbleWhatsAccount:
    """Account-level calls with the Plan Token: list, create, restart and delete numbers."""

    def __init__(self, plan_token, base_url=APP_URL, timeout=60, opener=urllib.request.urlopen):
        if not plan_token:
            raise TypeError("BubbleWhatsAccount needs plan_token")
        self.plan_token = plan_token
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self._opener = opener

    def call(self, path, params=None, **fields):
        return _request(self.base_url + path, "POST", {}, {"planToken": self.plan_token, **(params or {}), **fields},
                        self.timeout, self._opener)


def _device_method(method, path, name):
    def fn(self, params=None, **fields):
        return self.call(method, path, params, **fields)
    fn.__name__ = name
    fn.__doc__ = f"{method} {path}"
    return fn


def _account_method(path, name):
    def fn(self, params=None, **fields):
        return self.call(path, params, **fields)
    fn.__name__ = name
    fn.__doc__ = f"POST {path}"
    return fn


for _e in ENDPOINTS["device"]:
    setattr(BubbleWhats, _snake(_e["name"]), _device_method(_e["method"], _e["path"], _snake(_e["name"])))
for _e in ENDPOINTS["account"]:
    setattr(BubbleWhatsAccount, _snake(_e["name"]), _account_method(_e["path"], _snake(_e["name"])))


def verify_webhook(secret, headers, body, tolerance=300, now=None):
    """Checks a signed webhook. Pass the raw request body (bytes or str) exactly as received."""
    lower = {str(k).lower(): v for k, v in dict(headers).items()}
    timestamp = lower.get("x-bubblewhats-timestamp")
    signature = lower.get("x-bubblewhats-signature")
    if not secret or not timestamp or not signature:
        return False
    try:
        if abs((now if now is not None else time.time()) - int(timestamp)) > tolerance:
            return False
    except ValueError:
        return False
    raw = body if isinstance(body, bytes) else str(body).encode("utf-8")
    expected = "sha256=" + hmac.new(secret.encode(), timestamp.encode() + b"." + raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, str(signature))
