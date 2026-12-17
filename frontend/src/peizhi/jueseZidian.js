// 与后端 juesePeizhi.js 对齐的自贸港三方角色与 7 个流转环节
export const huanjieMingchengZidian = {
    chuchang_beian: '出厂备案',
    haiwai_fahuo: '海外离港发货',
    haiyun_yunshu: '国际海运运输',
    baoshui_ruku: '自贸港保税入库',
    wenkong_xunjian: '保税仓温控巡检',
    baoguan_heyan: '报关单证核验',
    haiguan_fangxing: '自贸港海关查验放行'
};

// 字典的插入顺序就是链上业务顺序，供进度条与排序使用
export const huanjieShunxuLieBiao = Object.keys(huanjieMingchengZidian);

export const jueseXuanxiangLieBiao = [
    {
        juese: 'gongyingshang',
        mingcheng: '海外供应商',
        jianjie: '商品出厂与海外离港的第一责任方',
        jiedianShuoming: '节点 1 · 链 API 3001 / P2P 2727',
        apiBase: 'http://127.0.0.1:5001',
        lianApi: 'http://127.0.0.1:3001',
        bePort: 5001,
        p2pPort: 2727,
        morenDidian: '澳大利亚墨尔本工厂',
        yunxuHuanjie: ['chuchang_beian', 'haiwai_fahuo']
    },
    {
        juese: 'wuliu',
        mingcheng: '保税物流仓',
        jianjie: '国际海运、保税入库与仓内温控的现场责任方',
        jiedianShuoming: '节点 2 · 链 API 3002 / P2P 2728',
        apiBase: 'http://127.0.0.1:5002',
        lianApi: 'http://127.0.0.1:3002',
        bePort: 5002,
        p2pPort: 2728,
        morenDidian: '海口自贸港保税仓库',
        yunxuHuanjie: ['haiyun_yunshu', 'baoshui_ruku', 'wenkong_xunjian']
    },
    {
        juese: 'haiguan',
        mingcheng: '自贸港海关',
        jianjie: '报关单证核验与查验放行的监管方',
        jiedianShuoming: '节点 3 · 链 API 3003 / P2P 2729',
        apiBase: 'http://127.0.0.1:5003',
        lianApi: 'http://127.0.0.1:3003',
        bePort: 5003,
        p2pPort: 2729,
        morenDidian: '海口综合保税区查验场',
        yunxuHuanjie: ['baoguan_heyan', 'haiguan_fangxing']
    }
];

// 按角色标识快速查找角色信息
export function syHuoquJuesePeizhi(jueseBiaoshi) {
    return jueseXuanxiangLieBiao.find((xiang) => xiang.juese === jueseBiaoshi) || null;
}

export function syHuoquHuanjieMingcheng(daima) {
    return huanjieMingchengZidian[daima] || daima || '未知环节';
}

export function syHuoquHuanjieShunxu(daima) {
    const suoyin = huanjieShunxuLieBiao.indexOf(daima);
    return suoyin === -1 ? 0 : suoyin + 1;
}
