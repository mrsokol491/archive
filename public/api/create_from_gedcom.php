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

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') $fail(405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
$csrf = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (!csrfVerify((string)$csrf)) $fail(403, 'Invalid CSRF token', 'CSRF_INVALID');

$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data) || empty($data['xref'])) $fail(400, 'xref required', 'INVALID_PAYLOAD');

$xref = trim((string)$data['xref']);
try {
    $root = dirname(__DIR__, 2);
    $gedPath = (string)Config::get('GEDCOM_FILE', 'Doc/GEDCOM/family.ged');
    $gedPath = str_starts_with($gedPath, '/') ? $gedPath : $root . '/' . $gedPath;

    $record = GedcomDirectory::findByXref($gedPath, $xref);
    if (!$record) $fail(404, 'GEDCOM person not found', 'NOT_FOUND');

    $legacyId = trim($record['id'], '@');
    $payload = [
        'id' => $legacyId,
        'lastName' => $record['surname'] ?: 'Неизвестно',
        'firstName' => $record['given'] ?: 'Неизвестно',
        'middleName' => '',
        'birthDate' => $record['birth'],
        'birthPlace' => $record['birth_place'],
        'deathDate' => $record['death'],
        'gender' => $record['sex'] === 'M' ? 'Мужской' : ($record['sex'] === 'F' ? 'Женский' : ''),
        'mainPhoto' => '',
        'biography' => '',
        'gedcomId' => $record['id'],
    ];

    $pr = new PersonRepository();
    $newId = $pr->upsert($payload);

    $pdo = Database::getInstance();
    $stmt = $pdo->prepare('UPDATE persons SET gedcom_fp = :fp WHERE id = :id');
    $stmt->execute([':fp' => $record['fp'], ':id' => $newId]);

    echo json_encode(['ok' => true, 'data' => ['id' => $newId, 'legacy_id' => $legacyId]], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    $fail(500, 'DB error: ' . $e->getMessage(), 'DB_ERROR');
}
