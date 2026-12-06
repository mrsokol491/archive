<?php

declare(strict_types=1);

namespace App\Kit;

/**
 * Read-only каталог персон (INDI) и семей (FAM) из GEDCOM-файла.
 * Ничего не пишет в БД; используется для связывания, валидации XREF и
 * контекстного матчинга.
 *
 * Результат парсинга кэшируется в памяти процесса.
 */
class GedcomDirectory
{
    private const MONTHS = [
        'JAN' => 1, 'FEB' => 2, 'MAR' => 3, 'APR' => 4,
        'MAY' => 5, 'JUN' => 6, 'JUL' => 7, 'AUG' => 8,
        'SEP' => 9, 'OCT' => 10, 'NOV' => 11, 'DEC' => 12,
    ];

    /** @var array<string, array{individuals: array<int, array<string, mixed>>, families: array<string, array<string, mixed>>}> */
    private static array $cache = [];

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
     * @return array<int, array{id:string,name:string,surname:string,given:string,birth:string,birth_place:string,death:string,death_place:string,sex:string,fp:string,fams:string[],famc:string[],photo_urls:string[]}>
     */
    public static function listFromFile(string $path): array
    {
        $data = self::parse($path);
        $people = $data['individuals'];
        usort($people, static fn(array $a, array $b): int => strcmp($a['name'], $b['name']));
        return $people;
    }

    /**
     * @return array<string, array{id:string,husb:?string,wife:?string,children:string[]}>
     */
    public static function listFamiliesFromFile(string $path): array
    {
        return self::parse($path)['families'];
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

    /**
     * @return array{individuals: array<int, array<string, mixed>>, families: array<string, array<string, mixed>>}
     */
    private static function parse(string $path): array
    {
        if (isset(self::$cache[$path])) {
            return self::$cache[$path];
        }
        if (!is_file($path) || !is_readable($path)) {
            return self::$cache[$path] = ['individuals' => [], 'families' => []];
        }

        $handle = fopen($path, 'r');
        if ($handle === false) {
            return self::$cache[$path] = ['individuals' => [], 'families' => []];
        }

        $people = [];
        $families = [];
        $current = null;
        $currentFam = null;

        // Контекст для level-2 тегов (DATE/PLAC внутри BIRT/DEAT)
        $expectBirth = false;
        $expectDeath = false;
        // Буфер текущего OBJE (FORM/FILE)
        $inObje = false;
        $objeBuf = null;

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
                // flush INDI
                if ($current !== null) {
                    self::flushObje($current, $inObje, $objeBuf);
                    $current['fp'] = self::fingerprint($current);
                    $people[] = $current;
                    $current = null;
                }
                // flush FAM
                if ($currentFam !== null) {
                    $families[$currentFam['id']] = $currentFam;
                    $currentFam = null;
                }
                $expectBirth = false;
                $expectDeath = false;
                $inObje = false;
                $objeBuf = null;

                if ($xref !== '' && $tag === 'INDI') {
                    $current = [
                        'id' => $xref,
                        'name' => '',
                        'surname' => '',
                        'given' => '',
                        'birth' => '',
                        'birth_place' => '',
                        'death' => '',
                        'death_place' => '',
                        'sex' => '',
                        'fams' => [],
                        'famc' => [],
                        'photo_urls' => [],
                    ];
                } elseif ($xref !== '' && $tag === 'FAM') {
                    $currentFam = [
                        'id' => $xref,
                        'husb' => null,
                        'wife' => null,
                        'children' => [],
                    ];
                }
                continue;
            }

            if ($current !== null) {
                if ($level === 1) {
                    // Каждый новый level-1 тег закрывает предыдущий контекст (BIRT/DEAT/OBJE)
                    self::flushObje($current, $inObje, $objeBuf);
                    $inObje = false;
                    $objeBuf = null;
                    $expectBirth = false;
                    $expectDeath = false;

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
                    } elseif ($tag === 'DEAT') {
                        $expectDeath = true;
                    } elseif ($tag === 'FAMS' && $value !== '') {
                        $current['fams'][] = $value;
                    } elseif ($tag === 'FAMC' && $value !== '') {
                        $current['famc'][] = $value;
                    } elseif ($tag === 'OBJE') {
                        // Вложенный (inline) OBJE. По ссылке (@M123@) пропускаем —
                        // внешние MULIMEDIA-блоки не поддерживаются в этом каталоге.
                        if ($value === '') {
                            $inObje = true;
                            $objeBuf = ['form' => '', 'file' => ''];
                        }
                    }
                } elseif ($level === 2) {
                    if ($inObje) {
                        if ($tag === 'FILE' && $value !== '') {
                            $objeBuf['file'] = $value;
                        } elseif ($tag === 'FORM' && $value !== '') {
                            $objeBuf['form'] = $value;
                        }
                    } else {
                        if ($tag === 'DATE') {
                            $norm = self::normalizeDate($value);
                            if ($expectBirth) {
                                $current['birth'] = $norm;
                            } elseif ($expectDeath) {
                                $current['death'] = $norm;
                            }
                        } elseif ($tag === 'PLAC' && $value !== '') {
                            if ($expectBirth) {
                                $current['birth_place'] = $value;
                            } elseif ($expectDeath) {
                                $current['death_place'] = $value;
                            }
                        }
                    }
                }
            } elseif ($currentFam !== null) {
                if ($tag === 'HUSB' && $value !== '') {
                    $currentFam['husb'] = $value;
                } elseif ($tag === 'WIFE' && $value !== '') {
                    $currentFam['wife'] = $value;
                } elseif ($tag === 'CHIL' && $value !== '') {
                    $currentFam['children'][] = $value;
                }
            }
        }

        if ($current !== null) {
            self::flushObje($current, $inObje, $objeBuf);
            $current['fp'] = self::fingerprint($current);
            $people[] = $current;
        }
        if ($currentFam !== null) {
            $families[$currentFam['id']] = $currentFam;
        }
        fclose($handle);

        return self::$cache[$path] = ['individuals' => $people, 'families' => $families];
    }

    private static function flushObje(array &$current, bool $inObje, ?array $objeBuf): void
    {
        if ($inObje && $objeBuf !== null && $objeBuf['file'] !== '') {
            $current['photo_urls'][] = $objeBuf['file'];
        }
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
