<?php
// Receive WhatsApp messages from BubbleWhats. Point the device's receiveMessagesWebhook to this file's URL.
$body = file_get_contents('php://input');
// With a webhook secret set in the dashboard, every delivery is signed: check it before trusting the event.
$secret = getenv('BUBBLEWHATS_WEBHOOK_SECRET');
if ($secret) {
    $timestamp = $_SERVER['HTTP_X_BUBBLEWHATS_TIMESTAMP'] ?? '';
    $expected = 'sha256=' . hash_hmac('sha256', $timestamp . '.' . $body, $secret);
    if (!hash_equals($expected, $_SERVER['HTTP_X_BUBBLEWHATS_SIGNATURE'] ?? '') || abs(time() - (int) $timestamp) > 300) {
        http_response_code(401);
        exit;
    }
}
http_response_code(200);
$event = json_decode($body, true);
if (!$event || !empty($event['isGroup']) || !empty($event['isHistory'])) exit;

$line = sprintf("%s %s (%s): %s\n", date('c'), $event['fromNumber'] ?? '?', $event['messageType'] ?? '?', $event['body'] ?? $event['caption'] ?? '');
file_put_contents(__DIR__ . '/messages.log', $line, FILE_APPEND);
// Media URLs ($event['url']) stay available for 24 hours: download and store them in your system.
