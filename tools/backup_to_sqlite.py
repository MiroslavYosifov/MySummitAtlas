#!/usr/bin/env python3
"""Convert a Summit-2 application backup into a NEW SQLite migration database.
This is not a raw D1 dump or a Miniflare internal database. Never overwrites output.
"""
import argparse, json, sqlite3, time
from pathlib import Path

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('backup', type=Path)
    p.add_argument('output', type=Path)
    p.add_argument('--owner', required=True, help='New trusted application owner ID')
    p.add_argument('--tombstone', action='append', default=[], help='Explicit missing default entry key; repeat as needed')
    a = p.parse_args()
    if not a.owner.strip(): p.error('Owner cannot be blank')
    if a.output.exists(): p.error('Output already exists; choose a fresh path')
    b = json.loads(a.backup.read_text(encoding='utf-8-sig'))
    if not isinstance(b, dict) or b.get('format') != 'Summit-2' or not isinstance(b.get('workspace'), list) or not isinstance(b.get('canvases'), list) or not isinstance(b.get('simPlan'), dict):
        p.error('Expected an actual Summit-2 JSON backup with workspace, simPlan, canvases')
    entries, canvases = b['workspace'], b['canvases']
    keys = [x['id'] for x in entries]
    canvas_keys = [(c['card'], c['canvas']) for c in canvases]
    if len(set(keys)) != len(keys) or len(set(canvas_keys)) != len(canvas_keys): p.error('Duplicate entry/canvas keys')
    if set(keys) & set(a.tombstone): p.error('Tombstone conflicts with an existing entry')
    def dump(x): return json.dumps(x, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    now = int(time.time() * 1000)
    schema = Path(__file__).resolve().parents[1] / 'database' / 'schema.sql'
    # Exclusive creation prevents accidental overwrite even under concurrent runs.
    a.output.touch(exist_ok=False)
    try:
        db = sqlite3.connect(a.output)
        try:
            db.executescript(schema.read_text())
            with db:
                db.execute('INSERT INTO plans VALUES(?,?,?,?)', (a.owner,1,dump(b['simPlan']),now))
                db.executemany('INSERT INTO workspace_entries VALUES(?,?,?,?,?)', [(a.owner,x['id'],1,dump(x),now) for x in entries]+[(a.owner,k,1,None,now) for k in sorted(set(a.tombstone))])
                db.executemany('INSERT INTO lab_canvases VALUES(?,?,?,?,?,?,?)', [(a.owner,c['card'],c['canvas'],c['title'],1,dump({k:v for k,v in c.items() if k not in ('card','canvas','title')}),now) for c in canvases])
            assert db.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
            counts = {t:db.execute(f'SELECT COUNT(*) FROM {t}').fetchone()[0] for t in ('plans','workspace_entries','lab_canvases','lab_usage','workspace_recovery')}
        finally: db.close()
    except BaseException:
        a.output.unlink(missing_ok=True)
        raise
    print(json.dumps({'row_counts':counts,'warning':'Logical import only: original revisions, timestamps, deleted/default tombstones, lab_usage and recovery rows cannot be inferred. Newly empty ledger does not mean zero prior usage. Review against source validation and a real backup before use.'}, indent=2))
if __name__ == '__main__': main()
