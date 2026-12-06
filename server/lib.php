<?php
declare(strict_types=1);
final class HeroError extends RuntimeException { public function __construct(public readonly int $status, string $message) { parent::__construct($message); } }
function fail(int $code, string $message): never { throw new HeroError($code,$message); }
function publicIp(string $ip): bool {
    // Do not allow mapped IPv4, scoped IPv6, transition ranges, or non-global addresses.
    if (str_contains($ip,':') && (!preg_match('/^[23][0-9a-f]{0,3}:/i',$ip) || str_starts_with(strtolower($ip),'2002:') || str_starts_with(strtolower($ip),'2001:0:'))) return false;
    if (!str_contains($ip,':') && (int)explode('.',$ip)[0]>=224) return false;
    return filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_GLOBAL_RANGE)!==false;
}
function validateUrl(string $url): array {
    if(strlen($url)>1800 || preg_match('/[\x00-\x20\x7f\\\\]/',$url) || preg_match('/%(?:00|0a|0d|5c)/i',$url)) fail(400,'URL non valida');
    $p=parse_url($url);
    if(!$p || !in_array($p['scheme']??'', ['http','https'],true) || isset($p['user'],$p['pass']) || isset($p['user']) || isset($p['pass']) || isset($p['query']) || isset($p['fragment']) || isset($p['port'])) fail(400,'Sono ammesse solo URL pubbliche senza query, credenziali, frammenti o porte personalizzate');
    $h=strtolower($p['host']??'');
    if(!preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/D',$h) || preg_match('/\.(?:local|localhost|internal|lan|home|test|invalid|example|onion)$/D',$h)) fail(400,'Host non ammesso');
    return [$p,$h];
}
function resolvedIp(string $host): string {
    $rows=@dns_get_record($host,DNS_A|DNS_AAAA);
    $ips=[];foreach($rows?:[] as $r){$ip=$r['ip']??$r['ipv6']??null;if(!$ip)continue;if(!publicIp($ip))fail(403,'Destinazione non pubblica');$ips[]=$ip;}
    if(!$ips)fail(502,'Risoluzione DNS non disponibile');
    foreach($ips as $ip)if(!str_contains($ip,':'))return $ip;
    return $ips[0];
}
function fetchPublic(string $url,int $max,string $accept): array {
    if(!extension_loaded('curl'))fail(503,'cURL non disponibile');
    for($hop=0;$hop<=2;$hop++) {
        [$p,$host]=validateUrl($url);$ip=resolvedIp($host);$port=$p['scheme']==='https'?443:80;
        $pin=str_contains($ip,':')?'['.$ip.']':$ip;$body='';$location=null;$type='';$limit=false;$headers=[];
        $ch=curl_init($url);
        curl_setopt_array($ch,[CURLOPT_RESOLVE=>["$host:$port:$pin"],CURLOPT_PROXY=>'',CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTP|CURLPROTO_HTTPS,CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_TIMEOUT=>8,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_ENCODING=>'',CURLOPT_USERAGENT=>'BandwidthHeroNext/0.1',CURLOPT_HTTPHEADER=>['Accept: '.$accept],CURLOPT_HEADERFUNCTION=>function($ch,$line)use(&$location,&$type,&$headers){if(str_starts_with($line,'HTTP/')){$location=null;$type='';$headers=[];}$n=strpos($line,':');if($n!==false){$key=strtolower(trim(substr($line,0,$n)));$value=trim(substr($line,$n+1));$headers[$key]=isset($headers[$key])?$headers[$key].', '.$value:$value;if($key==='location')$location=$value;if($key==='content-type')$type=strtolower(trim(explode(';',$value)[0]));}return strlen($line);},CURLOPT_WRITEFUNCTION=>function($ch,$chunk)use(&$body,&$limit,$max){if(strlen($body)+strlen($chunk)>$max){$limit=true;return 0;}$body.=$chunk;return strlen($chunk);}]);
        $ok=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);
        if($limit)fail(413,'Risorsa troppo grande');if($ok===false)fail(502,'Origine non raggiungibile');
        if(in_array($status,[301,302,303,307,308],true)&&$location&&$hop<2){
            // Absolute and root-relative redirects only; each target gets independent DNS validation and pinning.
            if(str_starts_with($location,'//'))$location=$p['scheme'].':'.$location;
            elseif(str_starts_with($location,'/'))$location=$p['scheme'].'://'.$host.$location;
            if($p['scheme']==='https'&&!str_starts_with($location,'https://'))fail(403,'Redirect non sicuro');$url=$location;continue;
        }
        if($status!==200)fail(502,'Origine non disponibile');
        $cacheable=!isset($headers['set-cookie'])&&!preg_match('/(?:private|no-store|no-cache)/i',$headers['cache-control']??'')&&!isset($headers['vary']);
        return ['body'=>$body,'type'=>$type,'url'=>$url,'cacheable'=>$cacheable];
    }
    fail(502,'Troppi redirect');
}
function imageResult(string $data,int $q,int $side,bool $gray,int $maxPixels): array {
    $info=@getimagesizefromstring($data);$mime=$info['mime']??'';
    if(!in_array($mime,['image/jpeg','image/png','image/webp','image/avif','image/gif'],true))fail(415,'Formato non ammesso');
    [$w,$h]=$info;if($w<1||$h<1||$w*$h>$maxPixels)fail(413,'Dimensioni immagine eccessive');
    $original=['data'=>$data,'mime'=>$mime];
    if($mime==='image/gif'||($mime==='image/png'&&str_contains($data,'acTL'))||($mime==='image/webp'&&(str_contains($data,'ANIM')||str_contains($data,'ANMF'))))return $original;
    // Avoid flattening AVIF sequences and losing JPEG EXIF orientation when EXIF is unavailable.
    if($mime==='image/avif'||($mime==='image/jpeg'&&!function_exists('exif_read_data')))return $original;
    if(!function_exists('imagewebp'))fail(503,'GD WebP non disponibile');
    if($w*$h>max(0,memoryBudget()-strlen($data)*3)/12) return $original;
    $im=@imagecreatefromstring($data);if(!$im)return $original;
    if($mime==='image/jpeg'){
        $f=tmpfile();if(!$f)return $original;fwrite($f,$data);$ex=@exif_read_data(stream_get_meta_data($f)['uri']);fclose($f);$o=(int)($ex['Orientation']??1);
        if(in_array($o,[2,4,5,7],true))imageflip($im,in_array($o,[2,5,7],true)?IMG_FLIP_HORIZONTAL:IMG_FLIP_VERTICAL);
        $angle=match($o){3=>180,5=>90,6=>-90,7=>-90,8=>90,default=>0};if($angle){$rot=imagerotate($im,$angle,0);if(!$rot)return $original;$im=$rot;}$w=imagesx($im);$h=imagesy($im);
    }
    if(!imageistruecolor($im))imagepalettetotruecolor($im);imagealphablending($im,false);imagesavealpha($im,true);
    if($side>0&&max($w,$h)>$side){$ratio=$side/max($w,$h);$nw=max(1,(int)round($w*$ratio));$nh=max(1,(int)round($h*$ratio));$dst=imagecreatetruecolor($nw,$nh);imagealphablending($dst,false);imagesavealpha($dst,true);imagecopyresampled($dst,$im,0,0,0,0,$nw,$nh,$w,$h);$im=$dst;}
    if($gray)imagefilter($im,IMG_FILTER_GRAYSCALE);
    ob_start();$ok=@imagewebp($im,null,$q);$out=ob_get_clean();
    if(!$ok||!is_string($out)||strlen($out)<16||substr($out,0,4)!=='RIFF'||strlen($out)>=strlen($data))return $original;
    return ['data'=>$out,'mime'=>'image/webp'];
}
function memoryBudget(): int {$s=trim(ini_get('memory_limit')?:'128M');if($s==='-1')return 128*1024*1024;$n=(int)$s;$mul=match(strtolower(substr($s,-1))){'g'=>1073741824,'m'=>1048576,'k'=>1024,default=>1};return max(0,min(128*1024*1024,$n*$mul)-memory_get_usage(true)-8*1024*1024);}
function htmlResult(string $html): array {
    if(!class_exists('DOM\\HTMLDocument'))fail(503,'DOM PHP 8.4 non disponibile');
    $doc=\DOM\HTMLDocument::createFromString($html,LIBXML_NOERROR|LIBXML_NOWARNING);
    $title=trim($doc->querySelector('title')?->textContent??'');
    foreach($doc->querySelectorAll('script,style,noscript,svg,iframe,nav,footer,header,aside,form,template,button,video,audio') as $n)$n->remove();
    $root=$doc->querySelector('article')??$doc->querySelector('main')??$doc->body;
    $paragraphs=[];$total=0;
    if($root)foreach($root->querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre,td') as $n){$s=trim(preg_replace('/\s+/u',' ',$n->textContent)??'');if($s===''||$s===end($paragraphs))continue;if(strlen($s)>20000)$s=substr($s,0,20000);$total+=strlen($s);if($total>200000||count($paragraphs)>=800)break;$paragraphs[]=$s;}
    if(!$paragraphs&&$root){$s=trim(preg_replace('/\s+/u',' ',$root->textContent)??'');if($s!=='')$paragraphs[] = substr($s,0,200000);}
    return ['title'=>substr($title,0,500),'paragraphs'=>$paragraphs,'originalBytes'=>strlen($html)];
}
