<?php
declare(strict_types=1);

namespace App\Repository;

use App\Database;
use PDO;

class PhotoRepository
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = Database::getInstance();
    }

    public function upsert(string $filename, array $personLegacyIds): void
    {
        $stmt = $this->pdo->prepare('INSERT OR IGNORE INTO photos (filename, title, description) VALUES (:filename, :title, :description)');
        $stmt->execute([':filename' => $filename, ':title' => pathinfo($filename, PATHINFO_FILENAME), ':description' => null]);

        $stmt = $this->pdo->prepare('SELECT id FROM photos WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        $photo = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$photo) return;
        $photoId = (int) $photo['id'];

        $this->pdo->prepare('DELETE FROM person_photo WHERE photo_id = :photo_id')->execute([':photo_id' => $photoId]);

        $stmt = $this->pdo->prepare('INSERT OR IGNORE INTO person_photo (person_id, photo_id) VALUES (:person_id, :photo_id)');
        $personIdStmt = $this->pdo->prepare('SELECT id FROM persons WHERE legacy_id = :legacy_id OR CAST(id AS TEXT) = :legacy_id LIMIT 1');

        foreach ($personLegacyIds as $legacyId) {
            $personIdStmt->execute([':legacy_id' => (string) $legacyId]);
            $person = $personIdStmt->fetch(PDO::FETCH_ASSOC);
            if ($person) {
                $stmt->execute([':person_id' => (int) $person['id'], ':photo_id' => $photoId]);
            }
        }
    }

    public function softDelete(string $filename): bool {
        $src = BASE_DIR . '/public/media/photos/' . $filename;
        $dstDir = BASE_DIR . '/public/media/temp';
        if (!is_dir($dstDir)) mkdir($dstDir, 0775, true);
        if (file_exists($src)) rename($src, $dstDir . '/' . $filename);
        $stmt = $this->pdo->prepare('UPDATE photos SET deleted_at = CURRENT_TIMESTAMP WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        // Сбрасываем аватарку у персон, если это фото было основным
        $this->pdo->prepare('UPDATE persons SET main_photo = NULL WHERE main_photo = :filename')->execute([':filename' => $filename]);
        return true;
        $stmt->execute([':filename' => $filename]);
        return true;
    }

    public function delete(string $filename): bool {
        $stmt = $this->pdo->prepare('DELETE FROM photos WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        return $stmt->rowCount() > 0;
    }

    public function count(): int
    {
        return (int) $this->pdo->query('SELECT COUNT(*) FROM photos')->fetchColumn();
    }

    public function findByPersonId(int $personId): array
    {
        $stmt = $this->pdo->prepare('
            SELECT p.*
            FROM photos p
            JOIN person_photo pp ON p.id = pp.photo_id
            WHERE pp.person_id = :person_id AND p.deleted_at IS NULL
            ORDER BY p.filename
        ');
        $stmt->execute([':person_id' => $personId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function findAll(int $offset = 0, int $limit = 200): array
    {
        $stmt = $this->pdo->prepare('SELECT p.*, (SELECT COUNT(*) FROM person_photo pp WHERE pp.photo_id = p.id) AS person_count FROM photos p WHERE p.deleted_at IS NULL ORDER BY p.id LIMIT :limit OFFSET :offset');
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
