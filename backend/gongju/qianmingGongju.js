const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { juese, jueseXinxi, keysMulu, lianKeysMulu, yunxuHuanjie } = require('../peizhi/juesePeizhi.js');
const { querenMulu } = require('./bendiShuju.js');

// 角色私钥只保存在业务后端本地；公钥白名单同步给链端
const yaoShiWenjian = path.join(keysMulu, `${juese}.json`);
const baimingdanWenjian = path.join(lianKeysMulu, 'gongyaoBaimingdan.json');
const suoWenjian = `${baimingdanWenjian}.lock`;

let huancunYaoShi = null;

/**
 * 同步等待（启动阶段写白名单时使用，避免并发读改写丢失条目）
 */
function dengdaiTongbu(haomiao) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, haomiao);
}

/**
 * 基于独占创建文件的简易跨进程锁
 */
function jiaSuo(chaoshiMs = 5000) {
    const kaishi = Date.now();
    while (true) {
        try {
            const miaoshuFu = fs.openSync(suoWenjian, 'wx');
            fs.closeSync(miaoshuFu);
            return;
        } catch (err) {
            if (err.code !== 'EEXIST') {
                throw err;
            }
            // 清理异常退出遗留的过期锁
            try {
                const zhuangtai = fs.statSync(suoWenjian);
                if (Date.now() - zhuangtai.mtimeMs > 15000) {
                    fs.unlinkSync(suoWenjian);
                }
            } catch (e) {
                // 锁刚被其他进程释放，重试即可
            }
            if (Date.now() - kaishi > chaoshiMs) {
                throw new Error('等待公钥白名单写入锁超时');
            }
            dengdaiTongbu(50);
        }
    }
}

function shiFangSuo() {
    try {
        fs.unlinkSync(suoWenjian);
    } catch (err) {
        // 已释放
    }
}

/**
 * 读取或生成当前角色的 Ed25519 密钥对（私钥不出后端）
 */
function duquHuoChuangjianYaoShi() {
    if (huancunYaoShi) {
        return huancunYaoShi;
    }

    if (fs.existsSync(yaoShiWenjian)) {
        const wenben = fs.readFileSync(yaoShiWenjian, 'utf8');
        const yaoShi = JSON.parse(wenben);
        if (!yaoShi.gongyao || !yaoShi.siyao) {
            throw new Error(`密钥文件格式不完整: ${yaoShiWenjian}`);
        }
        huancunYaoShi = yaoShi;
        return yaoShi;
    }

    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const xinYaoShi = {
        juese,
        mingcheng: jueseXinxi.mingcheng,
        gongyao: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
        siyao: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
        chuangjianShijian: new Date().toISOString()
    };

    querenMulu(keysMulu);
    fs.writeFileSync(yaoShiWenjian, JSON.stringify(xinYaoShi, null, 2), { encoding: 'utf8', mode: 0o600 });
    huancunYaoShi = xinYaoShi;
    return xinYaoShi;
}

/**
 * 把当前角色的公钥与可签发环节写入链端白名单（只写公钥）
 */
function xieRuGongyaoBaimingdan(yaoShi) {
    querenMulu(lianKeysMulu);
    jiaSuo();

    try {
        let baimingdan = {};
        if (fs.existsSync(baimingdanWenjian)) {
            const wenben = fs.readFileSync(baimingdanWenjian, 'utf8');
            if (wenben.trim()) {
                try {
                    baimingdan = JSON.parse(wenben);
                } catch (err) {
                    throw new Error(
                        `公钥白名单不是合法 JSON（${baimingdanWenjian}），请修复或删除后重新启动: ${err.message}`
                    );
                }
            }
        }

        baimingdan[juese] = {
            gongyao: yaoShi.gongyao,
            yunxuHuanjie: yunxuHuanjie.slice(),
            miaoshu: jueseXinxi.mingcheng,
            gengxinShijian: new Date().toISOString()
        };

        const linshiWenjian = `${baimingdanWenjian}.${process.pid}.tmp`;
        fs.writeFileSync(linshiWenjian, JSON.stringify(baimingdan, null, 2), 'utf8');
        fs.renameSync(linshiWenjian, baimingdanWenjian);
    } finally {
        shiFangSuo();
    }
}

/**
 * 启动时初始化密钥并同步白名单，返回公钥指纹方便日志确认
 */
function chushihuaYaoShi() {
    const yaoShi = duquHuoChuangjianYaoShi();
    xieRuGongyaoBaimingdan(yaoShi);
    const zhiwen = crypto.createHash('sha256').update(yaoShi.gongyao).digest('hex').slice(0, 16);
    return { yaoShi, zhiwen };
}

/**
 * 与链端 blockchain/qianmingJiaoyan.js 完全一致的规范待签名原文
 * 字段顺序或默认值一旦调整，两处必须同步修改
 */
function pinjieDaiQianmingWenben(shijian) {
    return JSON.stringify({
        shijianBianhao: shijian.shijianBianhao || '',
        suyuanMa: shijian.suyuanMa || '',
        shangpinBianma: shijian.shangpinBianma || '',
        shangpinMingcheng: shijian.shangpinMingcheng || '',
        huanjie: shijian.huanjie || '',
        huanjieMingcheng: shijian.huanjieMingcheng || '',
        caozuoJuese: shijian.caozuoJuese || '',
        didian: shijian.didian || '',
        danzhengMingcheng: shijian.danzhengMingcheng || '',
        danzhengHash: shijian.danzhengHash || '',
        beizhu: shijian.beizhu || '',
        shijianchao: shijian.shijianchao || 0
    });
}

/**
 * 对溯源事件做 Ed25519 签名，返回带 gongyao / qianming 的完整载荷
 */
function qianmingShijian(shijian) {
    const yaoShi = duquHuoChuangjianYaoShi();
    const qianming = crypto
        .sign(null, Buffer.from(pinjieDaiQianmingWenben(shijian), 'utf8'), yaoShi.siyao)
        .toString('base64');

    return {
        ...shijian,
        gongyao: yaoShi.gongyao,
        qianming
    };
}

module.exports = {
    chushihuaYaoShi,
    duquHuoChuangjianYaoShi,
    qianmingShijian,
    pinjieDaiQianmingWenben,
    baimingdanWenjian,
    yaoShiWenjian
};
