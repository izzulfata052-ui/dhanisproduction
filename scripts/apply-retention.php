<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/api/bootstrap.php';

$apply = in_array('--apply', $argv, true);
$pdo = db();

$policies = [
    'audit_logs' => 2555,
    'resolved_data_requests' => 2555,
    'inactive_payment_proofs' => 2555,
];

$counts = [
    'audit_logs' => (int)$pdo->query("SELECT COUNT(*) FROM audit_logs WHERE created_at < DATE_SUB(NOW(), INTERVAL {$policies['audit_logs']} DAY)")
        ->fetchColumn(),
    'resolved_data_requests' => (int)$pdo->query("SELECT COUNT(*) FROM data_requests WHERE status IN ('Completed', 'Rejected') AND COALESCE(processed_at, requested_at) < DATE_SUB(NOW(), INTERVAL {$policies['resolved_data_requests']} DAY)")
        ->fetchColumn(),
    'inactive_payment_proofs' => 0,
];

$proofStmt = $pdo->query(
    "SELECT proof_file_url
     FROM payments
     WHERE proof_file_url IS NOT NULL
       AND COALESCE(verified_at, created_at) < DATE_SUB(NOW(), INTERVAL {$policies['inactive_payment_proofs']} DAY)"
);
$proofs = $proofStmt->fetchAll(PDO::FETCH_COLUMN);
$counts['inactive_payment_proofs'] = count($proofs);

echo "Retention dry-run=" . ($apply ? 'no' : 'yes') . PHP_EOL;
foreach ($counts as $name => $count) {
    echo sprintf("%s: %d record(s)\n", $name, $count);
}

if (!$apply) {
    echo "No data changed. Re-run with --apply only after an approved retention review.\n";
    exit(0);
}

$pdo->beginTransaction();
try {
    $pdo->prepare("DELETE FROM audit_logs WHERE created_at < DATE_SUB(NOW(), INTERVAL 2555 DAY)")->execute();
    $pdo->prepare("DELETE FROM data_requests WHERE status IN ('Completed', 'Rejected') AND COALESCE(processed_at, requested_at) < DATE_SUB(NOW(), INTERVAL 2555 DAY)")->execute();

    $clearProof = $pdo->prepare(
        "UPDATE payments
         SET proof_file_url = NULL
         WHERE proof_file_url IS NOT NULL
           AND COALESCE(verified_at, created_at) < DATE_SUB(NOW(), INTERVAL 2555 DAY)"
    );
    $clearProof->execute();
    foreach ($proofs as $proof) {
        $safeRelative = str_replace(['..', '\\'], ['', '/'], (string)$proof);
        $base = realpath(dirname(__DIR__) . '/storage/uploads/payments');
        $full = realpath(dirname(__DIR__) . '/' . ltrim($safeRelative, '/'));
        if ($base !== false && $full !== false && str_starts_with($full, $base) && is_file($full)) {
            unlink($full);
        }
    }
    $pdo->commit();
    echo "Retention policy applied.\n";
} catch (Throwable $err) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, 'Retention failed: ' . $err->getMessage() . PHP_EOL);
    exit(1);
}
