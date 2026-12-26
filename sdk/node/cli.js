#!/usr/bin/env node
// BubbleWhats CLI. Reads BUBBLEWHATS_ID and BUBBLEWHATS_TOKEN (or --id / --token).
//   bubblewhats send 5511999999999 "Hello"
//   bubblewhats image 5511999999999 https://example.com/a.jpg --caption "Hi"
//   bubblewhats status
//   bubblewhats call send-poll --jid 5511999999999 --pollName "Lunch?" --options Pizza,Sushi --multipleAnswers false
//   bubblewhats routes
//   bubblewhats verify --secret whsec_... --timestamp 1766... --signature sha256=... < body.json
import { BubbleWhats, BubbleWhatsError, verifyWebhook, endpoints } from './index.js';

const HELP = `BubbleWhats CLI

Usage: bubblewhats <command> [arguments] [--option value ...]

Commands
  send <number> <text>              Send a text message
  image <number> <url>              Send an image (--caption)
  doc <number> <url> <filename>     Send a document
  check <number>                    Check whether a number is on WhatsApp
  status                            Connection status of the number
  info                              Number details
  qr                                Current QR code (when disconnected)
  pair <phone>                      Pairing code to connect without the QR code
  groups                            List groups
  call <route> [--field value ...]  Call any route (e.g. send-poll, send-buttons)
  routes                            List every route
  verify --secret S --timestamp T --signature SIG   Check a signed webhook (body on stdin)

Options
  --id, --token    Device ID and token (default: BUBBLEWHATS_ID, BUBBLEWHATS_TOKEN)
  --json '{...}'   Extra body fields as JSON (for lists, buttons, sections)
  --raw            Print the full JSON response

Docs: https://app.bubblewhats.com/documentation`;

function parse(argv) {
  const args = [], opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, inline] = a.slice(2).split(/=(.*)/s);
      const next = argv[i + 1];
      if (inline !== undefined) opts[k] = inline;
      else if (next === undefined || next.startsWith('--')) opts[k] = true;
      else { opts[k] = next; i++; }
    } else args.push(a);
  }
  return { args, opts };
}

const readStdin = async () => { const chunks = []; for await (const c of process.stdin) chunks.push(c); return Buffer.concat(chunks).toString('utf8'); };

export async function main(argv = process.argv.slice(2), env = process.env, out = console) {
  const { args, opts } = parse(argv);
  const [command, ...rest] = args;
  if (!command || opts.help || command === 'help') { out.log(HELP); return 0; }

  if (command === 'routes') {
    for (const e of endpoints.device) out.log(`${e.method.padEnd(5)}${e.path.padEnd(30)}${e.name}`);
    return 0;
  }
  if (command === 'verify') {
    const body = await readStdin();
    const ok = verifyWebhook({ secret: opts.secret ?? env.BUBBLEWHATS_WEBHOOK_SECRET, body,
      headers: { 'x-bubblewhats-timestamp': opts.timestamp, 'x-bubblewhats-signature': opts.signature } });
    out.log(ok ? 'valid' : 'invalid');
    return ok ? 0 : 1;
  }

  const id = opts.id ?? env.BUBBLEWHATS_ID, token = opts.token ?? env.BUBBLEWHATS_TOKEN;
  if (!id || !token) { out.error('Set BUBBLEWHATS_ID and BUBBLEWHATS_TOKEN (or pass --id and --token).'); return 2; }
  const client = new BubbleWhats({ id, token, baseUrl: opts['base-url'] ?? env.BUBBLEWHATS_BASE_URL });
  const extra = opts.json ? JSON.parse(opts.json) : {};
  const need = (n, usage) => { if (rest.length < n) throw new UsageError(`Usage: bubblewhats ${usage}`); };

  let result;
  switch (command) {
    case 'send': need(2, 'send <number> <text>'); result = await client.sendMessage({ jid: rest[0], message: rest.slice(1).join(' '), ...extra }); break;
    case 'image': need(2, 'image <number> <url> [--caption text]'); result = await client.sendImage({ jid: rest[0], imageurl: rest[1], caption: opts.caption, ...extra }); break;
    case 'doc': need(3, 'doc <number> <url> <filename>'); result = await client.sendDocument({ jid: rest[0], docurl: rest[1], filename: rest[2], ...extra }); break;
    case 'check': need(1, 'check <number>'); result = await client.checkNumber({ number: rest[0] }); break;
    case 'status': result = await client.status(); break;
    case 'info': result = await client.getInfo(); break;
    case 'qr': result = await client.qrCode(); break;
    case 'pair': need(1, 'pair <phone>'); result = await client.requestPairingCode({ phone: rest[0] }); break;
    case 'groups': result = await client.getGroups(); break;
    case 'call': {
      need(1, 'call <route> [--field value ...]');
      const path = '/' + rest[0].replace(/^\/+/, '');
      const route = endpoints.device.find(e => e.path === path);
      const body = { ...extra };
      for (const [k, v] of Object.entries(opts)) if (!['id', 'token', 'json', 'raw', 'base-url', 'method'].includes(k)) body[k] = v;
      result = await client.call(opts.method ?? route?.method ?? 'POST', path, body);
      break;
    }
    default: throw new UsageError(`Unknown command "${command}". Run: bubblewhats help`);
  }
  if (opts.raw || typeof result !== 'object' || result === null) out.log(JSON.stringify(result, null, 2));
  else out.log(JSON.stringify(result.response ?? result, null, 2));
  return 0;
}

class UsageError extends Error {}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('/bubblewhats')) {
  main().then(code => process.exit(code), error => {
    if (error instanceof UsageError) { console.error(error.message); process.exit(2); }
    console.error(error instanceof BubbleWhatsError ? error.message : error);
    process.exit(1);
  });
}
