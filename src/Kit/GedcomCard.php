<?php

declare(strict_types=1);

namespace App\Kit;

/**
 * Карточка персоны из GEDCOM-источника (только чтение).
 * Используется как fallback, когда персоны нет в таблице persons.
 */
class GedcomCard
{
    private const MONTHS = [
        'JAN' => 1, 'FEB' => 2, 'MAR' => 3, 'APR' => 4,
        'MAY' => 5, 'JUN' => 6, 'JUL' => 7, 'AUG' => 8,
        'SEP' => 9, 'OCT' => 10, 'NOV' => 11, 'DEC' => 12,
    ];

    public static function fromFile(string $path, string $xref): ?array
    {
        $bare = trim($xref, '@');
        if ($bare === '' || !is_file($path)) {
            return null;
        }
        $target = '@' . $bare . '@';

        $handle = fopen($path, 'r');
        if ($handle === false) {
            return null;
        }

        $in = false;
        $name = '';
        $givn = '';
        $surn = '';
        $sex = '';
        $birth = '';
        $death = '';
        $place = '';
        $deathPlace = '';
        $photoUrls = [];
        $expect = '';
        $inObje = false;
        $objeFile = '';

        while (($line = fgets($handle)) !== false) {
            $line = rtrim($line, "\r\n");
            if (!preg_match('/^(\d+)\s+(.*)$/', $line, $m)) {
                continue;
            }
            $level = (int) $m[1];
            $rest = $m[2];

            if ($level === 0) {
                if ($in) {
                    break; // запись целевой персоны закончилась
                }
                if (str_starts_with($rest, $target . ' ')) {
                    $in = true;
                }
                continue;
            }
            if (!$in) {
                continue;
            }

            $sp = strpos($rest, ' ');
            $tag = $sp === false ? $rest : substr($rest, 0, $sp);
            $val = $sp === false ? '' : trim(substr($rest, $sp + 1));

            if ($level === 1) {
                // закрываем предыдущий OBJE (если был)
                if ($inObje && $objeFile !== '') {
                    $photoUrls[] = $objeFile;
                }
                $inObje = false;
                $objeFile = '';
                $expect = '';
                switch ($tag) {
                    case 'NAME':  $name = $val; break;
                    case 'GIVN':  $givn = $val; break;
                    case 'SURN':  $surn = $val; break;
                    case 'SEX':   $sex  = $val; break;
                    case 'BIRT':  $expect = 'birth'; break;
                    case 'DEAT':  $expect = 'death'; break;
                    case 'OBJE':
                        if ($val === '') { $inObje = true; }
                        break;
                }
            } elseif ($level === 2) {
                if ($inObje) {
                    if ($tag === 'FILE' && $val !== '') { $objeFile = $val; }
                } elseif ($expect !== '') {
                    if ($tag === 'DATE') {
                        if ($expect === 'birth') {
                            $birth = self::normalizeDate($val);
                        } else {
                            $death = self::normalizeDate($val);
                        }
                    } elseif ($tag === 'PLAC' && $val !== '') {
                        if ($expect === 'birth') {
                            $place = $val;
                        } else {
                            $deathPlace = $val;
                        }
                    }
                }
            }
        }
        if ($inObje && $objeFile !== '') { $photoUrls[] = $objeFile; }
        fclose($handle);

        if (!$in) {
            return null;
        }

        if ($surn === '' && preg_match('/\/([^\/]*)\//', $name, $mm)) {
            $surn = trim($mm[1]);
        }
        if ($givn === '') {
            $givn = trim((string) preg_replace('/\/[^\/]*\//', '', $name));
        }

        return [
            'id' => $bare,
            'legacy_id' => null,
            'gedcom_id' => $target,
            'last_name' => $surn,
            'first_name' => $givn,
            'middle_name' => '',
            'birth_date' => $birth,
            'birth_place' => $place,
            'death_date' => $death,
            'death_place' => $deathPlace,
            'photo_urls' => $photoUrls,
            'gender' => match (strtoupper($sex)) {
                'M' => 'male',
                'F' => 'female',
                default => 'unknown',
            },
            'main_photo' => '',
            'biography' => '',
            'source' => 'gedcom',
        ];
    }

    private static function normalizeDate(string $raw): string
    {
        $raw = trim($raw);
        if ($raw === '') {
            return '';
        }
        $day = 0;
        $month = 0;
        $year = 0;
        foreach ((preg_split('/\s+/', $raw) ?: []) as $token) {
            $upper = strtoupper($token);
            if (isset(self::MONTHS[$upper])) {
                $month = self::MONTHS[$upper];
            } elseif (ctype_digit($token)) {
                $n = (int) $token;
                if ($n > 31 || strlen($token) >= 4) {
                    $year = $n;
                } elseif ($day === 0) {
                    $day = $n;
                } else {
                    $month = $n;
                }
            }
        }
        if ($year > 0 && $month > 0 && $day > 0) {
            return sprintf('%02d.%02d.%04d', $day, $month, $year);
        }
        if ($year > 0 && $month > 0) {
            return sprintf('%02d.%04d', $month, $year);
        }
        if ($year > 0) {
            return (string) $year;
        }
        return $raw;
    }
}
