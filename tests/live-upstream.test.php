<?php
declare(strict_types=1);
// Opt-in native upstream check. Run from CLI with an explicitly public HTTPS image.
// This does not substitute for the live browser or shared-hosting release gates.
require __DIR__.'/../server/lib.php';
if(PHP_SAPI!=='cli')exit(1);
if($argc!==2){fwrite(STDERR,"Usage: php tests/live-upstream.test.php <public HTTPS raster image URL without query>\n");exit(2);}
if(!extension_loaded('curl')||!function_exists('imagewebp')||!class_exists('DOM\\HTMLDocument')||PHP_VERSION_ID<80400||!(gd_info()['WebP Support']??false)){
    fwrite(STDERR,"BLOCKED: PHP 8.4+, cURL, GD WebP and DOM HTMLDocument are required.\n");exit(3);
}
try{
    $url=$argv[1];validateUrl($url,'standard');
    $start=hrtime(true);
    $r=fetchPublic($url,5242880,'image/*','standard');
    if(!str_starts_with($r['url'],'https://'))throw new RuntimeException('HTTPS required');
    $result=imageResult($r['body'],65,1920,false,10000000,$r['noTransform']);
    $in=strlen($r['body']);$out=strlen($result['data']);
    if($out<1||$out>$in||!getimagesizefromstring($result['data']))throw new RuntimeException('Invalid result');
    echo json_encode(['php'=>PHP_VERSION,'apiVersion'=>12,'curl'=>curl_version()['version'],'inputBytes'=>$in,'outputBytes'=>$out,'reason'=>$result['reason'],'milliseconds'=>round((hrtime(true)-$start)/1000000)],JSON_THROW_ON_ERROR|JSON_PRETTY_PRINT).PHP_EOL;
}catch(Throwable $e){
    fwrite(STDERR,'FAIL: '.($e instanceof FeatherTrimError?$e->status.' '.$e->reason:$e::class).PHP_EOL);exit(1);
}
