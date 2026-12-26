<?php
// Receive WhatsApp messages from BubbleWhats. Point the device's receiveMessagesWebhook to this file's URL.
http_response_code(200);
$event = json_decode(file_get_contents('php://input'), true);
if (!$event || !empty($event['isGroup']) || !empty($event['isHistory'])) exit;

$line = sprintf("%s %s (%s): %s\n", date('c'), $event['fromNumber'] ?? '?', $event['messageType'] ?? '?', $event['body'] ?? $event['caption'] ?? '');
file_put_contents(__DIR__ . '/messages.log', $line, FILE_APPEND);
// Media URLs ($event['url']) stay available for 24 hours: download and store them in your system.
