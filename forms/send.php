<?php
// Receives the site's contact and inquiry forms.
// Every submission is saved outside the web root (../../form-submissions/).
// If forms/.config.php exists and sets $FORM_TO (an email address), it is also emailed.
// That config file lives on the server only, never in git, and .htaccess hides it.

header('X-Content-Type-Options: nosniff');
$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function done($ok, $msg, $wantsJson, $back) {
    if ($wantsJson) {
        header('Content-Type: application/json');
        http_response_code($ok ? 200 : 400);
        echo json_encode(['ok' => $ok, 'message' => $msg]);
    } else {
        header('Location: ' . $back . ($ok ? '?sent=1' : '?error=1'), true, 303);
    }
    exit;
}

$forms = ['contact', 'project-planner', 'mentorship-inquiry', 'startup-inquiry'];
$form = $_POST['_form'] ?? '';
if (!in_array($form, $forms, true)) { http_response_code(400); exit('Unknown form'); }
$back = '/' . $form . '/';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') done(false, 'POST only', $wantsJson, $back);
if (!empty($_POST['_website'])) done(true, 'ok', $wantsJson, $back);          // honeypot: pretend success

$allowed = ['name', 'email', 'message', 'project_type', 'budget', 'mentorship_type', 'outcome', 'project', 'interest'];
$data = [];
foreach ($allowed as $k) {
    if (isset($_POST[$k])) $data[$k] = mb_substr(trim((string)$_POST[$k]), 0, 5000);
}
$email = $data['email'] ?? '';
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) done(false, 'Please enter a valid email address.', $wantsJson, $back);

// simple rate limit: 5 per 10 minutes per IP
$store = dirname(__DIR__, 2) . '/form-submissions';
if (!is_dir($store)) @mkdir($store, 0700, true);
$ip = $_SERVER['REMOTE_ADDR'] ?? '';
$rl = $store . '/.rl-' . md5($ip);
$hits = array_filter(array_map('intval', @file($rl, FILE_IGNORE_NEW_LINES) ?: []), fn($t) => $t > time() - 600);
if (count($hits) >= 5) done(false, 'Too many messages. Please try again later.', $wantsJson, $back);
$hits[] = time();
@file_put_contents($rl, implode("\n", $hits));

$entry = ['time' => gmdate('c'), 'form' => $form, 'ip' => $ip, 'data' => $data];
@file_put_contents($store . '/submissions.jsonl', json_encode($entry, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

$cfg = __DIR__ . '/.config.php';
if (is_file($cfg)) {
    $FORM_TO = '';
    include $cfg;
    if ($FORM_TO && filter_var($FORM_TO, FILTER_VALIDATE_EMAIL)) {
        $lines = [];
        foreach ($data as $k => $v) $lines[] = ucfirst(str_replace('_', ' ', $k)) . ":\n" . $v . "\n";
        $subject = 'New ' . str_replace('-', ' ', $form) . ' message from ' . preg_replace('/[\r\n]+/', ' ', $data['name'] ?? $email);
        $host = preg_replace('/[^a-z0-9.\-]/i', '', $_SERVER['HTTP_HOST'] ?? 'localhost');
        $headers = "From: Website <no-reply@{$host}>\r\nReply-To: {$email}\r\nContent-Type: text/plain; charset=UTF-8";
        @mail($FORM_TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', implode("\n", $lines), $headers);
    }
}
done(true, 'ok', $wantsJson, $back);
