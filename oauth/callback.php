<?php
// Decap CMS GitHub login, step 2: trade the code for a token and hand it to the CMS window.
session_start();
$cfg = @include __DIR__ . '/.config.php';
$status = 'error';
$content = ['message' => 'Login failed'];
if ($cfg && isset($_GET['code'], $_GET['state']) && hash_equals($_SESSION['oauth_state'] ?? '', $_GET['state'])) {
  $ch = curl_init('https://github.com/login/oauth/access_token');
  curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Accept: application/json'],
    CURLOPT_POSTFIELDS => http_build_query([
      'client_id' => $cfg['client_id'],
      'client_secret' => $cfg['client_secret'],
      'code' => $_GET['code'],
    ]),
  ]);
  $res = json_decode(curl_exec($ch), true);
  curl_close($ch);
  if (!empty($res['access_token'])) {
    $status = 'success';
    $content = ['token' => $res['access_token'], 'provider' => 'github'];
  } elseif (!empty($res['error_description'])) {
    $content = ['message' => $res['error_description']];
  }
}
unset($_SESSION['oauth_state']);
$msg = 'authorization:github:' . $status . ':' . json_encode($content);
$origin = 'https://' . $_SERVER['HTTP_HOST'];
?><!doctype html><html><body><script>
(function () {
  var msg = <?php echo json_encode($msg); ?>;
  var origin = <?php echo json_encode($origin); ?>;
  function receive(e) {
    if (e.origin !== origin) return;
    window.opener.postMessage(msg, origin);
    window.removeEventListener('message', receive, false);
  }
  window.addEventListener('message', receive, false);
  window.opener.postMessage('authorizing:github', origin);
})();
</script></body></html>
