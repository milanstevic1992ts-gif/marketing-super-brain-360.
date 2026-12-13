import tempfile, sqlite3, subprocess, sys, json, hashlib, concurrent.futures
from pathlib import Path
from store import Store, Conflict

results = []
def check(name, condition):
    assert condition, name
    results.append(name)
def rejects(fn, error=Conflict):
    try: fn()
    except error: return True
    return False

with tempfile.TemporaryDirectory() as tmp:
    p = Path(tmp)/'brain.db'
    s = Store(p)
    check('first commit', s.commit('demo','job',0,'e1',{'state':'draft'}) == 1)
    check('idempotent replay', s.commit('demo','job',0,'e1',{'state':'draft'}) == 1)
    check('changed replay rejected', rejects(lambda:s.commit('demo','job',0,'e1',{'state':'different'})))
    check('stale revision rejected', rejects(lambda:s.commit('demo','job',0,'e2',{})))
    check('scope isolation', s.read('other','job') is None)
    check('scope distinct event', s.commit('other','job',0,'e1',{}) == 1)
    s.close(); s = Store(p)
    check('reopen persists', s.read('demo','job') == (1,{'state':'draft'}))
    def compete(i):
        c=Store(p)
        try: return c.commit('demo','job',1,'race'+str(i),{'winner':i})
        except Conflict: return None
        finally: c.close()
    with concurrent.futures.ThreadPoolExecutor(2) as pool: outcomes=list(pool.map(compete,[1,2]))
    check('concurrent CAS one winner', outcomes.count(2)==1 and outcomes.count(None)==1)
    check('version after race', s.read('demo','job')[0]==2)
    child="import sqlite3,os,sys; c=sqlite3.connect(sys.argv[1]); c.execute('BEGIN IMMEDIATE'); c.execute(\"UPDATE records SET payload='broken' WHERE scope='demo'\"); os._exit(77)"
    check('process crash simulated',subprocess.run([sys.executable,'-c',child,str(p)]).returncode==77)
    check('uncommitted write rolled back',s.read('demo','job')[0]==2)
    with concurrent.futures.ThreadPoolExecutor(1) as pool: pass
    dest=Path(tmp)/'backup.db'; sha=s.backup(dest)
    check('backup checksum',sha==hashlib.sha256(dest.read_bytes()).hexdigest())
    check('backup cannot overwrite',rejects(lambda:s.backup(dest),FileExistsError))
    check('backup cannot target original',rejects(lambda:s.backup(p),ValueError))
    restored=Store(dest)
    check('isolated restore record',restored.read('demo','job')==s.read('demo','job'))
    check('restore retains event history',restored.commit('demo','job',0,'e1',{'state':'draft'})==1)
    restored.close()
    s.db.execute("UPDATE records SET payload='corrupt' WHERE scope='other'")
    check('corrupt record fails closed',rejects(lambda:s.read('other','job')))
    s.close()
    c=sqlite3.connect(p); c.execute('PRAGMA user_version=99'); c.close()
    check('unknown schema rejected',rejects(lambda:Store(p)))
print(json.dumps({'passed':len(results),'total':len(results),'tests':results,'sqlite':sqlite3.sqlite_version},indent=2))
