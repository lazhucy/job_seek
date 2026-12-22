"""Bundle the website as one HTML file. No network or third-party modules."""
import base64
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]

def inline(filename,mime):
    data=base64.b64encode((root / filename).read_bytes()).decode('ascii')
    return 'data:'+mime+';base64,'+data

page=(root/'index.html').read_text(encoding='utf8')
css=(root/'style.css').read_text(encoding='utf8')
page=re.sub('<link rel="stylesheet" href="style.css" */?>',lambda _: '<style>'+css+'</style>',page)
page=page.replace('assets/mark.svg',inline('assets/mark.svg','image/svg+xml')).replace('assets/shanghai.webp',inline('assets/shanghai.webp','image/webp'))
def inline_script(m):
    js=(root/m[1]).read_text(encoding='utf8')
    return '<script>'+js.replace('</script','<\\/script')+'</script>'
page=re.sub(r'<script src="([^"]+)"></script>',inline_script,page)
credit=(root/'assets/LUCIDE-LICENSE.txt').read_text(encoding='utf8')
page=page.replace('</body>','<!-- '+credit+' -->\n</body>')
assert 'src="assets/' not in page and 'src="data/' not in page
(root.parent/'job_seek.html').write_text(page,encoding='utf8')
