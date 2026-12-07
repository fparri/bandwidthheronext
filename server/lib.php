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
function validateUrl(string $url, ?string $imageScope=null): array {
    if(strlen($url)>1800 || preg_match('/[\x00-\x20\x7f\\\\]/',$url) || preg_match('/%(?:00|0a|0d|5c)/i',$url)) fail(400,'URL non valida');
    $p=parse_url($url);
    if(!$p || !in_array($p['scheme']??'', ['http','https'],true) || isset($p['user']) || isset($p['pass']) || ($imageScope===null && isset($p['query'])) || isset($p['fragment']) || isset($p['port'])) fail(400,'Sono ammesse solo URL pubbliche senza query, credenziali, frammenti o porte personalizzate');
    $h=strtolower($p['host']??'');
    if(!preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/D',$h) || preg_match('/\.(?:local|localhost|internal|lan|home|test|invalid|example|onion)$/D',$h)) fail(400,'Host non ammesso');
    if($imageScope!==null)validateImageUrl($url,$p,$imageScope);
    return [$p,$h];
}
// Keep the same compact dictionary as core.js. CI checks the JS/DNR/PHP policy.
function validateImageUrl(string $url,array $p,string $scope): void {
    if(!in_array($scope,['standard','extended','advanced'],true))fail(400,'Copertura immagine non valida');
    $path=$p['path']??'';$host=strtolower($p['host']??'');
    if(!preg_match('~^/[a-z0-9._%+!,;=:/()\x7e-]+$~iD',$path))fail(400,'Percorso immagine non ammesso');
    // Allow only unambiguous ASCII escapes (space, slash, colon) and high
    // octets. Decode once for security checks, never for the outgoing URL.
    if(preg_match('/%(?:[014567][0-9a-f]|3[0-9b-f]|2[1-9a-e]|[^0-9a-f]|[0-9a-f](?:[^0-9a-f]|$)|$)/i',$path))fail(400,'Codifica percorso non ammessa');
    $decoded=rawurldecode($path);
    if(preg_match('~(?:^|[/; ])(?:private|secure|auth|oauth|login|account|session|token|signed|download-token|favicon[^/]*|pixel[^/]*|cleardot[^/]*|collect|pagead|generate_204|log204|\.\.)(?:[/; ]|$)|\.(?:svgz?|ico)$|(?:token|signature|session|auth|password|credential|secret|jwt|sig|key)=~iD',$decoded)||preg_match('/(?:^|\.)(?:google-analytics\.com|doubleclick\.net)$/D',$host))fail(400,'Percorso riservato, tracking o formato escluso');
    // Only the outer URL is fetched. Do not follow an embedded URI as a
    // separate request. Reject obvious local/nonstandard embedded authorities.
    if(preg_match('~https?://(?:[0-9][0-9.]*|[a-z0-9-]+)(?:[/; ]|$)|https?://[a-z0-9.-]+\.(?:localhost|local|internal|lan|home|test|invalid|example|onion)(?:[/; ]|$)|https?://[^/]*:~i',$decoded))fail(400,'Autorità incorporata non ammessa');
    if($scope==='standard'){
        if($p['scheme']!=='https'||isset($p['query'])||!preg_match('/\.(?:jpe?g|png|webp|avif|gif)$/iD',$path))fail(400,'URL non ammesso in modalità Standard');
        return;
    }
    if(!isset($p['query'])||$p['query']==='')return;
    $keys=explode(' ','w h q v x y width height quality id dpr size resize version ver format fm fit auto crop image img imwidth imdensity imformat');
    if($scope==='advanced')$keys=[...$keys,...explode(' ','bg background rect orient trim pad rotation rotate lossless progressive sharp sharpen blur scale zoom maxwidth maxheight f c a fl gravity g s t imageid fill fill-color fp-x fp-y fp-z facepad')];
    $words=explode(' ','jpg jpeg png webp avif gif auto format compress format,compress compress,format crop clip fill scale max min contain cover inside outside center entropy faces top bottom left right true false lossless progressive low medium high default original clamp fillmax facearea facearea,fill scale-down pad pjpg solid transparent enhance enhance,compress compress,enhance');
    $raw=preg_replace('/&$/D','',strtolower($p['query']));
    $formatFlags=['webp','avif','jpg','jpeg','png','gif'];
    foreach(explode('&',$raw) as $pair){
        if(in_array($pair,$formatFlags,true))continue;
        if(!preg_match('/^([a-z][a-z0-9_-]*)=([a-z0-9.,-]+)$/D',$pair,$m)||!in_array($m[1],$keys,true)||(!preg_match('/^[0-9]{1,12}(?:[.,-][0-9]{1,12})*$/D',$m[2])&&!in_array($m[2],$words,true)))fail(400,'Parametri URL non consentiti');
    }
}
function imageParameters(string $query): array {
    // The source is an opaque raw tail. Never read q/side/gray from $_GET:
    // an origin URL may legitimately contain its own q or other parameters.
    if(!preg_match('~^op=image&q=([0-9]{1,2})&side=([0-9]{1,4})&gray=([01])&(?:scope=(standard|extended|advanced)&)?src=(https?://[^#]+)$~D',$query,$m))fail(400,'Richiesta immagine non valida');
    $q=(int)$m[1];$side=(int)$m[2];$gray=$m[3]==='1';$scope=$m[4]?:'standard';$url=$m[5];
    if($q<10||$q>95||$side>4096)fail(400,'Parametro non valido');
    validateUrl($url,$scope);return [$url,$q,$side,$gray,$scope];
}
// AVIF still image: conservatively require an avif file-type brand and a
// metadata box, reject sequence brands and movie/fragment boxes. Unknown
// or unusual extended-size containers are returned unchanged.
function stillAvif(string $data): bool {
    $len=strlen($data);$avif=false;$meta=false;$mdat=false;
    for($i=0;$i+8<=$len;){
        $size=unpack('N',substr($data,$i,4))[1];$type=substr($data,$i+4,4);
        if($size<8||$size>$len-$i||in_array($type,['moov','moof','trak'],true))return false;
        if($i===0&&$type!=='ftyp')return false;
        if($type==='ftyp'){
            if($i!==0||$size<16||$size>256||($size-16)%4!==0)return false;
            $brands=[substr($data,$i+8,4),...str_split(substr($data,$i+16,$size-16),4)];
            if(in_array('avis',$brands,true)||!in_array('avif',$brands,true))return false;
            $avif=true;
        }
        if($type==='meta')$meta=true;if($type==='mdat')$mdat=true;
        $i+=$size;
    }
    return $i===$len&&$avif&&$meta&&$mdat;
}
function resolvedIp(string $host): string {
    $rows=@dns_get_record($host,DNS_A|DNS_AAAA);
    $ips=[];foreach($rows?:[] as $r){$ip=$r['ip']??$r['ipv6']??null;if(!$ip)continue;if(!publicIp($ip))fail(403,'Destinazione non pubblica');$ips[]=$ip;}
    if(!$ips)fail(502,'Risoluzione DNS non disponibile');
    foreach($ips as $ip)if(!str_contains($ip,':'))return $ip;
    return $ips[0];
}
function redirectTarget(string $base,string $location): string {
    if($location===''||preg_match('/[\x00-\x20\x7f\\\\]/',$location))fail(400,'Redirect non valido');
    $p=parse_url($base);$origin=$p['scheme'].'://'.$p['host'];
    if(str_starts_with($location,'//'))$target=$p['scheme'].':'.$location;
    elseif(preg_match('/^[a-z][a-z0-9+.-]*:/i',$location))$target=$location;
    elseif(str_starts_with($location,'/'))$target=$origin.$location;
    elseif(str_starts_with($location,'?'))$target=$origin.($p['path']??'/').$location;
    else $target=$origin.rtrim(dirname($p['path']??'/'),'/').'/'.$location;
    if($p['scheme']==='https'&&!str_starts_with($target,'https://'))fail(403,'Redirect non sicuro');
    // Resolve literal dot segments without decoding percent escapes. Every hop
    // is independently checked by validateUrl() and resolvedIp().
    $parts=parse_url($target);if(!$parts||!isset($parts['scheme'],$parts['host'])||isset($parts['user'])||isset($parts['pass'])||isset($parts['port'])||isset($parts['fragment']))fail(400,'Redirect non valido');
    $segments=[];foreach(explode('/',$parts['path']??'/') as $segment){if($segment==='.')continue;if($segment==='..'){if(count($segments)>1)array_pop($segments);continue;}$segments[]=$segment;}
    return $parts['scheme'].'://'.$parts['host'].implode('/',$segments).(isset($parts['query'])?'?'.$parts['query']:'');
}
function fetchPublic(string $url,int $max,string $accept,?string $imageScope=null): array {
    if(!extension_loaded('curl'))fail(503,'cURL non disponibile');
    for($hop=0;$hop<=2;$hop++) {
        [$p,$host]=validateUrl($url,$imageScope);$ip=resolvedIp($host);$port=$p['scheme']==='https'?443:80;
        $pin=str_contains($ip,':')?'['.$ip.']':$ip;$body='';$location=null;$type='';$limit=false;$headers=[];
        $ch=curl_init($url);
        curl_setopt_array($ch,[CURLOPT_RESOLVE=>["$host:$port:$pin"],CURLOPT_PROXY=>'',CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTP|CURLPROTO_HTTPS,CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_TIMEOUT=>8,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_ENCODING=>'',CURLOPT_USERAGENT=>'BandwidthHeroNext/0.1',CURLOPT_HTTPHEADER=>['Accept: '.$accept],CURLOPT_HEADERFUNCTION=>function($ch,$line)use(&$location,&$type,&$headers){if(str_starts_with($line,'HTTP/')){$location=null;$type='';$headers=[];}$n=strpos($line,':');if($n!==false){$key=strtolower(trim(substr($line,0,$n)));$value=trim(substr($line,$n+1));$headers[$key]=isset($headers[$key])?$headers[$key].', '.$value:$value;if($key==='location')$location=$value;if($key==='content-type')$type=strtolower(trim(explode(';',$value)[0]));}return strlen($line);},CURLOPT_WRITEFUNCTION=>function($ch,$chunk)use(&$body,&$limit,$max){if(strlen($body)+strlen($chunk)>$max){$limit=true;return 0;}$body.=$chunk;return strlen($chunk);}]);
        $ok=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);
        if($limit)fail(413,'Risorsa troppo grande');if($ok===false)fail(502,'Origine non raggiungibile');
        if(in_array($status,[301,302,303,307,308],true)&&$location&&$hop<2){
            $url=redirectTarget($url,$location);continue;
        }
        if($status!==200)fail(502,'Origine non disponibile');
        $vary=array_filter(array_map('trim',explode(',',strtolower($headers['vary']??''))));
        $cacheable=!isset($headers['set-cookie'])&&!preg_match('/(?:private|no-store|no-cache)/i',$headers['cache-control']??'')&&!array_diff($vary,['accept','accept-encoding','user-agent']);
        return ['body'=>$body,'type'=>$type,'url'=>$url,'cacheable'=>$cacheable];
    }
    fail(502,'Troppi redirect');
}
// A GIF is static only if its block stream is well formed and contains exactly one image descriptor.
function stillGif(string $data): bool {
    $n=strlen($data);if($n<14||!in_array(substr($data,0,6),['GIF87a','GIF89a'],true))return false;
    $flags=ord($data[10]);$i=13+(($flags&128)?3*(1<<(($flags&7)+1)):0);$frames=0;
    while($i<$n){
        $tag=ord($data[$i++]);if($tag===0x3b)return $frames===1&&$i===$n;
        if($tag===0x2c){
            if(++$frames>1||$i+9>$n)return false;$flags=ord($data[$i+8]);$i+=9+(($flags&128)?3*(1<<(($flags&7)+1)):0);
            if($i>=$n)return false;$i++; // LZW code size
        }elseif($tag===0x21){if($i>=$n)return false;if(ord($data[$i++])===0x01)return false;} // Plain Text extension: retain original.
        else return false;
        do{if($i>=$n)return false;$size=ord($data[$i++]);$i+=$size;if($i>$n)return false;}while($size!==0);
    }
    return false;
}
function unchangedImage(string $data,string $mime,string $reason): array {return ['data'=>$data,'mime'=>$mime,'reason'=>$reason];}
function imageResult(string $data,int $q,int $side,bool $gray,int $maxPixels): array {
    $info=@getimagesizefromstring($data);$mime=$info['mime']??'';
    if(!in_array($mime,['image/jpeg','image/png','image/webp','image/avif','image/gif'],true))fail(415,'Formato non ammesso');
    [$w,$h]=$info;if($w<1||$h<1)fail(415,'Dimensioni immagine non valide');
    if($w*$h>$maxPixels)return unchangedImage($data,$mime,'pixel-limit');
    $original=unchangedImage($data,$mime,'unchanged');
    if(($mime==='image/gif'&&!stillGif($data))||($mime==='image/png'&&str_contains($data,'acTL'))||($mime==='image/webp'&&(str_contains($data,'ANIM')||str_contains($data,'ANMF'))))return unchangedImage($data,$mime,'animation');
    // Only decode conservative AVIF still containers; preserve JPEG orientation if EXIF is unavailable.
    if($mime==='image/avif'&&(!function_exists('imagecreatefromavif')||!stillAvif($data)))return unchangedImage($data,$mime,'unsupported-or-animation');
    if($mime==='image/jpeg'&&!function_exists('exif_read_data')&&str_contains($data,"Exif\0\0"))return unchangedImage($data,$mime,'exif');
    if(!function_exists('imagewebp'))fail(503,'GD WebP non disponibile');
    if($w*$h>max(0,memoryBudget()-strlen($data)*3)/12) return unchangedImage($data,$mime,'memory');
    $im=@imagecreatefromstring($data);if(!$im)return unchangedImage($data,$mime,'decode');
    if($mime==='image/jpeg'&&function_exists('exif_read_data')&&str_contains($data,"Exif\0\0")){
        $f=tmpfile();if(!$f)return $original;fwrite($f,$data);$ex=@exif_read_data(stream_get_meta_data($f)['uri']);fclose($f);$o=(int)($ex['Orientation']??1);
        if(in_array($o,[2,4,5,7],true))imageflip($im,in_array($o,[2,5,7],true)?IMG_FLIP_HORIZONTAL:IMG_FLIP_VERTICAL);
        $angle=match($o){3=>180,5=>90,6=>-90,7=>-90,8=>90,default=>0};if($angle){$rot=imagerotate($im,$angle,0);if(!$rot)return $original;$im=$rot;}$w=imagesx($im);$h=imagesy($im);
    }
    if(!imageistruecolor($im))imagepalettetotruecolor($im);imagealphablending($im,false);imagesavealpha($im,true);
    if($side>0&&max($w,$h)>$side){$ratio=$side/max($w,$h);$nw=max(1,(int)round($w*$ratio));$nh=max(1,(int)round($h*$ratio));$dst=imagecreatetruecolor($nw,$nh);imagealphablending($dst,false);imagesavealpha($dst,true);imagecopyresampled($dst,$im,0,0,0,0,$nw,$nh,$w,$h);$im=$dst;}
    if($gray)imagefilter($im,IMG_FILTER_GRAYSCALE);
    ob_start();$ok=@imagewebp($im,null,$q);$out=ob_get_clean();
    if(!$ok||!is_string($out)||strlen($out)<16||substr($out,0,4)!=='RIFF'||strlen($out)>=strlen($data))return unchangedImage($data,$mime,'no-gain');
    return ['data'=>$out,'mime'=>'image/webp','reason'=>'compressed'];
}
function memoryBudget(): int {$s=trim(ini_get('memory_limit')?:'128M');if($s==='-1')return 128*1024*1024;$n=(int)$s;$mul=match(strtolower(substr($s,-1))){'g'=>1073741824,'m'=>1048576,'k'=>1024,default=>1};return max(0,min(128*1024*1024,$n*$mul)-memory_get_usage(true)-8*1024*1024);}
function htmlResult(string $html): array {
    if(!class_exists('DOM\\HTMLDocument'))fail(503,'DOM PHP 8.4 non disponibile');
    $doc=\DOM\HTMLDocument::createFromString($html,LIBXML_NOERROR);
    $title=trim($doc->querySelector('title')?->textContent??'');
    foreach($doc->querySelectorAll('script,style,noscript,svg,iframe,nav,footer,header,aside,form,template,button,video,audio') as $n)$n->remove();
    $root=$doc->querySelector('article')??$doc->querySelector('main')??$doc->body;
    $paragraphs=[];$total=0;
    if($root)foreach($root->querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre,td') as $n){$s=trim(preg_replace('/\s+/u',' ',$n->textContent)??'');if($s===''||$s===end($paragraphs))continue;if(strlen($s)>20000)$s=substr($s,0,20000);$total+=strlen($s);if($total>200000||count($paragraphs)>=800)break;$paragraphs[]=$s;}
    if(!$paragraphs&&$root){$s=trim(preg_replace('/\s+/u',' ',$root->textContent)??'');if($s!=='')$paragraphs[] = substr($s,0,200000);}
    return ['title'=>substr($title,0,500),'paragraphs'=>$paragraphs,'originalBytes'=>strlen($html)];
}
