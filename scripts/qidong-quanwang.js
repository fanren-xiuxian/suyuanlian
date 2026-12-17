#!/usr/bin/env node
/**
 * 一键启动自贸港溯源联盟链：3 个链节点 + 3 个业务后端。
 * 端口约定：P2P 2727/2728/2729，链 API 3001/3002/3003，业务后端 5001/5002/5003。
 */
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');

const genMulu = path.join(__dirname, '..');

const jiedianLiebiao = [
    {
        juese: 'gongyingshang',
        p2p: 2727,
        api: 3001,
        be: 5001,
        peers: ''
    },
    {
        juese: 'wuliu',
        p2p: 2728,
        api: 3002,
        be: 5002,
        peers: '127.0.0.1:2727'
    },
    {
        juese: 'haiguan',
        p2p: 2729,
        api: 3003,
        be: 5003,
        peers: '127.0.0.1:2727,127.0.0.1:2728'
    }
];

let tingzhiZhong = false;
const jinCheng = [];

function shuimian(haomiao) {
    return new Promise((jiejue) => setTimeout(jiejue, haomiao));
}

/**
 * 检查端口是否可监听（返回 true 表示端口空闲）
 */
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

function qidong(ming, cwd, canshu, huanjing = {}) {
    const zi = spawn(process.execPath, canshu, {
        cwd: path.join(genMulu, cwd),
        env: { ...process.env, ...huanjing },
        stdio: 'inherit',
        windowsHide: false
    });

    jinCheng.push({ ming, zi });

    zi.on('error', (err) => {
        console.log('=-=-=-=-=-=', `[${ming}] 启动失败:`, err.message);
    });

    zi.on('exit', (daima) => {
        if (!tingzhiZhong) {
            console.log('=-=-=-=-=-=', `[${ming}] 进程退出（退出码 ${daima}），请检查上方日志`);
        }
    });

    return zi;
}

function qidongLianJiedian(jiedian) {
    const canshu = ['index.js', '--juese', jiedian.juese, '--p2p', String(jiedian.p2p), '--api', String(jiedian.api)];

    if (jiedian.peers) {
        canshu.push('--peers', jiedian.peers);
    }

    return qidong(`链-${jiedian.juese}`, 'blockchain', canshu);
}

function qidongHouduan(jiedian) {
    return qidong(`后端-${jiedian.juese}`, 'backend', ['index.js'], {
        JIESE: jiedian.juese,
        BE_PORT: String(jiedian.be),
        QKL_API: `http://127.0.0.1:${jiedian.api}`
    });
}

function qidongZongheFuwu() {
    return qidong('综合-4000', 'backend', ['zongheFuwu.js'], {
        ZONGHE_PORT: '4000'
    });
}

function tingzhi() {
    if (tingzhiZhong) {
        return;
    }
    tingzhiZhong = true;
    console.log('\n---------- 正在停止全部节点与后端...');
    jinCheng.forEach(({ zi }) => {
        try {
            zi.kill();
        } catch (err) {
            // 忽略已退出进程
        }
    });
    setTimeout(() => process.exit(0), 800);
}

process.on('SIGINT', tingzhi);
process.on('SIGTERM', tingzhi);

async function zhuxian() {
    const zhanYong = [];

    if (!(await duankouKexuan(4000))) {
        zhanYong.push('综合服务 4000');
    }

    for (const jiedian of jiedianLiebiao) {
        const duankouLie = [
            [`${jiedian.juese} P2P`, jiedian.p2p],
            [`${jiedian.juese} 链 API`, jiedian.api],
            [`${jiedian.juese} 后端`, jiedian.be]
        ];

        for (const [ming, duankou] of duankouLie) {
            if (!(await duankouKexuan(duankou))) {
                zhanYong.push(`${ming} ${duankou}`);
            }
        }
    }

    if (zhanYong.length > 0) {
        console.log('=-=-=-=-=-=', '以下端口已被占用，请先关闭占用进程：');
        zhanYong.forEach((xiang) => console.log('   -', xiang));
        process.exit(1);
    }

    console.log('+-+-+-+-+-+-+-+-+ 正在启动 3 个链节点...');

    // 依次启动，保证后启动的节点连接邻居时目标端口已监听
    qidongLianJiedian(jiedianLiebiao[0]);
    await shuimian(500);
    qidongLianJiedian(jiedianLiebiao[1]);
    await shuimian(500);
    qidongLianJiedian(jiedianLiebiao[2]);

    await shuimian(1200);
    console.log('+-+-+-+-+-+-+-+-+ 正在启动 3 个业务后端...');
    jiedianLiebiao.forEach((jiedian) => qidongHouduan(jiedian));

    await shuimian(500);
    console.log('+-+-+-+-+-+-+-+-+ 正在启动 4000 端口综合服务...');
    qidongZongheFuwu();

    await shuimian(600);
    console.log(`
============================================================
 自贸港商品溯源联盟链已启动（3 节点 + 3 后端 + 综合服务）
------------------------------------------------------------
 链节点 API   3001 / 3002 / 3003
 业务后端     5001 / 5002 / 5003
 综合服务     4000  ← 前端 /api 代理目标
------------------------------------------------------------
 前端代理接口  http://127.0.0.1:4000/api/jiedian/zhuangtai
 节点巡检     http://127.0.0.1:5001/api/jiedian/zhuangtai
 商品列表     http://127.0.0.1:5001/api/shangpin
 链路查询     http://127.0.0.1:5001/api/suyuan/FTP-2026-0001
------------------------------------------------------------
 前端（另开终端）      npm run frontend
 交互录入（另开终端）  npm run shuru
 端到端验证（另开终端） npm run yanzheng
 停止全部             Ctrl + C
============================================================
`);
}

zhuxian().catch((err) => {
    console.log('=-=-=-=-=-=', '启动失败:', err.message);
    tingzhi();
});
