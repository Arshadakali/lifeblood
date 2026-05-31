<?php
// ========================================================
// LifeBlood Database API Bridge (XAMPP Apache PHP & MS SQL Server)
// Alternative deployment bridge using native Microsoft SQL Server PDO drivers
// ========================================================

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

header("Content-Type: application/json; charset=UTF-8");

// --- DATABASE CONNECTION CONFIGURATION ---
$dbHost = "localhost"; // e.g. "localhost" or "localhost\\SQLEXPRESS"
$dbName = "lifeblood";
$dbUser = "sa"; // SQL Server Authentication login username
$dbPass = "your_password"; // SQL Server Authentication password

try {
    // Attempt 1: Standard SQLSRV PDO Driver (Official Microsoft Driver for PHP)
    $dsn = "sqlsrv:Server=$dbHost;Database=$dbName;TrustServerCertificate=true";
    $conn = new PDO($dsn, $dbUser, $dbPass);
    $conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e1) {
    try {
        // Attempt 2: Windows Authentication (Trusted Connection via ODBC)
        $dsn = "odbc:Driver={SQL Server};Server=$dbHost;Database=$dbName;Uid=$dbUser;Pwd=$dbPass;";
        $conn = new PDO($dsn);
        $conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    } catch (PDOException $e2) {
        http_response_code(500);
        echo json_encode([
            "error" => "Database connection failed!",
            "sqlsrv_error" => $e1->getMessage(),
            "odbc_error" => $e2->getMessage(),
            "tip" => "Ensure Microsoft SQL Server drivers for PHP are installed and enabled in your xampp php.ini configuration, or launch the recommended server.js Node.js server instead."
        ]);
        exit();
    }
}

// Router actions
$action = isset($_GET['action']) ? $_GET['action'] : '';
$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents("php://input"), true);

// 1. Stats
if ($action === 'getStats') {
    try {
        $donors = $conn->query("SELECT COUNT(*) as cnt FROM lb_donors")->fetch(PDO::FETCH_ASSOC);
        $donations = $conn->query("SELECT SUM(units) as total FROM lb_donations")->fetch(PDO::FETCH_ASSOC);
        $requests = $conn->query("SELECT COUNT(*) as cnt FROM lb_requests WHERE status = 'pending'")->fetch(PDO::FETCH_ASSOC);
        $inventory = $conn->query("SELECT SUM(unitsAvailable) as total FROM lb_inventory")->fetch(PDO::FETCH_ASSOC);
        
        echo json_encode([
            "totalDonors" => (int)$donors['cnt'],
            "totalDonations" => (int)($donations['total'] ?? 0),
            "pendingRequests" => (int)$requests['cnt'],
            "totalUnits" => (int)($inventory['total'] ?? 0)
        ]);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(["error" => $e->getMessage()]);
    }
    exit();
}

// 2. Donors
if ($action === 'getDonors') {
    $stmt = $conn->query("SELECT * FROM lb_donors ORDER BY name ASC");
    echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
    exit();
}

// Fallback error response for unrouted actions
http_response_code(400);
echo json_encode(["error" => "Invalid action requested. For full SQL Server capabilities, please run the recommended server.js Node.js database server."]);
?>
