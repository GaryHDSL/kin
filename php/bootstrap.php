<?php
declare(strict_types=1);
require_once __DIR__ . '/config/database.php';

function kin_json(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function kin_require_method(string $method): void
{
    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== strtoupper($method)) {
        header('Allow: ' . strtoupper($method));
        kin_json(['ok' => false, 'error' => 'Method not allowed.'], 405);
    }
}

function kin_request_json(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw === false ? '' : $raw, true);
    if (!is_array($data)) kin_json(['ok' => false, 'error' => 'A valid JSON request body is required.'], 400);
    return $data;
}
