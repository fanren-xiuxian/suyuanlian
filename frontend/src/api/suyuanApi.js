import qingqiu, { dangqianJuese } from './jueseQingqiu.js';
import { jueseXuanxiangLieBiao } from '../peizhi/jueseZidian.js';

export function shangLian(shuju) {
    return qingqiu.post('/api/suyuan', shuju, { timeout: 30000 });
}

export function lieBiao(canshu = {}) {
    return qingqiu.get('/api/suyuan', { params: canshu });
}

/**
 * 按溯源码查询完整链路；当前节点网络异常时自动尝试其他两个节点
 */
export async function chaxun(suyuanMa) {
    const bianma = encodeURIComponent(suyuanMa);
    let zuiHouCuowu = null;

    try {
        return await qingqiu.get(`/api/suyuan/${bianma}`);
    } catch (cuowu) {
        zuiHouCuowu = cuowu;
        // 只有网络不可达或服务端 5xx 才切换节点；404 表示确实没有这条记录
        if (cuowu.status && cuowu.status < 500) {
            throw cuowu;
        }
    }

    for (const juese of jueseXuanxiangLieBiao) {
        if (juese.juese === dangqianJuese.value) {
            continue;
        }
        try {
            return await qingqiu.get(`${juese.apiBase}/api/suyuan/${bianma}`, { timeout: 10000 });
        } catch (cuowu) {
            zuiHouCuowu = cuowu;
        }
    }

    throw zuiHouCuowu;
}

/**
 * 从三个节点分别读取单证元数据并按哈希合并（单证原件只存在上传方本地）
 */
export async function quSuoyouDanzheng(suyuanMa) {
    const jieguo = await Promise.allSettled(
        jueseXuanxiangLieBiao.map((juese) =>
            qingqiu.get(`${juese.apiBase}/api/danzheng`, {
                params: { suyuanMa },
                timeout: 8000
            })
        )
    );

    const hebing = new Map();

    jieguo.forEach((xiang, suoyin) => {
        if (xiang.status !== 'fulfilled') {
            return;
        }
        const juese = jueseXuanxiangLieBiao[suoyin];
        const lieBiao = xiang.value?.danzheng || [];
        lieBiao.forEach((danzheng) => {
            if (!hebing.has(danzheng.danzhengHash)) {
                hebing.set(danzheng.danzhengHash, {
                    ...danzheng,
                    apiBase: juese.apiBase
                });
            }
        });
    });

    return [...hebing.values()];
}
