#!/usr/bin/env bash
set -euo pipefail

host=pietroa@atlante
base=/home/pietroa/server/fabs/containers/sosticero
root=$(cd -- "$(dirname -- "$0")/.." && pwd)
if [[ ${1:-} == --dry-run && $# == 1 ]]; then
    printf '%s\n' "Target: $host:$base" \
        'Check existing data, environment, proxy network and disk space.' \
        'Upload a source-only snapshot; never upload or sync data/.' \
        'Acquire the Sosticero deployment lock and build on the server.' \
        'Stop only Sosticero, verify a complete data backup, then recreate only Sosticero.' \
        'Verify the selected image, source marker and frontend over HTTPS.'
    exit 0
fi
[[ $# == 0 ]] || { echo 'Usage: scripts/deploy.sh [--dry-run]' >&2; exit 2; }
work=$(mktemp -d)
control_path=${SOSTICERO_SSH_CONTROL_PATH:-$work/ssh}
cleanup() {
    if [[ -z ${SOSTICERO_SSH_CONTROL_PATH:-} && -S $work/ssh ]]; then ssh -S "$work/ssh" -O exit "$host" >/dev/null 2>&1 || true; fi
    rm -rf -- "$work"
}
trap cleanup EXIT
ssh_options=(-o StrictHostKeyChecking=yes -o ClearAllForwardings=yes
    -o ConnectTimeout=10 -o ServerAliveInterval=15 -o ServerAliveCountMax=3
    -o ControlMaster=auto -o ControlPersist=60 -o "ControlPath=$control_path")
release="incoming-$(date -u +%Y%m%dT%H%M%S)-$$"
manual_creator_id=${SOSTICERO_MANUAL_CREATOR_ID:-}
[[ -z $manual_creator_id || $manual_creator_id =~ ^[a-zA-Z0-9_-]{1,64}$ ]] || { echo 'Invalid manual creator account ID.' >&2; exit 2; }
python3 "$root/scripts/prepare-source.py" "$work/release"
snapshot=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["source_snapshot"])' "$work/release/release.json")

# Initial data migration is deliberately outside routine code deployment.
ssh -T "${ssh_options[@]}" "$host" bash -s -- "$release" <<'REMOTE'
set -euo pipefail
cd /home/pietroa/server/fabs/containers/sosticero
test -f .env
test -f data/.sosticero-production && test -f data/supplenze.sqlite && test -f data/auth.sqlite || {
    echo 'Stop: transfer the complete initial data folder before deploying.' >&2; exit 1;
}
docker network inspect npm_npm_proxy >/dev/null
env SOSTICERO_IMAGE=localhost/sosticero:check docker compose -p sosticero -f compose.yaml config --quiet
python3 - <<'PY'
from pathlib import Path
import shutil
size = sum(p.stat().st_size for p in Path('data').rglob('*') if p.is_file())
assert shutil.disk_usage('.').free > size * 2 + 5 * 1024**3, 'Insufficient space for build, recovery and reserve'
PY
mkdir -m 700 -- "$1"
REMOTE
scp "${ssh_options[@]}" "$work/release/source.tar" "$work/release/SHA256SUMS" "$host:$base/$release/"
ssh -T "${ssh_options[@]}" "$host" bash -s -- "$release" "$snapshot" "$manual_creator_id" <<'REMOTE'
set -euo pipefail
umask 077
cd /home/pietroa/server/fabs/containers/sosticero
exec 9>.deploy.lock
flock -n 9 || { echo 'Another Sosticero deployment is running.' >&2; exit 1; }
stage=$1
snapshot=$2
manual_creator_id=${3:-}
cd "$stage"
sha256sum -c SHA256SUMS
tar -xf source.tar --no-same-owner
cd ..
upgrading=0
if ! cmp -s compose.yaml "$stage/compose.yaml"; then
    [[ $(sha256sum compose.yaml | cut -d ' ' -f1) == 915516ff7f67837fe35f722a5161a5d19faca3357eb9fb23ec80e2dd80e12654 ]] || {
        echo 'Unexpected Compose configuration; review before deploying.' >&2; exit 1;
    }
    upgrading=1
fi
image="localhost/sosticero:$stage"
compose() { env SOSTICERO_IMAGE="$image" docker compose -p sosticero -f compose.yaml "$@"; }
backup_root=$(env SOSTICERO_IMAGE="$image" SOSTICERO_BACKUP_DEVICE=0:0 docker compose -p sosticero --project-directory "$PWD" -f "$stage/compose.yaml" config --format json | python3 -c '
import json,sys
from pathlib import Path
volumes=json.load(sys.stdin)["services"]["sosticero"]["volumes"]
mounts={v["target"]:Path(v["source"]) for v in volumes if v["type"]=="bind"}
database=mounts["/backups/database"]; deployment=mounts["/backups/deployments"]
assert database.name=="database" and deployment.name=="deployments" and database.parent==deployment.parent
print(database.parent)
')
if [[ ! -d $backup_root && $upgrading == 1 && $backup_root == "$PWD/backups" ]]; then mkdir -m 700 -- "$backup_root"; fi
[[ -d $backup_root && ! -L $backup_root ]] || { echo 'Backup root is missing or is a symbolic link.' >&2; exit 1; }
device=$(python3 - "$backup_root" <<'PY'
import os,stat,sys
st=os.stat(sys.argv[1])
assert st.st_uid == os.geteuid() and stat.S_IMODE(st.st_mode) & 0o077 == 0, 'Backup root must be private and owned by the operator'
assert os.access(sys.argv[1], os.R_OK | os.W_OK | os.X_OK), 'Backup root is not accessible'
print(f'{os.major(st.st_dev)}:{os.minor(st.st_dev)}')
PY
)
configured_device=$(python3 - <<'PY'
from pathlib import Path
import re
lines=[x.split('=',1)[1] for x in Path('.env').read_text().splitlines() if x.startswith('SOSTICERO_BACKUP_DEVICE=')]
assert len(lines)<=1 and (not lines or re.fullmatch(r'\d+:\d+',lines[0])), 'Invalid backup device configuration'
print(lines[0] if lines else '')
PY
)
if [[ -z $configured_device && ( $upgrading != 1 || $backup_root != "$PWD/backups" ) ]]; then
    echo 'Configure SOSTICERO_BACKUP_DEVICE for the backup filesystem before deploying.' >&2; exit 1
fi
[[ -z $configured_device || $configured_device == "$device" ]] || { echo 'Configured backup filesystem is not mounted.' >&2; exit 1; }
if [[ $upgrading == 1 ]]; then
    [[ ! -e $backup_root/database && ! -e $backup_root/deployments ]] || { echo 'Backup migration destination already exists; inspect before retrying.' >&2; exit 1; }
    python3 - "$backup_root" <<'PY'
from pathlib import Path
import shutil,sys
size=sum(p.stat().st_size for root in (Path('data'),Path('snapshots')) if root.exists() for p in root.rglob('*') if p.is_file())
assert shutil.disk_usage(sys.argv[1]).free > size + 2*1024**3, 'Insufficient space for backup migration and reserve'
PY
else
    [[ -d $backup_root/database && -d $backup_root/deployments ]] || { echo 'Backup directories are missing.' >&2; exit 1; }
    python3 - "$backup_root" <<'PY'
from pathlib import Path
import shutil,sys
size=sum(p.stat().st_size for p in Path('data').rglob('*') if p.is_file() and not p.is_relative_to(Path('data/backups')))
assert shutil.disk_usage(sys.argv[1]).free > size + 2*1024**3, 'Insufficient space on backup filesystem'
PY
fi
report_failure() {
    code=$?
    if ((code)); then
        echo 'Deployment failed; no automatic data restore was attempted.' >&2
        compose ps -a || true
        id=$(compose ps -aq sosticero) || true
        if [[ -n ${id:-} ]]; then docker inspect --format '{{.Image}} {{json .Mounts}}' "$id" || true; fi
    fi
}
trap report_failure EXIT
ids=$(docker ps -aq --filter label=com.docker.compose.project=sosticero)
if [[ -n $ids ]]; then
    docker inspect $ids | python3 -c '
import json,sys
from pathlib import Path
items=json.load(sys.stdin); assert len(items)==1, "Unexpected containers in Sosticero project"
c=items[0]; assert c["Config"]["Labels"]["com.docker.compose.service"]=="sosticero"
mounts=[m for m in c["Mounts"] if m["Destination"]=="/data"]
assert len(mounts)==1 and mounts[0]["Source"]==str(Path.cwd()/"data"), "Unexpected data mount"
'
fi
docker build --platform=linux/amd64 --label "io.sosticero.source-snapshot=$snapshot" -t "$image" "$stage/context"
image_id=$(docker image inspect --format '{{.Id}}' "$image")
marker=$(docker run --rm --network=none --read-only --cap-drop=ALL --entrypoint cat "$image" /app/frontend/dist/sosticero-release.json)
python3 -c 'import json,sys; assert json.loads(sys.argv[1])=={"snapshot":sys.argv[2]}' "$marker" "$snapshot"
html_hash=$(docker run --rm --network=none --read-only --cap-drop=ALL --entrypoint cat "$image" /app/frontend/dist/index.html | sha256sum | cut -d ' ' -f1)
# Read-only activation check using the new image while the old service still runs.
compose run --rm --no-deps -T --entrypoint python sosticero -m backend.admin_upgrade /data/auth.sqlite --check </dev/null
if [[ -n $manual_creator_id ]]; then
    compose run --rm --no-deps -T --entrypoint python sosticero -m backend.manual_permit_attribution /data/supplenze.sqlite /data/auth.sqlite "$manual_creator_id" --check </dev/null
fi
if [[ $upgrading == 1 ]]; then
    mkdir -p -m 700 snapshots
    backup="$PWD/snapshots/$stage"
else
    backup="$backup_root/deployments/$stage"
fi
running=$(compose ps -q --status running sosticero)
compose stop sosticero
if ! python3 "$stage/installation-data.py" pack "$PWD/data" "$backup" --stopped --exclude-backups; then
    if [[ -n $running ]]; then compose start sosticero; fi
    exit 1
fi
if ! (cp .env compose.yaml "$backup/" &&
      { [[ ! -f current-release.txt ]] || cp current-release.txt "$backup/"; } &&
      { [[ -z $ids ]] || docker inspect --format '{{.Image}}' $ids > "$backup/previous-image.txt"; }); then
    if [[ -n $running ]]; then compose start sosticero; fi
    exit 1
fi
if [[ $upgrading == 1 ]]; then
    if ! python3 "$stage/backup-storage.py" "$PWD/data" "$PWD/snapshots" "$backup_root" --stopped; then
        if [[ -n $running ]]; then compose start sosticero; fi
        exit 1
    fi
    if ! (cp "$stage/compose.yaml" "$stage/next.compose" &&
          awk '!/^SOSTICERO_BACKUP_DEVICE=/' .env > "$stage/backup.env" &&
          printf 'SOSTICERO_BACKUP_DEVICE=%s\n' "$device" >> "$stage/backup.env" &&
          mv "$stage/backup.env" .env && mv "$stage/next.compose" compose.yaml); then
        if [[ -n $running ]]; then compose start sosticero; fi
        exit 1
    fi
fi
# The complete snapshot above precedes identity changes. No operational records are replaced.
compose run --rm --no-deps -T --entrypoint python sosticero -m backend.admin_upgrade /data/auth.sqlite </dev/null
if [[ -n $manual_creator_id ]]; then
    compose run --rm --no-deps -T --entrypoint python sosticero -m backend.manual_permit_attribution /data/supplenze.sqlite /data/auth.sqlite "$manual_creator_id" </dev/null
fi
awk '!/^SOSTICERO_IMAGE=/' .env > "$stage/next.env"
printf 'SOSTICERO_IMAGE=%s\n' "$image" >> "$stage/next.env"
mv "$stage/next.env" .env
compose up -d --no-build --pull never --no-deps --force-recreate sosticero
id=$(compose ps -q sosticero)
test "$(docker inspect --format '{{.Image}}' "$id")" = "$image_id"
docker inspect "$id" | python3 -c '
import json,sys
from pathlib import Path
container=json.load(sys.stdin)[0]; root=Path(sys.argv[1]).resolve()
for target,name,writable in (("/backups/database","database",True),("/backups/deployments","deployments",False)):
    mounts=[m for m in container["Mounts"] if m["Destination"]==target]
    assert len(mounts)==1 and Path(mounts[0]["Source"]).resolve()==root/name and mounts[0]["RW"]==writable, "Unexpected backup mount"
' "$backup_root"
python3 - "$snapshot" "$html_hash" <<'PY'
import hashlib,json,sys,time,urllib.request
origin='https://sosticero.iamfabs.dev'
def read(path):
    with urllib.request.urlopen(origin+path,timeout=5) as r:
        assert r.geturl()==origin+path, 'Unexpected redirect'
        return r.read(2*1024*1024)
for attempt in range(30):
    try:
        assert json.loads(read('/api/environment'))=={'testing':False}
        assert json.loads(read('/sosticero-release.json'))=={'snapshot':sys.argv[1]}
        assert hashlib.sha256(read('/')).hexdigest()==sys.argv[2]
        break
    except (OSError,ValueError,AssertionError):
        if attempt==29: raise
        time.sleep(2)
print('HTTPS environment, source snapshot and frontend verified.')
PY
printf '%s\n' "$snapshot" "$image_id" > current-release.txt
compose ps
printf 'Deployed %s\nRecovery snapshot: %s\n' "$image" "$backup"
if ! python3 "$stage/snapshot-retention.py" "$backup_root/deployments" --prune >/dev/null; then
    echo 'Release verified; backup retention failed and requires inspection.' >&2
fi
REMOTE
