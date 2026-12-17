import qingqiu from './jueseQingqiu.js';

export function shangchuan({ suyuanMa, danzhengMingcheng, wenjian }) {
    const biaodan = new FormData();
    biaodan.append('suyuanMa', suyuanMa);
    biaodan.append('danzhengMingcheng', danzhengMingcheng);
    biaodan.append('wenjian', wenjian, wenjian.name);

    return qingqiu.post('/api/danzheng', biaodan, { timeout: 30000 });
}

export function lieBiao(suyuanMa) {
    return qingqiu.get('/api/danzheng', { params: { suyuanMa } });
}

export function wenjianDizhi(danzhengHash, apiBase) {
    if (!danzhengHash) {
        return '';
    }
    const jichu = apiBase || '';
    return `${jichu}/api/danzheng/wenjian/${danzhengHash}`;
}
