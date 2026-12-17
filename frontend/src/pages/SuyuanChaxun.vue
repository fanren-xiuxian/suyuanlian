<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import SyPageHeader from '../components/SyPageHeader.vue';
import SyHuanjieJindu from '../components/SyHuanjieJindu.vue';
import SyDuanHaxi from '../components/SyDuanHaxi.vue';
import SyKongZhuangtai from '../components/SyKongZhuangtai.vue';
import { chaxun, lieBiao, quSuoyouDanzheng } from '../api/suyuanApi.js';
import { dangqianJuesePeizhi } from '../api/jueseQingqiu.js';
import { syQuanwangShuaxinXinhao } from '../gongju/syShuaxinTongzhi.js';
import { jueseXuanxiangLieBiao, syHuoquHuanjieMingcheng } from '../peizhi/jueseZidian.js';
import {
    syGeshihuaShijian,
    syGeshihuaWenjianDaxiao
} from '../gongju/syGeshihua.js';

const route = useRoute();
const router = useRouter();

const suyuanMa = ref('');
const jieguo = ref(null);
const danzhengLie = ref([]);
const zuijinSuyuanMa = ref([]);
const jiazaiZhong = ref(false);
const cuowu = ref('');
const weizhaodao = ref(false);

const shijianLie = computed(() => jieguo.value?.shijian || []);
const chanpin = computed(() => jieguo.value?.shangpin || {});
const chanpinMingcheng = computed(
    () => chanpin.value.mingcheng || chanpin.value.shangpinMingcheng || '未登记商品名称'
);
const lianYouxiao = computed(() => Boolean(jieguo.value?.lian?.youxiao));

const danzhengSuoyin = computed(() => {
    const suoyin = new Map();
    danzhengLie.value.forEach((xiang) => {
        if (xiang.danzhengHash && !suoyin.has(xiang.danzhengHash)) {
            suoyin.set(xiang.danzhengHash, xiang);
        }
    });
    return suoyin;
});

const chaxunJiedianMing = computed(() => {
    const dizhi = jieguo.value?.lian?.jiedian;
    const jiedian = jueseXuanxiangLieBiao.find((xiang) => xiang.lianApi === dizhi);
    return jiedian?.mingcheng || dangqianJuesePeizhi.value.mingcheng;
});

function jueseMingcheng(daima) {
    return jueseXuanxiangLieBiao.find((xiang) => xiang.juese === daima)?.mingcheng || daima || '—';
}

function quDanzheng(danzhengHash) {
    return danzhengSuoyin.value.get(danzhengHash) || null;
}

function danzhengDizhi(danzheng) {
    if (!danzheng) {
        return '';
    }
    return `${danzheng.apiBase || dangqianJuesePeizhi.value.apiBase}/api/danzheng/wenjian/${danzheng.danzhengHash}`;
}

async function duquZuijin() {
    try {
        const jieguoLieBiao = await lieBiao({ limit: 40 });
        const kanjian = new Set();
        const daimaLie = [];

        (jieguoLieBiao.shijian || []).forEach((xiang) => {
            if (xiang.suyuanMa && !kanjian.has(xiang.suyuanMa)) {
                kanjian.add(xiang.suyuanMa);
                daimaLie.push(xiang.suyuanMa);
            }
        });

        zuijinSuyuanMa.value = daimaLie.slice(0, 5);
    } catch (err) {
        // 最近记录只是辅助信息，读取失败不阻断查询
    }
}

async function chaxunLianlu() {
    if (jiazaiZhong.value) {
        return;
    }

    const daima = suyuanMa.value.trim();

    if (!/^[A-Za-z0-9_-]{4,40}$/.test(daima)) {
        ElMessage.warning('请输入 4~40 位字母、数字、下划线或短横线组成的溯源码');
        return;
    }

    jiazaiZhong.value = true;
    cuowu.value = '';
    weizhaodao.value = false;
    jieguo.value = null;
    danzhengLie.value = [];

    try {
        const jieguoShuju = await chaxun(daima);
        const bingjiDanzheng = await quSuoyouDanzheng(daima);
        const suoyin = new Map();

        bingjiDanzheng.forEach((xiang) => suoyin.set(xiang.danzhengHash, xiang));
        (jieguoShuju.danzheng || []).forEach((xiang) => {
            if (!suoyin.has(xiang.danzhengHash)) {
                suoyin.set(xiang.danzhengHash, {
                    ...xiang,
                    apiBase: dangqianJuesePeizhi.value.apiBase
                });
            }
        });

        jieguo.value = jieguoShuju;
        danzhengLie.value = [...suoyin.values()];
        suyuanMa.value = daima;

        router.replace({ path: '/chaxun', query: { code: daima } });
    } catch (err) {
        if (err.status === 404) {
            weizhaodao.value = true;
        } else {
            cuowu.value = err.message;
        }
    } finally {
        jiazaiZhong.value = false;
    }
}

function xuanzeZuijin(daima) {
    suyuanMa.value = daima;
    chaxunLianlu();
}

watch(
    () => route.query.code,
    (xinDaima) => {
        const daima = xinDaima ? String(xinDaima) : '';
        if (daima && daima !== suyuanMa.value) {
            suyuanMa.value = daima;
            chaxunLianlu();
        }
    }
);

watch(syQuanwangShuaxinXinhao, () => {
    if (suyuanMa.value.trim()) {
        chaxunLianlu();
    }
});

onMounted(() => {
    duquZuijin();

    const laiyuan = route.query.code;
    if (laiyuan) {
        suyuanMa.value = String(laiyuan);
        chaxunLianlu();
    }
});
</script>

<template>
    <div class="sy-page sy-chaxun-page">
        <SyPageHeader
            eyebrow="VERIFY / 03"
            title="扫码溯源与验真"
            desc="输入溯源码，读取由供应商、保税仓与海关共同写入的流转档案"
        />

        <section class="sy-query-hero">
            <div class="sy-query-field">
                <span class="sy-query-prefix">TRACE NO.</span>
                <input
                    v-model="suyuanMa"
                    type="text"
                    placeholder="输入溯源码，例如 FTP-2026-0001"
                    autocomplete="off"
                    spellcheck="false"
                    @keyup.enter="chaxunLianlu"
                />
                <button type="button" :disabled="jiazaiZhong" @click="chaxunLianlu">
                    {{ jiazaiZhong ? '读取中' : '读取档案' }}
                    <span>→</span>
                </button>
            </div>

            <div v-if="zuijinSuyuanMa.length" class="sy-query-recent">
                <span>最近上链</span>
                <button
                    v-for="daima in zuijinSuyuanMa"
                    :key="daima"
                    type="button"
                    @click="xuanzeZuijin(daima)"
                >
                    {{ daima }}
                </button>
            </div>
        </section>

        <div v-if="cuowu" class="sy-alert">{{ cuowu }}</div>

        <div v-if="jiazaiZhong" class="sy-query-loading">
            <span></span>
            正在读取三个节点的账本…
        </div>

        <template v-if="jieguo && !jiazaiZhong">
            <div v-if="!lianYouxiao" class="sy-alert">
                链上账本校验异常：{{ jieguo.lian?.yuanyin || '请检查节点账本' }}
            </div>

            <section class="sy-trace-head">
                <div>
                    <p class="sy-trace-eyebrow">TRACE FILE · {{ jieguo.suyuanMa }}</p>
                    <h2>{{ chanpinMingcheng }}</h2>
                    <p class="sy-trace-sub">
                        {{ chanpin.yuanchandi || '原产地未登记' }}
                        <i>·</i>
                        {{ chanpin.gongyingshang || '供应商未登记' }}
                        <i>·</i>
                        <span class="mono">{{ chanpin.shangpinBianma || '编码未登记' }}</span>
                    </p>
                </div>
                <div class="sy-verify-stamp" :class="{ 'is-bad': !lianYouxiao }">
                    {{ lianYouxiao ? '链上已验' : '校验异常' }}
                </div>
            </section>

            <section class="sy-verify-strip">
                <div>
                    <span>链上账本</span>
                    <strong>{{ lianYouxiao ? '完整未篡改' : '存在异常' }}</strong>
                </div>
                <div>
                    <span>区块高度</span>
                    <strong>{{ jieguo.lian?.kuaiGao ?? '—' }}</strong>
                </div>
                <div>
                    <span>流转环节</span>
                    <strong>{{ shijianLie.length }} / 7</strong>
                </div>
                <div>
                    <span>查询节点</span>
                    <strong>{{ chaxunJiedianMing }}</strong>
                </div>
            </section>

            <div class="sy-trace-grid">
                <section class="sy-card sy-timeline-card">
                    <div class="sy-section-head">
                        <div class="sy-section-head-left">
                            <span class="sy-section-no">04</span>
                            <div>
                                <h3>流转档案</h3>
                                <p>按区块高度排序，每个环节均带操作方数字签名</p>
                            </div>
                        </div>
                        <span class="sy-section-en">TRACE TIMELINE</span>
                    </div>

                    <ol class="sy-timeline">
                        <li
                            v-for="(xiang, suoyin) in shijianLie"
                            :key="`${xiang.shijianBianhao}-${xiang.kuaiIndex}`"
                        >
                            <div class="sy-tl-no">{{ String(suoyin + 1).padStart(2, '0') }}</div>
                            <div class="sy-tl-content">
                                <div class="sy-tl-top">
                                    <h3>{{ syHuoquHuanjieMingcheng(xiang.huanjie) }}</h3>
                                    <span class="sy-role-tag" :class="`is-${xiang.caozuoJuese}`">
                                        {{ jueseMingcheng(xiang.caozuoJuese) }}
                                    </span>
                                    <time>{{ syGeshihuaShijian(xiang.shangLianShijian) }}</time>
                                </div>

                                <p class="sy-tl-place">{{ xiang.didian || '地点未登记' }}</p>

                                <div class="sy-tl-meta">
                                    <span>区块 <b>#{{ xiang.kuaiIndex }}</b></span>
                                    <span>哈希 <SyDuanHaxi :hash="xiang.kuaiHash" :fuzhi="false" /></span>
                                    <span v-if="xiang.danzhengHash">
                                        单证 <SyDuanHaxi :hash="xiang.danzhengHash" :fuzhi="false" />
                                    </span>
                                </div>

                                <div class="sy-tl-foot">
                                    <span class="sy-sig">ED25519 SIGNED</span>
                                    <a
                                        v-if="quDanzheng(xiang.danzhengHash)"
                                        :href="danzhengDizhi(quDanzheng(xiang.danzhengHash))"
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        下载单证
                                    </a>
                                </div>
                            </div>
                        </li>
                    </ol>
                </section>

                <aside class="sy-trace-aside">
                    <section class="sy-card">
                        <div class="sy-card-head">
                            <span class="sy-card-no">05</span>
                            <div>
                                <h3>环节进度</h3>
                                <p>已完成 {{ shijianLie.length }} / 7</p>
                            </div>
                        </div>
                        <SyHuanjieJindu :shijian="shijianLie" />
                    </section>

                    <section v-if="danzhengLie.length" class="sy-card">
                        <div class="sy-card-head">
                            <span class="sy-card-no">06</span>
                            <div>
                                <h3>随附单证</h3>
                                <p>原件仅保存在上传方节点</p>
                            </div>
                        </div>
                        <ul class="sy-doc-list">
                            <li v-for="danzheng in danzhengLie" :key="danzheng.danzhengHash">
                                <div class="sy-doc-copy">
                                    <strong>{{ danzheng.danzhengMingcheng }}</strong>
                                    <em>
                                        {{ danzheng.wenjianMing }} ·
                                        {{ syGeshihuaWenjianDaxiao(danzheng.daxiao) }}
                                    </em>
                                </div>
                                <a :href="danzhengDizhi(danzheng)" target="_blank" rel="noreferrer">下载</a>
                            </li>
                        </ul>
                    </section>

                    <section class="sy-card sy-chain-note">
                        <div class="sy-card-head">
                            <span class="sy-card-no">07</span>
                            <div>
                                <h3>验真说明</h3>
                            </div>
                        </div>
                        <p>
                            每条流转记录写入区块时都会携带操作方的 Ed25519 签名。修改任意字段，
                            都会导致区块哈希或签名校验失败。
                        </p>
                        <code>{{ jieguo.lian?.zuixinHash }}</code>
                    </section>
                </aside>
            </div>
        </template>

        <section v-else-if="weizhaodao && !jiazaiZhong" class="sy-query-empty">
            <SyKongZhuangtai
                title="未找到这份溯源档案"
                desc="链上还没有该溯源码的记录。请核对编码，或先由供应商在「流转录入」中完成备案。"
            >
                <el-button plain @click="suyuanMa = ''; weizhaodao = false">重新输入</el-button>
            </SyKongZhuangtai>
        </section>

        <section v-else-if="!jiazaiZhong" class="sy-query-empty">
            <SyKongZhuangtai
                title="每一件跨境商品，都应有一份可验的履历"
                desc="输入包装或单证上的溯源码，查看它从工厂到口岸的完整流转记录。"
            >
                <div class="sy-empty-stages">
                    <div v-for="(mingcheng, daima, suoyin) in {
                        chuchang_beian: '出厂备案',
                        haiwai_fahuo: '海外离港',
                        haiyun_yunshu: '国际海运',
                        baoshui_ruku: '保税入库',
                        wenkong_xunjian: '温控巡检',
                        baoguan_heyan: '单证核验',
                        haiguan_fangxing: '查验放行'
                    }" :key="daima">
                        <span>{{ String(suoyin + 1).padStart(2, '0') }}</span>
                        <strong>{{ mingcheng }}</strong>
                    </div>
                </div>
            </SyKongZhuangtai>
        </section>
    </div>
</template>

<style scoped>
.sy-trace-eyebrow {
    margin: 0;
    font-family: var(--sy-mono);
    font-size: 8.5px;
    letter-spacing: 0.16em;
    color: var(--sy-vermilion);
}

.sy-trace-sub {
    display: flex;
    gap: 7px;
    align-items: center;
    flex-wrap: wrap;
}

.sy-trace-sub i {
    font-style: normal;
    color: #b3a996;
}

.sy-timeline-card {
    padding: 22px 24px 10px;
}

.sy-timeline-card .sy-section-head {
    margin-bottom: 22px;
}

.sy-doc-copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.sy-doc-copy em {
    margin-top: 2px;
    overflow: hidden;
    font-family: var(--sy-mono);
    font-size: 8.5px;
    font-style: normal;
    color: var(--sy-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.sy-query-loading {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: center;
    padding: 34px 20px;
    font-family: var(--sy-mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    color: var(--sy-muted);
}

.sy-query-loading span {
    width: 6px;
    height: 6px;
    background: var(--sy-vermilion);
    animation: sy-huxi 1.2s ease-in-out infinite;
}

@keyframes sy-huxi {
    0%,
    100% {
        opacity: 0.25;
    }
    50% {
        opacity: 1;
    }
}

@media (max-width: 720px) {
    .sy-timeline-card {
        padding: 18px 16px 6px;
    }
}
</style>
