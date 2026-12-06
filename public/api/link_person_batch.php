<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Config;
use App\Database;
use App\Kit\GedcomDirectory;

header('Content-Type: application/json; charset=utf-8');

$fail = function (int $code, string $msg, string $ec): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $msg, 'error_code' => $ec], JSON_UNESCAPED_UNICODE);
    exit;
};

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    $fail(405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
}

$csrf = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (!csrfVerify((string)$csrf)) {
    logSecurity('link_person_batch CSRF violation');
    $fail(403, 'Invalid CSRF token', 'CSRF_INVALID');
}

$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 1000000) {
    $fail(413, 'Payload too large', 'PAYLOAD_TOO_LARGE');
}
$data = json_decode($raw, true);
if (!is_array($data)) {
    $fail(400, 'Invalid JSON', 'INVALID_JSON');
}
$extra = array_diff(array_keys($data), ['pairs']);
if ($extra !== []) {
    $fail(400, 'Unexpected keys: ' . implode(', ', $extra), 'UNEXPECTED_KEYS');
}

$pairs = $data['pairs'] ?? null;
if (!is_array($pairs)) {
    $fail(400, 'pairs[] required', 'INVALID_PAYLOAD');
}
if (count($pairs) > 500) {
    $fail(400, 'Too many pairs (max 500)', 'TOO_MANY_PAIRS');
}
if ($pairs === []) {
    echo json_encode(['ok' => true, 'data' => ['linked' => 0, 'skipped' => 0, 'errors' => []]], JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $root = dirname(__DIR__, 2);
    $ged = (string) Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
    $gedPath = str_starts_with($ged, '/') ? $ged : $root . '/' . $ged;

    $pdo = Database::getInstance();
    $linked = 0;
    $skipped = 0;
    $errors = [];

    $pdo->beginTransaction();
    $stmtFind = $pdo->prepare("SELECT id, legacy_id FROM persons WHERE legacy_id = :l LIMIT 1");
    $stmtFpCheck = $pdo->prepare("SELECT legacy_id FROM persons WHERE gedcom_fp = :fp AND legacy_id <> :l AND CAST(id AS TEXT) <> :l LIMIT 1");
    $stmtUpdate = $pdo->prepare("UPDATE persons SET gedcom_id = :x, gedcom_fp = :fp, updated_at = CURRENT_TIMESTAMP WHERE legacy_id = :l OR CAST(id AS TEXT) = :l");

    foreach ($pairs as $idx => $pair) {
        if (!is_array($pair)) {
            $errors[] = ['index' => $idx, 'reason' => 'not_an_object'];
            $skipped++;
            continue;
        }
        $legacyId = trim((string)($pair['legacy_id'] ?? ''));
        $xref = trim((string)($pair['gedcom_id'] ?? ''));
        if ($legacyId === '' || $xref === '') {
            $errors[] = ['index' => $idx, 'reason' => 'empty_fields'];
            $skipped++;
            continue;
        }
        if (!preg_match('/^@?[A-Za-z0-9_]+@?$/', $xref)) {
            $errors[] = ['index' => $idx, 'legacy_id' => $legacyId, 'reason' => 'invalid_xref'];
            $skipped++;
            continue;
        }
        $gedcomId = '@' . trim($xref, '@') . '@';

        $record = GedcomDirectory::findByXref($gedPath, $gedcomId);
        if ($record === null) {
            $errors[] = ['index' => $idx, 'legacy_id' => $legacyId, 'gedcom_id' => $gedcomId, 'reason' => 'gedcom_not_found'];
            $skipped++;
            continue;
        }
        $fp = (string)$record['fp'];

        $stmtFind->execute([':l' => $legacyId]);
        $person = $stmtFind->fetch(PDO::FETCH_ASSOC);
        if (!$person) {
            $errors[] = ['index' => $idx, 'legacy_id' => $legacyId, 'reason' => 'db_not_found'];
            $skipped++;
            continue;
        }

        $stmtFpCheck->execute([':fp' => $fp, ':l' => $legacyId]);
        $owner = $stmtFpCheck->fetch(PDO::FETCH_ASSOC);
        if ($owner) {
            $errors[] = ['index' => $idx, 'legacy_id' => $legacyId, 'gedcom_id' => $gedcomId, 'reason' => 'conflict', 'owned_by' => (string)$owner['legacy_id']];
            $skipped++;
            continue;
        }

        $stmtUpdate->execute([':x' => $gedcomId, ':fp' => $fp, ':l' => $legacyId]);
        $linked++;
    }

    $pdo->commit();
    logSecurity('link_person_batch OK: linked=' . $linked . ' skipped=' . $skipped);

    echo json_encode([
        'ok' => true,
        'data' => [
            'linked' => $linked,
            'skipped' => $skipped,
            'errors' => $errors,
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    logSecurity('link_person_batch ERROR: ' . $e->getMessage());
    $fail(500, 'Database error', 'DB_ERROR');
}
