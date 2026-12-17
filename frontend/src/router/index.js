import { createRouter, createWebHistory } from 'vue-router';
import JiedianJiankong from '../pages/JiedianJiankong.vue';
import LiuzhuanLuru from '../pages/LiuzhuanLuru.vue';
import SuyuanChaxun from '../pages/SuyuanChaxun.vue';

// 定义系统页面路由表
const luyouPeizhi = [
    {
        path: '/',
        redirect: '/jiankong'
    },
    {
        path: '/jiankong',
        name: 'jiedianJiankong',
        component: JiedianJiankong,
        meta: { biaoti: '联盟链节点监控', duanming: '节点监控', eyebrow: 'LEDGER / 01' }
    },
    {
        path: '/luru',
        name: 'liuzhuanLuru',
        component: LiuzhuanLuru,
        meta: { biaoti: '跨境流转与存证', duanming: '流转录入', eyebrow: 'ENTRY / 02' }
    },
    {
        path: '/chaxun',
        name: 'suyuanChaxun',
        component: SuyuanChaxun,
        meta: { biaoti: '扫码溯源与验真', duanming: '溯源查询', eyebrow: 'VERIFY / 03' }
    }
];

const router = createRouter({
    history: createWebHistory(),
    routes: luyouPeizhi
});

router.afterEach((dao) => {
    document.title = `${dao.meta.biaoti || '溯源链'} · 自贸港`;
});

export default router;
