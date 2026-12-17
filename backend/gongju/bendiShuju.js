const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * 确保目录存在
 */
function querenMulu(muluLujing) {
    if (!fs.existsSync(muluLujing)) {
        fs.mkdirSync(muluLujing, { recursive: true });
    }
}

/**
 * 读取 JSON 文件；文件不存在或内容损坏时返回默认值
 */
function duquJSON(wenjianLujing, morenZhi) {
    try {
        if (!fs.existsSync(wenjianLujing)) {
            return morenZhi;
        }
        const wenben = fs.readFileSync(wenjianLujing, 'utf8');
        if (!wenben.trim()) {
            return morenZhi;
        }
        return JSON.parse(wenben);
    } catch (err) {
        console.log('=-=-=-=-=-=', `读取本地数据失败（${wenjianLujing}）:`, err.message);
        return morenZhi;
    }
}

/**
 * 原子写入 JSON 文件，避免进程中途退出留下半截文件
 */
function baocunJSON(wenjianLujing, shuju) {
    querenMulu(path.dirname(wenjianLujing));
    const linshiLujing = `${wenjianLujing}.${process.pid}.tmp`;
    fs.writeFileSync(linshiLujing, JSON.stringify(shuju, null, 2), 'utf8');
    fs.renameSync(linshiLujing, wenjianLujing);
}

/**
 * 生成业务编号，例如 SP-20261130-A1B2
 */
function shengchengBianhao(qianzhui) {
    const xianzai = new Date();
    const riqi = [
        xianzai.getFullYear(),
        String(xianzai.getMonth() + 1).padStart(2, '0'),
        String(xianzai.getDate()).padStart(2, '0')
    ].join('');
    const suiji = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `${qianzhui}-${riqi}-${suiji}`;
}

module.exports = {
    querenMulu,
    duquJSON,
    baocunJSON,
    shengchengBianhao
};
