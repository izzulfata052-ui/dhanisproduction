<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/api/bootstrap.php';

$apply = in_array('--apply', $argv, true);
$base = realpath(dirname(__DIR__) . '/storage/uploads/payments');
if ($base === false || !is_dir($base)) {
    fwrite(STDERR, "Payment proof directory does not exist.\n");
    exit(1);
}

$stmt = db()->query("SELECT proof_file_url FROM payments WHERE proof_file_url IS NOT NULL");
$referenced = [];
foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $relativePath) {
    $resolved = realpath(dirname(__DIR__) . '/' . ltrim(str_replace('\\', '/', (string)$relativePath), '/'));
    if ($resolved !== false && str_starts_with($resolved, $base . DIRECTORY_SEPARATOR)) {
        $referenced[$resolved] = true;
    }
}

$cutoff = time() - 86400;
$orphans = [];
foreach (new DirectoryIterator($base) as $entry) {
    if ($entry->isDot() || !$entry->isFile() || $entry->isLink()) {
        continue;
    }
    if (!preg_match('/^[a-f0-9-]+\.(jpg|jpeg|png|webp|pdf)$/i', $entry->getFilename())) {
        continue;
    }
    $path = $entry->getRealPath();
    if ($path === false || isset($referenced[$path]) || $entry->getMTime() > $cutoff) {
        continue;
    }
    $orphans[] = $path;
}

echo 'Orphan payment proofs older than 24h: ' . count($orphans) . PHP_EOL;
foreach ($orphans as $path) {
    echo ($apply ? 'Removing: ' : 'Would remove: ') . basename($path) . PHP_EOL;
    if ($apply && !unlink($path)) {
        fwrite(STDERR, 'Failed to remove orphan proof: ' . basename($path) . PHP_EOL);
        exit(1);
    }
}
if (!$apply) {
    echo "Dry run only. Re-run with --apply after reviewing the list.\n";
}
