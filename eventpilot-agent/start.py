"""Local EventPilot service. Python 3.9+ standard library."""
import os, math, threading, json, getpass, webbrowser, sys
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib import request,error,parse

ROOT=Path(__file__).resolve().parent
HOST='127.0.0.1:8765'
MODEL='gemma-4-26b-a4b-it'
PUBLIC={'scheduler.js','workspace.js','workspace.css','case.html','docs/project-design.md','index.html','app.js','review.js','styles.css','data/mouse-festival.json','data/singing-contest-workflow.json'}
class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*args): return None

base='https://air.cgu.edu.tw/mercuryapi/v1'
slots=threading.BoundedSemaphore(4)
sources=[
 '企畫書／市集與影展：3/30、3/31 市集 12:00–20:30，影展 18:00–21:00，共用文物館外廣場。',
 '企畫書／收尾：4/1 市集和音樂會 20:30 結束，20:30 起封箱、場復。分區及人力待確認。',
 '成果報告／人力：工作人員 20 人，未提供逐人時段與各站需求，應落實報班與簽到。',
 '成果報告／決算：預算 230,500 元，實支 231,193 元，超支 693 元由學生會自籌。企畫書預算 262,500 元，版本差待核對。',
 '成果報告／動線：音樂會手環機制有 17% 不滿意，建議分開有票及無票動線。']
def call(path,payload):
    req=request.Request(base+path,data=json.dumps(payload).encode(),headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
    with request.build_opener(NoRedirect()).open(req,timeout=70) as res:
        return json.loads(res.read(2000000))

def generate(prompt):
    query=prompt.split('。')[0]
    with slots:
        rows=call('/embeddings',dict(model='bge-m3',input=[query]+sources))['data']
        def unit(row):
            vec=row['embedding']
            norm=math.hypot(*vec)
            if len(vec)!=1024 or not math.isfinite(norm) or not norm:raise ValueError()
            return [x/norm for x in vec]
        if sorted(x['index'] for x in rows)!=list(range(len(sources)+1)):raise ValueError()
        q,*vectors=[unit(r) for r in sorted(rows,key=lambda r:r['index'])]
        ranking=sorted(range(len(sources)),key=lambda i:sum(a*b for a,b in zip(q,vectors[i])),reverse=True)
        evidence='\n'.join(sources[i] for i in ranking[:2])
        content=prompt+'\n以下為歷史資料，請與表單假設分開敘述，並標明來源。\n'+evidence
        result=call('/chat/completions',dict(model=MODEL,messages=[dict(role='user',content=content)],stream=False))
        message=result['choices'][0]['message']['content']
        if not isinstance(message,str) or not message.strip():raise ValueError()
        return dict(text=message.replace(token,'[redacted]'),prompt=content,model=MODEL)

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
        if self.path=='/sources' and self.headers.get('Host')==HOST:return self.reply(200,sources)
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
        try:self.reply(200,generate(prompt))
        except error.HTTPError as e:self.reply(502,dict(error=f'API 回傳 {e.code}，請核對網址、授權與額度。'))
        except Exception:self.reply(502,dict(error='請檢查網路、模型名稱及回傳格式。試算仍可使用。'))
if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
    token=''
    if '--legacy-ai' in sys.argv:
        print('長庚 MercuryAPI',base)
        token=os.environ.get('MERCURY_API_KEY','').strip()
        if not token:
            if not sys.stdin.isatty():sys.exit('請從終端機執行或設定 MERCURY_API_KEY')
            token=getpass.getpass('Mercury API Key（輸入不顯示，直接 Enter 離線操作） ').strip()
    print('http://'+HOST,'  Ctrl+C 結束')
    if '--offline' not in sys.argv:webbrowser.open('http://'+HOST)
    server.serve_forever()
