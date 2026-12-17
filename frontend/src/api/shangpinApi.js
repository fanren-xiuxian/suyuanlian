import qingqiu from './jueseQingqiu.js';

export function lieBiao(canshu = {}) {
    return qingqiu.get('/api/shangpin', { params: canshu });
}

export function xiangqing(suyuanMa) {
    return qingqiu.get(`/api/shangpin/${encodeURIComponent(suyuanMa)}`);
}

export function chuangjian(shangpin) {
    return qingqiu.post('/api/shangpin', shangpin);
}
