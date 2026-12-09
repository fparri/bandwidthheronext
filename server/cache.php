<?php
declare(strict_types=1);
final class FeatherTrimCache {
    private string $dir;
    public function __construct(private readonly array $cfg){
        $this->dir=rtrim($cfg['cache_dir'],'/\\');
        if($this->dir===''||!str_starts_with($this->dir,DIRECTORY_SEPARATOR))fail(503,'Cache: absolute path required');
        $root=realpath($_SERVER['DOCUMENT_ROOT']??'')?:null;
        if(!is_dir($this->dir)&&!@mkdir($this->dir,0700,true)&&!is_dir($this->dir))fail(503,'Cache not writable');
        $real=realpath($this->dir);
        if(!$real||is_link($this->dir)||($root&&($real===$root||str_starts_with($real,$root.DIRECTORY_SEPARATOR)))||!is_writable($real))fail(503,'Cache: use a private writable directory');
        if(function_exists('posix_geteuid')&&fileowner($real)!==posix_geteuid())fail(503,'Invalid cache owner');
        if((fileperms($real)&0077)!==0&&!@chmod($real,0700))fail(503,'Unsafe cache permissions');
        $this->dir=$real;
    }
    private function locked(callable $fn): mixed {
        $f=@fopen($this->dir.'/.lock','c+');if(!$f||!flock($f,LOCK_EX))fail(503,'Cache busy');
        try{return $fn();}finally{flock($f,LOCK_UN);fclose($f);}
    }
    private function path(string $key): string {return $this->dir.'/'.hash('sha256',$key).'.bin';}
    private function files(): array {return glob($this->dir.'/*.bin')?:[];}
    public function rate(): void {$this->locked(function(){
        $p=$this->dir.'/.rate';$window=intdiv(time(),60);$r=json_decode((string)@file_get_contents($p),true);$count=($r['window']??-1)===$window?(int)($r['count']??0):0;
        if($count >= $this->cfg['requests_per_minute'])fail(429,'Rate limit reached');
        if(@file_put_contents($p,json_encode(['window'=>$window,'count'=>$count+1]))===false)fail(503,'Rate limiter unavailable');
    });}
    private function cleanup(bool $force=false, ?string $keep=null): void {
        $mark=$this->dir.'/.gc';clearstatcache(true,$mark);
        if(!$force && is_file($mark)&&time()-(int)filemtime($mark)<$this->cfg['gc_interval'])return;
        $now=time();$items=[];$size=0;
        foreach($this->files() as $p){$t=@filemtime($p);$n=@filesize($p);if($t===false||$n===false)continue;if($now-$t>=$this->cfg['ttl']){@unlink($p);continue;}$items[$p]=[$t,$n];$size+=$n;}
        uasort($items,fn($a,$b)=>$a[0]<=>$b[0]);if($keep!==null&&isset($items[$keep])){$last=$items[$keep];unset($items[$keep]);$items[$keep]=$last;}
        foreach($items as $p=>[$t,$n]){if($size<=$this->cfg['max_cache'])break;if(@unlink($p))$size-=$n;}
        @touch($mark);
    }
    public function get(string $key): ?array {return $this->locked(function()use($key){
        $this->cleanup();$p=$this->path($key);clearstatcache(true,$p);if(!is_file($p))return null;if(time()-(int)filemtime($p)>=$this->cfg['ttl']){@unlink($p);return null;}
        $f=@fopen($p,'rb');if(!$f)return null;try{$head=fgets($f,4096);$meta=json_decode((string)$head,true);$body=stream_get_contents($f,$this->cfg['max_input']+1);if(!is_array($meta)||!is_string($body)||strlen($body)<1||strlen($body)>$this->cfg['max_input']||!in_array($meta['mime']??'',['image/webp','image/jpeg','image/png','image/gif','image/avif'],true)||!is_int($meta['original']??null)||$meta['original']<strlen($body))return null;return [...$meta,'data'=>$body];}finally{fclose($f);}
    });}
    public function put(string $key,array $value): void {$this->locked(function()use($key,$value){
        $bytes=json_encode(['mime'=>$value['mime'],'original'=>$value['original'],'reason'=>$value['reason']??'unchanged'])."\n".$value['data'];if(strlen($bytes)>$this->cfg['max_cache'])return;
        $tmp=tempnam($this->dir,'.tmp-');if(!$tmp)return;try{if(file_put_contents($tmp,$bytes)===strlen($bytes)){chmod($tmp,0600);rename($tmp,$this->path($key));}}finally{if(is_file($tmp))@unlink($tmp);}$this->cleanup(true,$this->path($key));
    });}
    // Authenticated, on-demand inspection only; no scan on the image hot path.
    public function info(): array {return $this->locked(function(){
        $now=time();$count=0;$bytes=0;$expired=0;
        foreach($this->files() as $p){clearstatcache(true,$p);$n=@filesize($p);$t=@filemtime($p);if($n===false||$t===false)continue;$count++;$bytes+=$n;if($now-$t>=$this->cfg['ttl'])$expired++;}
        return ['path'=>$this->dir,'files'=>$count,'bytes'=>$bytes,'expiredFiles'=>$expired];
    });}
    public function purge(): int {return $this->locked(function(){$n=0;foreach($this->files() as $p)if(@unlink($p))$n++;return $n;});}
}
