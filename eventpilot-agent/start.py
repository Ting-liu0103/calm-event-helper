"""Local EventPilot service. Python 3.9+ standard library."""
import json, getpass, webbrowser, sys
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib import request,error,parse

ROOT=Path(__file__).resolve().parent
HOST='127.0.0.1:8765'
MODEL='gemma-4-26b-a4b-it'
PUBLIC={'docs/project-design.md','index.html','app.js','review.js','styles.css','data/mouse-festival.json','data/singing-contest-workflow.json'}
class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*args): return None

def generate(prompt):
    body=json.dumps(dict(model=MODEL,messages=[dict(role='user',content=prompt)],stream=False)).encode()
    req=request.Request(endpoint,data=body,headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
    with request.build_opener(NoRedirect()).open(req,timeout=65) as res:
        data=json.loads(res.read(2000000))
    message=data['choices'][0]['message']['content']
    if not isinstance(message,str) or not message.strip(): raise ValueError()
    return message.replace(token,'[redacted]')

class Handler(BaseHTTPRequestHandler):
    def reply(self,status,body,mime='application/json'):
        if not isinstance(body,bytes):body=json.dumps(body).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        path=self.path.split('?')[0][1:] or 'index.html'
        if path not in PUBLIC or self.headers.get('Host')!=HOST:return self.reply(404,{})
        self.reply(200,(ROOT/path).read_bytes(),{'js':'application/javascript','html':'text/html','css':'text/css','md':'text/plain'}.get(path.split('.')[-1],'application/json'))
    def do_POST(self):
        if self.path!='/review' or self.headers.get('Host')!=HOST or self.headers.get('Origin')!='http://'+HOST or self.headers.get_content_type()!='application/json':
            return self.reply(403,{})
        try:
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<=16000:raise ValueError()
            prompt=json.loads(self.rfile.read(size))['prompt']
            if not isinstance(prompt,str) or not prompt.strip(): raise ValueError()
        except Exception:return self.reply(400,dict(error='摘要格式錯誤'))
        if not token:return self.reply(503,dict(error='尚未設定金鑰，請重新啟動 start.py。'))
        try:self.reply(200,dict(text=generate(prompt)))
        except error.HTTPError as e:self.reply(502,dict(error=f'API 回傳 {e.code}，請核對網址、授權與額度。'))
        except Exception:self.reply(502,dict(error='請檢查網路、模型名稱及回傳格式。試算仍可使用。'))
if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
    token=''
    if '--offline' not in sys.argv:
        url=input('平台官方 HTTPS Base URL（含 /v1，留空使用離線試算） ').strip().rstrip('/')
        if url:
            u=parse.urlsplit(url)
            if u.scheme!='https' or not u.hostname or u.username or u.query or u.fragment or not u.path.endswith('/v1'):sys.exit('請輸入官方 https 網址並以 /v1 結尾')
            endpoint=url+'/chat/completions'
            print('請確認金鑰傳送目的地',endpoint)
            token=getpass.getpass('API Key（輸入不顯示） ').strip()
    print('http://'+HOST,'  Ctrl+C 結束')
    if '--offline' not in sys.argv:webbrowser.open('http://'+HOST)
    server.serve_forever()
