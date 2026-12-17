const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { juese, shujuMulu } = require('../peizhi/juesePeizhi.js');
const { duquJSON, baocunJSON, querenMulu, shengchengBianhao } = require('../gongju/bendiShuju.js');

const router = express.Router();
const danzhengWenjian = path.join(shujuMulu, 'danzheng.json');
const wenjianMulu = path.join(shujuMulu, 'danzheng');
const xiaoxiGeshi = /^[A-Za-z0-9_-]{4,40}$/;

// 单证文件先读入内存，计算哈希后再落盘；单文件上限 5MB
const shangchuan = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 }
});

function duquDanzheng() {
    const shuju = duquJSON(danzhengWenjian, []);
    return Array.isArray(shuju) ? shuju : [];
}

function wenbenZiduan(zhi, changdu = 80) {
    return typeof zhi === 'string' ? zhi.trim().slice(0, changdu) : '';
}

/**
 * 修正 multipart 文件名的中文乱码，并去掉路径分隔符
 */
function guifanWenjianMing(ming) {
    let jieguo = ming || 'weizhiwenjian';
    try {
        const xiuzheng = Buffer.from(jieguo, 'latin1').toString('utf8');
        if (!xiuzheng.includes('\uFFFD')) {
            jieguo = xiuzheng;
        }
    } catch (err) {
        // 保持原文件名
    }
    return path.basename(jieguo).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120) || 'weizhiwenjian';
}

// 某溯源码下的单证列表
router.get('/', (req, res) => {
    let lieBiao = duquDanzheng();
    const suyuanMa = wenbenZiduan(req.query.suyuanMa, 40);

    if (suyuanMa) {
        lieBiao = lieBiao.filter((xiang) => xiang.suyuanMa === suyuanMa);
    }

    res.send({
        shu: lieBiao.length,
        danzheng: lieBiao
    });
});

// 按哈希下载单证原件
router.get('/wenjian/:hash', (req, res) => {
    const hash = String(req.params.hash || '').toLowerCase();

    if (!/^[a-f0-9]{64}$/.test(hash)) {
        res.status(400).send({ error: '单证哈希格式不合法' });
        return;
    }

    const jilu = duquDanzheng().find((xiang) => xiang.danzhengHash === hash);
    if (!jilu) {
        res.status(404).send({ error: '未找到该单证记录' });
        return;
    }

    const cunchuLujing = path.join(wenjianMulu, jilu.cunchuMing);
    if (!fs.existsSync(cunchuLujing)) {
        res.status(404).send({ error: '单证记录存在，但文件已丢失' });
        return;
    }

    res.download(cunchuLujing, jilu.wenjianMing);
});

// 某溯源码下的单证列表（路径参数形式）
router.get('/:suyuanMa', (req, res) => {
    const suyuanMa = wenbenZiduan(req.params.suyuanMa, 40);
    const lieBiao = duquDanzheng().filter((xiang) => xiang.suyuanMa === suyuanMa);

    res.send({
        suyuanMa,
        shu: lieBiao.length,
        danzheng: lieBiao
    });
});

// 上传单证：计算 SHA-256 作为链上锚定哈希
router.post('/', shangchuan.single('wenjian'), (req, res) => {
    if (!req.file) {
        res.status(400).send({ error: '缺少上传文件（表单字段名应为 wenjian）' });
        return;
    }

    const qingqiuTi = req.body || {};
    const suyuanMa = wenbenZiduan(qingqiuTi.suyuanMa, 40);
    const danzhengMingcheng = wenbenZiduan(qingqiuTi.danzhengMingcheng, 80);

    if (!xiaoxiGeshi.test(suyuanMa)) {
        res.status(400).send({ error: 'suyuanMa 需为 4~40 位字母、数字、下划线或短横线' });
        return;
    }
    if (!danzhengMingcheng) {
        res.status(400).send({ error: '缺少单证名称 danzhengMingcheng' });
        return;
    }

    const wenjianMing = guifanWenjianMing(req.file.originalname);
    const danzhengHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const kuozhanMing = path.extname(wenjianMing).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 10);
    const cunchuMing = `${danzhengHash}${kuozhanMing}`;

    const lieBiao = duquDanzheng();
    const yiyou = lieBiao.find((xiang) => xiang.suyuanMa === suyuanMa && xiang.danzhengHash === danzhengHash);

    if (yiyou) {
        res.send({
            message: '该单证此前已上传过，直接复用',
            danzheng: yiyou
        });
        return;
    }

    querenMulu(wenjianMulu);
    const cunchuLujing = path.join(wenjianMulu, cunchuMing);
    if (!fs.existsSync(cunchuLujing)) {
        fs.writeFileSync(cunchuLujing, req.file.buffer);
    }

    const jilu = {
        danzhengBianhao: shengchengBianhao('DZ'),
        suyuanMa,
        danzhengMingcheng,
        danzhengHash,
        wenjianMing,
        cunchuMing,
        daxiao: req.file.size,
        shangchuanJuese: juese,
        shangchuanShijian: new Date().toISOString()
    };

    lieBiao.push(jilu);
    baocunJSON(danzhengWenjian, lieBiao);

    res.status(201).send({
        message: '单证上传成功，哈希可用于溯源事件上链',
        danzheng: jilu
    });
});

module.exports = router;
