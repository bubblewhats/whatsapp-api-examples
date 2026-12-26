import hashlib, hmac, io, json, unittest, urllib.error
from bubblewhats import BubbleWhats, BubbleWhatsAccount, BubbleWhatsError, verify_webhook, ENDPOINTS


class FakeResponse(io.BytesIO):
    def __init__(self, body, status=200):
        super().__init__(json.dumps(body).encode())
        self.status = status
    def __enter__(self): return self
    def __exit__(self, *a): return False


def opener(reply=None, status=200):
    calls = []
    def fn(req, timeout):
        calls.append(req)
        if status >= 400:
            raise urllib.error.HTTPError(req.full_url, status, "err", {}, io.BytesIO(json.dumps(reply).encode()))
        return FakeResponse(reply if reply is not None else {"status": True, "response": {"ok": 1}})
    fn.calls = calls
    return fn


class SdkTest(unittest.TestCase):
    def test_post(self):
        op = opener()
        res = BubbleWhats(id=4507, token="tok", opener=op).send_message(jid="5511", message="Oi")
        self.assertEqual(res["response"], {"ok": 1})
        req = op.calls[0]
        self.assertEqual(req.full_url, "https://4507.bubblewhats.com/send-message")
        self.assertEqual(req.get_header("Authorization"), "tok")
        self.assertEqual(json.loads(req.data), {"jid": "5511", "message": "Oi"})

    def test_get_and_dict_params(self):
        op = opener()
        BubbleWhats(id=1, token="t", opener=op).group_invite_link({"groupId": "1@g.us"})
        self.assertEqual(op.calls[0].full_url, "https://1.bubblewhats.com/group-invite-link?groupId=1%40g.us")
        self.assertEqual(op.calls[0].get_method(), "GET")

    def test_errors(self):
        with self.assertRaises(BubbleWhatsError) as ctx:
            BubbleWhats(id=1, token="t", opener=opener({"status": False, "response": "jid is required"}, 422)).send_message()
        self.assertEqual(ctx.exception.status, 422)
        self.assertIn("jid is required", str(ctx.exception))
        with self.assertRaises(BubbleWhatsError):
            BubbleWhats(id=1, token="t", opener=opener({"status": False, "response": "offline"})).status()

    def test_account(self):
        op = opener()
        BubbleWhatsAccount("pt", opener=op).change_token(deviceId="1", oldToken="a", newToken="b")
        self.assertEqual(op.calls[0].full_url, "https://app.bubblewhats.com/api/devices/change-token")
        self.assertEqual(json.loads(op.calls[0].data)["planToken"], "pt")

    def test_all_methods(self):
        for e in ENDPOINTS["device"]:
            name = "".join("_" + c.lower() if c.isupper() else c for c in e["name"])
            self.assertTrue(callable(getattr(BubbleWhats, name)), name)

    def test_verify(self):
        secret, body, now = "whsec_x", b'{"a":1}', 1766000000
        sig = "sha256=" + hmac.new(secret.encode(), f"{now}.".encode() + body, hashlib.sha256).hexdigest()
        h = {"X-BubbleWhats-Timestamp": str(now), "X-BubbleWhats-Signature": sig}
        self.assertTrue(verify_webhook(secret, h, body, now=now))
        self.assertTrue(verify_webhook(secret, h, body.decode(), now=now))
        self.assertFalse(verify_webhook("other", h, body, now=now))
        self.assertFalse(verify_webhook(secret, h, body, now=now + 400))


if __name__ == "__main__":
    unittest.main()
