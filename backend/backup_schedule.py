"""Scheduled database backups in the school's local time zone."""
import asyncio
from contextlib import asynccontextmanager, nullcontext
from datetime import datetime, time, timedelta
import fcntl
import os
import re
from zoneinfo import ZoneInfo
from . import backup

ROME = ZoneInfo('Europe/Rome')


def validate(value):
    if not isinstance(value, dict) or set(value) not in ({'frequency', 'time', 'weekday'}, {'frequency', 'time', 'weekday', 'enabled'}):
        raise ValueError('Programmazione backup non valida.')
    frequency, hour, weekday = value['frequency'], value['time'], value['weekday']
    if frequency not in ('disabled', 'daily', 'weekly') or not isinstance(hour, str) or not re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d', hour):
        raise ValueError('Programmazione backup non valida.')
    if type(weekday) is not int or not 0 <= weekday <= 6:
        raise ValueError('Giorno backup non valido.')
    if 'enabled' in value and type(value['enabled']) is not bool:
        raise ValueError('Stato backup non valido.')
    return {**dict(frequency=frequency, time=hour, weekday=weekday), **({'enabled': value['enabled']} if 'enabled' in value else {})}


def due(config, last_success, now, configured_at=None):
    if not config or config['frequency'] == 'disabled' or config.get('enabled') is False:
        return False
    hour, minute = map(int, config['time'].split(':'))
    scheduled = datetime.combine(now.date(), time(hour, minute), ROME)
    if config['frequency'] == 'weekly':
        scheduled -= timedelta(days=(now.weekday() - config['weekday']) % 7)
        if scheduled > now:
            scheduled -= timedelta(days=7)
    elif scheduled > now:
        scheduled -= timedelta(days=1)
    previous = []
    for value in (last_success, configured_at):
        try:
            parsed = datetime.fromisoformat(value)
            if parsed.tzinfo is not None:
                previous.append(parsed)
        except (ValueError, TypeError):
            pass
    return not previous or max(previous) < scheduled


class BackupSchedule:
    def __init__(self, store, database, directory, count, days, gate=None):
        self.store, self.database, self.directory = store, database, directory
        self.count, self.days = count, days
        self.gate = gate or nullcontext
        self.lock_path = database.parent / '.backup-schedule.lock'

    def state(self):
        with self.store.connect() as db:
            return self.store.read(db, 'backupSchedule', None), self.store.read(db, 'backupScheduleStatus', {})

    def run(self, now):
        fd = os.open(self.lock_path, os.O_CREAT | os.O_RDWR, 0o600)
        try:
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                return
            with self.gate():
                config, status = self.state()
                if not due(config, status.get('last_success'), now, status.get('configured_at')):
                    return
                try:
                    backup.backup_database(str(self.database), str(self.directory))
                    with self.store.connect() as db:
                        policy = self.store.read(db, 'backupRetention', None)
                    if policy is None:
                        backup.prune_backups(str(self.directory), self.count, self.days)
                    else:
                        backup.apply_retention(str(self.directory), policy)
                    result = {'last_success': now.isoformat(), 'last_error': None}
                except Exception as error:
                    result = {'last_error': str(error), 'last_attempt': now.isoformat()}
                with self.store.connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    current = self.store.read(db, 'backupScheduleStatus', {})
                    self.store.write(db, 'backupScheduleStatus', {**current, **result})
        finally:
            os.close(fd)

    def register(self, app):
        previous = app.router.lifespan_context

        @asynccontextmanager
        async def lifespan(app):
            async with previous(app):
                stop = asyncio.Event()

                async def poll():
                    while not stop.is_set():
                        try:
                            await asyncio.to_thread(self.run, datetime.now(ROME))
                        except Exception:
                            pass
                        try:
                            await asyncio.wait_for(stop.wait(), timeout=900)
                        except TimeoutError:
                            pass

                task = asyncio.create_task(poll())
                try:
                    yield
                finally:
                    stop.set()
                    await task

        app.router.lifespan_context = lifespan
