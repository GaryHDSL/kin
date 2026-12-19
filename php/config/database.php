<?php
declare(strict_types=1);

/** KIN PDO connection. Credentials must be supplied by the hosting environment. */
function kin_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;

    $host = getenv('KIN_DB_HOST') ?: '';
    $port = getenv('KIN_DB_PORT') ?: '3306';
    $name = getenv('KIN_DB_NAME') ?: '';
    $user = getenv('KIN_DB_USER') ?: '';
    $pass = getenv('KIN_DB_PASSWORD');

    if ($host === '' || $name === '' || $user === '' || $pass === false) {
        throw new RuntimeException('Database configuration is incomplete.');
    }

    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 5,
    ]);
    return $pdo;
}
