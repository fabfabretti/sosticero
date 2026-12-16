"""One-time, explicitly targeted attribution of existing manual balances."""
import argparse
import json
import sqlite3


def attribute(database, identities, account_id, *, check=False):
    with sqlite3.connect(f'file:{identities}?mode=ro', uri=True) as auth:
        rows = auth.execute('SELECT id, username, name FROM accounts WHERE id=? AND name=?', (account_id, 'Fabiola Fabretti')).fetchall()
        matches = auth.execute('SELECT count(*) FROM accounts WHERE name=?', ('Fabiola Fabretti',)).fetchone()[0]
    if len(rows) != 1 or matches != 1:
        raise ValueError('Account Fabiola Fabretti non verificato o ambiguo.')
    author = dict(zip(('id', 'username', 'name'), rows[0]))
    with sqlite3.connect(f'file:{database}?mode={"ro" if check else "rw"}', uri=True) as db:
        if not check:
            db.execute('BEGIN IMMEDIATE')
        row = db.execute("SELECT value FROM documents WHERE key='state'").fetchone()
        if not row:
            raise ValueError('Dati operativi non trovati.')
        state = json.loads(row[0])
        creators = state.setdefault('manualPermitCreators', {})
        missing = [key for key in state.get('manualPermits', {}) if key not in creators]
        if not check and missing:
            creators.update({key: author for key in missing})
            db.execute("UPDATE documents SET value=? WHERE key='state'", (json.dumps(state),))
        return len(missing)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('database')
    parser.add_argument('identities')
    parser.add_argument('account_id')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    print(f'{attribute(args.database, args.identities, args.account_id, check=args.check)} saldi senza autore')
