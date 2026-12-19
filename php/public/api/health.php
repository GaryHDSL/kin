<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/bootstrap.php';
kin_require_method('GET');

try {
    kin_db()->query('SELECT 1')->fetchColumn();
    kin_json(['ok' => true, 'application' => 'KIN', 'backend' => 'PHP', 'database' => 'connected']);
} catch (Throwable $error) {
    error_log('KIN health check failed: ' . $error->getMessage());
    kin_json([
        'ok' => false,
        'application' => 'KIN',
        'backend' => 'PHP',
        'database' => 'unavailable',
        'error' => 'Database connection is not available. Check hosting environment settings.'
    ], 503);
}
