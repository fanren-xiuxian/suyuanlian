import axios from 'axios';
import { computed, ref } from 'vue';
import { jueseXuanxiangLieBiao, syHuoquJuesePeizhi } from '../peizhi/jueseZidian.js';

const CUNCHU_JIAN = 'suyuan-dangqian-juese';

function duquCunchuJuese() {
    try {
        const cunchu = localStorage.getItem(CUNCHU_JIAN);
        return syHuoquJuesePeizhi(cunchu) ? cunchu : 'gongyingshang';
    } catch (err) {
        return 'gongyingshang';
    }
}

// 全局「当前操作身份」：影响业务后端端口，也决定录入页可登记的环节
export const dangqianJuese = ref(duquCunchuJuese());
export const dangqianJuesePeizhi = computed(
    () => syHuoquJuesePeizhi(dangqianJuese.value) || jueseXuanxiangLieBiao[0]
);

export function qiehuanJuese(jueseBiaoshi) {
    if (!syHuoquJuesePeizhi(jueseBiaoshi)) {
        return false;
    }
    dangqianJuese.value = jueseBiaoshi;
    try {
        localStorage.setItem(CUNCHU_JIAN, jueseBiaoshi);
    } catch (err) {
        // 忽略隐私模式下的写入失败
    }
    return true;
}

const qingqiu = axios.create({
    timeout: 20000
});

qingqiu.interceptors.request.use((peizhi) => {
    if (!peizhi.baseURL) {
        peizhi.baseURL = dangqianJuesePeizhi.value.apiBase;
    }
    return peizhi;
});

qingqiu.interceptors.response.use(
    (xiangying) => xiangying.data,
    (cuowu) => {
        const zhuangtaiMa = cuowu.response?.status;
        let xiaoxi = cuowu.response?.data?.error;

        if (!xiaoxi) {
            if (cuowu.code === 'ECONNABORTED') {
                xiaoxi = '请求超时，请稍后重试';
            } else if (!cuowu.response) {
                const jichu = cuowu.config?.baseURL || dangqianJuesePeizhi.value.apiBase;
                xiaoxi = `无法连接业务后端 ${jichu}，请确认服务已启动`;
            } else {
                xiaoxi = `请求失败（HTTP ${zhuangtaiMa}）`;
            }
        }

        const cuowuDuixiang = new Error(xiaoxi);
        cuowuDuixiang.status = zhuangtaiMa;
        cuowuDuixiang.yuanshi = cuowu;
        return Promise.reject(cuowuDuixiang);
    }
);

export function syJueseQingqiu(peizhi) {
    return qingqiu(peizhi);
}

export default qingqiu;
