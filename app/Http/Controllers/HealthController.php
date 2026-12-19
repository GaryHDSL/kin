<?php
namespace App\\Http\\Controllers;
use Illuminate\\Support\\Facades\\DB;
class HealthController extends Controller
{
 public function __invoke() {
  try { DB::select('SELECT 1'); return response()->json(['ok'=>true,'application'=>'KIN','framework'=>'Laravel','database'=>'connected']); }
  catch (\\Throwable $e) { report($e); return response()->json(['ok'=>false,'application'=>'KIN','framework'=>'Laravel','database'=>'unavailable'],503); }
 }
}
