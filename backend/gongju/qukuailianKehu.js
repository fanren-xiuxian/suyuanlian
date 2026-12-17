const { qklApi } = require('../peizhi/juesePeizhi.js');

/**
 * 链节点调用异常：zhuangtaiMa 为 0 表示网络不可达，其余透传链节点 HTTP 状态码
 */
class LianJiedianCuowu extends Error {
    constructor(xiaoxi, zhuangtaiMa = 0, yuanshi = null) {
        super(xiaoxi);
        this.name = 'LianJiedianCuowu';
        this.zhuangtaiMa = zhuangtaiMa;
        this.yuanshi = yuanshi;
    }
}

/**
 * 统一请求链节点 HTTP API
 */
async function qingqiu(lujing, { fangfa = 'GET', ti = null, chaoshi = 5000 } = {}) {
    let xiangying;

    try {
        xiangying = await fetch(`${qklApi}${lujing}`, {
            method: fangfa,
            headers: ti ? { 'Content-Type': 'application/json' } : undefined,
            body: ti ? JSON.stringify(ti) : undefined,
            signal: AbortSignal.timeout(chaoshi)
        });
    } catch (err) {
        throw new LianJiedianCuowu(`无法连接区块链节点 ${qklApi}（请确认节点已启动）`, 0, err);
    }

    const wenben = await xiangying.text();
    let shuju = null;

    try {
        shuju = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        shuju = null;
    }

    if (!xiangying.ok) {
        const cuowuXiaoxi = (shuju && shuju.error) || `区块链节点返回 HTTP ${xiangying.status}`;
        throw new LianJiedianCuowu(cuowuXiaoxi, xiangying.status, shuju);
    }

    return shuju;
}

function quJiedianXinxi() {
    return qingqiu('/nodeinfo');
}

function quQuanbuQukuai() {
    return qingqiu('/blocks', { chaoshi: 8000 });
}

function quJiaoyanJieguo() {
    return qingqiu('/validate', { chaoshi: 8000 });
}

function quLinju() {
    return qingqiu('/peers');
}

function shangLian(data) {
    // 难度 3 的工作量证明通常很快，留足 30 秒兼容低性能机器
    return qingqiu('/mineBlock', { fangfa: 'POST', ti: { data }, chaoshi: 30000 });
}

function chufaTongbu() {
    return qingqiu('/sync', { fangfa: 'POST', chaoshi: 8000 });
}

function jiaLinju(host, port) {
    return qingqiu('/addPeer', { fangfa: 'POST', ti: { host, port }, chaoshi: 5000 });
}

module.exports = {
    LianJiedianCuowu,
    qingqiu,
    quJiedianXinxi,
    quQuanbuQukuai,
    quJiaoyanJieguo,
    quLinju,
    shangLian,
    chufaTongbu,
    jiaLinju
};
