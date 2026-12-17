#!/usr/bin/env node
/**
 * 端到端验证：拉起 3 个链节点 + 3 个业务后端（独立端口与临时数据目录），
 * 跑完「商品备案 -> 三环节上链 -> 链路查询 -> 篡改/越权拦截」全流程。
 */
const { spawn } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');

const genMulu = path.join(__dirname, '..');
const shijianChuo = Date.now();
const linshiMulu = path.join(os.tmpdir(), `suyuan-lian-yanzheng-${shijianChuo}`);
const lianShujuMulu = path.join(linshiMulu, 'lian-data');
const lianYaoShiMulu = path.join(linshiMulu, 'lian-keys');
const houduanShujuMulu = path.join(linshiMulu, 'be-data');
const houduanYaoShiMulu = path.join(linshiMulu, 'be-keys');

// 与正式环境错开端口，避免用户同时开着开发环境时冲突
const jiedianLiebiao = [
    { juese: 'gongyingshang', p2p: 2827, api: 3101, be: 4101, peers: '' },
    { juese: 'wuliu', p2p: 2828, api: 3102, be: 4102, peers: '127.0.0.1:2827' },
    { juese: 'haiguan', p2p: 2829, api: 3103, be: 4103, peers: '127.0.0.1:2827,127.0.0.1:2828' }
];

const jinCheng = [];
let tingzhiZhong = false;

function shuimian(haomiao) {
    return new Promise((jiejue) => setTimeout(jiejue, haomiao));
}

function beDizhi(i) {
    return `http://127.0.0.1:${jiedianLiebiao[i].be}`;
}

function lianDizhi(i) {
    return `http://127.0.0.1:${jiedianLiebiao[i].api}`;
}

function duankouKexuan(duankou) {
    return new Promise((jiejue) => {
        const fuwu = net.createServer();
        fuwu.unref();
        fuwu.once('error', () => jiejue(false));
        fuwu.once('listening', () => {
            fuwu.close(() => jiejue(true));
        });
        fuwu.listen(duankou, '127.0.0.1');
    });
}

function qidong(ming, cwd, canshu, huanjing) {
    const zi = spawn(process.execPath, canshu, {
        cwd: path.join(genMulu, cwd),
        env: { ...process.env, ...huanjing },
        stdio: ['ignore', 'pipe', 'pipe']
    });

    const jilu = { ming, zi, shuchu: [] };

    const shouJi = (liu) => {
        liu.on('data', (kuai) => {
            jilu.shuchu.push(kuai.toString('utf8'));
        });
    };

    shouJi(zi.stdout);
    shouJi(zi.stderr);

    zi.on('error', (err) => {
        jilu.shuchu.push(`启动失败: ${err.message}\n`);
    });

    jinCheng.push(jilu);
    return jilu;
}

function qidongLianJiedian(jiedian) {
    const canshu = ['index.js', '--juese', jiedian.juese, '--p2p', String(jiedian.p2p), '--api', String(jiedian.api)];

    if (jiedian.peers) {
        canshu.push('--peers', jiedian.peers);
    }

    return qidong(`链-${jiedian.juese}`, 'blockchain', canshu, {
        QKL_DATA_DIR: lianShujuMulu,
        QKL_KEYS_DIR: lianYaoShiMulu
    });
}

function qidongHouduan(jiedian) {
    return qidong(`后端-${jiedian.juese}`, 'backend', ['index.js'], {
        JIESE: jiedian.juese,
        BE_PORT: String(jiedian.be),
        QKL_API: `http://127.0.0.1:${jiedian.api}`,
        BE_DATA_DIR: path.join(houduanShujuMulu, jiedian.juese),
        BE_KEYS_DIR: houduanYaoShiMulu,
        QKL_KEYS_DIR: lianYaoShiMulu
    });
}

async function qingqiu(dizhi, { fangfa = 'GET', ti = null, biaodan = null, chaoshi = 30000 } = {}) {
    const canshu = {
        method: fangfa,
        signal: AbortSignal.timeout(chaoshi)
    };

    if (biaodan) {
        canshu.body = biaodan;
    } else if (ti) {
        canshu.headers = { 'Content-Type': 'application/json' };
        canshu.body = JSON.stringify(ti);
    }

    let xiangying;

    try {
        xiangying = await fetch(dizhi, canshu);
    } catch (err) {
        throw new Error(`请求 ${dizhi} 失败: ${err.message}`);
    }

    const wenben = await xiangying.text();
    let shuju = null;

    try {
        shuju = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        shuju = null;
    }

    return { zhuangtai: xiangying.status, shuju, wenben };
}

/**
 * 轮询等待某个条件成立
 */
async function dengdai(fn, miaoshu, chaoshiMs = 30000, jianjuMs = 200) {
    const kaishi = Date.now();
    let zuihouCuowu = null;

    while (Date.now() - kaishi < chaoshiMs) {
        try {
            const jieguo = await fn();
            if (jieguo) {
                return jieguo;
            }
        } catch (err) {
            zuihouCuowu = err;
        }
        await shuimian(jianjuMs);
    }

    throw new Error(`等待超时：${miaoshu}${zuihouCuowu ? `（最后错误：${zuihouCuowu.message}）` : ''}`);
}

let tongguoShu = 0;

function jiancha(tiaojian, mingcheng, xiangqing = '') {
    if (!tiaojian) {
        throw new Error(`断言失败：${mingcheng}${xiangqing ? ` -> ${xiangqing}` : ''}`);
    }
    tongguoShu += 1;
    console.log(`  [通过] ${mingcheng}`);
}

async function dengdaiGaodu(qiwangGaodu) {
    await dengdai(async () => {
        const gaoduLie = await Promise.all(
            jiedianLiebiao.map(async (jiedian) => {
                const xiangying = await qingqiu(`http://127.0.0.1:${jiedian.api}/nodeinfo`, { chaoshi: 2000 });
                return xiangying.shuju?.blockCount;
            })
        );
        return gaoduLie.every((gaodu) => gaodu === qiwangGaodu);
    }, `三个节点区块高度同步到 ${qiwangGaodu}`);
}

async function dengdaiHulian() {
    await dengdai(async () => {
        const linjuShuLie = await Promise.all(
            jiedianLiebiao.map(async (jiedian) => {
                const xiangying = await qingqiu(`http://127.0.0.1:${jiedian.api}/nodeinfo`, { chaoshi: 2000 });
                return xiangying.shuju?.peerCount || 0;
            })
        );
        return linjuShuLie.every((shu) => shu >= 2);
    }, '三个节点 P2P 全互联（每个节点至少 2 个邻居）');
}

async function qidongQuanwang() {
    console.log('+-+-+-+-+-+-+-+-+ 1/6 检查端口并启动 3 个链节点');

    const zhanYong = [];

    for (const jiedian of jiedianLiebiao) {
        for (const [ming, duankou] of [
            [`${jiedian.juese} P2P`, jiedian.p2p],
            [`${jiedian.juese} 链 API`, jiedian.api],
            [`${jiedian.juese} 后端`, jiedian.be]
        ]) {
            if (!(await duankouKexuan(duankou))) {
                zhanYong.push(`${ming} ${duankou}`);
            }
        }
    }

    if (zhanYong.length > 0) {
        throw new Error(`以下验证端口已被占用，请先停止开发环境：${zhanYong.join('、')}`);
    }

    qidongLianJiedian(jiedianLiebiao[0]);
    await shuimian(600);
    qidongLianJiedian(jiedianLiebiao[1]);
    await shuimian(600);
    qidongLianJiedian(jiedianLiebiao[2]);

    await Promise.all(
        jiedianLiebiao.map((jiedian, suoyin) =>
            dengdai(async () => {
                const xiangying = await qingqiu(`http://127.0.0.1:${jiedian.api}/nodeinfo`, { chaoshi: 1500 });
                return xiangying.zhuangtai === 200;
            }, `链节点 ${jiedian.juese} 启动`)
        )
    );

    console.log('+-+-+-+-+-+-+-+-+ 2/6 启动 3 个业务后端并初始化密钥');
    jiedianLiebiao.forEach((jiedian) => qidongHouduan(jiedian));

    await Promise.all(
        jiedianLiebiao.map((jiedian) =>
            dengdai(async () => {
                const xiangying = await qingqiu(`${beDizhi(jiedianLiebiao.indexOf(jiedian))}/api/jiankang`, {
                    chaoshi: 1500
                });
                return xiangying.zhuangtai === 200;
            }, `后端 ${jiedian.juese} 启动`)
        )
    );

    await dengdaiHulian();
}

async function zhixingYewu() {
    const suyuanMa = `FTP-TEST-${shijianChuo.toString(36).toUpperCase()}`;
    const shangpinBianma = `SP-TEST-${shijianChuo.toString(36).toUpperCase()}`;

    console.log(`\n+-+-+-+-+-+-+-+-+ 3/6 业务流：${suyuanMa}`);

    let xiangying = await qingqiu(`${beDizhi(0)}/api/shangpin`, {
        fangfa: 'POST',
        ti: {
            suyuanMa,
            shangpinBianma,
            mingcheng: '澳洲进口成人奶粉',
            guige: '900g/罐',
            yuanchandi: '澳大利亚'
        }
    });
    jiancha(xiangying.zhuangtai === 201, '供应商创建商品备案', xiangying.wenben);

    xiangying = await qingqiu(`${beDizhi(0)}/api/suyuan`, {
        fangfa: 'POST',
        ti: { suyuanMa, huanjie: 'chuchang_beian', didian: '澳大利亚墨尔本工厂' }
    });
    jiancha(
        xiangying.zhuangtai === 201 && xiangying.shuju?.kuai?.index === 1,
        '供应商登记出厂备案并挖出 #1 区块',
        xiangying.wenben
    );

    await dengdaiGaodu(2);

    xiangying = await qingqiu(`${beDizhi(1)}/api/suyuan`, {
        fangfa: 'POST',
        ti: { suyuanMa, huanjie: 'baoshui_ruku', didian: '海口自贸港保税仓库' }
    });
    jiancha(
        xiangying.zhuangtai === 201 && xiangying.shuju?.kuai?.index === 2,
        '物流仓登记保税入库并挖出 #2 区块',
        xiangying.wenben
    );

    await dengdaiGaodu(3);

    const biaodan = new FormData();
    biaodan.append('suyuanMa', suyuanMa);
    biaodan.append('danzhengMingcheng', '入境货物检验检疫证明');
    biaodan.append(
        'wenjian',
        new Blob([Buffer.from('%PDF-1.4\n自贸港溯源测试单证\n%%EOF\n', 'utf8')], { type: 'application/pdf' }),
        '检验检疫证明.pdf'
    );

    xiangying = await qingqiu(`${beDizhi(2)}/api/danzheng`, { fangfa: 'POST', biaodan });
    const danzhengHash = xiangying.shuju?.danzheng?.danzhengHash || '';
    jiancha(
        xiangying.zhuangtai === 201 && /^[a-f0-9]{64}$/.test(danzhengHash),
        '海关上传单证并得到 SHA-256 哈希',
        xiangying.wenben
    );

    xiangying = await qingqiu(`${beDizhi(2)}/api/suyuan`, {
        fangfa: 'POST',
        ti: {
            suyuanMa,
            huanjie: 'haiguan_fangxing',
            didian: '海口综合保税区查验场',
            danzhengMingcheng: '入境货物检验检疫证明',
            danzhengHash
        }
    });
    jiancha(
        xiangying.zhuangtai === 201 && xiangying.shuju?.kuai?.index === 3,
        '海关登记放行并挖出 #3 区块',
        xiangying.wenben
    );

    await dengdaiGaodu(4);

    console.log('\n+-+-+-+-+-+-+-+-+ 4/6 链路查询与三节点一致性');

    for (let i = 0; i < jiedianLiebiao.length; i++) {
        xiangying = await qingqiu(`${beDizhi(i)}/api/suyuan/${suyuanMa}`);
        const shijianLie = xiangying.shuju?.shijian || [];
        jiancha(
            xiangying.zhuangtai === 200 && shijianLie.length === 3,
            `后端 ${jiedianLiebiao[i].juese} 查询到 3 条链路事件`,
            xiangying.wenben
        );

        if (i === 0) {
            const huanjieShunxu = shijianLie.map((xiang) => xiang.huanjie).join(',');
            jiancha(
                huanjieShunxu === 'chuchang_beian,baoshui_ruku,haiguan_fangxing',
                '链路环节顺序正确',
                huanjieShunxu
            );
            jiancha(Boolean(xiangying.shuju.lian.youxiao), '查询时链上账本校验通过');
            jiancha(
                shijianLie.every((xiang) => xiang.gongyao && xiang.qianming),
                '三条事件均携带 Ed25519 签名'
            );
        }
    }

    const zuixinHashLie = [];

    for (let i = 0; i < jiedianLiebiao.length; i++) {
        const jiaoyan = await qingqiu(`${lianDizhi(i)}/validate`);
        jiancha(jiaoyan.shuju?.valid === true, `链节点 ${jiedianLiebiao[i].juese} 全链校验通过`);

        const xinxi = await qingqiu(`${lianDizhi(i)}/nodeinfo`);
        jiancha(xinxi.shuju?.blockCount === 4, `链节点 ${jiedianLiebiao[i].juese} 区块高度为 4`);
        zuixinHashLie.push(xinxi.shuju?.latestHash);
    }

    jiancha(new Set(zuixinHashLie).size === 1, '三个节点最新区块哈希完全一致');

    console.log('\n+-+-+-+-+-+-+-+-+ 5/6 安全拦截验证');

    xiangying = await qingqiu(`${lianDizhi(1)}/mineBlock`, {
        fangfa: 'POST',
        ti: {
            data: {
                suyuanMa,
                huanjie: 'chuchang_beian',
                huanjieMingcheng: '生产备案',
                caozuoJuese: 'gongyingshang',
                shijianchao: Date.now()
            }
        }
    });
    jiancha(xiangying.zhuangtai === 403, '链端拒绝无签名的业务事件', xiangying.wenben);

    const kuaiLie = (await qingqiu(`${lianDizhi(0)}/blocks`)).shuju;
    const zuiHouShijian = JSON.parse(JSON.stringify(kuaiLie[kuaiLie.length - 1].data));
    zuiHouShijian.qianming = (zuiHouShijian.qianming[0] === 'A' ? 'B' : 'A') + zuiHouShijian.qianming.slice(1);

    xiangying = await qingqiu(`${lianDizhi(1)}/mineBlock`, {
        fangfa: 'POST',
        ti: { data: zuiHouShijian }
    });
    jiancha(xiangying.zhuangtai === 403, '链端拒绝被篡改签名的业务事件', xiangying.wenben);

    xiangying = await qingqiu(`${beDizhi(0)}/api/suyuan`, {
        fangfa: 'POST',
        ti: { suyuanMa, huanjie: 'haiguan_fangxing' }
    });
    jiancha(xiangying.zhuangtai === 403, '后端拒绝供应商登记海关环节', xiangying.wenben);

    xiangying = await qingqiu(`${beDizhi(2)}/api/suyuan`, {
        fangfa: 'POST',
        ti: { suyuanMa, huanjie: 'haiguan_fangxing' }
    });
    jiancha(xiangying.zhuangtai === 409, '后端拒绝重复登记同一环节', xiangying.wenben);

    await shuimian(400);
    await dengdaiGaodu(4);
    jiancha(true, '拦截后链高度保持不变（仍为 4）');
}

async function qingli() {
    tingzhiZhong = true;

    jinCheng.forEach(({ zi }) => {
        try {
            zi.kill();
        } catch (err) {
            // 已退出
        }
    });

    await shuimian(700);

    jinCheng.forEach(({ zi }) => {
        try {
            if (zi.exitCode === null) {
                zi.kill('SIGKILL');
            }
        } catch (err) {
            // 已退出
        }
    });

    await shuimian(300);

    try {
        fs.rmSync(linshiMulu, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (err) {
        console.log('提示：临时目录未能完全清理:', linshiMulu);
    }
}

function shuchuRizhi() {
    for (const jilu of jinCheng) {
        const wenben = jilu.shuchu.join('').trim();
        if (!wenben) {
            continue;
        }
        console.log(`\n----- ${jilu.ming} 日志末尾 -----`);
        console.log(wenben.split('\n').slice(-30).join('\n'));
    }
}

async function zhuxian() {
    console.log('+-+-+-+-+-+-+-+-+ 0/6 端到端验证开始（临时目录）');
    console.log('-----------------', linshiMulu);

    await qidongQuanwang();
    await zhixingYewu();

    console.log('\n+-+-+-+-+-+-+-+-+ 6/6 验证完成');
    console.log('============================================================');
    console.log(` 全部通过：${tongguoShu} 项检查`);
    console.log(' 验证内容：商品备案、三环节上链、P2P 同步、链路查询、');
    console.log('           无签名拦截、篡改签名拦截、越权环节拦截、重复环节拦截');
    console.log('============================================================');
}

zhuxian()
    .catch((err) => {
        console.log('\n=-=-=-=-=-=', '端到端验证失败:', err.message);
        shuchuRizhi();
        process.exitCode = 1;
    })
    .finally(qingli);
