<?php
// Send a WhatsApp text message with BubbleWhats (PHP 7.4+ with curl).
// BUBBLEWHATS_ID=4507 BUBBLEWHATS_TOKEN=... php send-message.php 5511999999999 "Hello from PHP"
$id = getenv('BUBBLEWHATS_ID');
$token = getenv('BUBBLEWHATS_TOKEN');
$to = $argv[1] ?? null;
$text = $argv[2] ?? 'Hello from BubbleWhats';
if (!$id || !$token || !$to) {
    fwrite(STDERR, "Usage: BUBBLEWHATS_ID=<id> BUBBLEWHATS_TOKEN=<token> php send-message.php <number> [text]\n");
    exit(1);
}

$ch = curl_init("https://{$id}.bubblewhats.com/send-message");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ["Authorization: {$token}", 'Content-Type: application/json'],
    CURLOPT_POSTFIELDS => json_encode(['jid' => $to, 'message' => $text]),
    CURLOPT_TIMEOUT => 30,
]);
$data = json_decode(curl_exec($ch), true);
curl_close($ch);
echo 'Sent, message id: ' . ($data['response']['key']['id'] ?? 'unknown') . PHP_EOL;
