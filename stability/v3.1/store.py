import json, sqlite3, hashlib, os
from contextlib import contextmanager
from pathlib import Path

class Conflict(RuntimeError): pass

def encode(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False)

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

class Store:
    def __init__(self, path):
        self.path = Path(path)
        self.db = sqlite3.connect(path, timeout=5, isolation_level=None)
        self.db.execute('PRAGMA journal_mode=WAL')
        self.db.execute('PRAGMA synchronous=FULL')
        self.db.execute('PRAGMA foreign_keys=ON')
        with self.tx():
            v = self.db.execute('PRAGMA user_version').fetchone()[0]
            if v not in (0, 1): raise Conflict('unsupported schema')
            self.db.execute('CREATE TABLE IF NOT EXISTS records (scope TEXT, key TEXT, version INTEGER NOT NULL, payload TEXT NOT NULL, hash TEXT NOT NULL, PRIMARY KEY(scope,key))')
            self.db.execute('CREATE TABLE IF NOT EXISTS events (scope TEXT, event TEXT, key TEXT NOT NULL, expected INTEGER NOT NULL, payload TEXT NOT NULL, version INTEGER NOT NULL, PRIMARY KEY(scope,event))')
            self.db.execute('PRAGMA user_version=1')

    @contextmanager
    def tx(self):
        self.db.execute('BEGIN IMMEDIATE')
        try:
            yield
            self.db.execute('COMMIT')
        except BaseException:
            if self.db.in_transaction: self.db.execute('ROLLBACK')
            raise

    def read(self, scope, key):
        row = self.db.execute('SELECT version,payload,hash FROM records WHERE scope=? AND key=?',(scope,key)).fetchone()
        if row is None: return None
        if digest(row[1]) != row[2]: raise Conflict('checksum mismatch')
        return row[0], json.loads(row[1])

    def commit(self, scope, key, expected, event, value):
        if not all(isinstance(x,str) and x.strip() for x in (scope,key,event)) or type(expected) is not int or expected < 0: raise ValueError('invalid identity')
        payload = encode(value)
        with self.tx():
            old = self.db.execute('SELECT key,expected,payload,version FROM events WHERE scope=? AND event=?',(scope,event)).fetchone()
            if old:
                if old[:3] != (key,expected,payload): raise Conflict('event reused')
                return old[3]
            prior = self.read(scope,key)
            if (prior[0] if prior else 0) != expected: raise Conflict('stale version')
            version = expected + 1
            self.db.execute('INSERT INTO records VALUES (?,?,?,?,?) ON CONFLICT(scope,key) DO UPDATE SET version=excluded.version,payload=excluded.payload,hash=excluded.hash',(scope,key,version,payload,digest(payload)))
            self.db.execute('INSERT INTO events VALUES (?,?,?,?,?,?)',(scope,event,key,expected,payload,version))
            return version

    def backup(self, target):
        target = Path(target)
        if target.resolve() == self.path.resolve(): raise ValueError('same database')
        fd = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        os.close(fd)
        try:
            dest = sqlite3.connect(target)
            try:
                self.db.backup(dest)
                if dest.execute('PRAGMA integrity_check').fetchone()[0] != 'ok': raise Conflict('backup integrity')
            finally: dest.close()
            return hashlib.sha256(target.read_bytes()).hexdigest()
        except BaseException:
            target.unlink(missing_ok=True)
            raise

    def close(self): self.db.close()
