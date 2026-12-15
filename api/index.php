<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

try {
    $db = app_db();
    app_session();
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $action = $_GET['action'] ?? '';
    $input = app_input();

    if ($method === 'GET' && $action === 'properties') {
        $where = ["status='published'"]; $params = [];
        foreach (['listing_type','property_type','city','suburb'] as $field) {
            if (!empty($_GET[$field])) { $where[] = "$field = ?"; $params[] = trim((string)$_GET[$field]); }
        }
        $stmt = $db->prepare('SELECT id,title,description,property_type,listing_type,price,currency,address,suburb,city,bedrooms,bathrooms,parking_spaces,floor_size,erf_size,features,image_urls,created_at FROM properties WHERE '.implode(' AND ',$where).' ORDER BY created_at DESC LIMIT 100');
        $stmt->execute($params); $rows = $stmt->fetchAll();
        foreach ($rows as &$row) { $row['features']=json_decode($row['features'] ?: '[]',true) ?: []; $row['image_urls']=json_decode($row['image_urls'] ?: '[]',true) ?: []; }
        app_json(200,['properties'=>$rows]);
    }

    if ($method === 'GET' && $action === 'me') {
        $user=app_user(); app_json(200,['user'=>$user,'csrf'=>app_csrf()]);
    }

    if ($method === 'POST' && $action === 'register') {
        $name=trim((string)($input['full_name']??'')); $email=strtolower(trim((string)($input['email']??'')));
        $phone=trim((string)($input['phone']??'')); $password=(string)($input['password']??'');
        if ($name==='' || !filter_var($email,FILTER_VALIDATE_EMAIL) || strlen($password)<10) app_json(422,['error'=>'Enter your name and a valid email. Password must be at least 10 characters.']);
        $stmt=$db->prepare('INSERT INTO profiles(email,password_hash,full_name,phone) VALUES(?,?,?,?)');
        try {$stmt->execute([$email,password_hash($password,PASSWORD_DEFAULT),$name,$phone]);} catch(PDOException $e){if(str_contains(strtolower($e->getMessage()),'unique'))app_json(409,['error'=>'An account with this email already exists.']);throw $e;}
        session_regenerate_id(true); $_SESSION['user_id']=(int)$db->lastInsertId(); unset($_SESSION['csrf_token']);
        app_json(201,['message'=>'Account created. You are now signed in.']);
    }

    if ($method === 'POST' && $action === 'agent-register') {
        $name=trim((string)($input['full_name']??'')); $agency=trim((string)($input['agency_name']??'')); $email=strtolower(trim((string)($input['email']??'')));
        $phone=trim((string)($input['phone']??'')); $password=(string)($input['password']??'');
        if ($name==='' || $agency==='' || !filter_var($email,FILTER_VALIDATE_EMAIL) || strlen($password)<10) app_json(422,['error'=>'Complete all fields. Password must be at least 10 characters.']);
        $db->beginTransaction();
        try {$stmt=$db->prepare('INSERT INTO profiles(email,password_hash,full_name,phone) VALUES(?,?,?,?)');$stmt->execute([$email,password_hash($password,PASSWORD_DEFAULT),$name,$phone]);$uid=(int)$db->lastInsertId();$stmt=$db->prepare('INSERT INTO agent_applications(user_id,agency_name) VALUES(?,?)');$stmt->execute([$uid,$agency]);$db->commit();}
        catch(Throwable $e){$db->rollBack();if($e instanceof PDOException && str_contains(strtolower($e->getMessage()),'unique'))app_json(409,['error'=>'An account with this email already exists.']);throw $e;}
        app_json(201,['message'=>'Your agent application has been received. Access is enabled only after Core Webber approves it.']);
    }

    if ($method === 'POST' && $action === 'login') {
        $email=strtolower(trim((string)($input['email']??''))); $password=(string)($input['password']??'');
        $stmt=$db->prepare('SELECT id,password_hash,role FROM profiles WHERE email=?');$stmt->execute([$email]);$row=$stmt->fetch();
        if(!$row || !password_verify($password,$row['password_hash'])) app_json(401,['error'=>'Email or password is incorrect.']);
        session_regenerate_id(true);$_SESSION['user_id']=(int)$row['id'];unset($_SESSION['csrf_token']);
        app_json(200,['role'=>$row['role'],'message'=>'Signed in successfully.']);
    }

    if ($method === 'POST' && $action === 'logout') {
        app_require_csrf(); $_SESSION=[]; if(ini_get('session.use_cookies')){$p=session_get_cookie_params();setcookie(session_name(),'',time()-42000,$p['path'],$p['domain']??'',$p['secure'],$p['httponly']);} session_destroy(); app_json(200,['message'=>'Signed out.']);
    }

    if ($method === 'POST' && $action === 'reset-request') {
        $email=strtolower(trim((string)($input['email']??'')));
        $stmt=$db->prepare('SELECT id,email FROM profiles WHERE email=?');$stmt->execute([$email]);$user=$stmt->fetch();
        if($user){$token=bin2hex(random_bytes(32));$hash=hash('sha256',$token);$exp=date('Y-m-d H:i:s',time()+3600);$db->prepare('INSERT INTO password_resets(user_id,token_hash,expires_at) VALUES(?,?,?)')->execute([$user['id'],$hash,$exp]);$link=(isset($_SERVER['HTTPS'])?'https':'http').'://'.($_SERVER['HTTP_HOST']??'localhost').'/update-password.html?token='.urlencode($token);$subject='Core Webber password reset';$body="Use this link within one hour to reset your password:\n\n".$link."\n\nIf you did not request this, ignore this email."; $headers="From: no-reply@".$_SERVER['HTTP_HOST']."\r\nContent-Type: text/plain; charset=UTF-8"; @mail($user['email'],$subject,$body,$headers);}
        app_json(200,['message'=>'If the address is registered and email delivery is configured on the server, a reset link will be sent.']);
    }

    if ($method === 'POST' && $action === 'reset-complete') {
        $token=(string)($input['token']??'');$password=(string)($input['password']??'');
        if(strlen($password)<10 || $token==='')app_json(422,['error'=>'Use a password of at least 10 characters and a valid reset link.']);
        $stmt=$db->prepare('SELECT id,user_id FROM password_resets WHERE token_hash=? AND used_at IS NULL AND expires_at>?');$stmt->execute([hash('sha256',$token),date('Y-m-d H:i:s')]);$reset=$stmt->fetch();
        if(!$reset)app_json(400,['error'=>'This password reset link is invalid or expired. Request a new link.']);
        $db->prepare('UPDATE profiles SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([password_hash($password,PASSWORD_DEFAULT),$reset['user_id']]);
        $db->prepare('UPDATE password_resets SET used_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$reset['id']]);
        app_json(200,['message'=>'Password updated. You can now sign in.']);
    }

    if ($method === 'GET' && $action === 'dashboard') {
        $u=app_require_user();$id=(int)$u['id'];
        $q=$db->prepare('SELECT id,service_type,property_location,status,created_at FROM enquiries WHERE client_id=? ORDER BY created_at DESC LIMIT 10');$q->execute([$id]);$enquiries=$q->fetchAll();
        $q=$db->prepare('SELECT id,reference,status,total_amount,currency,created_at FROM quotations WHERE client_id=? ORDER BY created_at DESC LIMIT 5');$q->execute([$id]);$quotes=$q->fetchAll();
        $q=$db->prepare('SELECT id,title,status,created_at FROM projects WHERE client_id=? ORDER BY created_at DESC LIMIT 5');$q->execute([$id]);$projects=$q->fetchAll();
        $q=$db->prepare("SELECT COUNT(*) FROM testimonials WHERE client_id=?");$q->execute([$id]);$testimonials=(int)$q->fetchColumn();
        app_json(200,['user'=>$u,'enquiries'=>$enquiries,'quotations'=>$quotes,'projects'=>$projects,'testimonial_count'=>$testimonials,'csrf'=>app_csrf()]);
    }

    if ($method === 'POST' && $action === 'enquiry') {
        $u=app_require_user();app_require_csrf();$service=trim((string)($input['service_type']??''));$desc=trim((string)($input['description']??''));
        if($service==='' || $desc==='')app_json(422,['error'=>'Select a request type and provide a description.']);
        $db->prepare('INSERT INTO enquiries(client_id,service_type,property_location,description) VALUES(?,?,?,?)')->execute([$u['id'],$service,trim((string)($input['property_location']??'')),$desc]);
        app_json(201,['message'=>'Your request has been submitted.']);
    }

    if ($method === 'POST' && $action === 'testimonial') {
        $u=app_require_user();app_require_csrf();$name=trim((string)($input['display_name']??''));$body=trim((string)($input['testimonial']??''));
        if($name==='' || $body==='')app_json(422,['error'=>'Enter your display name and testimonial.']);
        $url=app_clean_url($input['project_url']??null);
        $db->prepare('INSERT INTO testimonials(client_id,display_name,project_title,testimonial,project_url) VALUES(?,?,?,?,?)')->execute([$u['id'],$name,trim((string)($input['project_title']??'')),$body,$url]);
        app_json(201,['message'=>'Thank you. Your testimonial has been submitted for review.']);
    }

    if ($method === 'GET' && $action === 'agent-listings') {
        $u=app_require_user();if($u['role']!=='agent' && $u['role']!=='admin')app_json(403,['error'=>'Your agent access is awaiting approval.']);
        $q=$db->prepare('SELECT id,title,listing_type,price,currency,suburb,city,status,created_at FROM properties WHERE agent_id=? ORDER BY created_at DESC');$q->execute([$u['id']]);app_json(200,['properties'=>$q->fetchAll(),'user'=>$u,'csrf'=>app_csrf()]);
    }

    if ($method === 'POST' && $action === 'agent-listing') {
        $u=app_require_user();app_require_csrf();if($u['role']!=='agent' && $u['role']!=='admin')app_json(403,['error'=>'Your agent access is awaiting approval.']);
        $title=trim((string)($input['title']??''));$type=(string)($input['listing_type']??'');$price=(float)($input['price']??0);
        if($title==='' || !in_array($type,['sale','rent'],true) || $price<=0)app_json(422,['error'=>'Enter a title, valid listing type and price.']);
        $urls=$input['image_urls']??[];$features=$input['features']??[];
        if(!is_array($urls)||!is_array($features)||count($urls)>20)app_json(422,['error'=>'Invalid image or feature list.']);
        foreach($urls as $url)app_clean_url((string)$url);
        $db->prepare("INSERT INTO properties(agent_id,title,description,property_type,listing_type,price,address,suburb,city,bedrooms,bathrooms,features,image_urls,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'pending_review')")
          ->execute([$u['id'],$title,trim((string)($input['description']??'')),(string)($input['property_type']??'house'),$type,$price,trim((string)($input['address']??'')),trim((string)($input['suburb']??'')),trim((string)($input['city']??'')),($input['bedrooms']??'')===''?null:(int)$input['bedrooms'],($input['bathrooms']??'')===''?null:(float)$input['bathrooms'],json_encode(array_values($features)),json_encode(array_values($urls))]);
        app_json(201,['message'=>'Listing submitted for review.']);
    }

    app_json(404,['error'=>'API route not found.']);
} catch (InvalidArgumentException $e) { app_json(422,['error'=>$e->getMessage()]); }
catch (Throwable $e) { error_log((string)$e); app_json(500,['error'=>'A server error occurred. Check the PHP error log.']); }
