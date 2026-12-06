<?php
declare(strict_types=1);

namespace App\Repository;

use App\Database;
use PDO;

class DocumentRepository
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = Database::getInstance();
    }

    public function upsert(string $filename, array $meta, array $personLegacyIds): void
    {
        $stmt = $this->pdo->prepare('INSERT OR REPLACE INTO documents (filename, title, type, date, description) VALUES (:filename, :title, :type, :date, :description)');
        $stmt->execute([
            ':filename' => $filename, ':title' => $meta['title'] ?? pathinfo($filename, PATHINFO_FILENAME),
            ':type' => $meta['type'] ?? null, ':date' => $meta['date'] ?? null, ':description' => $meta['description'] ?? null,
        ]);

        $stmt = $this->pdo->prepare('SELECT id FROM documents WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        $doc = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$doc) return;
        $docId = (int) $doc['id'];

        $this->pdo->prepare('DELETE FROM person_document WHERE document_id = :document_id')->execute([':document_id' => $docId]);

        $stmt = $this->pdo->prepare('INSERT OR IGNORE INTO person_document (person_id, document_id) VALUES (:person_id, :document_id)');
        $personIdStmt = $this->pdo->prepare('SELECT id FROM persons WHERE legacy_id = :legacy_id OR CAST(id AS TEXT) = :legacy_id LIMIT 1');

        foreach ($personLegacyIds as $legacyId) {
            $personIdStmt->execute([':legacy_id' => (string) $legacyId]);
            $person = $personIdStmt->fetch(PDO::FETCH_ASSOC);
            if ($person) {
                $stmt->execute([':person_id' => (int) $person['id'], ':document_id' => $docId]);
            }
        }
    }

    public function softDelete(string $filename): bool {
        $src = BASE_DIR . '/public/media/documents/' . $filename;
        $dstDir = BASE_DIR . '/public/media/temp';
        if (!is_dir($dstDir)) mkdir($dstDir, 0775, true);
        if (file_exists($src)) rename($src, $dstDir . '/' . $filename);
        $stmt = $this->pdo->prepare('UPDATE documents SET deleted_at = CURRENT_TIMESTAMP WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        return true;
    }

    public function delete(string $filename): bool {
        $stmt = $this->pdo->prepare('DELETE FROM documents WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        return $stmt->rowCount() > 0;
    }

    public function count(): int
    {
        return (int) $this->pdo->query('SELECT COUNT(*) FROM documents')->fetchColumn();
    }

    public function findByPersonId(int $personId): array
    {
        $stmt = $this->pdo->prepare('
            SELECT d.*
            FROM documents d
            JOIN person_document pd ON d.id = pd.document_id
            WHERE pd.person_id = :person_id AND d.deleted_at IS NULL
            ORDER BY d.filename
        ');
        $stmt->execute([':person_id' => $personId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function findByFilename(string $filename): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM documents WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public function findRelatedPersons(string $filename): array
    {
        $stmt = $this->pdo->prepare('SELECT p.id, p.legacy_id, p.last_name, p.first_name, p.middle_name FROM persons p JOIN person_document pd ON p.id = pd.person_id JOIN documents d ON d.id = pd.document_id WHERE d.filename = :filename AND d.deleted_at IS NULL ORDER BY p.last_name, p.first_name');
        $stmt->execute([':filename' => $filename]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
