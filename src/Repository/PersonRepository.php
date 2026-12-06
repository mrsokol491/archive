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

    private function normalizeGender(mixed $value): string
    {
        $v = mb_strtolower(trim((string)$value));
        return match(true){
            in_array($v, ['male','м','мужской','man','boy','муж'], true) => 'male',
            in_array($v, ['female','ж','женский','woman','girl','жен'], true) => 'female',
            default => 'unknown',
        };
    }

    private function selectWithCounts(): string
    {
        return "SELECT p.id, p.legacy_id, p.last_name, p.first_name, p.middle_name, p.birth_date, p.birth_place, p.death_date, p.gender, p.main_photo, p.gedcom_id, p.gedcom_fp,
                (SELECT COUNT(*) FROM person_photo pp WHERE pp.person_id = p.id) AS photo_count,
                (SELECT COUNT(*) FROM person_document pd WHERE pd.person_id = p.id) AS document_count,
                COALESCE(NULLIF(p.main_photo, ''), (SELECT ph.filename FROM person_photo ppj JOIN photos ph ON ph.id = ppj.photo_id WHERE ppj.person_id = p.id ORDER BY ppj.photo_id LIMIT 1)) AS avatar
                FROM persons p";
    }

    public function findPage(int $offset, int $limit, bool $random = false): array
    {
        $order = $random ? 'RANDOM()' : 'p.last_name, p.first_name';
        $stmt = $this->pdo->prepare($this->selectWithCounts() . " ORDER BY {$order} LIMIT :limit OFFSET :offset");
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function search(string $q): array
    {
        $needle = mb_strtolower(trim($q), 'UTF-8');
        if ($needle === '') {
            return [];
        }

        // SQLite LIKE / LOWER / COLLATE NOCASE нечувствительны к регистру ТОЛЬКО для ASCII.
        // Для кириллицы «соколюк» не находит «Соколюк». Поэтому фильтруем в PHP.
        // На объёмах семейного архива это дешевле, чем миграция схемы с search_key.
        $sql = "SELECT p.id, p.legacy_id, p.last_name, p.first_name, p.middle_name, p.birth_date, p.birth_place, p.death_date, p.gender, p.main_photo, p.gedcom_id, p.gedcom_fp, p.biography,
                (SELECT COUNT(*) FROM person_photo pp WHERE pp.person_id = p.id) AS photo_count,
                (SELECT COUNT(*) FROM person_document pd WHERE pd.person_id = p.id) AS document_count,
                COALESCE(NULLIF(p.main_photo, ''), (SELECT ph.filename FROM person_photo ppj JOIN photos ph ON ph.id = ppj.photo_id WHERE ppj.person_id = p.id ORDER BY ppj.photo_id LIMIT 1)) AS avatar
                FROM persons p ORDER BY p.last_name, p.first_name";
        $rows = $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);

        $results = [];
        foreach ($rows as $row) {
            $haystack = mb_strtolower(
                ($row['last_name']  ?? '') . ' ' .
                ($row['first_name'] ?? '') . ' ' .
                ($row['middle_name']?? '') . ' ' .
                ($row['birth_place']?? '') . ' ' .
                ($row['biography']  ?? ''),
                'UTF-8'
            );
            if (mb_strpos($haystack, $needle) !== false) {
                unset($row['biography']);
                $results[] = $row;
                if (count($results) >= 50) {
                    break;
                }
            }
        }
        return $results;
    }

    public function findAll(int $offset = 0, int $limit = 100): array
    {
        return $this->findPage($offset, $limit);
    }

    public function findByLegacyId(string $legacyId): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM persons WHERE legacy_id = :legacy_id OR CAST(id AS TEXT) = :legacy_id LIMIT 1');
        $stmt->execute([':legacy_id' => $legacyId]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM persons WHERE id = :id');
        $stmt->execute([':id' => $id]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public function findByGedcomId(string $gedcomId): ?array
    {
        $gedcomId = trim($gedcomId);
        if ($gedcomId === '') {
            return null;
        }
        $bare = trim($gedcomId, '@');
        $candidates = [$gedcomId];
        if ($bare !== '') {
            $candidates[] = '@' . $bare . '@';
            $candidates[] = $bare;
        }
        $stmt = $this->pdo->prepare('SELECT * FROM persons WHERE gedcom_id = :g LIMIT 1');
        foreach ($candidates as $candidate) {
            $stmt->execute([':g' => $candidate]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if ($row) {
                return $row;
            }
        }
        return null;
    }

    public function findByFp(string $fp): ?array
    {
        $fp = trim($fp);
        if ($fp === '') {
            return null;
        }
        $stmt = $this->pdo->prepare('SELECT * FROM persons WHERE gedcom_fp = :fp LIMIT 1');
        $stmt->execute([':fp' => $fp]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public function upsert(array $person): int
    {
        $legacyId = trim((string)($person['id'] ?? ''));
        $lastName = trim((string)($person['lastName'] ?? '')) ?: 'Неизвестно';
        $firstName = trim((string)($person['firstName'] ?? '')) ?: 'Неизвестно';
        $params = [
            ':last_name' => $lastName,
            ':first_name' => $firstName,
            ':middle_name' => $person['middleName'] ?? null,
            ':birth_date' => $person['birthDate'] ?? null,
            ':birth_place' => $person['birthPlace'] ?? null,
            ':death_date' => $person['deathDate'] ?? null,
            ':gender' => $this->normalizeGender($person['gender'] ?? null),
            ':main_photo' => $person['mainPhoto'] ?? null,
            ':biography' => $person['biography'] ?? null,
            ':gedcom_id' => $person['gedcomId'] ?? null,
        ];
        $existing = $legacyId !== '' ? $this->findByLegacyId($legacyId) : null;
        if ($existing) {
            $stmt = $this->pdo->prepare('UPDATE persons SET last_name=:last_name, first_name=:first_name, middle_name=:middle_name, birth_date=:birth_date, birth_place=:birth_place, death_date=:death_date, gender=:gender, main_photo=:main_photo, biography=:biography, gedcom_id=:gedcom_id, updated_at=CURRENT_TIMESTAMP WHERE legacy_id=:legacy_id OR CAST(id AS TEXT) = :legacy_id');
            $stmt->execute($params + [':legacy_id' => $legacyId]);
            return (int)$existing['id'];
        }
        $stmt = $this->pdo->prepare('INSERT INTO persons (legacy_id, last_name, first_name, middle_name, birth_date, birth_place, death_date, gender, main_photo, biography, gedcom_id) VALUES (:legacy_id, :last_name, :first_name, :middle_name, :birth_date, :birth_place, :death_date, :gender, :main_photo, :biography, :gedcom_id)');
        $stmt->execute($params + [':legacy_id' => $legacyId]);
        return (int)$this->pdo->lastInsertId();
    }

    public function deleteByLegacyId(string $legacyId): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM persons WHERE legacy_id = :legacy_id OR CAST(id AS TEXT) = :legacy_id');
        $stmt->execute([':legacy_id' => $legacyId]);
        return $stmt->rowCount() > 0;
    }

    public function count(): int
    {
        return (int)$this->pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn();
    }
}
