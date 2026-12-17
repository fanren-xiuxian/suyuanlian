const express = require('express');
const path = require('path');
const { juese, jueseXinxi, bePort, qklApi, shujuMulu } = require('../peizhi/juesePeizhi.js');
const { duquJSON } = require('../gongju/bendiShuju.js');
const {
    LianJiedianCuowu,
    quJiedianXinxi,
    quJiaoyanJieguo,
    quLinju,
    quQuanbuQukuai,
    chufaTongbu,
    jiaLinju
} = require('../gongju/qukuailianKehu.js');

const router = express.Router();
const shangpinWenjian = path.join(shujuMulu, 'shangpin.json');
const danzhengWenjian = path.join(shujuMulu, 'danzheng.json');
const shenjiWenjian = path.join(shujuMulu, 'suyuanShijian.json');

function shuLiang(wenjian) {
    const shuju = duquJSON(wenjian, []);
    return Array.isArray(shuju) ? shuju.length : 0;
}

function fanyiLianCuowu(err, res) {
    if (!(err instanceof LianJiedianCuowu)) {
        return false;
    }

    const zhuangtaiMa = err.zhuangtaiMa === 0 ? 503 : err.zhuangtaiMa;
    res.status(zhuangtaiMa).send({ error: err.message });
    return true;
}

// 当前业务后端的整体状态：链节点、P2P 邻居、账本校验、本地数据量
router.get('/zhuangtai', async (req, res) => {
    const zhuangtai = {
        juese,
        mingcheng: jueseXinxi.mingcheng,
        bePort,
        qklApi,
        zaixian: false
    };

    try {
        const [lian, jiaoyan, linju] = await Promise.all([
            quJiedianXinxi(),
            quJiaoyanJieguo(),
            quLinju()
        ]);

        Object.assign(zhuangtai, {
            zaixian: true,
            lian,
            jiaoyan,
            linju,
            bendi: {
                shangpinShu: shuLiang(shangpinWenjian),
                danzhengShu: shuLiang(danzhengWenjian),
                suyuanShijianShu: shuLiang(shenjiWenjian)
            }
        });
    } catch (err) {
        zhuangtai.cuowu = err.message;
        zhuangtai.tishi = '请确认对应链节点已启动，并检查 QKL_API 配置';
    }

    res.send(zhuangtai);
});

// 手动触发链节点向邻居同步
router.post('/tongbu', async (req, res) => {
    try {
        const jieguo = await chufaTongbu();
        res.send(jieguo);
    } catch (err) {
        if (!fanyiLianCuowu(err, res)) {
            res.status(500).send({ error: '触发同步失败' });
        }
    }
});

// 为链节点新增 P2P 邻居
router.post('/jiaLinju', async (req, res) => {
    const qingqiuTi = req.body || {};
    let host = qingqiuTi.host;
    let port = qingqiuTi.port;

    if (!host && typeof qingqiuTi.peer === 'string' && qingqiuTi.peer.includes(':')) {
        [host, port] = qingqiuTi.peer.split(':');
    }

    const duankou = Number(port);
    if (!host || !Number.isInteger(duankou) || duankou <= 0) {
        res.status(400).send({ error: '请传入有效的 host 和 port（或 peer: "host:port"）' });
        return;
    }

    try {
        const jieguo = await jiaLinju(host, duankou);
        res.send(jieguo);
    } catch (err) {
        if (!fanyiLianCuowu(err, res)) {
            res.status(500).send({ error: '添加邻居失败' });
        }
    }
});

// 最近区块（倒序），供前端区块浏览页使用
router.get('/qukuai', async (req, res) => {
    try {
        const kuaiLie = await quQuanbuQukuai();
        const shuliang = Math.min(Number(req.query.limit) || 10, 50);

        res.send({
            kuaiGao: kuaiLie.length,
            kuai: kuaiLie.slice(-shuliang).reverse()
        });
    } catch (err) {
        if (!fanyiLianCuowu(err, res)) {
            res.status(500).send({ error: '获取区块失败' });
        }
    }
});

module.exports = router;
