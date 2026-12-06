<?php
declare(strict_types=1);
require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/auth.php';
require_once __DIR__ . '/../../src/config.php';

use App\Database;

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = Database::getInstance();
    $action = $_GET['action'] ?? 'list';

    if ($action === 'list') {
        $photos = $pdo->query("SELECT filename, deleted_at FROM photos WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC")->fetchAll(PDO::FETCH_ASSOC);
        $docs = $pdo->query("SELECT filename, title, deleted_at FROM documents WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC")->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(['ok' => true, 'data' => ['photos' => $photos, 'documents' => $docs]], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'restore' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $data = json_decode(file_get_contents('php://input'), true);
        $type = $data['type'] ?? '';
        $filename = $data['filename'] ?? '';
        
        $src = BASE_DIR . '/public/media/temp/' . $filename;
        
        if ($type === 'photo') {
            $dst = BASE_DIR . '/public/media/photos/' . $filename;
            $pdo->prepare("UPDATE photos SET deleted_at = NULL WHERE filename = :f")->execute([':f' => $filename]);
        } elseif ($type === 'document') {
            $dst = BASE_DIR . '/public/media/documents/' . $filename;
            $pdo->prepare("UPDATE documents SET deleted_at = NULL WHERE filename = :f")->execute([':f' => $filename]);
        } else {
            throw new Exception('Invalid type');
        }

        if (file_exists($src)) {
            if (!is_dir(dirname($dst))) mkdir(dirname($dst), 0775, true);
            rename($src, $dst);
        }
        
        echo json_encode(['ok' => true]);
        exit;
    }

    if ($action === 'delete_permanently' && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $data = json_decode(file_get_contents('php://input'), true);
        $type = $data['type'] ?? '';
        $filename = $data['filename'] ?? '';
        
        $src = BASE_DIR . '/public/media/temp/' . $filename;
        if (file_exists($src)) unlink($src);

        if ($type === 'photo') {
            $pdo->prepare("DELETE FROM photos WHERE filename = :f")->execute([':f' => $filename]);
        } elseif ($type === 'document') {
            $pdo->prepare("DELETE FROM documents WHERE filename = :f")->execute([':f' => $filename]);
        }
        
        echo json_encode(['ok' => true]);
        exit;
    }

    throw new Exception('Unknown action');
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
