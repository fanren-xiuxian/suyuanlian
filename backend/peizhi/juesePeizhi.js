const path = require('path');

/**
 * 自贸港溯源链的环节定义（全局顺序）。
 * 业务后端负责按角色校验环节，链端只校验「该角色是否被允许签发该环节」。
 */
const huanjieDingyi = [
    { daima: 'chuchang_beian', mingcheng: '出厂备案', shunxu: 1, juese: 'gongyingshang' },
    { daima: 'haiwai_fahuo', mingcheng: '海外离港发货', shunxu: 2, juese: 'gongyingshang' },
    { daima: 'haiyun_yunshu', mingcheng: '国际海运运输', shunxu: 3, juese: 'wuliu' },
    { daima: 'baoshui_ruku', mingcheng: '自贸港保税入库', shunxu: 4, juese: 'wuliu' },
    { daima: 'wenkong_xunjian', mingcheng: '保税仓温控巡检', shunxu: 5, juese: 'wuliu' },
    { daima: 'baoguan_heyan', mingcheng: '报关单证核验', shunxu: 6, juese: 'haiguan' },
    { daima: 'haiguan_fangxing', mingcheng: '自贸港海关查验放行', shunxu: 7, juese: 'haiguan' }
];

/**
 * 三个业务方（三个链节点）的基础信息。
 * 端口约定：P2P 2727/2728/2729，链节点 API 3001/3002/3003，业务后端 5001/5002/5003
 * （4001 容易被 QQ 等本机程序占用，因此后端默认使用 5001 起）
 */
const jueseKu = {
    gongyingshang: {
        mingcheng: '海外供应商',
        jianjie: '负责商品出厂备案与海外离港发货登记',
        bePort: 5001,
        apiPort: 3001,
        p2pPort: 2727,
        morenDidian: '澳大利亚墨尔本工厂'
    },
    wuliu: {
        mingcheng: '保税物流仓',
        jianjie: '负责国际海运、保税入库与仓内温控巡检登记',
        bePort: 5002,
        apiPort: 3002,
        p2pPort: 2728,
        morenDidian: '海口自贸港保税仓库'
    },
    haiguan: {
        mingcheng: '自贸港海关',
        jianjie: '负责报关单证核验与查验放行登记',
        bePort: 5003,
        apiPort: 3003,
        p2pPort: 2729,
        morenDidian: '海口综合保税区查验场'
    }
};

const juese = process.env.JIESE || 'gongyingshang';
const jueseXinxi = jueseKu[juese];

if (!jueseXinxi) {
    throw new Error(`未知角色: ${juese}，可选值: ${Object.keys(jueseKu).join(' / ')}`);
}

// 允许测试或部署时用环境变量覆盖端口与目录
const bePort = Number(process.env.BE_PORT) || jueseXinxi.bePort;
const qklApi = (process.env.QKL_API || `http://127.0.0.1:${jueseXinxi.apiPort}`).replace(/\/+$/, '');

const shujuMulu = process.env.BE_DATA_DIR
    ? path.resolve(process.env.BE_DATA_DIR)
    : path.join(__dirname, '..', 'data', juese);

const keysMulu = process.env.BE_KEYS_DIR
    ? path.resolve(process.env.BE_KEYS_DIR)
    : path.join(__dirname, '..', 'keys');

// 链端读取的公钥白名单目录（只放公钥，不放私钥）
// 链端文件夹当前叫 blockchain；如以后改名，只改这里或设置 QKL_KEYS_DIR
const lianKeysMulu = process.env.QKL_KEYS_DIR
    ? path.resolve(process.env.QKL_KEYS_DIR)
    : path.join(__dirname, '..', '..', 'blockchain', 'keys');

const yunxuHuanjie = huanjieDingyi
    .filter((xiang) => xiang.juese === juese)
    .map((xiang) => xiang.daima);

const huanjieSuoyin = new Map(huanjieDingyi.map((xiang) => [xiang.daima, xiang]));

function quHuanjie(daima) {
    return huanjieSuoyin.get(daima) || null;
}

function quHuanjieMingcheng(daima) {
    const huanjie = quHuanjie(daima);
    return huanjie ? huanjie.mingcheng : daima;
}

module.exports = {
    juese,
    jueseXinxi,
    jueseKu,
    bePort,
    qklApi,
    shujuMulu,
    keysMulu,
    lianKeysMulu,
    huanjieDingyi,
    yunxuHuanjie,
    quHuanjie,
    quHuanjieMingcheng
};
