const express = require('express');
const path = require('path');
const {
    juese,
    jueseXinxi,
    shujuMulu,
    qklApi,
    yunxuHuanjie,
    quHuanjie,
    quHuanjieMingcheng
} = require('../peizhi/juesePeizhi.js');
const { duquJSON, baocunJSON, shengchengBianhao } = require('../gongju/bendiShuju.js');
const { qianmingShijian } = require('../gongju/qianmingGongju.js');
const {
    LianJiedianCuowu,
    quJiaoyanJieguo,
    quQuanbuQukuai,
    shangLian
} = require('../gongju/qukuailianKehu.js');

const router = express.Router();

const shangpinWenjian = path.join(shujuMulu, 'shangpin.json');
const danzhengWenjian = path.join(shujuMulu, 'danzheng.json');
const shenjiWenjian = path.join(shujuMulu, 'suyuanShijian.json');
const bianmaGeshi = /^[A-Za-z0-9_-]{4,40}$/;

function wenbenZiduan(zhi, changdu = 80) {
    return typeof zhi === 'string' ? zhi.trim().slice(0, changdu) : '';
}

function duquShangpin() {
    const shuju = duquJSON(shangpinWenjian, []);
    return Array.isArray(shuju) ? shuju : [];
}

function duquDanzheng() {
    const shuju = duquJSON(danzhengWenjian, []);
    return Array.isArray(shuju) ? shuju : [];
}

/**
 * 从整条链中筛出某个溯源码的全部业务事件，并按区块高度排序
 */
function guolvShijian(kuaiLie, suyuanMa) {
    return kuaiLie
        .filter((kuai) => kuai && kuai.data && typeof kuai.data === 'object' && kuai.data.suyuanMa === suyuanMa)
        .sort((a, b) => a.index - b.index)
        .map((kuai) => ({
            ...kuai.data,
            kuaiIndex: kuai.index,
            kuaiHash: kuai.hash,
            shangLianShijian: new Date(kuai.timestamp).toISOString()
        }));
}

function fanyiLianCuowu(err, res) {
    if (!(err instanceof LianJiedianCuowu)) {
        return false;
    }

    // 链节点明确拒绝（权限/签名）时透传 403，其余链端异常统一按 503 处理
    const zhuangtaiMa = err.zhuangtaiMa === 403 ? 403 : err.zhuangtaiMa === 400 ? 400 : 503;
    res.status(zhuangtaiMa).send({ error: err.message });
    return true;
}

// 最近的链上溯源事件（供前端列表页使用）
router.get('/', async (req, res, next) => {
    try {
        const kuaiLie = await quQuanbuQukuai();
        const jueseGuolv = wenbenZiduan(req.query.juese, 30);
        const shuliang = Math.min(Number(req.query.limit) || 20, 100);

        let shijianLie = kuaiLie
            .filter((kuai) => kuai && kuai.data && typeof kuai.data === 'object' && kuai.data.suyuanMa)
            .map((kuai) => ({
                ...kuai.data,
                kuaiIndex: kuai.index,
                kuaiHash: kuai.hash,
                shangLianShijian: new Date(kuai.timestamp).toISOString()
            }))
            .sort((a, b) => b.kuaiIndex - a.kuaiIndex);

        if (jueseGuolv) {
            shijianLie = shijianLie.filter((xiang) => xiang.caozuoJuese === jueseGuolv);
        }

        res.send({
            shu: shijianLie.length,
            shijian: shijianLie.slice(0, shuliang)
        });
    } catch (err) {
        if (!fanyiLianCuowu(err, res)) {
            next(err);
        }
    }
});

// 查询某个溯源码的完整链路（链上事件 + 本地商品/单证）
router.get('/:suyuanMa', async (req, res, next) => {
    try {
        const suyuanMa = wenbenZiduan(req.params.suyuanMa, 40);

        if (!bianmaGeshi.test(suyuanMa)) {
            res.status(400).send({ error: '溯源码格式不合法' });
            return;
        }

        const [jiaoyanJieguo, kuaiLie] = await Promise.all([quJiaoyanJieguo(), quQuanbuQukuai()]);
        const shijianLie = guolvShijian(kuaiLie, suyuanMa);

        if (shijianLie.length === 0) {
            res.status(404).send({ error: `链上暂无溯源码 ${suyuanMa} 的记录` });
            return;
        }

        const shangpin = duquShangpin().find((xiang) => xiang.suyuanMa === suyuanMa) || {
            suyuanMa,
            shangpinBianma: shijianLie[0].shangpinBianma || '',
            shangpinMingcheng: shijianLie[0].shangpinMingcheng || '',
            mingcheng: shijianLie[0].shangpinMingcheng || '',
            guige: '',
            yuanchandi: '',
            gongyingshang: ''
        };

        res.send({
            suyuanMa,
            shangpin,
            lian: {
                youxiao: jiaoyanJieguo.valid,
                yuanyin: jiaoyanJieguo.reason,
                kuaiGao: kuaiLie.length,
                zuixinHash: kuaiLie[kuaiLie.length - 1]?.hash || '',
                jiedian: qklApi
            },
            shijian: shijianLie,
            danzheng: duquDanzheng().filter((xiang) => xiang.suyuanMa === suyuanMa)
        });
    } catch (err) {
        if (!fanyiLianCuowu(err, res)) {
            next(err);
        }
    }
});

// 登记一条溯源事件：业务校验 -> Ed25519 签名 -> 提交链节点挖矿
router.post('/', async (req, res, next) => {
    try {
        const qingqiuTi = req.body || {};
        const suyuanMa = wenbenZiduan(qingqiuTi.suyuanMa, 40);
        const huanjie = wenbenZiduan(qingqiuTi.huanjie, 40);

        if (!bianmaGeshi.test(suyuanMa)) {
            res.status(400).send({ error: 'suyuanMa 需为 4~40 位字母、数字、下划线或短横线' });
            return;
        }
        if (!huanjie) {
            res.status(400).send({ error: '缺少流转环节 huanjie' });
            return;
        }
        if (!yunxuHuanjie.includes(huanjie)) {
            const keXuan = yunxuHuanjie.map((daima) => `${daima}(${quHuanjieMingcheng(daima)})`).join('、');
            res.status(403).send({ error: `角色 ${juese} 无权登记环节 ${huanjie}，可选: ${keXuan}` });
            return;
        }

        // 链上账本异常时禁止继续追加，避免把错误状态扩散到联盟链
        const [jiaoyanJieguo, kuaiLie] = await Promise.all([quJiaoyanJieguo(), quQuanbuQukuai()]);
        if (!jiaoyanJieguo.valid) {
            res.status(409).send({ error: `链上账本校验异常，请先同步修复: ${jiaoyanJieguo.reason}` });
            return;
        }

        const shijianLie = guolvShijian(kuaiLie, suyuanMa);
        const shangpin = duquShangpin().find((xiang) => xiang.suyuanMa === suyuanMa);
        let shangpinBianma = '';
        let shangpinMingcheng = '';

        if (shijianLie.length === 0) {
            if (juese === 'gongyingshang' && !shangpin) {
                res.status(400).send({ error: '请先调用 POST /api/shangpin 完成商品备案，再登记首个溯源环节' });
                return;
            }
            if (shangpin) {
                shangpinBianma = shangpin.shangpinBianma;
                shangpinMingcheng = shangpin.mingcheng;
            } else {
                shangpinBianma = wenbenZiduan(qingqiuTi.shangpinBianma, 40);
                shangpinMingcheng = wenbenZiduan(qingqiuTi.shangpinMingcheng, 80);
            }
            if (!shangpinBianma || !shangpinMingcheng) {
                res.status(400).send({ error: '首次登记需提供 shangpinBianma 与 shangpinMingcheng（或先创建商品备案）' });
                return;
            }
        } else {
            shangpinBianma = shijianLie[0].shangpinBianma || shangpin?.shangpinBianma || '';
            shangpinMingcheng = shijianLie[0].shangpinMingcheng || shangpin?.mingcheng || '';

            const chuanruBianma = wenbenZiduan(qingqiuTi.shangpinBianma, 40);
            if (chuanruBianma && chuanruBianma !== shangpinBianma) {
                res.status(400).send({ error: `商品编码与链上已有记录不一致（链上为 ${shangpinBianma}）` });
                return;
            }
        }

        // 环节顺序：必须严格晚于上一条链上事件，框架阶段先采用单调递增规则
        const zuihouShijian = shijianLie[shijianLie.length - 1];
        if (zuihouShijian) {
            if (zuihouShijian.huanjie === huanjie) {
                res.status(409).send({ error: `环节 ${quHuanjieMingcheng(huanjie)} 已经上链，请勿重复登记` });
                return;
            }
            const shangyiHuanjie = quHuanjie(zuihouShijian.huanjie);
            const dangqianHuanjie = quHuanjie(huanjie);
            if (shangyiHuanjie && dangqianHuanjie && dangqianHuanjie.shunxu <= shangyiHuanjie.shunxu) {
                res.status(409).send({
                    error: `环节顺序错误：当前链上最后环节为 ${shangyiHuanjie.mingcheng}，不能回退登记 ${dangqianHuanjie.mingcheng}`
                });
                return;
            }
        }

        // 单证哈希必须能在本角色本地上传记录中找到，防止随意填写
        const danzhengMingcheng = wenbenZiduan(qingqiuTi.danzhengMingcheng, 80);
        const danzhengHash = wenbenZiduan(qingqiuTi.danzhengHash, 64).toLowerCase();

        if (danzhengHash) {
            if (!/^[a-f0-9]{64}$/.test(danzhengHash)) {
                res.status(400).send({ error: 'danzhengHash 必须为 64 位 SHA-256 十六进制字符串' });
                return;
            }
            if (!danzhengMingcheng) {
                res.status(400).send({ error: '提供 danzhengHash 时必须同时提供 danzhengMingcheng' });
                return;
            }
            const danzhengJilu = duquDanzheng().find((xiang) => xiang.danzhengHash === danzhengHash);
            if (!danzhengJilu) {
                res.status(400).send({ error: '本地未找到该哈希对应的单证，请先调用 POST /api/danzheng 上传' });
                return;
            }
        } else if (danzhengMingcheng) {
            res.status(400).send({ error: '提供 danzhengMingcheng 时必须同时提供 danzhengHash' });
            return;
        }

        const suyuanShijian = {
            shijianBianhao: shengchengBianhao('SJ'),
            suyuanMa,
            shangpinBianma,
            shangpinMingcheng,
            huanjie,
            huanjieMingcheng: quHuanjieMingcheng(huanjie),
            caozuoJuese: juese,
            didian: wenbenZiduan(qingqiuTi.didian, 80) || jueseXinxi.morenDidian,
            danzhengMingcheng,
            danzhengHash,
            beizhu: wenbenZiduan(qingqiuTi.beizhu, 200),
            shijianchao: Date.now()
        };

        const qianmingHouDeShijian = qianmingShijian(suyuanShijian);
        const xinQukuai = await shangLian(qianmingHouDeShijian);

        // 本地留一份提交审计记录，链上数据仍是唯一可信来源
        const shenjiLie = duquJSON(shenjiWenjian, []);
        const shenji = Array.isArray(shenjiLie) ? shenjiLie : [];
        shenji.push({
            suyuanMa,
            shijianBianhao: suyuanShijian.shijianBianhao,
            huanjie,
            kuaiIndex: xinQukuai.index,
            kuaiHash: xinQukuai.hash,
            shijianchao: suyuanShijian.shijianchao,
            jiluShijian: new Date().toISOString()
        });
        baocunJSON(shenjiWenjian, shenji);

        res.status(201).send({
            message: '溯源事件已签名并上链',
            shijian: qianmingHouDeShijian,
            kuai: {
                index: xinQukuai.index,
                hash: xinQukuai.hash,
                previousHash: xinQukuai.previousHash,
                timestamp: xinQukuai.timestamp
            },
            jiedian: qklApi
        });
    } catch (err) {
        if (!fanyiLianCuowu(err, res)) {
            next(err);
        }
    }
});

module.exports = router;
