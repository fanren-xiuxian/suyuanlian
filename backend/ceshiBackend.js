const crypto = require('crypto');
const { juese, jueseXinxi, bePort, qklApi } = require('./peizhi/juesePeizhi.js');
const { duquHuoChuangjianYaoShi, pinjieDaiQianmingWenben } = require('./gongju/qianmingGongju.js');

const jichuDizhi = `http://127.0.0.1:${bePort}`;

async function qu(lujing) {
    const xiangying = await fetch(`${jichuDizhi}${lujing}`, { signal: AbortSignal.timeout(5000) });
    const shuju = await xiangying.json();
    if (!xiangying.ok) {
        throw new Error(shuju.error || `HTTP ${xiangying.status}`);
    }
    return shuju;
}

async function zhixing() {
    console.log('+-+-+-+-+-+-+-+-+', `后端自检: ${juese}（${jueseXinxi.mingcheng}）`);
    console.log('-----------------', `业务后端: ${jichuDizhi}`);
    console.log('-----------------', `链节点:   ${qklApi}`);

    let houduanZaixian = false;

    try {
        const jiankang = await qu('/api/jiankang');
        houduanZaixian = true;
        console.log('+++++++++++', `后端在线，公钥指纹: ${jiankang.gongyaoZhiwen}`);
    } catch (err) {
        console.log('=-=-=-=-=-=', `后端未启动或不可达: ${err.message}`);
        console.log('=-=-=-=-=-=', `请先在另一个终端运行: npm run start（或 node index.js）`);
    }

    if (houduanZaixian) {
        try {
            const zhuangtai = await qu('/api/jiedian/zhuangtai');
            if (zhuangtai.zaixian) {
                console.log('+++++++++++', `链节点在线: 块高 ${zhuangtai.lian.blockCount}，邻居 ${zhuangtai.lian.peerCount}，账本${zhuangtai.jiaoyan.valid ? '校验通过' : '校验异常'}`);
                console.log('-----------------', `本地数据: 商品 ${zhuangtai.bendi.shangpinShu}，单证 ${zhuangtai.bendi.danzhengShu}，已提交事件 ${zhuangtai.bendi.suyuanShijianShu}`);
            } else {
                console.log('=-=-=-=-=-=', `链节点不可达: ${zhuangtai.cuowu}`);
            }
        } catch (err) {
            console.log('=-=-=-=-=-=', `查询节点状态失败: ${err.message}`);
        }
    }

    // 本地签名自检：不写链，仅验证密钥、规范原文与 Ed25519 签名链路
    const yaoShi = duquHuoChuangjianYaoShi();
    const yangliShijian = {
        shijianBianhao: 'SJ-ZIJIAN-0001',
        suyuanMa: 'FTP-ZIJIAN-0001',
        shangpinBianma: 'SP-ZIJIAN-0001',
        shangpinMingcheng: '自检商品',
        huanjie: 'chuchang_beian',
        huanjieMingcheng: '生产备案',
        caozuoJuese: juese,
        didian: jueseXinxi.morenDidian,
        danzhengMingcheng: '',
        danzhengHash: '',
        beizhu: '后端本地签名自检',
        shijianchao: Date.now()
    };

    const daiQianmingWenben = pinjieDaiQianmingWenben(yangliShijian);
    const qianming = crypto
        .sign(null, Buffer.from(daiQianmingWenben, 'utf8'), yaoShi.siyao)
        .toString('base64');
    const tongguo = crypto.verify(
        null,
        Buffer.from(daiQianmingWenben, 'utf8'),
        yaoShi.gongyao,
        Buffer.from(qianming, 'base64')
    );

    console.log(tongguo ? '+++++++++++' : '=-=-=-=-=-=', `本地 Ed25519 签名自检: ${tongguo ? '通过' : '失败'}`);

    if (!houduanZaixian || !tongguo) {
        process.exitCode = 1;
    }
}

zhixing().catch((err) => {
    console.log('=-=-=-=-=-=', '自检异常:', err.message);
    process.exitCode = 1;
});
