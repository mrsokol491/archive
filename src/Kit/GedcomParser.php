<?php

declare(strict_types=1);

namespace App\Kit;

use App\Database;
use App\Logger;
use PDO;

class GedcomParser
{
    private PDO $pdo;
    private Logger $logger;
    private array $individuals = [];
    private array $families = [];

    public function __construct()
    {
        $this->pdo = Database::getInstance();
        $this->logger = new Logger(dirname(__DIR__, 2) . '/data/logs/app.log');
    }

    public function parseAndImport(string $gedcomPath): array
    {
        if (!file_exists($gedcomPath)) {
            throw new \RuntimeException("GEDCOM файл не найден: {$gedcomPath}");
        }

        $this->logger->info("Начало парсинга GEDCOM: {$gedcomPath}");
        $this->parseFile($gedcomPath);

        $familiesImported = $this->importFamilies();
        $linksImported = $this->importPersonFamilyLinks();

        $stats = [
            'individuals_parsed' => count($this->individuals),
            'families_parsed' => count($this->families),
            'families_imported' => $familiesImported,
            'links_imported' => $linksImported,
        ];

        $this->logger->info('GEDCOM импорт завершён: ' . json_encode($stats, JSON_UNESCAPED_UNICODE));
        return $stats;
    }

    private function parseFile(string $path): void
    {
        $this->individuals = [];
        $this->families = [];
        $currentRecord = null;
        $currentType = null;

        $handle = fopen($path, 'r');
        if ($handle === false) {
            throw new \RuntimeException("Не удалось открыть файл: {$path}");
        }

        while (($line = fgets($handle)) !== false) {
            $line = rtrim($line, "\r\n");
            
            // Формат GEDCOM: УРОВЕНЬ [XREF] ТЕГ [ЗНАЧЕНИЕ]
            if (!preg_match('/^(\d+)\s+(@?\w+@?)\s*(.*)$/', $line, $matches)) {
                continue;
            }

            $level = (int) $matches[1];
            $token1 = $matches[2];
            $token2 = trim($matches[3]);

            if ($level === 0) {
                // Сохраняем предыдущую запись перед началом новой
                if ($currentRecord !== null && $currentType !== null) {
                    if ($currentType === 'INDI') {
                        $this->individuals[$currentRecord['gedcom_id']] = $currentRecord['data'];
                    } elseif ($currentType === 'FAM') {
                        $this->families[$currentRecord['gedcom_id']] = $currentRecord['data'];
                    }
                }

                if ($token1 === 'TRLR') {
                    break; // Конец файла
                }
                
                // Проверяем, является ли token1 XREF-идентификатором (например, @I1@)
                if (str_starts_with($token1, '@') && str_ends_with($token1, '@')) {
                    $currentType = $token2; // INDI или FAM
                    $currentRecord = ['gedcom_id' => $token1, 'data' => []];
                } else {
                    $currentType = $token1; // HEAD, TRLR и т.д.
                    $currentRecord = ['gedcom_id' => null, 'data' => []];
                }
                continue;
            }

            if ($currentRecord === null) {
                continue;
            }

            // token1 здесь выступает как ТЕГ, а token2 как ЗНАЧЕНИЕ
            if ($currentType === 'INDI') {
                $this->parseIndividual($currentRecord, $token1, $token2);
            } elseif ($currentType === 'FAM') {
                $this->parseFamily($currentRecord, $token1, $token2);
            }
        }

        // Сохраняем последнюю запись, если файл не закончился на TRLR корректно
        if ($currentRecord !== null && $currentType !== null) {
            if ($currentType === 'INDI') {
                $this->individuals[$currentRecord['gedcom_id']] = $currentRecord['data'];
            } elseif ($currentType === 'FAM') {
                $this->families[$currentRecord['gedcom_id']] = $currentRecord['data'];
            }
        }

        fclose($handle);
    }

    private function parseIndividual(array &$record, string $tag, string $value): void
    {
        if ($tag === 'NAME') {
            $record['data']['name'] = $value;
        } elseif ($tag === 'SEX') {
            $record['data']['sex'] = $value;
        } elseif ($tag === 'FAMC') {
            $record['data']['families_as_child'][] = $value;
        } elseif ($tag === 'FAMS') {
            $record['data']['families_as_spouse'][] = $value;
        }
    }

    private function parseFamily(array &$record, string $tag, string $value): void
    {
        if ($tag === 'HUSB') {
            $record['data']['husband'] = $value;
        } elseif ($tag === 'WIFE') {
            $record['data']['wife'] = $value;
        } elseif ($tag === 'CHIL') {
            $record['data']['children'][] = $value;
        }
    }

    private function importFamilies(): int
    {
        $stmt = $this->pdo->prepare('
            INSERT OR IGNORE INTO families (gedcom_id, husband_id, wife_id)
            VALUES (:gedcom_id, :husband_id, :wife_id)
        ');

        $imported = 0;
        foreach ($this->families as $gedcomId => $data) {
            $husbandId = $this->getPersonIdByGedcomId($data['husband'] ?? null);
            $wifeId = $this->getPersonIdByGedcomId($data['wife'] ?? null);

            $stmt->execute([
                ':gedcom_id' => $gedcomId,
                ':husband_id' => $husbandId,
                ':wife_id' => $wifeId,
            ]);

            if ($stmt->rowCount() > 0) {
                $imported++;
            }
        }
        return $imported;
    }

    private function importPersonFamilyLinks(): int
    {
        $stmt = $this->pdo->prepare('
            INSERT OR IGNORE INTO person_family (person_id, family_id, role)
            VALUES (:person_id, :family_id, :role)
        ');

        $imported = 0;

        foreach ($this->families as $gedcomId => $data) {
            $familyId = $this->getFamilyIdByGedcomId($gedcomId);
            if ($familyId === null) {
                continue;
            }

            // Муж
            if (isset($data['husband'])) {
                $personId = $this->getPersonIdByGedcomId($data['husband']);
                if ($personId !== null) {
                    $stmt->execute([':person_id' => $personId, ':family_id' => $familyId, ':role' => 'husband']);
                    if ($stmt->rowCount() > 0) $imported++;
                }
            }

            // Жена
            if (isset($data['wife'])) {
                $personId = $this->getPersonIdByGedcomId($data['wife']);
                if ($personId !== null) {
                    $stmt->execute([':person_id' => $personId, ':family_id' => $familyId, ':role' => 'wife']);
                    if ($stmt->rowCount() > 0) $imported++;
                }
            }

            // Дети
            if (isset($data['children'])) {
                foreach ($data['children'] as $childGedcomId) {
                    $personId = $this->getPersonIdByGedcomId($childGedcomId);
                    if ($personId !== null) {
                        $stmt->execute([':person_id' => $personId, ':family_id' => $familyId, ':role' => 'child']);
                        if ($stmt->rowCount() > 0) $imported++;
                    }
                }
            }
        }
        return $imported;
    }

    private function getPersonIdByGedcomId(?string $gedcomId): ?int
    {
        if ($gedcomId === null) return null;
        $stmt = $this->pdo->prepare('SELECT id FROM persons WHERE gedcom_id = :gedcom_id');
        $stmt->execute([':gedcom_id' => $gedcomId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ? (int) $row['id'] : null;
    }

    private function getFamilyIdByGedcomId(string $gedcomId): ?int
    {
        $stmt = $this->pdo->prepare('SELECT id FROM families WHERE gedcom_id = :gedcom_id');
        $stmt->execute([':gedcom_id' => $gedcomId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ? (int) $row['id'] : null;
    }
}
