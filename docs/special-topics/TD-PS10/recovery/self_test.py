"""Exercise the decision checks on in-memory copies of a complete run."""
import json
from pathlib import Path
import sys

from run import analyze

folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent/'evidence'
raw = (folder/'raw.json').read_text(encoding='utf8')
analyze(json.loads(raw))
for index, level, message in [(5, 'middle', '再故障后仍保留中档'), (7, 'full', '沿用了上次的稳定窗口')]:
    data = json.loads(raw)
    data['windows'][index]['level'] = level
    try:
        analyze(data)
    except ValueError as exc:
        if not str(exc).startswith(f'第 {index+1} 窗应为'):
            raise
        print('已拦截', message, exc)
    else:
        sys.exit('漏检 ' + message)
