<?php

declare(strict_types=1);

namespace App\Kit;

use PDO;

/**
 * Автоподбор пар: несвязанные персоны БД ↔ INDI из GEDCOM.
 *
 * Алгоритм:
 *  1. Парсинг GEDCOM (INDI + FAM) с кэшем — один проход на запрос.
 *  2. Из БД: несвязанные персоны + карта gedcom_id → legacy_id (для контекста).
 *  3. Блокинг-индекс по 2-буквенному корню фамилии → O(N×K), K ≪ M.
 *  4. Скоринг 0–100+:
 *       фамилия точно / Левенштейн ≤2    = 40 / 25
 *       имя точно / Левенштейн ≤1        = 30 / 18
 *       отчество точно / Левенштейн ≤1   = 10 / 5
 *       дата рождения точно / ±2 года    = 20 / 10
 *       дата смерти  точно / ±2 года     = 10 / 5
 *       связанный кровный родственник    = 20   (контекст)
 *  5. Уверенность:
 *       high   = score ≥ 90 + точная фамилия + точное имя + пол совпал
 *       medium = score ≥ 65 + пол совпал
 *       low    = score ≥ 50 (порог включается в выдачу)
 *
 * Решение о связи принимает человек. Один INDI нельзя предложить дважды.
 */
final class GedcomMatcher
{
    public const CONF_HIGH   = 'high';
    public const CONF_MEDIUM = 'medium';
    public const CONF_LOW    = 'low';

    private const MIN_SCORE    = 50;
    private const MEDIUM_SCORE = 65;
    private const HIGH_SCORE   = 90;

    public static function suggest(string $gedPath, PDO $pdo, int $threshold = 50, int $limit = 500): array
    {
        if ($threshold < 0) {
            $threshold = 0;
        }

        $individuals = GedcomDirectory::listFromFile($gedPath);
        if ($individuals === []) {
            return [];
        }
        $families = GedcomDirectory::listFamiliesFromFile($gedPath);

        $byXref = [];
        foreach ($individuals as $indi) {
            $byXref[$indi['id']] = $indi;
        }

        $linkedXrefs = [];
        foreach ($pdo->query("SELECT gedcom_id, legacy_id FROM persons WHERE gedcom_id IS NOT NULL AND gedcom_id <> ''") as $row) {
            $linkedXrefs[(string)$row['gedcom_id']] = (string)$row['legacy_id'];
        }

        $stmt = $pdo->query(
            "SELECT legacy_id, last_name, first_name, middle_name, gender, birth_date, death_date
               FROM persons
              WHERE gedcom_fp IS NULL OR gedcom_fp = ''"
        );
        $dbUnlinked = $stmt->fetchAll(PDO::FETCH_ASSOC);
        if ($dbUnlinked === []) {
            return [];
        }

        $blockIndex = [];
        $wideIndex = [];
        foreach ($individuals as $indi) {
            // Исключаем GEDCOM-персон, которые уже связаны с кем-то в БД.
            // Иначе мы предлагаем пользователю заведомо конфликтную пару
            // (link_person.php вернёт 409 Conflict).
            if (isset($linkedXrefs[$indi['id']])) {
                continue;
            }
            $key = self::blockKey((string)($indi['surname'] ?? ''));
            $blockIndex[$key][] = $indi;
            $wkey = mb_substr($key, 0, 1);
            $wideIndex[$wkey][] = $indi;
        }

        $usedXrefs = [];
        $out = [];

        foreach ($dbUnlinked as $db) {
            $legacyId = (string)($db['legacy_id'] ?? '');
            if ($legacyId === '') {
                continue;
            }

            $key = self::blockKey((string)($db['last_name'] ?? ''));
            $candidates = $blockIndex[$key] ?? [];
            if ($candidates === []) {
                $candidates = $wideIndex[mb_substr($key, 0, 1)] ?? [];
            }

            $best = null;
            foreach ($candidates as $indi) {
                if (isset($usedXrefs[$indi['id']])) {
                    continue;
                }
                if (!self::sexCompatible((string)($db['gender'] ?? ''), (string)($indi['sex'] ?? ''))) {
                    continue;
                }

                $related = self::contextXrefs($indi, $families);
                [$score, $reasons, $confidence] = self::score($db, $indi, $related, $linkedXrefs);
                if ($score < $threshold) {
                    continue;
                }

                if ($best === null || $score > $best['score']) {
                    $best = [
                        'score'      => $score,
                        'reasons'    => $reasons,
                        'confidence' => $confidence,
                        'ged'        => $indi,
                    ];
                }
            }

            if ($best === null) {
                continue;
            }

            $usedXrefs[$best['ged']['id']] = true;
            $out[] = [
                'legacy_id'  => $legacyId,
                'db_name'    => trim($db['last_name'] . ' ' . $db['first_name'] . ' ' . ($db['middle_name'] ?? '')),
                'db_birth'   => (string)($db['birth_date'] ?? ''),
                'db_death'   => (string)($db['death_date'] ?? ''),
                'db_gender'  => (string)($db['gender'] ?? ''),
                'xref'       => $best['ged']['id'],
                'ged_name'   => $best['ged']['name'],
                'ged_birth'  => $best['ged']['birth'],
                'ged_death'  => $best['ged']['death'],
                'ged_sex'    => $best['ged']['sex'],
                'score'      => $best['score'],
                'confidence' => $best['confidence'],
                'reasons'    => $best['reasons'],
            ];

            if (count($out) >= $limit) {
                break;
            }
        }

        $order = [self::CONF_HIGH => 0, self::CONF_MEDIUM => 1, self::CONF_LOW => 2];
        usort($out, static function (array $a, array $b) use ($order): int {
            $ca = $order[$a['confidence']] ?? 9;
            $cb = $order[$b['confidence']] ?? 9;
            if ($ca !== $cb) {
                return $ca <=> $cb;
            }
            return $b['score'] <=> $a['score'];
        });

        return $out;
    }

    /**
     * XREF кровных родственников INDI (отец, мать, дети, супруги) — из FAM.
     * @return string[]
     */
    private static function contextXrefs(array $indi, array $families): array
    {
        $out = [];
        foreach (($indi['famc'] ?? []) as $famId) {
            $fam = $families[$famId] ?? null;
            if ($fam === null) {
                continue;
            }
            if (!empty($fam['husb'])) {
                $out[] = $fam['husb'];
            }
            if (!empty($fam['wife'])) {
                $out[] = $fam['wife'];
            }
        }
        foreach (($indi['fams'] ?? []) as $famId) {
            $fam = $families[$famId] ?? null;
            if ($fam === null) {
                continue;
            }
            if (!empty($fam['husb']) && $fam['husb'] !== $indi['id']) {
                $out[] = $fam['husb'];
            }
            if (!empty($fam['wife']) && $fam['wife'] !== $indi['id']) {
                $out[] = $fam['wife'];
            }
            foreach ($fam['children'] as $ch) {
                if ($ch !== $indi['id']) {
                    $out[] = $ch;
                }
            }
        }
        return $out;
    }

    /**
     * @return array{0:int, 1:string[], 2:string}
     */
    private static function score(array $db, array $ged, array $relatedXrefs, array $linkedXrefs): array
    {
        $score = 0;
        $reasons = [];

        $dbSur = self::normSurname((string)($db['last_name'] ?? ''));
        $gedSur = self::normSurname((string)($ged['surname'] ?? ''));
        $exactSurname = false;
        if ($dbSur !== '' && $dbSur === $gedSur) {
            $score += 40;
            $reasons[] = 'фамилия';
            $exactSurname = true;
        } elseif ($dbSur !== '' && $gedSur !== '' && self::levenshteinUtf8($dbSur, $gedSur) <= 2) {
            $score += 25;
            $reasons[] = 'фамилия (похожа)';
        }

        $dbFirst = mb_strtolower(trim((string)($db['first_name'] ?? '')));
        $gedGiven = preg_split('/\s+/u', mb_strtolower(trim((string)($ged['given'] ?? ''))));
        $gedFirst = ($gedGiven !== false && isset($gedGiven[0])) ? $gedGiven[0] : '';
        $exactFirst = false;
        if ($dbFirst !== '' && $dbFirst === $gedFirst) {
            $score += 30;
            $reasons[] = 'имя';
            $exactFirst = true;
        } elseif ($dbFirst !== '' && $gedFirst !== '' && self::levenshteinUtf8($dbFirst, $gedFirst) <= 1) {
            $score += 18;
            $reasons[] = 'имя (похоже)';
        }

        $dbMiddle = mb_strtolower(trim((string)($db['middle_name'] ?? '')));
        if ($dbMiddle !== '' && $gedGiven !== false && isset($gedGiven[1])) {
            $gedMiddle = $gedGiven[1];
            if ($dbMiddle === $gedMiddle) {
                $score += 10;
                $reasons[] = 'отчество';
            } elseif (self::levenshteinUtf8($dbMiddle, $gedMiddle) <= 1) {
                $score += 5;
                $reasons[] = 'отчество (похоже)';
            }
        }

        $dbBirth = self::normDate((string)($db['birth_date'] ?? ''));
        $gedBirth = (string)($ged['birth'] ?? '');
        if ($dbBirth !== '' && $gedBirth !== '') {
            if ($dbBirth === $gedBirth) {
                $score += 20;
                $reasons[] = 'дата рождения';
            } elseif (self::yearsClose($dbBirth, $gedBirth, 2)) {
                $score += 10;
                $reasons[] = 'год рождения ±2';
            }
        }
        $dbDeath = self::normDate((string)($db['death_date'] ?? ''));
        $gedDeath = (string)($ged['death'] ?? '');
        if ($dbDeath !== '' && $gedDeath !== '') {
            if ($dbDeath === $gedDeath) {
                $score += 10;
                $reasons[] = 'дата смерти';
            } elseif (self::yearsClose($dbDeath, $gedDeath, 2)) {
                $score += 5;
                $reasons[] = 'год смерти ±2';
            }
        }

        foreach ($relatedXrefs as $rel) {
            if (isset($linkedXrefs[$rel])) {
                $score += 20;
                $reasons[] = 'родственник уже связан';
                break;
            }
        }

        $sexOk = self::sexCompatible((string)($db['gender'] ?? ''), (string)($ged['sex'] ?? ''));
        $confidence = self::CONF_LOW;
        if ($score >= self::HIGH_SCORE && $exactSurname && $exactFirst && $sexOk) {
            $confidence = self::CONF_HIGH;
        } elseif ($score >= self::MEDIUM_SCORE && $sexOk) {
            $confidence = self::CONF_MEDIUM;
        }

        return [$score, $reasons, $confidence];
    }

    private static function blockKey(string $surname): string
    {
        $norm = self::normSurname($surname);
        if ($norm === '') {
            return '??';
        }
        return mb_substr($norm, 0, 2);
    }

    private static function normSurname(string $s): string
    {
        $s = mb_strtolower(trim($s));
        $s = str_replace('ё', 'е', $s);
        $s = preg_replace('/[^а-яa-z]+/u', '', $s) ?? '';
        $s = preg_replace('/(ov|ev|in|sky|skaya|aya|iy|yy|oy)$/', '', $s) ?? $s;
        $s = preg_replace('/(ов|ев|ин|ын|ский|ская|цкий|цкая|ой|ая|ий|ый|ых|их)$/u', '', $s) ?? '';
        return $s;
    }

    private static function sexCompatible(string $db, string $ged): bool
    {
        $d = in_array($db, ['male', 'female'], true) ? $db : '';
        $g = $ged === 'M' ? 'male' : ($ged === 'F' ? 'female' : '');
        return $d === '' || $g === '' || $d === $g;
    }

    private static function levenshteinUtf8(string $a, string $b): int
    {
        if ($a === $b) {
            return 0;
        }
        if ($a === '') {
            return mb_strlen($b);
        }
        if ($b === '') {
            return mb_strlen($a);
        }
        $la = mb_strlen($a);
        $lb = mb_strlen($b);
        $prev = range(0, $lb);
        for ($i = 1; $i <= $la; $i++) {
            $cur = [$i];
            $ai = mb_substr($a, $i - 1, 1);
            for ($j = 1; $j <= $lb; $j++) {
                $bj = mb_substr($b, $j - 1, 1);
                $cost = ($ai === $bj) ? 0 : 1;
                $cur[$j] = min($prev[$j] + 1, $cur[$j - 1] + 1, $prev[$j - 1] + $cost);
            }
            $prev = $cur;
        }
        return $prev[$lb];
    }

    private static function normDate(string $d): string
    {
        $d = trim($d);
        if (preg_match('/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/', $d, $m) === 1) {
            return sprintf('%02d.%02d.%s', (int)$m[1], (int)$m[2], $m[3]);
        }
        return $d;
    }

    private static function yearsClose(string $a, string $b, int $delta): bool
    {
        if (strlen($a) < 4 || strlen($b) < 4) {
            return false;
        }
        $ya = (int)substr($a, -4);
        $yb = (int)substr($b, -4);
        if ($ya === 0 || $yb === 0) {
            return false;
        }
        return abs($ya - $yb) <= $delta;
    }

    /**
     * Ищет персон, которых нет в БД, но чьи родственники уже связаны.
     * Возвращает массив кандидатов на создание.
     */
    public static function suggestMissing(string $gedPath, PDO $pdo): array
    {
        $individuals = GedcomDirectory::listFromFile($gedPath);
        if ($individuals === []) return [];
        $families = GedcomDirectory::listFamiliesFromFile($gedPath);

        $linkedXrefs = [];
        $stmt = $pdo->query("SELECT gedcom_id, legacy_id FROM persons WHERE gedcom_id IS NOT NULL AND gedcom_id <> ''");
        foreach ($stmt as $row) {
            $linkedXrefs[(string)$row['gedcom_id']] = (string)$row['legacy_id'];
        }

        $missing = [];
        foreach ($individuals as $indi) {
            if (isset($linkedXrefs[$indi['id']])) continue; // Уже есть в БД

            $related = self::contextXrefs($indi, $families);
            $linkedRelatives = [];
            foreach ($related as $rel) {
                if (isset($linkedXrefs[$rel])) {
                    $linkedRelatives[] = $rel;
                }
            }

            if (empty($linkedRelatives)) continue; // Нет связанных родственников

            // Фильтр "важности": должно быть имя и фамилия
            if (empty($indi['surname']) && empty($indi['given'])) continue;

            $missing[] = [
                'xref' => $indi['id'],
                'name' => $indi['name'],
                'birth' => $indi['birth'],
                'death' => $indi['death'],
                'sex' => $indi['sex'],
                'linked_relatives' => $linkedRelatives,
                'relatives_count' => count($linkedRelatives),
            ];
        }

        usort($missing, static fn($a, $b) => $b['relatives_count'] <=> $a['relatives_count']);
        return $missing;
    }
}
