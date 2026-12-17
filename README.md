# 自贸港商品溯源联盟链（suyuan-lian）

> 区块链 JS + Node.js 业务后端 + Vue3 前端，三个业务方组成三节点联盟链。
> 当前版本已打通「链端 → 后端 → 前端」完整链路，可直接演示。

项目位置：`C:\Users\sor_a\Music\suyuan-lian`

![节点监控](wendang/01-jiedian-jiankong.png)

---

## 1. 三个业务方与端口

| 角色 | 中文名 | P2P | 链节点 API | 业务后端 | 可登记环节 |
| --- | --- | --- | --- | --- | --- |
| `gongyingshang` | 海外供应商 | 2727 | 3001 | 5001 | 出厂备案、海外离港发货 |
| `wuliu` | 保税物流仓 | 2728 | 3002 | 5002 | 国际海运、保税入库、温控巡检 |
| `haiguan` | 自贸港海关 | 2729 | 3003 | 5003 | 报关单证核验、查验放行 |

前端开发服务器：<http://127.0.0.1:5173>
综合服务（前端 `/api` 代理目标）：<http://127.0.0.1:4000>

> 后端原先计划用 4001，但本机 4001 被 QQ 占用，因此统一改为 5001 起。
> 4000 只做节点巡检聚合与同步转发，不改变三个业务后端各自独立的结构。

### 七个流转环节

| 序号 | 编码 | 名称 | 责任方 |
| --- | --- | --- | --- |
| 01 | `chuchang_beian` | 出厂备案 | 海外供应商 |
| 02 | `haiwai_fahuo` | 海外离港发货 | 海外供应商 |
| 03 | `haiyun_yunshu` | 国际海运运输 | 保税物流仓 |
| 04 | `baoshui_ruku` | 自贸港保税入库 | 保税物流仓 |
| 05 | `wenkong_xunjian` | 保税仓温控巡检 | 保税物流仓 |
| 06 | `baoguan_heyan` | 报关单证核验 | 自贸港海关 |
| 07 | `haiguan_fangxing` | 自贸港海关查验放行 | 自贸港海关 |

链端只负责「区块 + P2P + 签名/权限校验 + 持久化」；商品备案、环节顺序、单证归属等业务规则
放在各角色自己的后端。新增第 4、5、6 个业务方时，只需扩展角色配置并多启动一组进程。

---

## 2. 目录结构

```
suyuan-lian/
├─ blockchain/                # 区块链端（每个角色一个进程、一份账本）
│  ├─ Block.js                # 区块数据结构与创世区块
│  ├─ Blockchain.js           # 挖矿、校验、替换链、本地落盘
│  ├─ P2p.js                  # TCP P2P 广播、握手、整链同步
│  ├─ messages.js             # P2P 消息构造
│  ├─ messages-type.js        # 消息类型常量
│  ├─ bendiCunchu.js          # 账本 JSON 读写
│  ├─ qianmingJiaoyan.js      # Ed25519 验签 + 角色可签发环节白名单
│  ├─ jiedianFuwu.js          # 节点 HTTP API
│  ├─ cli.js                  # 旧版 Vorpal 交互命令（保留）
│  ├─ index.js                # 节点入口（--juese --p2p --api --peers）
│  ├─ shuruShanglian.js       # 交互式溯源录入工具（自动签名）
│  ├─ data/                   # 运行期账本（自动生成）
│  └─ keys/                   # 公钥白名单（后端启动时自动写入）
├─ backend/                   # 业务后端（每个角色一个进程）
│  ├─ index.js                # Express 入口、统一错误处理
│  ├─ zongheFuwu.js           # 4000 综合服务：节点巡检聚合 / 账本读取 / 同步转发
│  ├─ ceshiBackend.js         # 后端自检（健康检查 + 本地签名）
│  ├─ peizhi/juesePeizhi.js   # 角色、端口、环节顺序、目录配置
│  ├─ gongju/
│  │  ├─ bendiShuju.js        # JSON 数据层（原子写入）
│  │  ├─ qianmingGongju.js    # 密钥生成、规范原文、Ed25519 签名
│  │  └─ qukuailianKehu.js    # 链节点 HTTP 客户端
│  └─ luyou/
│     ├─ jiedianLuyou.js      # 节点状态、同步、邻居、区块浏览
│     ├─ shangpinLuyou.js     # 商品备案
│     ├─ suyuanLuyou.js       # 溯源事件签名上链、链路查询
│     └─ danzhengLuyou.js     # 单证上传（SHA-256 锚定）、下载
├─ frontend/                  # Vue3 + Vite + Element Plus
│  ├─ src/
│  │  ├─ api/                 # syQingqiu(fetch) / jiedianApi / jueseQingqiu(角色+axios) / 业务 API
│  │  ├─ components/          # Cebianlan、jiankong/节点卡与账本浏览器、通用组件
│  │  ├─ gongju/              # 格式化与全网刷新通知
│  │  ├─ pages/               # 节点监控 / 流转录入 / 溯源查询
│  │  ├─ peizhi/              # jueseZidian 角色与环节字典
│  │  ├─ router/              # 三条页面路由
│  │  ├─ App.vue              # 侧边栏 + 顶部身份切换
│  │  ├─ main.js              # Element Plus / 路由 / 图标注册
│  │  └─ style.css            # 纸质档案风设计系统与响应式
│  └─ index.html
├─ wendang/                   # 页面截图
├─ scripts/
│  ├─ qidong-quanwang.js      # 一键启动 3 节点 + 3 后端
│  └─ yanzheng-quanwang.js    # 端到端验证（独立端口/临时数据）
├─ package.json
└─ README.md
```

---

## 3. 快速开始

### 3.1 安装依赖

```powershell
cd C:\Users\sor_a\Music\suyuan-lian
npm run install:all
```

### 3.2 启动链端与后端

```powershell
npm start
```

依次启动 3 个链节点、等待 P2P 互联，再启动 3 个业务后端，最后启动 4000 端口综合服务；
日志输出在同一终端，按 `Ctrl + C` 停止全部进程。

### 3.3 启动前端

另开一个终端：

```powershell
cd C:\Users\sor_a\Music\suyuan-lian
npm run frontend
```

浏览器打开 <http://127.0.0.1:5173>。

### 3.4 老师演示的三终端方式（可选）

如果想像课堂演示一样分别观察三个节点：

```powershell
cd C:\Users\sor_a\Music\suyuan-lian\blockchain
npm run node:gongyingshang
```

另开两个终端，同样进入 `blockchain`，分别执行：

```powershell
npm run node:wuliu
npm run node:haiguan
```

再开第四个终端录入测试数据：

```powershell
cd C:\Users\sor_a\Music\suyuan-lian\blockchain
npm run shuru
```

菜单输入 `1` → 选择节点 `1` → 输入溯源码、商品编码、名称、环节、地点 → `Y`。
三个节点终端会同时打印 `新区块 #n 已上链`，这是 P2P 广播的正常现象。

> 注意：本项目链端目录当前叫 `blockchain`；老师截图里也常见 `contracts`，只是目录名不同。
> 若你把目录改回 `contracts`，需要同步修改 `backend/peizhi/juesePeizhi.js` 的白名单路径，
> 以及 `scripts/qidong-quanwang.js`、`scripts/yanzheng-quanwang.js` 里的链端工作目录。

### 3.5 端到端验证

```powershell
npm run yanzheng
```

使用 3101~3103 / 4101~4103 等独立端口和临时数据目录，不污染开发数据。
覆盖：商品备案、三环节上链、P2P 同步、链路查询、无签名/篡改签名/越权环节/重复环节拦截。

---

## 4. 前端三个页面

### 节点监控 `/jiankong`

![节点监控](wendang/01-jiedian-jiankong.png)

- 顶部告警条：3 节点在线、最新哈希一致、整链校验通过。
- 三张节点卡（`JiedianKapianZu`）：P2P/API 端口、区块高度、邻居数、最新哈希、账本校验状态，支持单节点「手动同步」。
- 区块链账本（`QukuaiLiulanqi`）：完整区块表，支持正序/最新在前切换、展开查看完整 hash/previousHash/data JSON。
- 数据来自 4000 综合服务，通过 Vite `/api` 代理访问；左下角显示「业务后端（4000）」连接状态。

### 流转录入 `/luru`

![流转录入](wendang/02-liuzhuan-luru.png)

- 输入溯源码读取已有链路；新码由供应商完成商品备案。
- 按当前身份只展示可登记环节，后端再次校验顺序与权限。
- 可选上传单证，SHA-256 哈希随事件一起上链。
- 提交后显示「链上回执」：区块高度、哈希、环节、地点。
- 当前身份环节登记完毕后，出现 HANDOFF 卡片，可一键切换为下一方继续。
- 右侧展示七环节进度和当前身份可登记范围。

### 溯源查询 `/chaxun`

![溯源查询](wendang/03-suyuan-chaxun.png)

- 输入溯源码，读取完整流转档案。
- 显示链上账本是否完整、区块高度、已完成环节、查询节点。
- 七环节进度 + 时间线：角色、地点、区块、哈希、Ed25519 签名、单证下载。
- 单证元数据会从三个节点合并读取，原件仍只保存在上传方本地。

### 设计说明

没有使用大厂模板或紫色渐变，而是按「港口档案 / 海关单证」的方向做了一套纸质视觉：

- 墨绿侧栏 + 米纸底色 + 朱砂信号色，细线分隔、低圆角、无玻璃拟态。
- 标题用宋体，数据用等宽字体，正文用系统黑体。
- 监控页是节点卡 + 可展开的账本区块表；查询页是档案抬头 + 时间线 + 回执式哈希。
- Element Plus 只作为表单/表格基础，圆角、阴影、主色全部覆盖为档案风。

---

## 5. 一次完整的业务流（HTTP 示例）

以 `suyuanMa = FTP-2026-0002` 为例：

```powershell
# 1. 供应商创建商品备案
curl.exe -X POST http://127.0.0.1:5001/api/shangpin `
  -H "Content-Type: application/json" `
  -d '{\"suyuanMa\":\"FTP-2026-0002\",\"shangpinBianma\":\"SP-2026-0002\",\"mingcheng\":\"新西兰佳沛阳光金果\",\"guige\":\"12 粒/盒\",\"yuanchandi\":\"新西兰\"}'

# 2. 供应商出厂备案
curl.exe -X POST http://127.0.0.1:5001/api/suyuan `
  -H "Content-Type: application/json" `
  -d '{\"suyuanMa\":\"FTP-2026-0002\",\"huanjie\":\"chuchang_beian\",\"didian\":\"新西兰陶朗加包装厂\"}'

# 3. 物流仓保税入库
curl.exe -X POST http://127.0.0.1:5002/api/suyuan `
  -H "Content-Type: application/json" `
  -d '{\"suyuanMa\":\"FTP-2026-0002\",\"huanjie\":\"baoshui_ruku\",\"didian\":\"海口自贸港保税仓库\"}'

# 4. 海关上传单证（multipart，字段名 wenjian）
curl.exe -X POST http://127.0.0.1:5003/api/danzheng `
  -F "suyuanMa=FTP-2026-0002" `
  -F "danzhengMingcheng=入境货物检验检疫证明" `
  -F "wenjian=@C:\path\to\证明.pdf"

# 5. 海关放行（带上一步返回的 danzhengHash）
curl.exe -X POST http://127.0.0.1:5003/api/suyuan `
  -H "Content-Type: application/json" `
  -d '{\"suyuanMa\":\"FTP-2026-0002\",\"huanjie\":\"haiguan_fangxing\",\"didian\":\"海口综合保税区查验场\",\"danzhengMingcheng\":\"入境货物检验检疫证明\",\"danzhengHash\":\"<64位哈希>\"}'

# 6. 查询完整链路
curl.exe http://127.0.0.1:5001/api/suyuan/FTP-2026-0002
```

> 环节必须按全局顺序递增，可以跳环节但不能回退；同一环节不能重复登记。

---

## 6. HTTP API

### 6.1 综合服务（4000，前端 `/api` 代理目标）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/jiankang` | 返回 `{zhuangtai:'ok'}`，侧边栏检测后端在线 |
| GET | `/api/jiedian/zhuangtai` | 聚合三节点：`quanwangYizhi` + `jiedianLiebiao`（在线/块高/哈希/校验/错误原因） |
| GET | `/api/jiedian/qukuai` | 从健康节点读账本：`qukuaiLiebiao`、`laiyuanMingcheng`、`lianYouxiao` |
| POST | `/api/jiedian/tongbu/:juese` | 触发指定角色链节点同步，返回 `{xiaoxi}` |

> `syQingqiu.js`、`jiedianApi.js`、`Cebianlan.vue`、`JiedianJiankong.vue` 使用这组接口。
> 流转录入 / 溯源查询仍按角色直连 5001/5002/5003，角色逻辑集中在 `api/jueseQingqiu.js`。

### 6.2 链节点（3001 / 3002 / 3003）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/nodeinfo` | 角色、端口、块高、最新哈希、账本是否合法、邻居数 |
| GET | `/blocks` | 完整区块链 |
| GET | `/validate` | 全链校验，返回出错区块与原因 |
| POST | `/mineBlock` | 挖矿并广播；白名单启用后强制验签与环节权限 |
| GET | `/peers` | 当前 P2P 邻居 |
| POST | `/addPeer` | 添加邻居，支持 `{host,port}` 或 `{peer:"host:port"}` |
| POST | `/sync` | 向邻居请求同步（账本异常时恢复） |

### 6.3 业务后端（5001 / 5002 / 5003）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/jiankang` | 健康检查、角色、公钥指纹 |
| GET | `/api/jiedian/zhuangtai` | 链节点状态 + 本地数据量 |
| POST | `/api/jiedian/tongbu` | 触发链节点与邻居同步 |
| POST | `/api/jiedian/jiaLinju` | 为链节点添加邻居 |
| GET | `/api/jiedian/qukuai?limit=10` | 最近区块（倒序） |
| GET | `/api/shangpin` | 商品列表，可按 `?suyuanMa=` 过滤 |
| GET | `/api/shangpin/:suyuanMa` | 商品备案详情 |
| POST | `/api/shangpin` | 创建商品备案（仅供应商） |
| GET | `/api/suyuan?limit=20&juese=` | 最近链上溯源事件 |
| GET | `/api/suyuan/:suyuanMa` | 完整链路（链上事件 + 商品 + 单证 + 链校验结果） |
| POST | `/api/suyuan` | 登记溯源事件：业务校验 → 签名 → 上链 |
| GET | `/api/danzheng?suyuanMa=` | 单证列表 |
| GET | `/api/danzheng/:suyuanMa` | 某溯源码的单证列表 |
| GET | `/api/danzheng/wenjian/:hash` | 按 SHA-256 下载单证原件 |
| POST | `/api/danzheng` | 上传单证（multipart，字段名 `wenjian`，≤5MB） |

错误统一返回 `{ "error": "中文原因" }`。

---

## 7. 签名与权限模型

1. 每个业务后端首次启动生成一对 Ed25519 密钥：
   - 私钥：`backend/keys/<角色>.json`，只留在后端本地；
   - 公钥 + 可签发环节：写入 `blockchain/keys/gongyaoBaimingdan.json`。
2. 后端按固定字段顺序序列化事件后签名：

   ```
   shijianBianhao, suyuanMa, shangpinBianma, shangpinMingcheng,
   huanjie, huanjieMingcheng, caozuoJuese, didian,
   danzhengMingcheng, danzhengHash, beizhu, shijianchao
   ```

   规范原文在 `blockchain/qianmingJiaoyan.js` 与 `backend/gongju/qianmingGongju.js`
   各有一份，修改时必须同步。
3. 链节点在 `/mineBlock` 收块前独立验签，并检查：
   - 公钥是否与白名单一致（防伪造身份）；
   - 该角色是否被允许签发此环节（防越权）；
   - 签名是否覆盖完整事件内容（防篡改）。
4. 链节点在 `/validate`、加载账本、P2P 收块时还会重验历史区块签名。
5. 后端按「单调递增」校验环节顺序；前端只展示当前身份可登记且晚于链上最后环节的选项。

---

## 8. 数据、密钥与重置

- 链账本：`blockchain/data/chain-<p2p端口>.json`
- 后端本地数据：`backend/data/<角色>/`（商品、单证、事件审计）
- 角色私钥：`backend/keys/<角色>.json`
- 公钥白名单：`blockchain/keys/gongyaoBaimingdan.json`
- 前端身份：浏览器 `localStorage` 的 `suyuan-dangqian-juese`

当前运行数据里预置了三条演示链路：

- `FTP-2026-0002`：完整 7/7 环节，带两份海关单证；
- `FTP-2026-0003`：已完成出厂备案、海外离港发货，可在录入页切换为物流仓继续；
- `FTP-2026-0001`：早期手工录入的 3 条记录，用于展示不完整链路。

**完全重置（会清空链上数据）**：停止所有进程后删除 `blockchain/data`、`backend/data`、
`blockchain/keys`、`backend/keys`，重新 `npm start` 即可。

> 只删数据不删密钥，或只删密钥不删数据，都会让历史区块因公钥不匹配而校验失败。
> 重置时四者一起删。

---

## 9. 已知边界与下一步

当前是教学项目的可运行骨架：

- P2P 没有自动重连、节点发现与共识投票（最长链即合法链）；
- 单证原件只存在上传方本地，跨角色查询只能拿到元数据与哈希；
- 环节顺序单调递增，允许跳环节；
- 后端接口没有登录鉴权，默认本机可信网络使用；
- 前端没有打包分包，Element Plus 全量引入（开发演示足够）。

可以继续做：

1. 前端路由懒加载与 Element Plus 按需引入，减小首屏体积；
2. 增加第 4 个角色（港口/经销商），验证多节点扩展；
3. 单证改为共享对象存储，链上只留哈希；
4. 后端加登录与角色令牌；
5. 增加自动化 UI 测试与单元测试。

---

## 10. 常见问题

**Q：`npm start` 提示端口被占用？**
先关闭上一次未退出的终端，或检查 2727~2729、3001~3003、4000、5001~5003、5173。

**Q：前端页面显示节点离线或「业务后端（4000）未连接」？**
先运行 `npm start`，确认 4000 综合服务、5001~5003 三个业务后端和 3001~3003 三个链节点都在。
如果只启动了链节点、没有启动综合服务，`/api` 代理会失败。

**Q：`/api/jiedian/qukuai` 返回没有 `qukuaiLiebiao`？**
确认访问的是 4000 综合服务，而不是某个 5001~5003 业务后端；老师前端组件使用的是综合服务的字段名
`qukuaiLiebiao`（区块列表）。

**Q：后端报「无法连接区块链节点」？**
对应链节点未启动或 `QKL_API` 配错。先单独启动节点，再启动后端。

**Q：上链返回 403「缺少角色数字签名」？**
链端白名单已启用，但请求没有签名。请通过业务后端 `/api/suyuan` 提交，不要直接调用 `/mineBlock`；
`shuruShanglian.js` 需要先启动过后端以生成密钥。

**Q：链路查询返回 `lian.youxiao = false`？**
账本被手工改过或密钥被替换。可调用 `POST /api/jiedian/tongbu` 让节点向邻居请求整链恢复；
若所有节点都异常，按第 8 节重置。

**Q：想单独启动某个节点/后端调试？**

```powershell
cd blockchain
node index.js --juese wuliu --p2p 2728 --api 3002 --peers 127.0.0.1:2727

cd ..\backend
$env:JIESE="wuliu"; $env:BE_PORT="5002"; $env:QKL_API="http://127.0.0.1:3002"; node index.js

# 单独启动 4000 综合服务
node zongheFuwu.js
```
