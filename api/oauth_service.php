<?php
declare(strict_types=1);

const DHANIS_OAUTH_TX_COOKIE = 'DHANIS_OAUTH_TX';
const DHANIS_OAUTH_TX_TTL = 600;

function oauth_b64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function oauth_b64url_decode(string $data): string
{
    $pad = strlen($data) % 4;
    if ($pad > 0) {
        $data .= str_repeat('=', 4 - $pad);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function oauth_tx_secret(): string
{
    $s = env_val('SESSION_SECRET', '');
    if (strlen($s) >= 16) {
        return $s;
    }
    $dbPass = env_val('DB_PASSWORD', '');
    $dbName = env_val('DB_DATABASE', 'dhanis_pro');
    return hash('sha256', "dhanis-oauth:{$dbName}:{$dbPass}");
}

function oauth_is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
}

function oauth_app_base_prefix(): string
{
    $scriptDir = rtrim(dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')), '/\\');
    return ($scriptDir === '' || $scriptDir === '.' || $scriptDir === '/') ? '' : $scriptDir;
}

function oauth_app_origin(): string
{
    $proto = oauth_is_https() ? 'https' : 'http';
    $host = (string)($_SERVER['HTTP_HOST'] ?? 'localhost');
    return "{$proto}://{$host}";
}

function oauth_redirect(string $location): void
{
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Location: ' . $location, true, 302);
    exit;
}

function oauth_set_tx_cookie(array $payload): void
{
    $body = oauth_b64url_encode((string)json_encode($payload, JSON_UNESCAPED_SLASHES));
    $sig = oauth_b64url_encode(hash_hmac('sha256', $body, oauth_tx_secret(), true));
    setcookie(DHANIS_OAUTH_TX_COOKIE, $body . '.' . $sig, [
        'expires' => time() + DHANIS_OAUTH_TX_TTL,
        'path' => '/',
        'secure' => oauth_is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function oauth_read_tx_cookie(): ?array
{
    $tok = (string)($_COOKIE[DHANIS_OAUTH_TX_COOKIE] ?? '');
    if ($tok === '' || strpos($tok, '.') === false) {
        return null;
    }
    $parts = explode('.', $tok, 2);
    if (count($parts) !== 2) {
        return null;
    }
    [$body, $sig] = $parts;
    $expected = oauth_b64url_encode(hash_hmac('sha256', $body, oauth_tx_secret(), true));
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $decoded = json_decode(oauth_b64url_decode($body), true);
    return is_array($decoded) ? $decoded : null;
}

function oauth_clear_tx_cookie(): void
{
    setcookie(DHANIS_OAUTH_TX_COOKIE, '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => oauth_is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function oauth_asn1_len(int $len): string
{
    if ($len < 128) {
        return chr($len);
    }
    $temp = ltrim(pack('N', $len), "\x00");
    return chr(0x80 | strlen($temp)) . $temp;
}

function oauth_asn1_int(string $bytes): string
{
    $bytes = ltrim($bytes, "\x00");
    if ($bytes === '') {
        $bytes = "\x00";
    }
    if ((ord($bytes[0]) & 0x80) !== 0) {
        $bytes = "\x00" . $bytes;
    }
    return "\x02" . oauth_asn1_len(strlen($bytes)) . $bytes;
}

function oauth_rsa_jwk_to_pem(array $jwk): ?string
{
    if (($jwk['kty'] ?? '') !== 'RSA' || empty($jwk['n']) || empty($jwk['e'])) {
        return null;
    }
    $n = oauth_b64url_decode((string)$jwk['n']);
    $e = oauth_b64url_decode((string)$jwk['e']);
    if ($n === '' || $e === '') {
        return null;
    }
    $rsaPub = oauth_asn1_int($n) . oauth_asn1_int($e);
    $rsaPubSeq = "\x30" . oauth_asn1_len(strlen($rsaPub)) . $rsaPub;
    $bitString = "\x03" . oauth_asn1_len(strlen($rsaPubSeq) + 1) . "\x00" . $rsaPubSeq;
    // rsaEncryption OID 1.2.840.113549.1.1.1 + NULL
    $algId = "\x30\x0d\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00";
    $spki = "\x30" . oauth_asn1_len(strlen($algId . $bitString)) . $algId . $bitString;
    return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($spki), 64, "\n") . "-----END PUBLIC KEY-----\n";
}

function oauth_http_get_json(string $url): ?array
{
    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => 10,
            'header' => "Accept: application/json\r\n",
        ],
    ]);
    $raw = @file_get_contents($url, false, $ctx);
    if ($raw === false) {
        return null;
    }
    $json = json_decode($raw, true);
    return is_array($json) ? $json : null;
}

function oauth_http_post_form(string $url, array $fields): ?array
{
    $ctx = stream_context_create([
        'http' => [
            'method' => 'POST',
            'timeout' => 12,
            'ignore_errors' => true,
            'header' => "Content-Type: application/x-www-form-urlencoded\r\nAccept: application/json\r\n",
            'content' => http_build_query($fields),
        ],
    ]);
    $raw = @file_get_contents($url, false, $ctx);
    if ($raw === false) {
        return null;
    }
    $json = json_decode($raw, true);
    return is_array($json) ? $json : null;
}

function oauth_verify_google_id_token(string $idToken, string $clientId, string $expectedNonce): ?array
{
    $parts = explode('.', $idToken);
    if (count($parts) !== 3) {
        return null;
    }
    [$hB64, $pB64, $sB64] = $parts;
    $header = json_decode(oauth_b64url_decode($hB64), true);
    $payload = json_decode(oauth_b64url_decode($pB64), true);
    if (!is_array($header) || !is_array($payload)) {
        return null;
    }
    if (($header['alg'] ?? '') !== 'RS256' || empty($header['kid'])) {
        return null;
    }

    $jwks = oauth_http_get_json('https://www.googleapis.com/oauth2/v3/certs');
    $keys = is_array($jwks['keys'] ?? null) ? $jwks['keys'] : [];
    $targetJwk = null;
    foreach ($keys as $k) {
        if (is_array($k) && ($k['kid'] ?? '') === $header['kid']) {
            $targetJwk = $k;
            break;
        }
    }
    if ($targetJwk === null) {
        return null;
    }
    $pem = oauth_rsa_jwk_to_pem($targetJwk);
    if ($pem === null) {
        return null;
    }
    $pubKey = openssl_pkey_get_public($pem);
    if ($pubKey === false) {
        return null;
    }
    $ok = openssl_verify($hB64 . '.' . $pB64, oauth_b64url_decode($sB64), $pubKey, OPENSSL_ALGO_SHA256);
    if ($ok !== 1) {
        return null;
    }

    $iss = (string)($payload['iss'] ?? '');
    if ($iss !== 'https://accounts.google.com' && $iss !== 'accounts.google.com') {
        return null;
    }
    $aud = $payload['aud'] ?? '';
    $audMatch = is_array($aud) ? in_array($clientId, $aud, true) : ($aud === $clientId);
    if (!$audMatch) {
        return null;
    }
    if (!isset($payload['exp']) || (int)$payload['exp'] < time() - 30) {
        return null;
    }
    if ($expectedNonce !== '' && !hash_equals($expectedNonce, (string)($payload['nonce'] ?? ''))) {
        return null;
    }
    if (empty($payload['sub']) || !is_string($payload['sub'])) {
        return null;
    }
    return $payload;
}

function oauth_ensure_table(PDO $pdo): void
{
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS `user_oauth_identities` (
            `id` CHAR(36) NOT NULL,
            `user_id` CHAR(36) NOT NULL,
            `provider` VARCHAR(24) NOT NULL,
            `provider_subject` VARCHAR(191) NOT NULL,
            `provider_email` VARCHAR(191) NULL,
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            UNIQUE KEY `uq_oauth_provider_subject` (`provider`, `provider_subject`),
            KEY `idx_oauth_user` (`user_id`),
            CONSTRAINT `fk_oauth_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
}

function oauth_handle_start(PDO $pdo, string $provider): void
{
    $mode = (($_GET['mode'] ?? '') === 'register') ? 'register' : 'login';
    $basePrefix = oauth_app_base_prefix();

    if ($provider === 'apple') {
        oauth_redirect("{$basePrefix}/?oauth_error=apple_not_configured#{$mode}");
    }

    enforce_rate_limit($pdo, 'oauth_start', 20, 300);

    $clientId = env_val('GOOGLE_CLIENT_ID', '');
    $clientSecret = env_val('GOOGLE_CLIENT_SECRET', '');
    if ($clientId === '' || $clientSecret === '') {
        oauth_redirect("{$basePrefix}/?oauth_error=google_not_configured#{$mode}");
    }

    $stateTok = oauth_b64url_encode(random_bytes(32));
    $nonce = oauth_b64url_encode(random_bytes(32));
    $codeVerifier = oauth_b64url_encode(random_bytes(32));
    $codeChallenge = oauth_b64url_encode(hash('sha256', $codeVerifier, true));
    $callbackUrl = oauth_app_origin() . "{$basePrefix}/api/v1/auth/oauth/google/callback";

    oauth_set_tx_cookie([
        'provider' => 'google',
        'mode' => $mode,
        'state' => $stateTok,
        'nonce' => $nonce,
        'code_verifier' => $codeVerifier,
        'exp' => time() + DHANIS_OAUTH_TX_TTL,
    ]);

    $authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
        'client_id' => $clientId,
        'redirect_uri' => $callbackUrl,
        'response_type' => 'code',
        'scope' => 'openid email profile',
        'state' => $stateTok,
        'nonce' => $nonce,
        'code_challenge' => $codeChallenge,
        'code_challenge_method' => 'S256',
        'prompt' => 'select_account',
    ]);
    oauth_redirect($authUrl);
}

function oauth_handle_google_callback(PDO $pdo): void
{
    $basePrefix = oauth_app_base_prefix();
    $tx = oauth_read_tx_cookie();
    oauth_clear_tx_cookie();
    $mode = (($tx['mode'] ?? '') === 'register') ? 'register' : 'login';

    if (!empty($_GET['error'])) {
        $err = (string)$_GET['error'];
        $code = ($err === 'access_denied') ? 'cancelled' : 'oauth_failed';
        oauth_redirect("{$basePrefix}/?oauth_error={$code}#{$mode}");
    }

    $stateParam = (string)($_GET['state'] ?? '');
    if (
        $tx === null
        || ($tx['provider'] ?? '') !== 'google'
        || (int)($tx['exp'] ?? 0) < time()
        || !hash_equals((string)($tx['state'] ?? ''), $stateParam)
    ) {
        oauth_redirect("{$basePrefix}/?oauth_error=invalid_state#{$mode}");
    }

    $code = trim((string)($_GET['code'] ?? ''));
    if ($code === '') {
        oauth_redirect("{$basePrefix}/?oauth_error=oauth_failed#{$mode}");
    }

    $clientId = env_val('GOOGLE_CLIENT_ID', '');
    $clientSecret = env_val('GOOGLE_CLIENT_SECRET', '');
    if ($clientId === '' || $clientSecret === '') {
        oauth_redirect("{$basePrefix}/?oauth_error=google_not_configured#{$mode}");
    }

    $callbackUrl = oauth_app_origin() . "{$basePrefix}/api/v1/auth/oauth/google/callback";
    $tokenJson = oauth_http_post_form('https://oauth2.googleapis.com/token', [
        'code' => $code,
        'client_id' => $clientId,
        'client_secret' => $clientSecret,
        'redirect_uri' => $callbackUrl,
        'grant_type' => 'authorization_code',
        'code_verifier' => (string)($tx['code_verifier'] ?? ''),
    ]);

    if (!is_array($tokenJson) || empty($tokenJson['id_token'])) {
        oauth_redirect("{$basePrefix}/?oauth_error=oauth_failed#{$mode}");
    }

    $payload = oauth_verify_google_id_token((string)$tokenJson['id_token'], $clientId, (string)($tx['nonce'] ?? ''));
    if ($payload === null) {
        oauth_redirect("{$basePrefix}/?oauth_error=oauth_failed#{$mode}");
    }

    $subject = (string)$payload['sub'];
    $email = strtolower(trim((string)($payload['email'] ?? '')));
    $emailVerified = ($payload['email_verified'] ?? false) === true || ($payload['email_verified'] ?? '') === 'true';
    $fullName = mb_substr(trim((string)($payload['name'] ?? $payload['given_name'] ?? '')), 0, 120);
    if ($fullName === '' && $email !== '') {
        $fullName = explode('@', $email)[0];
    }

    oauth_ensure_table($pdo);

    $pdo->beginTransaction();
    try {
        $idStmt = $pdo->prepare(
            "SELECT u.id, u.email, u.phone, u.is_active, u.deleted_at,
                    r.code AS role_code, r.name AS role_name,
                    COALESCE(c.full_name, u.email) AS full_name,
                    c.organization_name, c.whatsapp_number
             FROM user_oauth_identities oi
             INNER JOIN users u ON u.id = oi.user_id
             INNER JOIN roles r ON r.id = u.role_id
             LEFT JOIN customers c ON c.user_id = u.id AND c.deleted_at IS NULL
             WHERE oi.provider = 'google' AND oi.provider_subject = :sub
             LIMIT 1"
        );
        $idStmt->execute([':sub' => $subject]);
        $row = $idStmt->fetch() ?: null;

        $authUser = null;
        if ($row !== null) {
            if ($row['deleted_at'] !== null || (int)$row['is_active'] !== 1) {
                $pdo->rollBack();
                oauth_redirect("{$basePrefix}/?oauth_error=account_disabled#{$mode}");
            }
            if (in_array($row['role_code'], ['admin', 'staff', 'owner'], true)) {
                $pdo->rollBack();
                oauth_redirect("{$basePrefix}/?oauth_error=internal_role_blocked#{$mode}");
            }
            $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = :id')->execute([':id' => $row['id']]);
            $authUser = [
                'id' => $row['id'],
                'email' => $row['email'],
                'role' => $row['role_code'],
                'role_name' => $row['role_name'],
                'full_name' => $row['full_name'],
                'phone' => (string)($row['whatsapp_number'] ?: $row['phone'] ?: ''),
                'organization' => (string)($row['organization_name'] ?: ''),
            ];
            write_audit_log($pdo, $authUser, 'LOGIN_OAUTH_GOOGLE', 'users', $authUser['id'], null, ['provider' => 'google']);
        } elseif ($email !== '' && $emailVerified) {
            $emStmt = $pdo->prepare(
                "SELECT u.id, u.email, u.phone, u.is_active, u.deleted_at,
                        r.code AS role_code, r.name AS role_name,
                        COALESCE(c.full_name, u.email) AS full_name,
                        c.organization_name, c.whatsapp_number
                 FROM users u
                 INNER JOIN roles r ON r.id = u.role_id
                 LEFT JOIN customers c ON c.user_id = u.id AND c.deleted_at IS NULL
                 WHERE LOWER(u.email) = :email
                 LIMIT 1"
            );
            $emStmt->execute([':email' => $email]);
            $row = $emStmt->fetch() ?: null;

            if ($row !== null) {
                if ($row['deleted_at'] !== null || (int)$row['is_active'] !== 1) {
                    $pdo->rollBack();
                    oauth_redirect("{$basePrefix}/?oauth_error=account_disabled#{$mode}");
                }
                if (in_array($row['role_code'], ['admin', 'staff', 'owner'], true)) {
                    $pdo->rollBack();
                    oauth_redirect("{$basePrefix}/?oauth_error=internal_role_blocked#{$mode}");
                }
                $pdo->prepare(
                    'INSERT IGNORE INTO user_oauth_identities (id, user_id, provider, provider_subject, provider_email)
                     VALUES (:id, :uid, :prov, :sub, :email)'
                )->execute([
                    ':id' => uuidv4(),
                    ':uid' => $row['id'],
                    ':prov' => 'google',
                    ':sub' => $subject,
                    ':email' => $email,
                ]);
                $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = :id')->execute([':id' => $row['id']]);
                $authUser = [
                    'id' => $row['id'],
                    'email' => $row['email'],
                    'role' => $row['role_code'],
                    'role_name' => $row['role_name'],
                    'full_name' => $row['full_name'],
                    'phone' => (string)($row['whatsapp_number'] ?: $row['phone'] ?: ''),
                    'organization' => (string)($row['organization_name'] ?: ''),
                ];
                write_audit_log($pdo, $authUser, 'LOGIN_OAUTH_GOOGLE', 'users', $authUser['id'], null, ['provider' => 'google', 'linked' => true]);
            }
        }

        if ($authUser === null) {
            if ($email === '') {
                $pdo->rollBack();
                oauth_redirect("{$basePrefix}/?oauth_error=email_required#{$mode}");
            }
            if (!$emailVerified) {
                $pdo->rollBack();
                oauth_redirect("{$basePrefix}/?oauth_error=email_unverified#{$mode}");
            }
            $custRoleId = (int)$pdo->query("SELECT id FROM roles WHERE code = 'customer' LIMIT 1")->fetchColumn();
            if ($custRoleId <= 0) {
                $pdo->rollBack();
                oauth_redirect("{$basePrefix}/?oauth_error=oauth_failed#{$mode}");
            }
            $uid = uuidv4();
            $hash = password_hash(bin2hex(random_bytes(32)), PASSWORD_BCRYPT, ['cost' => 11]);
            $pdo->prepare(
                'INSERT INTO users (id, email, phone, password_hash, role_id, is_active, last_login_at)
                 VALUES (:id, :email, :phone, :hash, :rid, 1, NOW())'
            )->execute([
                ':id' => $uid,
                ':email' => $email,
                ':phone' => '',
                ':hash' => $hash,
                ':rid' => $custRoleId,
            ]);
            $pdo->prepare(
                'INSERT INTO customers (id, user_id, full_name, organization_name, whatsapp_number, email, status)
                 VALUES (:id, :uid, :fn, :org, :wa, :email, :st)'
            )->execute([
                ':id' => uuidv4(),
                ':uid' => $uid,
                ':fn' => $fullName,
                ':org' => 'Individu',
                ':wa' => '',
                ':email' => $email,
                ':st' => 'Active',
            ]);
            $pdo->prepare(
                'INSERT INTO user_oauth_identities (id, user_id, provider, provider_subject, provider_email)
                 VALUES (:id, :uid, :prov, :sub, :email)'
            )->execute([
                ':id' => uuidv4(),
                ':uid' => $uid,
                ':prov' => 'google',
                ':sub' => $subject,
                ':email' => $email,
            ]);
            $authUser = [
                'id' => $uid,
                'email' => $email,
                'role' => 'customer',
                'role_name' => 'Customer / Client',
                'full_name' => $fullName,
                'phone' => '',
                'organization' => 'Individu',
            ];
            write_audit_log($pdo, $authUser, 'REGISTER_OAUTH_GOOGLE', 'users', $uid, null, ['provider' => 'google']);
        }

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        oauth_redirect("{$basePrefix}/?oauth_error=oauth_failed#{$mode}");
    }

    session_regenerate_id(true);
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    $_SESSION['auth_user'] = $authUser;
    $_SESSION['last_activity_at'] = time();

    oauth_redirect("{$basePrefix}/?oauth=google#my-orders");
}
