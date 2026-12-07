<?php
// Decap CMS GitHub login, step 1: send the editor to GitHub.
session_start();
$cfg = @include __DIR__ . '/.config.php';
if (!$cfg || empty($cfg['client_id'])) { http_response_code(500); exit('OAuth is not configured yet.'); }
$_SESSION['oauth_state'] = bin2hex(random_bytes(16));
$scheme = 'https';
$redirect = $scheme . '://' . $_SERVER['HTTP_HOST'] . '/oauth/callback.php';
$q = http_build_query([
  'client_id' => $cfg['client_id'],
  'redirect_uri' => $redirect,
  'scope' => 'repo,user',
  'state' => $_SESSION['oauth_state'],
]);
header('Location: https://github.com/login/oauth/authorize?' . $q);
