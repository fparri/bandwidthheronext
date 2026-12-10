<?php
declare(strict_types=1);
require __DIR__.'/../server/lib.php';require __DIR__.'/../server/rate.php';
function check(bool $c,string $why): void {if(!$c)throw new RuntimeException($why);}
foreach(['127.0.0.1','10.0.0.1','172.16.0.1','192.168.0.1','169.254.169.254','100.64.0.1','224.1.1.1','0.0.0.0','::1','::ffff:8.8.8.8','fc00::1','fe80::1','2002::1'] as $ip)check(!publicIp($ip),'IP should be denied '.$ip);
// Test the exact header collector used by cURL, independently of the transport.
$headerState=['bytes'=>0,'invalid'=>false,'complete'=>false,'headers'=>[]];
foreach(["HTTP/1.1 100 Continue\r\n","Cache-Control: max-age=999\r\n","\r\n","HTTP/2 200\r\n","Content-Type: image/png\r\n","Set-Cookie: sensitive=example\r\n","X-Unused: ignored\r\n","Cache-Control: no-store\r\n","\r\n","Cache-Control: max-age=999\r\n"] as $line)check(collectOriginHeader($headerState,$line)===strlen($line),'header callback length');
check($headerState['headers']===['content-type'=>'image/png','set-cookie'=>'1','cache-control'=>'no-store'],'header filtering, interim reset and trailer rejection');
check(collectOriginHeader($headerState,str_repeat('x',65536))===0&&$headerState['invalid'],'aggregate header budget');
$headerState=['bytes'=>0,'invalid'=>false,'complete'=>false,'headers'=>[]];
collectOriginHeader($headerState,"Location: https://public.example.com/a\r\n");
check(collectOriginHeader($headerState,"Location: https://other.example.com/b\r\n")===0&&$headerState['invalid'],'ambiguous redirect headers');
echo "Origin header budget, metadata and trailers: OK\n";
check(publicIp('8.8.8.8'),'public IPv4');check(publicIp('2606:4700:4700::1111'),'public IPv6');
foreach(['http://127.0.0.1/a','https://a.local/a','https://a.com:443/a','https://a.com/a?token=x','https://x@a.com/a','file:///etc/passwd','https://a.com/a%0d','https://a.com/a#x','https://a.com\\a'] as $u){try{validateUrl($u);throw new RuntimeException('Unexpected URL acceptance '.$u);}catch(FeatherTrimError){}}
check(validateUrl('https://cdn.example.com/a%20b.png')[1]==='cdn.example.com','public URL');
$dir=sys_get_temp_dir().'/feathertrim-test-'.bin2hex(random_bytes(12));$c=['rate_dir'=>$dir,'requests_per_minute'=>2];
try{
    $rate=new FeatherTrimRateLimiter($c);$rate->check();check(file_get_contents($dir.'/.rate')==='','check must not consume budget');
    // Avoid a real minute rollover during the two-request assertion.
    if(time()%60>=58)sleep(3);
    $rate->consume();$rate->consume();
    try{$rate->consume();throw new RuntimeException('rate');}catch(FeatherTrimError $e){check($e->status===429,'rate code');}
    check(scandir($dir)===['.','..','.rate'],'only numeric rate state on disk');
    $state=json_decode(file_get_contents($dir.'/.rate'),true);check($state['count']===2&&count($state)===2,'rate counter');
    file_put_contents($dir.'/.rate',json_encode(['window'=>intdiv(time(),60)-1,'count'=>2]));$rate->consume();check(json_decode(file_get_contents($dir.'/.rate'),true)['count']===1,'new rate window');
    file_put_contents($dir.'/.rate','broken');try{$rate->consume();throw new RuntimeException('invalid state accepted');}catch(FeatherTrimError $e){check($e->status===503,'corrupt rate state must fail closed');}
}finally{@unlink($dir.'/.rate');@rmdir($dir);}
$now=1700000000;$date=gmdate('D, d M Y H:i:s', $now).' GMT';
foreach([
    [[],0], [['cache-control'=>'public, max-age=600'],600], [['cache-control'=>'max-age=7200'],3600],
    [['cache-control'=>'max-age=600','age'=>'500'],100], [['cache-control'=>'max-age="600"','date'=>gmdate('D, d M Y H:i:s',$now-120).' GMT'],480],
    [['cache-control'=>'max-age=10','age'=>'10'],0], [['cache-control'=>'max-age=600, no-store'],0], [['cache-control'=>'private, max-age=600'],0],
    [['cache-control'=>'no-cache, max-age=600'],0], [['cache-control'=>'max-age=600','set-cookie'=>'id=1'],0], [['cache-control'=>'max-age=600','vary'=>'Cookie'],0],
    [['cache-control'=>'max-age=600','vary'=>'*'],0], [['cache-control'=>'max-age=600','vary'=>'Accept-Encoding, User-Agent'],600],
    [['cache-control'=>'max-age=600, max-age=1200'],0], [['cache-control'=>'max-age=invalid'],0], [['cache-control'=>'max-age=600','age'=>'bad'],0],
    [['date'=>$date,'expires'=>gmdate('D, d M Y H:i:s',$now+300).' GMT'],300], [['cache-control'=>'max-age=0','expires'=>gmdate('D, d M Y H:i:s',$now+300).' GMT'],0],
    [['cache-control'=>'max-age=600','pragma'=>'no-cache'],0],
    [['cache-control'=>'foo="a, max-age=600, z"'],0], [['expires'=>'tomorrow'],0], [['cache-control'=>'max-age=60','date'=>'yesterday'],0]
] as [$headers,$expected])check(browserMaxAge($headers,$now)===$expected,'browser freshness '.json_encode($headers));
check(browserMaxAge(['cache-control'=>'max-age=600','age'=>'500'],$now,4)===96,'response delay reduces freshness');
$png=base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=');
check(imageResult($png,65,1920,true,10000000,true)===unchangedImage($png,'image/png','no-transform'),'no-transform preserves raster');
echo "Rate limiting, HTTP freshness and no-transform: OK\n";
// Real synthetic encoded animations: preservation must not require GD.
foreach(json_decode(file_get_contents(__DIR__.'/animated-images.json'),true,512,JSON_THROW_ON_ERROR) as $kind=>$encoded){
    $data=base64_decode($encoded,true);check(is_string($data), 'Fixture base64');
    $r=imageResult($data,40,4,true,10000000);
    check($r['reason']==='animation'&&$r['data']===$data,'Animated '.$kind.' must remain byte-identical');
    $r=imageResult($data,40,4,true,1);check($r['reason']==='pixel-limit'&&$r['data']===$data,'Pixel-limit original '.$kind);
    $r=imageResult($data,40,4,true,10000000,true);check($r['reason']==='no-transform'&&$r['data']===$data,'No-transform original '.$kind);
}
echo "GIF/APNG/WebP animation, no-transform and pixel-limit originals: OK\n";
$strict=in_array('--full',$argv,true);
if(function_exists('imagewebp')){$im=imagecreatetruecolor(800,600);imagefilledrectangle($im,0,0,800,600,imagecolorallocate($im,35,180,90));ob_start();imagepng($im,null,0);$png=ob_get_clean();$r=imageResult($png,65,400,false,10000000);check($r['mime']==='image/webp','webp');check(strlen($r['data'])<strlen($png),'webp gain');$dim=getimagesizefromstring($r['data']);check($dim[0]===400&&$dim[1]===300,'resize');$big=imageResult($png,65,400,false,10);check($big['data']===$png&&$big['reason']==='pixel-limit','pixel limit safely passes original');echo "GD: OK\n";}elseif($strict)throw new RuntimeException('GD missing');else echo "GD: SKIP (not installed)\n";
if(class_exists('DOM\\HTMLDocument')){$r=htmlResult('<!doctype html><title>Test</title><article><h1>Titolo</h1><p>Ciao</p><script>evil()</script></article>');check($r['title']==='Test'&&in_array('Ciao',$r['paragraphs'],true)&&!str_contains(implode(' ',$r['paragraphs']),'evil'),'reader');$r=htmlResult('<!doctype html><meta charset="utf-8"><title>HTML Lite</title><main><p>Primo<p>Secondo<script>evil()</script></main>');check($r['title']==='HTML Lite'&&$r['paragraphs']===['Primo','Secondo'],'reader HTML5 implicit paragraph closing');echo "DOM: OK\n";}elseif($strict)throw new RuntimeException('DOM missing');else echo "DOM: SKIP (not installed)\n";
if($strict)check(extension_loaded('curl')&&function_exists('exif_read_data'),'curl/exif missing');echo "PHP security: OK\n";
foreach(json_decode(file_get_contents(__DIR__.'/image-policy.json'),true,512,JSON_THROW_ON_ERROR) as [$url,$standard,$extended]){
    foreach(['standard'=>$standard,'extended'=>$extended] as $scope=>$expected){
        try{validateUrl($url,$scope);$actual=true;}catch(FeatherTrimError){$actual=false;}
        check($actual===$expected,"Coverage $scope: $url");
    }
}
[$url,$q,$side,$gray,$scope]=imageParameters('op=image&q=65&side=1920&gray=0&scope=extended&src=https://cdn.example.com/image?width=800&q=80');
check($q===65&&$side===1920&&$gray===false&&$scope==='extended'&&str_ends_with($url,'q=80'),'raw query isolation');
try{imageParameters('op=image&q=65&side=1920&gray=0&src=https://cdn.example.com/a.jpg');throw new RuntimeException('Missing scope accepted');}catch(FeatherTrimError $e){check($e->status===400,'scope required');}
foreach(['&op=purge','&scope=advanced','&gray=1','&side=0','&token=abc'] as $tail){try{imageParameters('op=image&q=65&side=1920&gray=0&scope=extended&src=https://cdn.example.com/image?width=800'.$tail);throw new RuntimeException('Unexpected query acceptance');}catch(FeatherTrimError){}}
$box=fn($type,$body='')=>pack('N',8+strlen($body)).$type.$body;
$still=$box('ftyp','avif'.pack('N',0).'avifmif1').$box('meta','data').$box('mdat','data');
check(stillAvif($still),'AVIF still container');
check(!stillAvif(str_replace('avifmif1','avifavis',$still)),'AVIF sequence brand');
check(!stillAvif($still.$box('moov')),'AVIF sequence movie');
check(!stillAvif(substr($still,0,-1)),'AVIF truncated');
if(function_exists('imageavif')&&(gd_info()['AVIF Support']??false)){
    $im=imagecreatetruecolor(800,600);imagefilledrectangle($im,0,0,800,600,imagecolorallocate($im,25,120,180));ob_start();$ok=imageavif($im,null,95);$avif=ob_get_clean();check($ok&&stillAvif($avif),'GD static AVIF');$result=imageResult($avif,35,100,true,10000000);check(strlen($result['data'])<=strlen($avif),'AVIF never grows');echo "AVIF: OK\n";
}else echo "AVIF GD: SKIP (optional)\n";
echo "Image URL policy, raw tail and AVIF container tests: OK\n";

$gif=base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');
check(stillGif($gif),'static GIF');check(!stillGif(substr($gif,0,-1)),'truncated GIF');
$frame=substr($gif,strpos($gif,"\x2c"),-1);$animated=substr($gif,0,-1).$frame."\x3b";
check(!stillGif($animated),'animated GIF is preserved');
if(function_exists('imagewebp')&&function_exists('imagegif')){
    $im=imagecreatetruecolor(800,600);imagefilledrectangle($im,0,0,800,600,imagecolorallocate($im,42,128,45));ob_start();imagegif($im);$bytes=ob_get_clean();
    check(stillGif($bytes),'GD static GIF');$r=imageResult($bytes,40,100,true,10000000);check(strlen($r['data'])<=strlen($bytes),'GIF never grows');
    check(imageResult($animated,40,100,true,10000000)['data']===$animated,'animated GIF retained');
}
check(redirectTarget('https://cdn.example.com/a/b.jpg','../photo.jpg?w=800')==='https://cdn.example.com/photo.jpg?w=800','relative redirect');
check(redirectTarget('https://cdn.example.com/a/b.jpg','?w=800')==='https://cdn.example.com/a/b.jpg?w=800','query redirect');
check(redirectTarget('http://cdn.example.com/a.jpg','https://cdn.example.com/a.jpg')==='https://cdn.example.com/a.jpg','upgrade redirect');
try{redirectTarget('https://cdn.example.com/a.jpg','http://cdn.example.com/a.jpg');throw new RuntimeException('downgrade allowed');}catch(FeatherTrimError $e){check($e->status===403,'downgrade blocked');}
echo "GIF structure and redirect resolution: OK\n";

try{imageParameters('op=image&q=65&side=1920&gray=0&scope=advanced&src=https://cdn.example.com/a.jpg');throw new RuntimeException('Removed scope accepted');}catch(FeatherTrimError $e){check($e->status===400,'removed scope rejected');}
