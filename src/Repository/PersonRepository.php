<?php

declare(strict_types=1);

namespace App\Repository;

use App\Database;
use PDO;

class PersonRepository
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = Database::getInstance();
    }

    /**
     * Получить всех персон с пагинацией.
     */
    public function findAll(int $offset = 0, int $limit = 100): array
    {
        $stmt = $this->pdo->prepare('
            SELECT id, legacy_id, last_name, first_name, middle_name,
                   birth_date, birth_place, death_date, gender,
                   main_photo, biography, gedcom_id
            FROM persons
            ORDER BY last_name, first_name
            LIMIT :limit OFFSET :offset
        ');
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Получить персону по legacy_id (старый ID из JSON).
     */
    public function findByLegacyId(string $legacyId): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM persons WHERE legacy_id = :legacy_id');
        $stmt->execute([':legacy_id' => $legacyId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /**
     * Получить персону по новому ID.
     */
    public function findById(int $id): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM persons WHERE id = :id');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /**
     * Вставить или обновить персону (upsert по legacy_id).
     */
    public function upsert(array $person): int
    {
        $legacyId = (string) ($person['id'] ?? '');
        $existing = $this->findByLegacyId($legacyId);

        if ($existing) {
            $stmt = $this->pdo->prepare('
                UPDATE persons SET
                    last_name = :last_name,
                    first_name = :first_name,
                    middle_name = :middle_name,
                    birth_date = :birth_date,
                    birth_place = :birth_place,
                    death_date = :death_date,
                    gender = :gender,
                    main_photo = :main_photo,
                    biography = :biography,
                    gedcom_id = :gedcom_id,
                    updated_at = CURRENT_TIMESTAMP
                WHERE legacy_id = :legacy_id
            ');
            $stmt->execute([
                ':legacy_id' => $legacyId,
                ':last_name' => $person['lastName'] ?? '',
                ':first_name' => $person['firstName'] ?? '',
                ':middle_name' => $person['middleName'] ?? null,
                ':birth_date' => $person['birthDate'] ?? null,
                ':birth_place' => $person['birthPlace'] ?? null,
                ':death_date' => $person['deathDate'] ?? null,
                ':gender' => $person['gender'] ?? 'unknown',
                ':main_photo' => $person['mainPhoto'] ?? null,
                ':biography' => $person['biography'] ?? null,
                ':gedcom_id' => $person['gedcomId'] ?? null,
            ]);
            return (int) $existing['id'];
        }

        $stmt = $this->pdo->prepare('
            INSERT INTO persons (legacy_id, last_name, first_name, middle_name,
                                 birth_date, birth_place, death_date, gender,
                                 main_photo, biography, gedcom_id)
            VALUES (:legacy_id, :last_name, :first_name, :middle_name,
                    :birth_date, :birth_place, :death_date, :gender,
                    :main_photo, :biography, :gedcom_id)
        ');
        $stmt->execute([
            ':legacy_id' => $legacyId,
            ':last_name' => $person['lastName'] ?? '',
            ':first_name' => $person['firstName'] ?? '',
            ':middle_name' => $person['middleName'] ?? null,
            ':birth_date' => $person['birthDate'] ?? null,
            ':birth_place' => $person['birthPlace'] ?? null,
            ':death_date' => $person['deathDate'] ?? null,
            ':gender' => $person['gender'] ?? 'unknown',
            ':main_photo' => $person['mainPhoto'] ?? null,
            ':biography' => $person['biography'] ?? null,
            ':gedcom_id' => $person['gedcomId'] ?? null,
        ]);
        return (int) $this->pdo->lastInsertId();
    }

    /**
     * Удалить персону по legacy_id.
     */
    public function deleteByLegacyId(string $legacyId): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM persons WHERE legacy_id = :legacy_id');
        $stmt->execute([':legacy_id' => $legacyId]);
        return $stmt->rowCount() > 0;
    }

    /**
     * Общее количество персон.
     */
    public function count(): int
    {
        return (int) $this->pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn();
    }
}
