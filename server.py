"""Local simulated gift ledger. Run python3 server.py --open."""
import argparse
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import re
import sqlite3
import tempfile
from urllib.parse import urlsplit
import webbrowser

BASE = Path(__file__).resolve().parent
FILES = {'sample-gifts.csv', 'index.html', 'sponsor.html', 'styles.css', 'dog.jpg', 'sponsor.css', 'app.js', 'sponsor.js', 'favicon.svg'}
FIELDS = {'give': {'id','amount','covered'}, 'configure': {'grant','overhead'},
          'reverse': {'id'}, 'reset': set()}

class Invalid(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status

def storage():
    folder = Path(tempfile.gettempdir()) / ('matchlab-demo-' + str(os.getuid()))
    folder.mkdir(mode=0o700, exist_ok=True)
    if folder.is_symlink() or folder.stat().st_uid != os.getuid() or folder.stat().st_mode & 0o077:
        raise RuntimeError("Unsafe demo data folder")
    return folder / 'ledger.sqlite3'

def initialize(path):
    db = sqlite3.connect(path)
    try:
        db.executescript("""
          CREATE TABLE IF NOT EXISTS config (singleton INTEGER PRIMARY KEY, budget INTEGER, overhead INTEGER, version INTEGER);
          INSERT OR IGNORE INTO config VALUES(1,30000,10000,0);
          CREATE TABLE IF NOT EXISTS gifts (id TEXT PRIMARY KEY, amount INTEGER, fee INTEGER, covered INTEGER, reversed INTEGER, at TEXT);
        """)
    finally:
        db.close()

def state(db):
    grant, overhead, version = db.execute("SELECT budget,overhead,version FROM config").fetchone()
    receipts = [dict(id=i,amount=a,fee=f,covered=bool(c),reversed=bool(r),at=t)
                for i,a,f,c,r,t in db.execute("SELECT * FROM gifts ORDER BY rowid")]
    return dict(grant=grant,overhead=overhead,version=version,receipts=receipts)

def validate(a):
    if type(a) is not dict or type(a.get('type')) is not str or a['type'] not in FIELDS:
        raise Invalid("Unknown action.")
    if set(a) != FIELDS[a['type']] | {'type','version'}:
        raise Invalid("Unexpected or missing fields.")
    for name,low,high in [('grant',0,10**8),('overhead',0,10**8),('amount',100,10**6),('version',0,2**63-1)]:
        if name in a and (type(a[name]) is not int or not low <= a[name] <= high):
            raise Invalid('Invalid '+name+'.')
    if 'id' in a and (type(a['id']) is not str or not re.fullmatch('[a-zA-Z0-9_-]{1,64}',a['id'])):
        raise Invalid("Invalid receipt ID.")
    if 'covered' in a and type(a['covered']) is not bool:
        raise Invalid("Covered must be true or false.")

def transact(path, action=None):
    if action is not None:
        validate(action)
    db = sqlite3.connect(path,timeout=8)
    try:
        db.execute('BEGIN IMMEDIATE' if action is not None else 'BEGIN')
        s = state(db)
        if action is None:
            return s
        a, op = action, action['type']
        old = next((x for x in s['receipts'] if x['id']==a.get('id')),None)
        if old and op=='give':
            if (old['amount'],old['covered'])==(a['amount'],a['covered']):
                return s
            raise Invalid("Receipt ID already used with different details.",409)
        if a['version']!=s['version']:
            raise Invalid("Another tab updated the campaign. Refresh before trying again.",409)
        costs = sum(x['fee'] for x in s['receipts'] if x['covered'])
        if op=='give':
            fee=(a['amount']*3+50)//100+30
            if a['covered'] and s['overhead']+costs+fee>s['grant']:
                raise Invalid("Sponsor funds cannot cover this gift. Review ordinary giving instead.",409)
            db.execute("INSERT INTO gifts VALUES(?,?,?,?,0,?)",
                       (a['id'],a['amount'],fee,a['covered'],datetime.now(timezone.utc).isoformat()))
        elif op=='configure':
            if costs and a['grant']<a['overhead']+costs:
                raise Invalid("This change would break existing fee commitments.",409)
            db.execute("UPDATE config SET budget=?,overhead=?",(a['grant'],a['overhead']))
        elif op=='reverse':
            if not old:
                raise Invalid("Unknown receipt.",404)
            if old['reversed']:
                return s
            db.execute("UPDATE gifts SET reversed=1 WHERE id=?",(a['id'],))
        else:
            db.execute("DELETE FROM gifts")
            db.execute("UPDATE config SET budget=30000,overhead=10000")
        db.execute("UPDATE config SET version=version+1")
        result = state(db)
        db.commit()
        return result
    finally:
        db.close()

class Handler(BaseHTTPRequestHandler):
    def send_data(self, body, status=200, mime='application/json'):
        if type(body) is not bytes:
            body=json.dumps(body).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Referrer-Policy','no-referrer')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        try:
            origin=self.headers.get('Origin')
            if self.headers.get('Host') != self.server.host or (origin and origin!='http://'+self.server.host):
                raise Invalid("Local requests only.",403)
            route=urlsplit(self.path).path
            if self.command=='POST':
                if route!='/api/action':
                    raise Invalid("Not found.",404)
                if origin!='http://'+self.server.host:
                    raise Invalid("Local browser origin required.",403)
                if self.headers.get_content_type()!='application/json':
                    raise Invalid("Use JSON.",415)
                size=int(self.headers.get('Content-Length','0'))
                if not 0<size<=4096:
                    raise Invalid("Invalid body length.",413)
                action=json.loads(self.rfile.read(size))
                validate(action)
                self.send_data(transact(self.server.db,action))
            elif route=='/api/state':
                self.send_data(transact(self.server.db))
            else:
                name='index.html' if route=='/' else route[1:]
                file=BASE/name
                if name not in FILES or not file.is_file() or file.is_symlink():
                    raise Invalid("Not found.",404)
                self.send_data(file.read_bytes(),mime=mimetypes.guess_type(name)[0])
        except Invalid as exc:
            self.send_data({'error':str(exc)},exc.status)
        except (ValueError,RecursionError):
            self.send_data({'error':'Invalid request.'},400)
        except (sqlite3.Error,OSError):
            self.send_data({'error':'Local storage unavailable. Retry.'},503)

    do_POST=do_GET

def create(path):
    initialize(path)
    srv=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    srv.host='127.0.0.1:'+str(srv.server_port)
    srv.db=path
    return srv

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--open',action='store_true')
    opts=parser.parse_args()
    with create(storage()) as server:
        url='http://'+server.host+'/'
        print('Simulation only. Open',url,'and keep this terminal open. Ctrl+C stops the demo.',flush=True)
        if opts.open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
