<?php
declare(strict_types=1);
// Only the current fixed-window counter is persisted, never URLs or images.
final class FeatherTrimRateLimiter {
    private string $path;
    public function __construct(private readonly array $cfg){
        $dir=rtrim($cfg['rate_dir'],'/\\');
        if($dir===''||!str_starts_with($dir,DIRECTORY_SEPARATOR))fail(503,'Rate limiter: absolute path required');
        $root=realpath($_SERVER['DOCUMENT_ROOT']??'')?:null;
        if(!is_dir($dir)&&!@mkdir($dir,0700,true)&&!is_dir($dir))fail(503,'Rate limiter directory not writable');
        $real=realpath($dir);
        if(!$real||is_link($dir)||($root&&($real===$root||str_starts_with($real,$root.DIRECTORY_SEPARATOR)))||!is_writable($real))fail(503,'Rate limiter: use a private writable directory');
        if(function_exists('posix_geteuid')&&fileowner($real)!==posix_geteuid())fail(503,'Invalid rate limiter owner');
        if((fileperms($real)&0077)!==0&&!@chmod($real,0700))fail(503,'Unsafe rate limiter permissions');
        $this->path=$real.'/.rate';
    }
    private function locked(bool $consume): void {
        if(is_link($this->path)||(file_exists($this->path)&&!is_file($this->path)))fail(503,'Invalid rate limiter file');
        $f=@fopen($this->path,'c+b');if(!$f)fail(503,'Rate limiter unavailable');
        try{
            if(!flock($f,LOCK_EX))fail(503,'Rate limiter busy');
            if(!@chmod($this->path,0600))fail(503,'Unsafe rate limiter file permissions');
            $raw=stream_get_contents($f,256);if($raw===false||!feof($f))fail(503,'Invalid rate limiter state');
            $window=intdiv(time(),60);$count=0;
            if($raw!==''){
                $state=json_decode($raw,true);
                if(!is_array($state)||!is_int($state['window']??null)||!is_int($state['count']??null)||$state['count']<0)fail(503,'Invalid rate limiter state');
                if($state['window']===$window)$count=$state['count'];
            }
            if(!$consume)return;
            if($count >= $this->cfg['requests_per_minute'])fail(429,'Rate limit reached');
            $data=json_encode(['window'=>$window,'count'=>$count+1],JSON_THROW_ON_ERROR);
            if(!rewind($f)||!ftruncate($f,0)||fwrite($f,$data)!==strlen($data)||!fflush($f))fail(503,'Rate limiter unavailable');
        }finally{flock($f,LOCK_UN);fclose($f);}
    }
    public function check(): void {$this->locked(false);}
    public function consume(): void {$this->locked(true);}
}
