const express = require('express');
const cors = require('cors');
const { juese, jueseXinxi, bePort, qklApi } = require('./peizhi/juesePeizhi.js');
const { chushihuaYaoShi, baimingdanWenjian } = require('./gongju/qianmingGongju.js');
const jiedianLuyou = require('./luyou/jiedianLuyou.js');
const shangpinLuyou = require('./luyou/shangpinLuyou.js');
const suyuanLuyou = require('./luyou/suyuanLuyou.js');
const danzhengLuyou = require('./luyou/danzhengLuyou.js');

// 启动时生成/加载角色密钥，并把公钥写入链端白名单
let yaoShiXinxi;
try {
    yaoShiXinxi = chushihuaYaoShi();
} catch (err) {
    console.log('=-=-=-=-=-=', '初始化角色密钥失败:', err.message);
    process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// 简单访问日志，方便课堂演示时观察前端/测试请求
app.use((req, res, next) => {
    const kaishi = Date.now();
    res.on('finish', () => {
        console.log(
            '----------',
            `[${juese}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - kaishi}ms)`
        );
    });
    next();
});

// 健康检查
app.get('/api/jiankang', (req, res) => {
    res.send({
        ok: true,
        juese,
        mingcheng: jueseXinxi.mingcheng,
        bePort,
        qklApi,
        gongyaoZhiwen: yaoShiXinxi.zhiwen,
        fuwuShijian: new Date().toISOString()
    });
});

app.use('/api/jiedian', jiedianLuyou);
app.use('/api/shangpin', shangpinLuyou);
app.use('/api/suyuan', suyuanLuyou);
app.use('/api/danzheng', danzhengLuyou);

// 404
app.use((req, res) => {
    res.status(404).send({ error: `接口不存在: ${req.method} ${req.originalUrl}` });
});

// 统一错误处理：文件上传错误 / JSON 解析错误 / 未预期异常
app.use((err, req, res, next) => {
    if (err && err.name === 'MulterError') {
        const xiaoxi = err.code === 'LIMIT_FILE_SIZE' ? '上传文件超过 5MB 限制' : `文件上传失败: ${err.message}`;
        res.status(400).send({ error: xiaoxi });
        return;
    }

    if (err && err.type === 'entity.parse.failed') {
        res.status(400).send({ error: '请求体不是合法 JSON' });
        return;
    }

    console.log('=-=-=-=-=-=', `[${juese}] 后端异常:`, err);
    res.status(500).send({ error: '服务器内部错误' });
});

const fuwu = app.listen(bePort, () => {
    console.log('+-+-+-+-+-+-+-+-+', `[${juese}] 业务后端已启动: http://127.0.0.1:${bePort}`);
    console.log('+-+-+-+-+-+-+-+-+', `[${juese}] 关联链节点: ${qklApi}`);
    console.log('+-+-+-+-+-+-+-+-+', `[${juese}] 公钥指纹: ${yaoShiXinxi.zhiwen}`);
    console.log('+-+-+-+-+-+-+-+-+', `[${juese}] 公钥白名单: ${baimingdanWenjian}`);
});

fuwu.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log('=-=-=-=-=-=', `端口 ${bePort} 已被占用，请关闭占用进程或修改 BE_PORT`);
    } else {
        console.log('=-=-=-=-=-=', '后端启动失败:', err.message);
    }
    process.exit(1);
});

// 便于测试脚本优雅结束进程
process.on('SIGTERM', () => {
    fuwu.close(() => process.exit(0));
});
