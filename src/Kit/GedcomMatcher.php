<?php

declare(strict_types=1);

namespace App\Kit;

use PDO;

/**
 * Автоподбор пар: несвязанные персоны БД и INDI из GEDCOM.
 * Скоринг по фамилии/имени/отчеству/датам; решение принимает человек в админке.
 */
final class GedcomMatcher
{
    public static function suggest(string $gedPath, PDO $pdo, int $threshold = 70, int $limit = 200): array
    {
        $directory = GedcomDirectory::listFromFile($gedPath);
        if ($directory === []) {
            return [];
        }

        $stmt = $pdo->query("SELECT legacy_id, last_name, first_name, middle_name, gender, birth_date, death_date FROM persons WHERE gedcom_fp IS NULL OR gedcom_fp = ''");
        $persons = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $usedXrefs = [];
        $out = [];

        foreach ($persons as $p) {
            $best = null;
            foreach ($directory as $g) {
                if (isset($usedXrefs[$g['id']])) {
                    continue;
                }
                if (!self::sexCompatible((string)($p['gender'] ?? ''), (string)($g['sex'] ?? ''))) {
                    continue;
                }
                [$score, $reasons] = self::score($p, $g);
                if ($score < $threshold) {
                    continue;
                }
                if ($best === null || $score > $best['score']) {
                    $best = ['score' => $score, 'reasons' => $reasons, 'g' => $g];
                }
            }
            if ($best !== null) {
                $usedXrefs[$best['g']['id']] = true;
                $out[] = [
                    'legacy_id' => (string)$p['legacy_id'],
                    'db_name' => trim($p['last_name'] . ' ' . $p['first_name'] . ' ' . $p['middle_name']),
                    'xref' => (string)$best['g']['id'],
                    'ged_name' => (string)$best['g']['name'],
                    'score' => $best['score'],
                    'reasons' => $best['reasons'],
                ];
            }
            if (count($out) >= $limit) {
                break;
            }
        }

        usort($out, static fn(array $a, array $b): int => $b['score'] <=> $a['score']);
        return $out;
    }

    private static function sexCompatible(string $db, string $ged): bool
    {
        $d = in_array($db, ['male', 'female'], true) ? $db : '';
        $g = $ged === 'M' ? 'male' : ($ged === 'F' ? 'female' : '');
        return $d === '' || $g === '' || $d === $g;
    }

    /** @return string[] */
    private static function tokens(string $value): array
    {
        $value = mb_strtolower((string)preg_replace('/[()]/u', ' ', $value));
        $parts = preg_split('/\s+/u', trim($value));
        return array_values(array_filter($parts === false ? [] : $parts, static fn(string $t): bool => $t !== ''));
    }

    /** @return array{0:int,1:string[]} */
    private static function score(array $p, array $g): array
    {
        $score = 0;
        $reasons = [];

        $dbSur = self::tokens((string)($p['last_name'] ?? ''));
        $gedSur = self::tokens((string)($g['surname'] ?? ''));
        if ($dbSur !== [] && $gedSur !== [] && array_intersect($dbSur, $gedSur) !== []) {
            $score += 40;
            $reasons[] = 'фамилия';
        }

        $dbGiven = self::tokens(trim($p['first_name'] . ' ' . $p['middle_name']));
        $gedGiven = self::tokens((string)($g['given'] ?? ''));
        if ($dbGiven !== [] && $gedGiven !== []) {
            if ($dbGiven[0] === $gedGiven[0]) {
                $score += 30;
                $reasons[] = 'имя';
            }
            if (isset($dbGiven[1], $gedGiven[1]) && $dbGiven[1] === $gedGiven[1]) {
                $score += 15;
                $reasons[] = 'отчество';
            }
        }

        $dbBirth = self::normDate((string)($p['birth_date'] ?? ''));
        if ($dbBirth !== '' && $g['birth'] !== '') {
            if ($dbBirth === $g['birth']) {
                $score += 25;
                $reasons[] = 'дата рождения';
            } elseif (substr($dbBirth, -4) === substr($g['birth'], -4)) {
                $score += 10;
                $reasons[] = 'год рождения';
            }
        }

        $dbDeath = self::normDate((string)($p['death_date'] ?? ''));
        if ($dbDeath !== '' && $g['death'] !== '') {
            if ($dbDeath === $g['death']) {
                $score += 15;
                $reasons[] = 'дата смерти';
            } elseif (substr($dbDeath, -4) === substr($g['death'], -4)) {
                $score += 5;
                $reasons[] = 'год смерти';
            }
        }

        return [$score, $reasons];
    }

    private static function normDate(string $d): string
    {
        $d = trim($d);
        if (preg_match('/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/', $d, $m) === 1) {
            return sprintf('%02d.%02d.%s', (int)$m[1], (int)$m[2], $m[3]);
        }
        return $d;
    }
}
