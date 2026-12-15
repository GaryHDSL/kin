<?php
declare(strict_types=1);

function app_db(): PDO {
    static $db = null;
    if ($db instanceof PDO) return $db;
    $dataDir = dirname(__DIR__) . '/storage';
    if (!is_dir($dataDir) && !mkdir($dataDir, 0750, true) && !is_dir($dataDir)) {
        throw new RuntimeException('Database storage could not be created.');
    }
    $db = new PDO('sqlite:' . $dataDir . '/kin.sqlite', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $db->exec('PRAGMA foreign_keys = ON');
    $db->exec('PRAGMA journal_mode = WAL');
    $db->exec('PRAGMA busy_timeout = 5000');
    app_migrate($db);
    return $db;
}

function app_migrate(PDO $db): void {
    $db->exec("CREATE TABLE IF NOT EXISTS profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL, full_name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'client' CHECK(role IN ('client','agent','admin','staff')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS agent_applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
        agency_name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS properties (
        id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
        title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', property_type TEXT NOT NULL DEFAULT 'house',
        listing_type TEXT NOT NULL CHECK(listing_type IN ('sale','rent')), price REAL, currency TEXT NOT NULL DEFAULT 'ZAR',
        address TEXT, suburb TEXT, city TEXT, bedrooms INTEGER, bathrooms REAL, parking_spaces INTEGER,
        floor_size REAL, erf_size REAL, features TEXT NOT NULL DEFAULT '[]', image_urls TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('draft','pending_review','published','under_offer','rented','sold','archived')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS enquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        service_type TEXT NOT NULL, property_location TEXT, description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS quotations (
        id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE SET NULL, reference TEXT UNIQUE,
        status TEXT NOT NULL DEFAULT 'draft', total_amount REAL, currency TEXT NOT NULL DEFAULT 'ZAR',
        valid_until TEXT, notes TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE SET NULL, quotation_id INTEGER REFERENCES quotations(id) ON DELETE SET NULL,
        title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'planned',
        start_date TEXT, target_end_date TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE, quotation_id INTEGER REFERENCES quotations(id) ON DELETE CASCADE,
        file_name TEXT NOT NULL, storage_path TEXT NOT NULL, document_type TEXT NOT NULL DEFAULT 'other',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS testimonials (
        id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        display_name TEXT NOT NULL, project_title TEXT NOT NULL DEFAULT '', testimonial TEXT NOT NULL,
        project_url TEXT, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS password_resets (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, used_at TEXT
    )");
    $db->exec('CREATE INDEX IF NOT EXISTS properties_public_idx ON properties(status, listing_type, created_at)');
    $db->exec('CREATE INDEX IF NOT EXISTS enquiries_client_idx ON enquiries(client_id, created_at)');
    $db->exec('CREATE INDEX IF NOT EXISTS properties_agent_idx ON properties(agent_id, created_at)');
}

function app_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    session_set_cookie_params(['lifetime'=>0,'path'=>'/','secure'=>$secure,'httponly'=>true,'samesite'=>'Lax']);
    session_start();
}
function app_json(int $status, array $payload): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}
function app_input(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw ?: '{}', true);
    return is_array($data) ? $data : [];
}
function app_user(): ?array {
    app_session();
    if (empty($_SESSION['user_id'])) return null;
    $stmt = app_db()->prepare('SELECT id,email,full_name,phone,role FROM profiles WHERE id=?');
    $stmt->execute([(int)$_SESSION['user_id']]);
    return $stmt->fetch() ?: null;
}
function app_require_user(): array {
    $user = app_user();
    if (!$user) app_json(401, ['error'=>'Please sign in to continue.']);
    return $user;
}
function app_require_csrf(): void {
    app_session();
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!$token || empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        app_json(419, ['error'=>'Your session expired. Refresh the page and try again.']);
    }
}
function app_csrf(): string {
    app_session();
    if (empty($_SESSION['csrf_token'])) $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf_token'];
}
function app_clean_url(?string $url): ?string {
    $url = trim((string)$url);
    if ($url === '') return null;
    if (!filter_var($url, FILTER_VALIDATE_URL) || !in_array(strtolower((string)parse_url($url, PHP_URL_SCHEME)), ['http','https'], true)) {
        throw new InvalidArgumentException('Please enter a valid http or https URL.');
    }
    return $url;
}
