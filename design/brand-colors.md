# 品牌配色来源与校准状态

核对日期：2026-10-29

主色直接用于主题色点、杯子、选中背景和进度条，不再统一调灰。磨砂卡片仍使用主色的浅色衍生值，文本使用深色衍生值；品牌主色上的文字自动选择黑或白，保证至少 4.5:1 对比度。主题 ID 不变，已有账户选择与收藏不迁移。

## 已直接核对官网资源的 9 个品牌

下列是官方页面/资源当前使用的颜色，并不等于已取得品牌完整 VI 手册。不同包装、联名、历史版本可能有其他颜色。

| 主题 | 色值 | 直接依据 |
| --- | --- | --- |
| 喜茶黑 | #000000 | https://www.heytea.com/assets/index-DCpFjVmv.css ，官网黑白视觉 |
| 瑞幸蓝 | #0A2DB8 | https://web.luckincdn.com/default/assets/world-7ae09358.svg ，官方矢量填色；官网 CSS 同值 |
| 霸王茶姬蓝 | #011E41 | https://img-official-prod-cn.chagee.com/web/uploads/20240702/b32e2331-89f2-4596-9a68-5ec3f5124174.svg ，官网矢量填色，选用网站蓝色体系 |
| 茶百道蓝 | #0A4CDE | https://www.chabaidao.com/Uploads/image/20230818/s1_20230818164842_10650.png ，官网标志不透明彩色像素的主色 |
| 奈雪绿 | #A7D400 | https://www.naixue.com/ic_logo.png ，官网标志不透明彩色像素的主色 |
| 古茗金 | #C1AF88 | https://web-oss.gumingnc.com/static/gm-org/prod/misc/mvqaiv61/_next/static/css/4b39de920e5c39a0.css ，当前官网强调色 |
| 蜜雪红 | #E60012 | https://oss.mxbc.com/uploads/images/202508/d0f3ec7b09cef7a19808b3d6972bdbc7.svg ，官方矢量标志填色 |
| 沪上阿姨棕 | #3F2021 | https://www.hsay.com/images/new-Logo/new-logo.png ，新标志不透明彩色像素的主色；首页另有橙色，但主题以标志为准 |
| 库迪红 | #9D2235 | https://www.cotticoffee.com/static/css/8b9f730.css ，官网品牌强调色 |

## 尚未完成官方色值核准的 9 个品牌

以下只能作为当前参考配色，不能宣称与官方标准一致。星巴克、Manner、MStand、Seesaw、一点点按常见视觉修正；李若桃、茉酸奶、煲珠公、牧白手作保留上一版参考值，避免无依据再换色。

| 主题 | 当前参考值 | 状态 |
| --- | --- | --- |
| 星巴克绿 | #00754A | 常见品牌值；官方 creative.starbucks.com/color/ 本次证书错误，未完成复核 |
| Manner黑 | #000000 | 黑白标志参考；官网 TLS 失败 |
| MStand黑 | #000000 | 黑白标志参考；官网未取得可核准色源 |
| Seesaw黄 | #FFDD00 | 视觉参考，官网 TLS 失败 |
| 一点点绿 | #006837 | 视觉参考，官网请求超时 |
| 李若桃粉 | #AC6380 | 旧版参考值，未取得可靠官方色源 |
| 茉酸奶绿 | #6B7E45 | 旧版参考值，未取得可靠官方色源 |
| 煲珠公红 | #AE4F42 | 旧版参考值，未取得可靠官方色源 |
| 牧白奶茶棕 | #98765D | 旧版参考值，未取得可靠官方色源 |

要完成所有品牌的精确校色，仍需这些品牌的官方 VI 色值或可溯源的官方标志/标准杯图。`shared/collection.js` 是唯一配色入口，更改后运行 `npm run assets` 和 PNG 生成命令即可同步两端及所有品牌徽章。
