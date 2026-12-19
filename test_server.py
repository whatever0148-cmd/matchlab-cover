import json, tempfile, threading, unittest, http.client
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import server

def gift(i='A',v=0,a=150,c=True):
    return dict(type='give',id=i,version=v,amount=a,covered=c)

class Tests(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db=Path(folder.name)/'test.sqlite3'
        server.initialize(self.db)

    def act(self,a=None):
        return server.transact(self.db,a)

    def test_commitments(self):
        self.assertEqual(self.act(),dict(version=0,grant=30000,overhead=10000,receipts=[]))
        self.act(dict(type='configure',grant=135,overhead=100,version=0))
        s=self.act(gift(v=1))
        self.assertEqual(s['receipts'][0]['fee'],35)
        self.assertEqual(self.act(gift(v=1)),s)
        for a in [gift(v=2,c=False),gift('B',2),gift('B',0),dict(type='configure',grant=134,overhead=100,version=2)]:
            with self.assertRaises(server.Invalid): self.act(a)
        self.act(dict(type='reverse',version=2,id='A'))
        with self.assertRaises(server.Invalid): self.act(gift('B',3))
        s=self.act(gift('B',3,149,False))
        self.assertEqual(s['receipts'][1]['fee'],34)
        self.assertTrue(s['receipts'][0]['reversed'])
        server.initialize(self.db)
        self.assertEqual(self.act(),s)
        self.assertEqual(self.act(dict(type='reset',version=4))['version'],5)
        self.assertEqual(self.act()['receipts'],[])

    def test_inputs(self):
        for a in [gift(a=True),gift(a=100.5),gift(a=99),gift(a=1000001),gift(c=1),gift('X'*65),gift(''),gift('bad*'),gift(v=False),[],{},dict(type='configure',grant=-1,overhead=0,version=0),dict(type='configure',grant=0,overhead=100000001,version=0)]:
            with self.assertRaises(server.Invalid): self.act(a)
        self.act(dict(type='configure',grant=0,overhead=100000000,version=0))
        self.act(gift('x'*64,1,1000000,False))
        self.act(gift('z',2,100,False))

    def test_race(self):
        self.act(dict(type='configure',grant=35,overhead=0,version=0))
        barrier=threading.Barrier(8)
        def run(i):
            barrier.wait()
            try:
                self.act(gift(str(i),1))
                return 200
            except server.Invalid as e:
                return e.status
        with ThreadPoolExecutor(8) as pool:
            self.assertEqual(sorted(pool.map(run,range(8))),[200]+[409]*7)
        self.assertEqual(len(self.act()['receipts']),1)

    def test_same_receipt_concurrently_and_after_reversal(self):
        barrier=threading.Barrier(6)
        def retry(_):
            barrier.wait(timeout=5)
            return self.act(gift())
        with ThreadPoolExecutor(6) as pool:
            states=list(pool.map(retry,range(6)))
        self.assertTrue(all(s==states[0] for s in states))
        self.assertEqual(states[0]['version'],1)
        self.assertEqual(len(states[0]['receipts']),1)
        reversed_state=self.act(dict(type='reverse',version=1,id='A'))
        self.assertTrue(reversed_state['receipts'][0]['reversed'])
        self.assertEqual(self.act(gift()),reversed_state)
        self.assertEqual(self.act(dict(type='reverse',version=2,id='A')),reversed_state)
        with self.assertRaises(server.Invalid) as e:
            self.act(gift(a=151,v=2))
        self.assertEqual(e.exception.status,409)
        self.assertEqual(self.act(),reversed_state)

    def test_receipt_before_commit_failure(self):
        # A failed second write must roll back the earlier receipt insert.
        with server.sqlite3.connect(self.db) as db:
            db.execute("CREATE TRIGGER fail_version BEFORE UPDATE ON config "
                       "BEGIN SELECT RAISE(ABORT,'test failure'); END")
        try:
            with self.assertRaises(server.sqlite3.IntegrityError):
                self.act(gift())
            self.assertEqual(self.act()['receipts'],[])
            self.assertEqual(self.act()['version'],0)
            with db:
                db.execute('DROP TRIGGER fail_version')
            self.assertEqual(self.act(gift())['version'],1)
        finally:
            db.close()

    def test_http(self):
        host=server.create(self.db)
        threading.Thread(target=host.serve_forever,daemon=True).start()
        self.addCleanup(host.server_close)
        self.addCleanup(host.shutdown)
        def req(method,path,status,origin=None,body=None,kind='application/json',raw=None):
            c=http.client.HTTPConnection(host.host,timeout=5)
            headers={'Content-Type':kind}
            if origin!='':
                headers['Origin']=origin or 'http://'+host.host
            c.request(method,path,json.dumps(body) if raw is None else raw,headers=headers)
            r=c.getresponse()
            self.assertEqual(r.status,status)
            data=json.loads(r.read())
            c.close()
            return data
        req('GET','/server.py',404)
        req('GET','/../server.py',404)
        req('POST','/api/action',403,'https://example.com',gift())
        req('POST','/api/action',403,'',gift())
        req('POST','/api/action',415,body=gift(),kind='text/plain')
        req('POST','/api/action',400,raw=b'{"type":"give"')
        req('POST','/api/action',413,raw=b' '*4097)
        req('POST','/api/action',400,body=dict(gift(),fee=0))
        req('POST','/api/action',400,body={'type':'charge.succeeded','version':0})
        req('POST','/webhooks/stripe',404,body=gift())
        req('POST','/api/action',404,body=dict(type='reverse',id='A',version=0))
        self.assertEqual(req('GET','/api/state',200)['receipts'],[])
        req('POST','/api/action',400)
        created=req('POST','/api/action',200,body=gift(),kind='application/json; charset=utf-8')
        self.assertEqual(created,self.act())
        self.assertEqual(created,req('POST','/api/action',200,body=gift()))
        req('POST','/api/action',409,body=gift('b'))
        self.assertEqual(req('GET','/api/state',200)['version'],1)
if __name__=='__main__':
    unittest.main()
