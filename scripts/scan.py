"""Find leads for editorial review. Does not publish or change the website."""
from pathlib import Path
import argparse
import concurrent.futures
import json
import re
import sys
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

ROOT = Path(__file__).resolve().parents[1]
ROLES = re.compile(r'临床支持|医学专员|妇产|生殖|妇科|女性健康|临床协调|medical affairs|medical science liaison|clinical trial coord|clinical research physician|trainee cra|\bCRP\b', re.I)
EXCLUDED = re.compile('director|manager|senior|head of|principal|研究助理|科研助理|实验室技术员|博士后|课题组|公告汇总|经理|总监', re.I)
BOARDS = {
    '青浦区卫健委': ('https://www.shqp.gov.cn/wsjkw/zpzl/index.html', '/wsjkw/zpzl/20'),
    '上海市儿童医院': ('https://www.shchildren.com.cn/channels/435.html', '/contents/435/'),
    '医学教育网': ('https://www.med66.com/weishengdanweizhaopin/shanghai/', '/weishengdanweizhaopin/shanghai/'),
}

def dataset(key):
    text=(ROOT/'data'/f'{key}.js').read_text(encoding='utf8')
    return json.loads(text.split('=',1)[1].strip().rstrip(';'))

def fetch_board(name, board):
    url,path=board
    with requests.Session() as session:
        retry=Retry(total=2, backoff_factor=1, status_forcelist=(502,503,504))
        session.mount('https://',HTTPAdapter(max_retries=retry))
        res=session.get(url,timeout=20)
    res.raise_for_status()
    page=BeautifulSoup(res.content,'html.parser')
    results={}
    for link in page.select('a[href]'):
        href=urljoin(url,link['href'])
        title=link.get_text(' ',strip=True)
        if path not in href or not re.search('招聘|拟录|新进|招录|招考|应聘',title):continue
        if name=='医学教育网' and not re.search(r'/[a-z]+\d{9,}.shtml$',href):continue
        if EXCLUDED.search(title):continue
        results[href]=dict(title=title,source=name,url=href)
    if not results:raise ValueError('栏目未识别，请手动核对')
    return list(results.values())

def fetch_company(name, home):
    p=urlparse(home)
    company=p.hostname.split('.')[0]
    site=p.path.strip('/')
    base=f'https://{p.hostname}/wday/cxs/{company}/{site}'
    result=[]
    for offset in range(0,200,20):
        response=requests.post(base+'/jobs',json={'appliedFacets':{},'limit':20,'offset':offset,'searchText':'Shanghai'},timeout=20)
        response.raise_for_status()
        jobs=response.json()['jobPostings']
        for job in jobs:
            title=job['title']
            if not ROLES.search(title) or EXCLUDED.search(title):continue
            r=requests.get(base+job['externalPath'],timeout=20)
            r.raise_for_status()
            obj=r.json()['jobPostingInfo']
            fields=[title,obj.get('location',''),*(obj.get('additionalLocations') or [])]
            if not obj.get('canApply') or not re.search('Shanghai|上海',' '.join(fields),re.I):continue
            result.append(dict(source=name,title=title,url=obj['externalUrl'],date=obj.get('startDate'),endHint=obj.get('endDate')))
        if len(jobs)<20:break
    return result

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--config',type=Path,help='Optional exported sources.json')
    args=p.parse_args()
    known={r['url'] for key in ['jobs','notices'] for r in dataset(key)}
    entries=json.loads(args.config.read_text(encoding='utf8'))['sources'] if args.config else None
    approved=dataset('sources')
    enabled={row['url'] for row in entries if row['enabled']} if entries is not None else {row[1] for row in approved}
    work=[(fetch_board,name,info) for name,info in BOARDS.items() if info[0] in enabled]
    work.extend((fetch_company,name,url) for name,url,*_ in approved if url in enabled and urlparse(url).hostname.endswith('.myworkdayjobs.com'))
    scanned={item[2][0] if isinstance(item[2],tuple) else item[2] for item in work}
    output={'review':[],'manual':sorted(enabled-scanned),'errors':{},'checked':[]}
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        tasks={pool.submit(fn,name,value):name for fn,name,value in work}
        for future,name in tasks.items():
            try:
                rows=future.result()
                output['checked'].append(name)
                for row in rows:
                    if row['url'] not in known:
                        output['review'].append(row)
                        known.add(row['url'])
            except Exception as e:
                output['errors'][name]=str(e)
    print(json.dumps(output,ensure_ascii=False,indent=2))
    return int(bool(output['errors']))

if __name__=='__main__':
    sys.exit(main())
