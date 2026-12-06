<?php

declare(strict_types=1);

namespace App\Kit;

/**
 * Read-only каталог персон (INDI) из GEDCOM-файла.
 * Ничего не пишет в БД; используется для списка связывания и валидации XREF.
 */
class GedcomDirectory
{
    private const MONTHS = [
        'JAN' => 1, 'FEB' => 2, 'MAR' => 3, 'APR' => 4,
        'MAY' => 5, 'JUN' => 6, 'JUL' => 7, 'AUG' => 8,
        'SEP' => 9, 'OCT' => 10, 'NOV' => 11, 'DEC' => 12,
    ];

    /**
     * Стабильный отпечаток персоны: не зависит от XREF/нумерации в файле.
     */
    public static function fingerprint(array $p): string
    {
        $parts = [
            mb_strtolower(trim((string)($p['surname'] ?? ''))),
            mb_strtolower(trim((string)($p['given'] ?? ''))),
            strtoupper(trim((string)($p['sex'] ?? ''))),
            trim((string)($p['birth'] ?? '')),
            trim((string)($p['death'] ?? '')),
        ];
        return sha1(implode('|', $parts));
    }

    /**
     * @return array<int, array{id:string,name:string,surname:string,given:string,birth:string,death:string,sex:string,fp:string}>
     */
    public static function listFromFile(string $path): array
    {
        if (!is_file($path) || !is_readable($path)) {
            return [];
        }
        $handle = fopen($path, 'r');
        if ($handle === false) {
            return [];
        }

        $people = [];
        $current = null;
        $expectBirth = false;
        $expectDeath = false;

        while (($line = fgets($handle)) !== false) {
            $line = trim($line);
            if ($line === '') {
                continue;
            }
            if (!preg_match('/^(\d+)\s+(@[^@]+@)?\s*(\S+)(?:\s+(.*))?$/', $line, $m)) {
                continue;
            }
            $level = (int)$m[1];
            $xref = $m[2] ?? '';
            $tag = $m[3];
            $value = isset($m[4]) ? trim($m[4]) : '';

            if ($level === 0) {
                if ($current !== null) {
                    $current['fp'] = self::fingerprint($current);
                    $people[] = $current;
                    $current = null;
                }
                $expectBirth = false;
                $expectDeath = false;
                if ($xref !== '' && $tag === 'INDI') {
                    $current = [
                        'id' => $xref,
                        'name' => '',
                        'surname' => '',
                        'given' => '',
                        'birth' => '',
                        'death' => '',
                        'sex' => '',
                    ];
                }
                continue;
            }

            if ($current === null) {
                continue;
            }

            if ($tag === 'NAME') {
                $clean = trim(str_replace('/', '', $value));
                $current['name'] = $clean;
                if (preg_match('/^([^\/]*)\/([^\/]*)\/?/', $value, $nm)) {
                    $current['given'] = trim($nm[1]);
                    $current['surname'] = trim($nm[2]);
                }
            } elseif ($tag === 'GIVN') {
                $current['given'] = $value;
            } elseif ($tag === 'SURN') {
                $current['surname'] = $value;
            } elseif ($tag === 'SEX') {
                $current['sex'] = $value;
            } elseif ($tag === 'BIRT') {
                $expectBirth = true;
                $expectDeath = false;
            } elseif ($tag === 'DEAT') {
                $expectDeath = true;
                $expectBirth = false;
            } elseif ($tag === 'DATE') {
                $norm = self::normalizeDate($value);
                if ($expectBirth) {
                    $current['birth'] = $norm;
                    $expectBirth = false;
                } elseif ($expectDeath) {
                    $current['death'] = $norm;
                    $expectDeath = false;
                }
            }
        }
        if ($current !== null) {
            $current['fp'] = self::fingerprint($current);
            $people[] = $current;
        }
        fclose($handle);

        usort($people, static fn(array $a, array $b): int => strcmp($a['name'], $b['name']));
        return $people;
    }

    public static function findByXref(string $path, string $xref): ?array
    {
        $bare = trim($xref, '@');
        if ($bare === '') {
            return null;
        }
        $target = '@' . $bare . '@';
        foreach (self::listFromFile($path) as $p) {
            if ($p['id'] === $target) {
                return $p;
            }
        }
        return null;
    }

    public static function exists(string $path, string $xref): bool
    {
        return self::findByXref($path, $xref) !== null;
    }

    private static function normalizeDate(string $raw): string
    {
        $raw = trim(preg_replace('/@#D[^@]*@/', '', $raw) ?? $raw);
        if ($raw === '') {
            return '';
        }
        $parts = preg_split('/\s+/', $raw);
        if ($parts === false) {
            return $raw;
        }
        $day = '';
        $month = '';
        $year = '';
        foreach ($parts as $part) {
            $up = strtoupper($part);
            if (isset(self::MONTHS[$up])) {
                $month = str_pad((string)self::MONTHS[$up], 2, '0', STR_PAD_LEFT);
            } elseif (preg_match('/^\d{4}$/', $part)) {
                $year = $part;
            } elseif (preg_match('/^\d{1,2}$/', $part)) {
                $day = str_pad($part, 2, '0', STR_PAD_LEFT);
            }
        }
        if ($year === '') {
            return $raw;
        }
        if ($month === '') {
            return $year;
        }
        if ($day === '') {
            return $month . '.' . $year;
        }
        return $day . '.' . $month . '.' . $year;
    }
}
