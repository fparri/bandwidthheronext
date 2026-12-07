<?php
declare(strict_types=1);
require __DIR__.'/lib.php';
require __DIR__.'/cache.php';
ini_set('display_errors','0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; sandbox");
header('Cache-Control: no-store');
function jsonResponse(array $data,int $status=200): never {
    http_response_code($status);header('Content-Type: application/json; charset=utf-8');
    if(function_exists('ob_gzhandler')&&!ini_get('zlib.output_compression')&&ob_get_level()===0)ob_start('ob_gzhandler');
    echo json_encode($data,JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_UNICODE);exit;
}
function config(): array {
    $path=__DIR__.'/config.php';if(!is_file($path))fail(503,'Server non configurato');$c=require $path;
    if(!is_array($c)||!preg_match('/^[a-f0-9]{64}$/iD',$c['token']??''))fail(503,'Token server non configurato');
    $defaults=['ttl'=>604800,'max_cache'=>262144000,'gc_interval'=>900,'max_input'=>5242880,'max_pixels'=>10000000,'requests_per_minute'=>180];
    $c=array_replace($defaults,$c);foreach($defaults as $key=>$v)if(!is_int($c[$key])||$c[$key]<1)fail(503,'Configurazione non valida');
    if(!is_string($c['cache_dir']??null))fail(503,'Cache non configurata');return $c;
}
try {
    $c=config();$token=$_SERVER['HTTP_X_HERO_TOKEN']??'';if(!is_string($token)||!hash_equals($c['token'],$token))fail(401,'Non autorizzato');
    $query=$_SERVER['QUERY_STRING']??'';if(!preg_match('/^op=([a-z]+)(?:&|$)/D',$query,$opMatch))fail(400,'Operazione non valida');$op=$opMatch[1];
    $method=$_SERVER['REQUEST_METHOD']??'GET';if($method!==($op==='purge'?'POST':'GET'))fail(405,'Metodo non ammesso');
    $cache=null;try{$cache=new HeroCache($c);}catch(HeroError $e){if($op!=='check')throw $e;}
    if($op==='check'){
        $webp=extension_loaded('gd')&&function_exists('imagewebp')&&(gd_info()['WebP Support']??false);
        $curl=extension_loaded('curl');$dom=class_exists('DOM\\HTMLDocument');jsonResponse(['php'=>PHP_VERSION,'apiVersion'=>4,'avif'=>function_exists('imagecreatefromavif')&&(gd_info()['AVIF Support']??false),'webp'=>$webp,'curl'=>$curl,'dom'=>$dom,'exif'=>function_exists('exif_read_data'),'cache'=>$cache!==null,'ready'=>PHP_VERSION_ID>=80400&&$webp&&$curl&&$dom&&$cache!==null,'ttl'=>$c['ttl'],'maxCache'=>$c['max_cache'],'maxInput'=>$c['max_input'],'maxPixels'=>$c['max_pixels'],'requestsPerMinute'=>$c['requests_per_minute']]);
    }
    if($op==='purge'){$cache->rate();jsonResponse(['removed'=>$cache->purge()]);}
    if($op==='html'){$cache->rate();
        $url=$_GET['url']??'';if(!is_string($url))fail(400,'URL non valida');$r=fetchPublic($url,min($c['max_input'],2*1024*1024),'text/html,application/xhtml+xml');if(!in_array($r['type'],['text/html','application/xhtml+xml'],true))fail(415,'Risorsa non HTML');jsonResponse(htmlResult($r['body']));
    }
    if($op!=='image')fail(400,'Operazione non valida');
    [$url,$q,$side,$gray,$scope]=imageParameters($query);
    $key=implode('|',['v3',$q,$side,(int)$gray,$url]);$result=$cache->get($key);$hit=$result!==null;$cacheable=$hit;
    if(!$result){$cache->rate();$r=fetchPublic($url,$c['max_input'],'image/*',$scope);$result=imageResult($r['body'],$q,$side,$gray,$c['max_pixels']);$result['original']=strlen($r['body']);$cacheable=$r['cacheable'];if($cacheable)$cache->put($key,$result);}
    header('Content-Type: '.$result['mime']);header('Cross-Origin-Resource-Policy: cross-origin');header('X-Hero-Reason: '.($result['reason']??'unchanged'));header('X-Hero-Original: '.$result['original']);header('X-Hero-Result: '.strlen($result['data']));header('X-Hero-Cache: '.($hit?'HIT':'MISS'));header('Vary: X-Hero-Token');
    // Allow browser caching only for cacheable public originals. Never allow a shared HTTP cache.
    if($cacheable)header('Cache-Control: private, max-age='.min(3600,$c['ttl']));
    echo $result['data'];
} catch(HeroError $e){jsonResponse(['error'=>$e->getMessage()],$e->status);}catch(Throwable $e){error_log('Bandwidth Hero: '.$e::class);jsonResponse(['error'=>'Errore interno del motore PHP'],500);}
