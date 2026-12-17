const express = require('express');
const path = require('path');
const { juese, jueseXinxi, shujuMulu } = require('../peizhi/juesePeizhi.js');
const { duquJSON, baocunJSON } = require('../gongju/bendiShuju.js');

const router = express.Router();
const shangpinWenjian = path.join(shujuMulu, 'shangpin.json');
const bianmaGeshi = /^[A-Za-z0-9_-]{4,40}$/;

function duquShangpin() {
    const shuju = duquJSON(shangpinWenjian, []);
    return Array.isArray(shuju) ? shuju : [];
}

function wenbenZiduan(zhi, changdu = 80) {
    return typeof zhi === 'string' ? zhi.trim().slice(0, changdu) : '';
}

// 商品列表（可按溯源码过滤）
router.get('/', (req, res) => {
    let lieBiao = duquShangpin();
    const suyuanMa = wenbenZiduan(req.query.suyuanMa, 40);

    if (suyuanMa) {
        lieBiao = lieBiao.filter((xiang) => xiang.suyuanMa === suyuanMa);
    }

    res.send({
        shu: lieBiao.length,
        shangpin: lieBiao
    });
});

// 按溯源码查看商品备案
router.get('/:suyuanMa', (req, res) => {
    const suyuanMa = wenbenZiduan(req.params.suyuanMa, 40);
    const shangpin = duquShangpin().find((xiang) => xiang.suyuanMa === suyuanMa);

    if (!shangpin) {
        res.status(404).send({ error: `未找到溯源码 ${suyuanMa} 的商品备案` });
        return;
    }

    res.send({ shangpin });
});

// 供应商创建商品备案（只有供应商角色可以创建）
router.post('/', (req, res) => {
    if (juese !== 'gongyingshang') {
        res.status(403).send({ error: `角色 ${juese} 无权创建商品备案，请由海外供应商操作` });
        return;
    }

    const qingqiuTi = req.body || {};
    const suyuanMa = wenbenZiduan(qingqiuTi.suyuanMa, 40);
    const shangpinBianma = wenbenZiduan(qingqiuTi.shangpinBianma, 40);
    const mingcheng = wenbenZiduan(qingqiuTi.mingcheng, 80);

    if (!bianmaGeshi.test(suyuanMa)) {
        res.status(400).send({ error: 'suyuanMa 需为 4~40 位字母、数字、下划线或短横线' });
        return;
    }
    if (!bianmaGeshi.test(shangpinBianma)) {
        res.status(400).send({ error: 'shangpinBianma 需为 4~40 位字母、数字、下划线或短横线' });
        return;
    }
    if (!mingcheng) {
        res.status(400).send({ error: '缺少商品名称 mingcheng' });
        return;
    }

    const lieBiao = duquShangpin();

    if (lieBiao.some((xiang) => xiang.suyuanMa === suyuanMa)) {
        res.status(409).send({ error: `溯源码 ${suyuanMa} 已存在商品备案，请勿重复创建` });
        return;
    }
    if (lieBiao.some((xiang) => xiang.shangpinBianma === shangpinBianma)) {
        res.status(409).send({ error: `商品编码 ${shangpinBianma} 已被使用` });
        return;
    }

    const shangpin = {
        suyuanMa,
        shangpinBianma,
        mingcheng,
        guige: wenbenZiduan(qingqiuTi.guige, 60),
        yuanchandi: wenbenZiduan(qingqiuTi.yuanchandi, 60),
        gongyingshang: wenbenZiduan(qingqiuTi.gongyingshang, 80) || jueseXinxi.mingcheng,
        chuangjianJuese: juese,
        chuangjianShijian: new Date().toISOString()
    };

    lieBiao.push(shangpin);
    baocunJSON(shangpinWenjian, lieBiao);

    res.status(201).send({
        message: '商品备案成功，可以开始登记溯源事件',
        shangpin
    });
});

module.exports = router;
