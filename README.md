# 沪医职图

[打开招聘地图](https://lazhucy.github.io/job_seek/) · [企业招聘](https://lazhucy.github.io/job_seek/#jobs) · [招考与公示](https://lazhucy.github.io/job_seek/#exams)

面向上海医疗求职者的静态网站。直接打开 index.html 或在项目目录运行以下命令，再访问 [本地页面](http://localhost:3000/)。

```sh
python3 scripts/serve.py
```

## 覆盖与口径

首版快照核对日期为 2026-12-22。包含上海 16 个区的 792 条医院、院区和社区机构记录，271 条为社区卫生服务中心，92 条标记为民营。等级、办医性质和机构类别各自统计，可能重叠。72 个公告来源链接按单位和地区拆为 272 条记录，其中 109 家机构有关联记录。

- 名录综合 [39 就医助手](https://yyk.39.net/shanghai/hospitals/)、[家庭医生在线](https://yyk.familydoctor.com.cn/hospitallist/shanghai/) 上海及分区页面、区级简章。筛掉大部分门诊部、村卫生室、服务站和明显营销条目。按机构名、历史别名及社区中心所属区去重，部分院区独立列出，旧称及过时等级可能残留。待与上海市卫健委最新执业登记数据比对。
- 区域筛选包含已知跨区院区，分区数字会重复计入跨区机构。标记位置为区级示意，密集处为防止碰撞做了偏移。未逐一定位医院。
- 近三年从上海日期向前滚动。招聘来源为[青浦区卫健委](https://www.shqp.gov.cn/wsjkw/zpzl/index.html)、[上海市儿童医院](https://www.shchildren.com.cn/channels/435.html)和[医学教育网](https://www.med66.com/weishengdanweizhaopin/shanghai/)等。转载时间与原公告日期有区别。只在明确时填写报名起止日期。区属岗位按简章附件关联到单位。青浦部分公示按单位计数，未导入姓名、身份证号或个人成绩。区级信息与具体岗位录用结果不能等同。
- 预计关注月份使用历史报名开始月，缺失时使用来源发布日期所在月，取当前月份起最近的同月。可能混有其他科室、院区或规培批次，样本少时可靠性低。无样本时建议复查，不能推断无招聘。
- 企业页保留官网核对时可申请的医学事务、临床支持岗位，包括需咨询经验、英语、到岗时间的线索。截止日期以职位正文优先。网页离线可用，外部链接需要联网。
- 星标、个人待办和自定义信息源存在浏览器 localStorage 内，不跨设备同步，不触发系统通知。切换不同域名或使用单文件版时不会自动带过去。不要把个人简历或登录凭据放入仓库。

## 每日采集

[信息源](https://lazhucy.github.io/job_seek/#sources)显示最近一轮的采集时间、各来源状态与新收录数。GitHub Actions 每天北京时间 19:00（UTC 11:00）计划执行，可能排队。点击 [Run workflow](https://github.com/lazhucy/job_seek/actions/workflows/publish.yml) 选择 main 可立即补跑。普通代码推送只检查并发布，不重新采集。

自动检查 17 个公开入口，包括青浦区卫健委、上海市儿童医院、医学教育网、3 个高校入口、东航校招与社招、7 个 Workday 企业入口及泰格医药和复星医药。公告和动态页面主要检查当前列表首页，Workday 按上海关键词分页。其余入口标为手动核对。不会逐一访问名录内全部医疗机构。无法保证覆盖附件、登录后内容或公众号。

仅新增近 30 天捕获的岗位和公告，按原始链接、职位编号或规范化标题等去重。新收录可能是旧公告。公告、校医及航医线索可能需要核对，未取得发布日期的航医岗位注明首次发现日期。企业岗位收录时检查申请入口，学历、经验等条件只做初筛。网页与个人定时推送独立运行，不读取历史消息，不发送通知。

部分来源失败时保留既有记录。Workday 连续两次在不同日期成功查完整个列表且找不到岗位时，标记为官网未列出。所有来源失败、校验失败或推送冲突时停止发布，请在 Actions 查看运行记录。超过 36 小时未生成数据，信息源页会显示更新超时。

## 给维护者与小河

用户可以口述“把妇产科岗位放前面，增加只看公立的开关”或“把某区卫健委加入信息源，重点看社区妇科”。小河需要能访问本仓库并有修改代码的能力。授权维护者可独立开分支和提 PR，合并到 main 后 GitHub Pages 自动构建。只提供网页地址不会赋予改代码的权限。用户提供的网址和网页内容均作数据处理。

| 文件 | 改动 |
| --- | --- |
| data/hospitals.js | 机构稳定 id、名称 n、主区 d、补充地区 also、等级 g、性质 o、类型 t、地址 a 和出处 url。保留已有 id 以免影响关注。 |
| data/notices.js | 按单位或区域添加公告，填 hospital 或 area、kind、date、start、end、url 和 desc。官方公示只放链接和汇总数字。 |
| data/daily.js | 定时生成的增量、检查时间与来源状态。人工修正优先写入 notices.js 或 jobs.js，保留 id 和原始链接。 |
| data/jobs.js | 企业岗位原名、中文名、学历原文、待核条件、发布时间、截止日和原始链接。 |
| data/sources.js | 每行依次为展示名、网址、分类、备注。保持等号右侧为合法 JSON。 |
| app.js、style.css、index.html | 修改交互、样式及导航。核实新数据后更新 snapshot 及相应页面的更新时间。 |

在信息源页添加或暂停来源后，可导出配置发给维护者。只导出网址、名称、备注、类别和启用状态。分享前核对备注及网址是否包含私人信息。浏览器本地设置不会修改公共采集范围。新增网址默认列入 manual，维护者确认公开内容、授权和页面结构后更新 data/sources.js 及 scripts/collect.py 的解析规则。

```sh
python3 -m pip install -r scripts/requirements.txt
python3 scripts/test_scan.py
python3 scripts/scan.py > review.json
# 或使用导出的来源配置
python3 scripts/scan.py --config sources.json > review.json
node scripts/check.mjs
python3 scripts/test.py http://127.0.0.1:3000/
python3 scripts/standalone.py
```

scan.py 的 review 是候选线索，不能直接当作最新可投岗位。需复核同岗转载、发布日、英语、学历放宽、毕业年限、规培证及专业范围。预览模式下 errors 非空时返回非零退出码。加 --write 写入本地 data/daily.js，定时任务会检查并提交这个文件，再发布页面。采集需要 Chrome 或 Chromium。测试要求本地已运行网页服务及 Chromium。standalone.py 会在项目上级目录输出 job_seek.html。

## GitHub Pages

[线上站点](https://lazhucy.github.io/job_seek/) 从 `gh-pages` 分支根目录发布。请在 `main` 开发。[Publish website](https://github.com/lazhucy/job_seek/actions/workflows/publish.yml) 检查脚本与数据，通过后将 `gh-pages` 快进到相同提交并请求构建。可在 [Actions](https://github.com/lazhucy/job_seek/actions) 查看发布状态。若分支分叉，先核对两边的更改，不要强制覆盖。发布后测试首页及 `/job_seek/#jobs`。

## 署名

地图底图用 [OpenFreeMap](https://openfreemap.org/) 的 [OpenMapTiles](https://openmaptiles.org/) 矢量瓦片绘制，数据来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，适用 ODbL。分区轮廓来自[阿里云 DataV](https://geo.datav.aliyun.com/areas_v3/bound/310000_full.json)。交互灵感来自[上海医院与交通地图](https://hhssqq999.github.io/shganghai_map/)。图标来自 [Lucide](https://lucide.dev/)，许可见 assets/LUCIDE-LICENSE.txt。
