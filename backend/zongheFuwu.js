const express = require('express');
const cors = require('cors');

/**
 * 4000 端口综合服务：面向老师提供的前端组件（Cebianlan / JiedianJiankong）。
 * 三个业务后端仍分别运行在 5001/5002/5003，本服务只做节点巡检、账本聚合与同步转发，
 * 让前端可以用 /api 代理统一访问，不改变原有三节点业务架构。
 */
const jueseLieBiao = [
    { juese: 'gongyingshang', mingcheng: '海外供应商', apiPort: 3001, p2pPort: 2727 },
    { juese: 'wuliu', mingcheng: '保税物流仓', apiPort: 3002, p2pPort: 2728 },
    { juese: 'haiguan', mingcheng: '自贸港海关', apiPort: 3003, p2pPort: 2729 }
];

const zongheDuankou = Number(process.env.ZONGHE_PORT) || 4000;

/**
 * 请求链节点，返回解析后的 JSON；非 2xx 抛出中文错误
 */
async function quLianJiedian(lujing, { fangfa = 'GET', chaoshi = 4000 } = {}) {
    const xiangying = await fetch(lujing, {
        method: fangfa,
        signal: AbortSignal.timeout(chaoshi)
    });
    const wenben = await xiangying.text();
    let shuju = null;

    try {
        shuju = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        shuju = null;
    }

    if (!xiangying.ok) {
        throw new Error(shuju?.error || `链节点返回 HTTP ${xiangying.status}`);
    }

    return shuju;
}

/**
 * 巡检单个节点：在线状态、块高、邻居、最新哈希、整链校验结果
 */
async function jianchaJiedian(jueseXinxi) {
    const jichu = `http://127.0.0.1:${jueseXinxi.apiPort}`;
    const gongyong = {
        juese: jueseXinxi.juese,
        mingcheng: jueseXinxi.mingcheng,
        apiPort: jueseXinxi.apiPort,
        p2pPort: jueseXinxi.p2pPort
    };

    try {
        const [xinxi, jiaoyan] = await Promise.all([
            quLianJiedian(`${jichu}/nodeinfo`),
            quLianJiedian(`${jichu}/validate`)
        ]);

        return {
            ...gongyong,
            zaixian: true,
            valid: Boolean(xinxi?.valid && jiaoyan?.valid),
            blockCount: xinxi?.blockCount ?? 0,
            peerCount: xinxi?.peerCount ?? 0,
            latestHash: xinxi?.latestHash || '',
            invalidIndex: jiaoyan?.invalidIndex ?? -1,
            jiaoyanYuanyin: jiaoyan?.reason || '',
            cuowu: ''
        };
    } catch (err) {
        return {
            ...gongyong,
            zaixian: false,
            valid: false,
            blockCount: 0,
            peerCount: 0,
            latestHash: '',
            invalidIndex: -1,
            jiaoyanYuanyin: '',
            cuowu: err.message || '节点不可达'
        };
    }
}

/**
 * 聚合全网巡检结果
 */
async function quQuanwangZhuangtai() {
    const jiedianLiebiao = await Promise.all(jueseLieBiao.map(jianchaJiedian));
    const zaixianJiedian = jiedianLiebiao.filter((xiang) => xiang.zaixian);
    const hashes = new Set(zaixianJiedian.map((xiang) => xiang.latestHash));
    const quanwangYizhi =
        zaixianJiedian.length === jueseLieBiao.length &&
        zaixianJiedian.every((xiang) => xiang.valid) &&
        hashes.size === 1;

    return { quanwangYizhi, jiedianLiebiao };
}

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use((req, res, next) => {
    const kaishi = Date.now();
    res.on('finish', () => {
        console.log(`---------- [综合${zongheDuankou}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - kaishi}ms)`);
    });
    next();
});

// 前端 Cebianlan 用来检测「业务后端（4000）」是否在线
app.get('/api/jiankang', (req, res) => {
    res.send({
        zhuangtai: 'ok',
        fuwu: '自贸港溯源综合服务',
        fuwuShijian: new Date().toISOString()
    });
});

// 三个链节点的实时巡检 + 全网一致性
app.get('/api/jiedian/zhuangtai', async (req, res) => {
    try {
        const zhuangtai = await quQuanwangZhuangtai();
        res.send({
            ...zhuangtai,
            jianchaShijian: new Date().toISOString()
        });
    } catch (err) {
        res.status(500).send({ error: `巡检节点失败: ${err.message}` });
    }
});

// 从任意一个在线节点读取完整区块链账本
app.get('/api/jiedian/qukuai', async (req, res) => {
    try {
        const zhuangtai = await quQuanwangZhuangtai();
        const laiyuan =
            zhuangtai.jiedianLiebiao.find((xiang) => xiang.zaixian && xiang.valid) ||
            zhuangtai.jiedianLiebiao.find((xiang) => xiang.zaixian);

        if (!laiyuan) {
            res.status(503).send({ error: '所有链节点均离线，无法读取账本' });
            return;
        }

        const jichu = `http://127.0.0.1:${laiyuan.apiPort}`;
        const [kuaiLiebiao, jiaoyan] = await Promise.all([
            quLianJiedian(`${jichu}/blocks`, { chaoshi: 8000 }),
            quLianJiedian(`${jichu}/validate`)
        ]);

        res.send({
            qukuaiLiebiao: Array.isArray(kuaiLiebiao) ? kuaiLiebiao : [],
            laiyuanMingcheng: laiyuan.mingcheng,
            laiyuanJiedian: jichu,
            laiyuanJuese: laiyuan.juese,
            lianYouxiao: Boolean(jiaoyan?.valid),
            quanwangYizhi: zhuangtai.quanwangYizhi
        });
    } catch (err) {
        res.status(503).send({ error: `读取区块账本失败: ${err.message}` });
    }
});

// 指定角色节点向邻居同步
app.post('/api/jiedian/tongbu/:juese', async (req, res) => {
    const juese = String(req.params.juese || '');
    const jiedian = jueseLieBiao.find((xiang) => xiang.juese === juese);

    if (!jiedian) {
        res.status(400).send({ error: `未知角色: ${juese}` });
        return;
    }

    try {
        const jichu = `http://127.0.0.1:${jiedian.apiPort}`;
        const jieguo = await quLianJiedian(`${jichu}/sync`, { fangfa: 'POST' });
        res.send({
            xiaoxi: jieguo?.message || `${jiedian.mingcheng} 已触发同步`,
            juese,
            jiedianLiebiao: await Promise.all(jueseLieBiao.map(jianchaJiedian))
        });
    } catch (err) {
        res.status(503).send({ error: `触发 ${jiedian.mingcheng} 同步失败: ${err.message}` });
    }
});

app.use((req, res) => {
    res.status(404).send({ error: `接口不存在: ${req.method} ${req.originalUrl}` });
});

app.use((err, req, res, next) => {
    console.log('=-=-=-=-=-=', '[综合服务] 异常:', err);
    res.status(500).send({ error: '综合服务内部错误' });
});

const fuwu = app.listen(zongheDuankou, () => {
    console.log('+-+-+-+-+-+-+-+-+', `[综合服务] 已启动: http://127.0.0.1:${zongheDuankou}`);
    console.log('+-+-+-+-+-+-+-+-+', `[综合服务] 聚合链节点: ${jueseLieBiao.map((xiang) => xiang.apiPort).join(' / ')}`);
});

fuwu.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log('=-=-=-=-=-=', `端口 ${zongheDuankou} 已被占用，请关闭占用进程或修改 ZONGHE_PORT`);
    } else {
        console.log('=-=-=-=-=-=', '综合服务启动失败:', err.message);
    }
    process.exit(1);
});

process.on('SIGTERM', () => {
    fuwu.close(() => process.exit(0));
});
