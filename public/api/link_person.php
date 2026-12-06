<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Config;
use App\Database;
use App\Kit\GedcomDirectory;
use App\Repository\PersonRepository;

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
    logSecurity('link_person CSRF violation');
    $fail(403, 'Invalid CSRF token', 'CSRF_INVALID');
}

$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 65536) {
    $fail(413, 'Payload too large', 'PAYLOAD_TOO_LARGE');
}
$data = json_decode($raw, true);
if (!is_array($data)) {
    $fail(400, 'Invalid JSON', 'INVALID_JSON');
}
$extra = array_diff(array_keys($data), ['legacy_id', 'gedcom_id']);
if ($extra !== []) {
    $fail(400, 'Unexpected keys: ' . implode(', ', $extra), 'UNEXPECTED_KEYS');
}

$legacyId = trim((string)($data['legacy_id'] ?? ''));
if ($legacyId === '') {
    $fail(400, 'legacy_id required', 'INVALID_LEGACY_ID');
}

$gedcomId = null;
$gedcomFp = null;
if (array_key_exists('gedcom_id', $data) && $data['gedcom_id'] !== null && $data['gedcom_id'] !== '') {
    $candidate = trim((string)$data['gedcom_id']);
    if (!preg_match('/^@?[A-Za-z0-9_]+@?$/', $candidate)) {
        $fail(400, 'Invalid gedcom_id format', 'INVALID_GEDCOM_ID');
    }
    $gedcomId = '@' . trim($candidate, '@') . '@';
}

try {
    $root = dirname(__DIR__, 2);
    $ged = (string) Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
    $gedPath = str_starts_with($ged, '/') ? $ged : $root . '/' . $ged;

    if ($gedcomId !== null) {
        $record = GedcomDirectory::findByXref($gedPath, $gedcomId);
        if ($record === null) {
            $fail(400, 'GEDCOM person not found: ' . $gedcomId, 'GEDCOM_NOT_FOUND');
        }
        $gedcomFp = $record['fp'];
    }

    $repo = new PersonRepository();
    $person = $repo->findByLegacyId($legacyId);
    if ($person === null) {
        $fail(404, 'Person not found', 'NOT_FOUND');
    }

    $pdo = Database::getInstance();

    if ($gedcomFp !== null) {
        $stmt = $pdo->prepare('SELECT legacy_id FROM persons WHERE gedcom_fp = :fp AND legacy_id <> :l AND CAST(id AS TEXT) <> :l LIMIT 1');
        $stmt->execute([':fp' => $gedcomFp, ':l' => $legacyId]);
        $owner = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($owner) {
            $fail(409, 'GEDCOM already linked to ID ' . $owner['legacy_id'], 'LINK_CONFLICT');
        }
    }

    $pdo->beginTransaction();
    $stmt = $pdo->prepare('UPDATE persons SET gedcom_id = :x, gedcom_fp = :fp, updated_at = CURRENT_TIMESTAMP WHERE legacy_id = :l OR CAST(id AS TEXT) = :l');
    $stmt->execute([':x' => $gedcomId, ':fp' => $gedcomFp, ':l' => $legacyId]);
    $pdo->commit();

    logSecurity('link_person OK: legacy=' . $legacyId . ' gedcom=' . var_export($gedcomId, true) . ' fp=' . var_export($gedcomFp, true));

    echo json_encode([
        'ok' => true,
        'data' => [
            'legacy_id' => $legacyId,
            'gedcom_id' => $gedcomId,
            'gedcom_fp' => $gedcomFp,
        ],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    logSecurity('link_person ERROR: ' . $e->getMessage());
    $fail(500, 'Database error', 'DB_ERROR');
}
