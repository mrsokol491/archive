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
        $personIdStmt = $this->pdo->prepare('SELECT id FROM persons WHERE legacy_id = :legacy_id');

        foreach ($personLegacyIds as $legacyId) {
            $personIdStmt->execute([':legacy_id' => (string) $legacyId]);
            $person = $personIdStmt->fetch(PDO::FETCH_ASSOC);
            if ($person) {
                $stmt->execute([':person_id' => (int) $person['id'], ':document_id' => $docId]);
            }
        }
    }

    public function findAll(): array
    {
        $stmt = $this->pdo->query('SELECT d.filename, d.title, d.type, d.date, d.description, COUNT(pd.person_id) as person_count FROM documents d LEFT JOIN person_document pd ON d.id = pd.document_id GROUP BY d.id ORDER BY d.filename');
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function delete(string $filename): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM documents WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        return $stmt->rowCount() > 0;
    }

    public function count(): int
    {
        return (int) $this->pdo->query('SELECT COUNT(*) FROM documents')->fetchColumn();
    }
}
