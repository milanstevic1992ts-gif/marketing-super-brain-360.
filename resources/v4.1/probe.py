"""Read-only Linux resource sample; standard library, no service changes."""
import json, os, shutil, subprocess, sys, time
from pathlib import Path


def meminfo(path=Path('/proc/meminfo')):
    out = {}
    for line in path.read_text().splitlines():
        name, _, value = line.partition(':')
        parts = value.split()
        if name in ('MemTotal', 'MemAvailable', 'SwapTotal', 'SwapFree'):
            if len(parts) != 2 or parts[1] != 'kB':
                raise ValueError('unexpected memory units')
            out[name] = int(parts[0]) // 1024
    if not all(k in out for k in ('MemTotal', 'MemAvailable', 'SwapTotal', 'SwapFree')):
        raise ValueError('memory counters missing')
    return out


def pressure(path=Path('/proc/pressure/memory')):
    try:
        line = next(s for s in path.read_text().splitlines() if s.startswith('some '))
        return float(next(x.split('=')[1] for x in line.split() if x.startswith('avg10=')))
    except (OSError, StopIteration, ValueError):
        return None


def gpu_rows(text):
    rows = []
    for line in text.splitlines():
        if not line.strip():
            continue
        index, total, free, temp, util = (int(x.strip()) for x in line.split(','))
        if not (0 <= index and 0 <= free <= total and 0 <= temp <= 150 and 0 <= util <= 100):
            raise ValueError('invalid GPU sample')
        rows.append(dict(index=index, totalMiB=total, freeMiB=free, temperatureC=temp, utilizationPct=util))
    if len({r['index'] for r in rows}) != len(rows):
        raise ValueError('duplicate GPU index')
    return rows


def gpu():
    try:
        result = subprocess.run(['nvidia-smi', '--query-gpu=index,memory.total,memory.free,temperature.gpu,utilization.gpu', '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=3, check=True)
        rows = gpu_rows(result.stdout)
        return rows if rows else None
    except (OSError, subprocess.SubprocessError, ValueError):
        return None


def sample(directory):
    m = meminfo()
    return dict(sampledAtMs=int(time.time()*1000), memTotalMiB=m['MemTotal'], memAvailableMiB=m['MemAvailable'], swapUsedMiB=m['SwapTotal']-m['SwapFree'], memoryPressureSomeAvg10=pressure(), cpuAffinityCount=len(os.sched_getaffinity(0)), load1=os.getloadavg()[0], diskFreeMiB=shutil.disk_usage(directory).free//(1024*1024), gpu=gpu(), scope='linux_visible_counters', admissionAuthorized=False)


if __name__ == '__main__':
    try:
        print(json.dumps(sample(sys.argv[1] if len(sys.argv)>1 else '.'), allow_nan=False, indent=2))
    except (OSError, ValueError) as exc:
        print('Resource sample unavailable: '+type(exc).__name__, file=sys.stderr)
        sys.exit(1)
