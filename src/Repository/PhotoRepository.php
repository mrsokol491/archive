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

    /**
     * Добавить фото и связать с персонами.
     *
     * @param string $filename Имя файла (например, "1.jpg")
     * @param array $personLegacyIds Массив legacy_id персон
     */
    public function upsert(string $filename, array $personLegacyIds): void
    {
        // Вставляем фото (или игнорируем, если уже есть)
        $stmt = $this->pdo->prepare('
            INSERT OR IGNORE INTO photos (filename, title, description)
            VALUES (:filename, :title, :description)
        ');
        $stmt->execute([
            ':filename' => $filename,
            ':title' => pathinfo($filename, PATHINFO_FILENAME),
            ':description' => null,
        ]);

        // Получаем ID фото
        $stmt = $this->pdo->prepare('SELECT id FROM photos WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        $photo = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$photo) {
            return;
        }
        $photoId = (int) $photo['id'];

        // Удаляем старые связи
        $stmt = $this->pdo->prepare('DELETE FROM person_photo WHERE photo_id = :photo_id');
        $stmt->execute([':photo_id' => $photoId]);

        // Создаём новые связи
        $stmt = $this->pdo->prepare('
            INSERT OR IGNORE INTO person_photo (person_id, photo_id)
            VALUES (:person_id, :photo_id)
        ');
        $personIdStmt = $this->pdo->prepare('SELECT id FROM persons WHERE legacy_id = :legacy_id');

        foreach ($personLegacyIds as $legacyId) {
            $personIdStmt->execute([':legacy_id' => (string) $legacyId]);
            $person = $personIdStmt->fetch(PDO::FETCH_ASSOC);
            if ($person) {
                $stmt->execute([
                    ':person_id' => (int) $person['id'],
                    ':photo_id' => $photoId,
                ]);
            }
        }
    }

    /**
     * Получить все фото с количеством связанных персон.
     */
    public function findAll(): array
    {
        $stmt = $this->pdo->query('
            SELECT p.filename, p.title, COUNT(pp.person_id) as person_count
            FROM photos p
            LEFT JOIN person_photo pp ON p.id = pp.photo_id
            GROUP BY p.id
            ORDER BY p.filename
        ');
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Удалить фото и все связи.
     */
    public function delete(string $filename): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM photos WHERE filename = :filename');
        $stmt->execute([':filename' => $filename]);
        return $stmt->rowCount() > 0;
    }

    /**
     * Общее количество фото.
     */
    public function count(): int
    {
        return (int) $this->pdo->query('SELECT COUNT(*) FROM photos')->fetchColumn();
    }
}
