// 名称、公开入口、类型、核对范围
const sources = [
 ["青浦区卫健委 · 招聘专栏","https://www.shqp.gov.cn/wsjkw/zpzl/index.html","政府","区属招聘、岗位简章、录用公示"],
 ["上海市人社局 · 招聘公告","https://rsj.sh.gov.cn/tzpgg_17408/index.html","政府","事业单位公告，待人工核对"],
 ["复旦大学附属妇产科医院","https://www.fckyy.org.cn/","医院","红房子医院，需分别核对本部及青浦分院"],
 ["上海市第一妇婴保健院","https://www.51mch.com/","医院","妇产与生殖岗位，需手动查看"],
 ["国际和平妇幼保健院","https://www.ipmch.com.cn/","医院","妇幼与生殖岗位，需手动查看"],
 ["上海市儿童医院","https://www.shchildren.com.cn/channels/435.html","医院","官网招聘启事"],
 ["上海交通大学医学院","https://join.shsmu.edu.cn/","医院","附属单位招聘入口"],
 ["上海嘉会国际医院","https://career.jiahui.com/","医院","社会招聘入口"],
 ["医学教育网 · 上海","https://www.med66.com/weishengdanweizhaopin/shanghai/","平台","2024 至 2025 年招聘转载"],
 ["丁香人才 · 上海","https://www.jobmd.cn/s?locations=310000","平台","临床与社区医疗岗位，需手动查看"],
 ["39 就医助手","https://yyk.39.net/shanghai/hospitals/","名录","医院名称、等级、区域与性质"],
 ["家庭医生在线","https://yyk.familydoctor.com.cn/hospitallist/shanghai/","名录","补充名录和等级比对"],
 ["泰格医药","https://tigermed.zhiye.com/social/jobs","企业","临床协调、医学支持"],
 ["复星医药","https://fosunpharma.zhiye.com/social/jobs","企业","医学事务、临床运营"],
 ["联影医疗","https://www.united-imaging.com/zh-cn/careers/social-recruitment","企业","临床应用、医学支持"],
 ["锦欣生殖","https://www.jxr-fertility.com/","企业","生殖医学，见官网人力招聘"],
 ["库博医疗 CooperSurgical","https://www.coopersurgical.com/careers/","企业","女性健康、生殖医学"],
 ["辉凌制药","https://ferring.wd3.myworkdayjobs.com/Ferring","企业","生殖健康、医学事务"],
 ["阿斯利康","https://astrazeneca.wd3.myworkdayjobs.com/Careers","企业","医学联络"],
 ["艾昆纬 IQVIA","https://iqvia.wd1.myworkdayjobs.com/IQVIA","企业","临床支持、医学事务"],
 ["赛默飞世尔","https://thermofisher.wd5.myworkdayjobs.com/ThermoFisherCareers","企业","初级临床岗位"]
]
