<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import SyPageHeader from '../components/SyPageHeader.vue';
import SyHuanjieJindu from '../components/SyHuanjieJindu.vue';
import SyDuanHaxi from '../components/SyDuanHaxi.vue';
import { dangqianJuese, dangqianJuesePeizhi, qiehuanJuese } from '../api/jueseQingqiu.js';
import { chaxun, shangLian } from '../api/suyuanApi.js';
import { chuangjian } from '../api/shangpinApi.js';
import { shangchuan } from '../api/danzhengApi.js';
import { syChufaQuanwangShuaxin, syQuanwangShuaxinXinhao } from '../gongju/syShuaxinTongzhi.js';
import { syGeshihuaShijian } from '../gongju/syGeshihua.js';
import {
    huanjieShunxuLieBiao,
    jueseXuanxiangLieBiao,
    syHuoquHuanjieMingcheng,
    syHuoquHuanjieShunxu
} from '../peizhi/jueseZidian.js';

const route = useRoute();
const router = useRouter();

const juese = dangqianJuese;
const peizhi = dangqianJuesePeizhi;

const suyuanMa = ref('');
const lianlu = ref(null);
const xinsuyuan = ref(false);
const chaxunCuowu = ref('');
const jiazaiLianlu = ref(false);
const tijiaoZhong = ref(false);
const chenggong = ref(null);

const shangpinBiaodan = reactive({
    shangpinBianma: '',
    mingcheng: '',
    guige: '',
    yuanchandi: ''
});

const xingshi = reactive({
    huanjie: '',
    didian: '',
    beizhu: ''
});

const danzhengMingcheng = ref('');
const danzheng = ref(null);
const danzhengZhong = ref(false);
const wenjianShuru = ref(null);

const shijianLie = computed(() => lianlu.value?.shijian || []);

const yiwancheng = computed(() => new Set(shijianLie.value.map((xiang) => xiang.huanjie)));

const zuihouShunxu = computed(() =>
    shijianLie.value.reduce((zuid, xiang) => Math.max(zuid, syHuoquHuanjieShunxu(xiang.huanjie)), 0)
);

const kexuanHuanjie = computed(() => {
    if (!suyuanMa.value.trim()) {
        return [];
    }

    return peizhi.value.yunxuHuanjie
        .filter((daima) => !yiwancheng.value.has(daima))
        .filter((daima) => syHuoquHuanjieShunxu(daima) > zuihouShunxu.value)
        .map((daima) => ({
            daima,
            mingcheng: syHuoquHuanjieMingcheng(daima),
            shunxu: syHuoquHuanjieShunxu(daima)
        }));
});

const keyiLuru = computed(() => {
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(suyuanMa.value.trim())) {
        return false;
    }
    if (xinsuyuan.value) {
        return juese.value === 'gongyingshang';
    }
    return Boolean(lianlu.value) && kexuanHuanjie.value.length > 0;
});

const yiwanchengShu = computed(() => shijianLie.value.length);

const wanchengQuanbu = computed(() => zuihouShunxu.value >= huanjieShunxuLieBiao.length);

// 下一方：取「最后已完成环节」的下一个环节，反查它属于哪个业务角色
const xiayifang = computed(() => {
    const xiayigeDaima = huanjieShunxuLieBiao[zuihouShunxu.value];
    if (!xiayigeDaima) {
        return null;
    }
    return jueseXuanxiangLieBiao.find((xiang) => xiang.yunxuHuanjie.includes(xiayigeDaima)) || null;
});

function shezhiMoren() {
    xingshi.huanjie = kexuanHuanjie.value[0]?.daima || '';
    xingshi.didian = peizhi.value.morenDidian;
    xingshi.beizhu = '';
    danzheng.value = null;
    danzhengMingcheng.value = '';
}

async function duquLianlu({ baoliuHuizhi = false } = {}) {
    if (jiazaiLianlu.value) {
        return;
    }

    const daima = suyuanMa.value.trim();

    if (!/^[A-Za-z0-9_-]{4,40}$/.test(daima)) {
        ElMessage.warning('溯源码需为 4~40 位字母、数字、下划线或短横线');
        return;
    }

    suyuanMa.value = daima;
    jiazaiLianlu.value = true;
    chaxunCuowu.value = '';
    if (!baoliuHuizhi) {
        chenggong.value = null;
    }

    try {
        const jieguo = await chaxun(daima);
        lianlu.value = jieguo;
        xinsuyuan.value = false;
        shangpinBiaodan.shangpinBianma = jieguo.shangpin?.shangpinBianma || '';
        shangpinBiaodan.mingcheng = jieguo.shangpin?.mingcheng || '';
        shangpinBiaodan.guige = jieguo.shangpin?.guige || '';
        shangpinBiaodan.yuanchandi = jieguo.shangpin?.yuanchandi || '';
    } catch (err) {
        lianlu.value = null;

        if (err.status === 404) {
            xinsuyuan.value = true;
            shangpinBiaodan.shangpinBianma = '';
            shangpinBiaodan.mingcheng = '';
            shangpinBiaodan.guige = '';
            shangpinBiaodan.yuanchandi = '';
        } else {
            xinsuyuan.value = false;
            chaxunCuowu.value = err.message;
        }
    } finally {
        jiazaiLianlu.value = false;
        shezhiMoren();
    }
}

async function tijiao() {
    if (!keyiLuru.value) {
        return;
    }

    const daima = suyuanMa.value.trim();

    if (!xingshi.huanjie) {
        ElMessage.warning('请选择要登记的流转环节');
        return;
    }
    if (!xingshi.didian.trim()) {
        ElMessage.warning('请填写操作地点');
        return;
    }

    if (xinsuyuan.value) {
        if (juese.value !== 'gongyingshang') {
            ElMessage.warning('新溯源码需要先由海外供应商备案');
            return;
        }
        if (!shangpinBiaodan.mingcheng.trim() || !shangpinBiaodan.shangpinBianma.trim()) {
            ElMessage.warning('请填写商品名称与商品编码');
            return;
        }
    }

    tijiaoZhong.value = true;

    try {
        if (xinsuyuan.value) {
            try {
                await chuangjian({
                    suyuanMa: daima,
                    shangpinBianma: shangpinBiaodan.shangpinBianma.trim(),
                    mingcheng: shangpinBiaodan.mingcheng.trim(),
                    guige: shangpinBiaodan.guige.trim(),
                    yuanchandi: shangpinBiaodan.yuanchandi.trim()
                });
            } catch (err) {
                // 商品已备案但还没登记环节时，允许继续登记
                if (err.status !== 409) {
                    throw err;
                }
            }
        }

        const qingqiuTi = {
            suyuanMa: daima,
            huanjie: xingshi.huanjie,
            didian: xingshi.didian.trim(),
            beizhu: xingshi.beizhu.trim()
        };

        if (danzheng.value) {
            qingqiuTi.danzhengMingcheng = danzheng.value.danzhengMingcheng;
            qingqiuTi.danzhengHash = danzheng.value.danzhengHash;
        }

        const jieguo = await shangLian(qingqiuTi);
        chenggong.value = jieguo;
        ElMessage.success(`已写入区块 #${jieguo.kuai.index}`);

        await duquLianlu({ baoliuHuizhi: true });
        syChufaQuanwangShuaxin();
    } catch (err) {
        ElMessage.error(err.message);
    } finally {
        tijiaoZhong.value = false;
    }
}

async function xuanzeWenjian(shijian) {
    const wenjian = shijian.target.files?.[0];
    shijian.target.value = '';

    if (!wenjian) {
        return;
    }
    if (wenjian.size > 5 * 1024 * 1024) {
        ElMessage.warning('单证文件不能超过 5MB');
        return;
    }
    if (!suyuanMa.value.trim()) {
        ElMessage.warning('请先填写溯源码');
        return;
    }

    const mingcheng =
        danzhengMingcheng.value.trim() ||
        `${syHuoquHuanjieMingcheng(xingshi.huanjie)}单证`;

    danzhengMingcheng.value = mingcheng;
    danzhengZhong.value = true;

    try {
        const jieguo = await shangchuan({
            suyuanMa: suyuanMa.value.trim(),
            danzhengMingcheng: mingcheng,
            wenjian
        });

        danzheng.value = jieguo.danzheng;
        ElMessage.success('单证已上传，哈希将在提交时写入区块');
    } catch (err) {
        ElMessage.error(err.message);
    } finally {
        danzhengZhong.value = false;
    }
}

function quChaxun() {
    router.push({ path: '/chaxun', query: { code: suyuanMa.value.trim() } });
}

function qiehuanBingJixu(jueseBiaoshi) {
    if (qiehuanJuese(jueseBiaoshi)) {
        syChufaQuanwangShuaxin();
    }
}

function qingkongWenjian() {
    danzheng.value = null;
}

watch(dangqianJuese, () => {
    chenggong.value = null;
    chaxunCuowu.value = '';

    if (suyuanMa.value.trim()) {
        duquLianlu();
    } else {
        lianlu.value = null;
        xinsuyuan.value = false;
        shezhiMoren();
    }
});

watch(syQuanwangShuaxinXinhao, () => {
    if (suyuanMa.value.trim()) {
        duquLianlu({ baoliuHuizhi: true });
    }
});

onMounted(() => {
    const laiyuan = route.query.code;
    if (laiyuan) {
        suyuanMa.value = String(laiyuan);
        duquLianlu();
    }
});
</script>

<template>
    <div class="sy-page sy-luru-page">
        <SyPageHeader
            eyebrow="ENTRY / 02"
            title="跨境流转与存证"
            desc="锁定一个溯源码，以当前身份补齐流转环节；每条记录都会签名后写入联盟链"
        >
            <template #actions>
                <div class="sy-role-brief" :class="`is-${juese}`">
                    <i></i>
                    {{ peizhi.mingcheng }} · {{ peizhi.bePort }}
                </div>
            </template>
        </SyPageHeader>

        <div v-if="chaxunCuowu" class="sy-alert">{{ chaxunCuowu }}</div>

        <div class="sy-entry-grid">
            <div class="sy-entry-main">
                <section class="sy-card sy-trace-lock">
                    <div class="sy-card-head">
                        <span class="sy-card-no">01</span>
                        <div>
                            <h3>锁定溯源码</h3>
                            <p>读取链上已有链路，或为新的商品建立第一份档案</p>
                        </div>
                    </div>

                    <div class="sy-trace-bar">
                        <el-input
                            v-model="suyuanMa"
                            size="large"
                            placeholder="例如 FTP-2026-0001"
                            :disabled="jiazaiLianlu"
                            @keyup.enter="duquLianlu()"
                        />
                        <el-button type="primary" size="large" :loading="jiazaiLianlu" @click="duquLianlu()">
                            读取链路
                        </el-button>
                    </div>

                    <div v-if="lianlu" class="sy-trace-brief">
                        <div>
                            <span>商品</span>
                            <strong>{{ lianlu.shangpin?.mingcheng || '未登记名称' }}</strong>
                        </div>
                        <div>
                            <span>商品编码</span>
                            <strong class="mono">{{ lianlu.shangpin?.shangpinBianma || '—' }}</strong>
                        </div>
                        <div>
                            <span>已完成</span>
                            <strong>{{ yiwanchengShu }} / {{ huanjieShunxuLieBiao.length }}</strong>
                        </div>
                        <div>
                            <span>最近上链</span>
                            <strong>{{ shijianLie.length ? syGeshihuaShijian(shijianLie[shijianLie.length - 1].shangLianShijian) : '—' }}</strong>
                        </div>
                    </div>

                    <div v-else-if="xinsuyuan" class="sy-trace-new">
                        <span>NEW TRACE</span>
                        <p v-if="juese === 'gongyingshang'">
                            链上尚无 {{ suyuanMa }} 的记录。填写商品信息后，可直接完成备案并登记第一个环节。
                        </p>
                        <p v-else>
                            链上尚无 {{ suyuanMa }} 的记录。请先切换为「海外供应商」，完成商品备案。
                        </p>
                    </div>
                </section>

                <section v-if="keyiLuru" class="sy-card sy-entry-form">
                    <div class="sy-card-head">
                        <span class="sy-card-no">02</span>
                        <div>
                            <h3>{{ xinsuyuan ? '备案并登记' : '登记流转' }}</h3>
                            <p>提交后由 {{ peizhi.mingcheng }} 节点校验、签名并广播至全网</p>
                        </div>
                    </div>

                    <template v-if="xinsuyuan">
                        <p class="sy-form-section-label">商品备案信息</p>
                        <div class="sy-form-grid">
                            <div class="sy-field">
                                <label>商品名称 <em>*</em></label>
                                <el-input v-model="shangpinBiaodan.mingcheng" placeholder="例如 澳洲进口成人奶粉" />
                            </div>
                            <div class="sy-field">
                                <label>商品编码 <em>*</em></label>
                                <el-input v-model="shangpinBiaodan.shangpinBianma" placeholder="例如 SP-2026-0001" />
                            </div>
                            <div class="sy-field">
                                <label>规格</label>
                                <el-input v-model="shangpinBiaodan.guige" placeholder="例如 900g/罐" />
                            </div>
                            <div class="sy-field">
                                <label>原产地</label>
                                <el-input v-model="shangpinBiaodan.yuanchandi" placeholder="例如 澳大利亚" />
                            </div>
                        </div>
                        <p class="sy-form-section-label is-spaced">首个流转环节</p>
                    </template>

                    <div class="sy-form-grid">
                        <div class="sy-field">
                            <label>流转环节 <em>*</em></label>
                            <el-select v-model="xingshi.huanjie" placeholder="选择环节" :disabled="!kexuanHuanjie.length">
                                <el-option
                                    v-for="xiang in kexuanHuanjie"
                                    :key="xiang.daima"
                                    :value="xiang.daima"
                                    :label="`${String(xiang.shunxu).padStart(2, '0')} · ${xiang.mingcheng}`"
                                />
                            </el-select>
                        </div>
                        <div class="sy-field">
                            <label>操作地点 <em>*</em></label>
                            <el-input v-model="xingshi.didian" :placeholder="peizhi.morenDidian" />
                        </div>
                    </div>

                    <div class="sy-form-grid is-doc">
                        <div class="sy-field">
                            <label>单证名称</label>
                            <el-input
                                v-model="danzhengMingcheng"
                                placeholder="选择文件后自动生成，也可手动填写"
                            />
                        </div>
                        <div class="sy-field">
                            <label>随附单证</label>
                            <div class="sy-upload">
                                <div class="sy-upload-info">
                                    <strong>{{ danzheng ? danzheng.wenjianMing : 'PDF / JPG / PNG' }}</strong>
                                    <span>不超过 5MB，哈希随事件一起上链</span>
                                </div>
                                <button
                                    type="button"
                                    class="sy-file-btn"
                                    :disabled="danzhengZhong"
                                    @click="wenjianShuru?.click()"
                                >
                                    {{ danzhengZhong ? '上传中…' : '选择文件' }}
                                </button>
                                <input
                                    ref="wenjianShuru"
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    hidden
                                    @change="xuanzeWenjian"
                                />
                            </div>
                        </div>
                    </div>

                    <div v-if="danzheng" class="sy-file-chip">
                        <strong>{{ danzheng.danzhengMingcheng }}</strong>
                        <em>{{ danzheng.wenjianMing }}</em>
                        <SyDuanHaxi :hash="danzheng.danzhengHash" :fuzhi="false" />
                        <button type="button" @click="qingkongWenjian">移除</button>
                    </div>

                    <div class="sy-field sy-remark">
                        <label>备注</label>
                        <el-input
                            v-model="xingshi.beizhu"
                            type="textarea"
                            :rows="2"
                            maxlength="200"
                            show-word-limit
                            placeholder="可补充运输批次、温控记录等说明"
                        />
                    </div>

                    <div class="sy-submit-row">
                        <p>
                            当前身份：{{ peizhi.mingcheng }}<br />
                            签名算法：Ed25519 · 提交后不可撤回
                        </p>
                        <el-button type="primary" size="large" :loading="tijiaoZhong" @click="tijiao">
                            {{ xinsuyuan ? '备案并登记首个环节' : '签名并提交上链' }}
                        </el-button>
                    </div>
                </section>

                <section v-if="chenggong" class="sy-receipt">
                    <div class="sy-receipt-head">
                        <span>CHAIN RECEIPT · {{ chenggong.shijian.shijianBianhao }}</span>
                        <em>已上链</em>
                    </div>
                    <div class="sy-receipt-main">
                        <strong>区块 #{{ chenggong.kuai.index }}</strong>
                        <span>
                            {{ syHuoquHuanjieMingcheng(chenggong.shijian.huanjie) }} ·
                            {{ chenggong.shijian.didian }}
                        </span>
                    </div>
                    <div class="sy-receipt-hash">
                        <span>区块哈希</span>
                        <SyDuanHaxi :hash="chenggong.kuai.hash" />
                    </div>
                    <div class="sy-receipt-actions">
                        <button type="button" @click="quChaxun">查看完整链路 →</button>
                        <button type="button" @click="chenggong = null">继续登记</button>
                    </div>
                </section>

                <section v-if="!keyiLuru && lianlu" class="sy-card sy-stage-empty">
                    <p class="sy-stage-kicker">{{ wanchengQuanbu ? 'FLOW COMPLETE' : 'HANDOFF' }}</p>
                    <h3>
                        {{ wanchengQuanbu ? '该链路已完成全部环节' : `${peizhi.mingcheng}环节已登记完毕` }}
                    </h3>
                    <p v-if="wanchengQuanbu">
                        七个环节均已写入联盟链，可直接查看完整溯源档案。
                    </p>
                    <p v-else-if="xiayifang">
                        请切换为{{ xiayifang.mingcheng }}，继续登记「{{
                            syHuoquHuanjieMingcheng(huanjieShunxuLieBiao[zuihouShunxu])
                        }}」。也可先查看已有链路。
                    </p>
                    <p v-else>
                        链上已有更靠后的环节，或本角色负责的环节已登记。可切换上方操作身份继续查看。
                    </p>
                    <div class="sy-stage-actions">
                        <el-button
                            v-if="xiayifang"
                            type="primary"
                            @click="qiehuanBingJixu(xiayifang.juese)"
                        >
                            切换为{{ xiayifang.mingcheng }}继续
                        </el-button>
                        <el-button plain @click="quChaxun">查看完整链路</el-button>
                    </div>
                </section>
            </div>

            <aside class="sy-entry-aside">
                <section class="sy-card sy-progress-card">
                    <div class="sy-card-head">
                        <span class="sy-card-no">03</span>
                        <div>
                            <h3>链路进度</h3>
                            <p>共 {{ huanjieShunxuLieBiao.length }} 个环节</p>
                        </div>
                    </div>
                    <SyHuanjieJindu :shijian="shijianLie" />
                </section>

                <section class="sy-card sy-identity-card">
                    <p class="sy-identity-kicker">CURRENT IDENTITY</p>
                    <h3>{{ peizhi.mingcheng }}</h3>
                    <p class="sy-identity-desc">{{ peizhi.jianjie }}</p>
                    <dl>
                        <div>
                            <dt>链节点</dt>
                            <dd class="mono">{{ peizhi.lianApi.replace('http://', '') }}</dd>
                        </div>
                        <div>
                            <dt>P2P 端口</dt>
                            <dd class="mono">{{ peizhi.p2pPort }}</dd>
                        </div>
                        <div class="is-wide">
                            <dt>可登记环节</dt>
                            <dd>{{ peizhi.yunxuHuanjie.map((daima) => syHuoquHuanjieMingcheng(daima)).join(' / ') }}</dd>
                        </div>
                    </dl>
                </section>
            </aside>
        </div>
    </div>
</template>

<style scoped>
.sy-role-brief {
    display: flex;
    gap: 7px;
    align-items: center;
    padding: 7px 10px;
    font-size: 10.5px;
    color: var(--sy-ink-soft);
    border: 1px solid var(--sy-line);
}

.sy-role-brief i {
    width: 5px;
    height: 5px;
    background: var(--sy-pine);
    border-radius: 50%;
}

.sy-role-brief.is-gongyingshang i {
    background: var(--sy-brass);
}

.sy-role-brief.is-haiguan i {
    background: var(--sy-vermilion);
}

.sy-entry-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.75fr) minmax(280px, 0.8fr);
    gap: 18px;
    align-items: start;
}

.sy-entry-main {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
}

.sy-entry-aside {
    position: sticky;
    top: 92px;
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.sy-trace-bar {
    display: flex;
    gap: 10px;
}

.sy-trace-bar :deep(.el-input) {
    flex: 1;
}

.sy-trace-bar :deep(.el-input__wrapper) {
    padding: 2px 13px;
}

.sy-trace-bar :deep(.el-input__inner) {
    font-family: var(--sy-mono);
    font-size: 15px;
    letter-spacing: 0.03em;
}

.sy-trace-brief {
    display: grid;
    grid-template-columns: 1.3fr 1fr 0.8fr 1.2fr;
    gap: 0;
    margin-top: 18px;
    border-top: 1px solid var(--sy-line-soft);
}

.sy-trace-brief > div {
    padding: 12px 14px 0 0;
}

.sy-trace-brief span {
    display: block;
    font-size: 9px;
    letter-spacing: 0.08em;
    color: var(--sy-muted);
}

.sy-trace-brief strong {
    display: block;
    margin-top: 4px;
    overflow: hidden;
    font-size: 12px;
    font-weight: 500;
    color: var(--sy-ink);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.sy-trace-new {
    padding: 14px 16px;
    margin-top: 16px;
    background: #f6f0e4;
    border-left: 2px solid var(--sy-vermilion);
}

.sy-trace-new > span {
    font-family: var(--sy-mono);
    font-size: 8px;
    letter-spacing: 0.18em;
    color: var(--sy-vermilion);
}

.sy-trace-new p {
    margin: 5px 0 0;
    font-size: 11.5px;
    line-height: 1.7;
    color: var(--sy-ink-soft);
}

.sy-form-section-label {
    padding-bottom: 7px;
    margin: 0 0 13px;
    font-size: 10px;
    letter-spacing: 0.1em;
    color: var(--sy-vermilion);
    border-bottom: 1px solid var(--sy-line-soft);
}

.sy-form-section-label.is-spaced {
    margin-top: 22px;
}

.sy-form-grid.is-doc {
    margin-top: 14px;
}

.sy-upload {
    height: 42px;
}

.sy-remark {
    margin-top: 14px;
}

.sy-stage-empty {
    padding: 34px 26px;
    text-align: center;
    border-style: dashed;
}

.sy-stage-kicker {
    margin: 0 0 8px;
    font-family: var(--sy-mono);
    font-size: 8px;
    letter-spacing: 0.2em;
    color: var(--sy-vermilion);
}

.sy-stage-empty h3 {
    margin: 0;
    font-family: var(--sy-serif);
    font-size: 22px;
    font-weight: 600;
}

.sy-stage-empty p {
    max-width: 480px;
    margin: 9px auto 18px;
    font-size: 11.5px;
    line-height: 1.8;
    color: var(--sy-muted);
}

.sy-stage-actions {
    display: flex;
    gap: 10px;
    justify-content: center;
    flex-wrap: wrap;
}

.sy-identity-kicker {
    margin: 0;
    font-family: var(--sy-mono);
    font-size: 8px;
    letter-spacing: 0.18em;
    color: var(--sy-muted);
}

.sy-identity-card h3 {
    margin: 8px 0 0;
    font-family: var(--sy-serif);
    font-size: 21px;
    font-weight: 600;
}

.sy-identity-desc {
    margin: 7px 0 0;
    font-size: 11px;
    line-height: 1.7;
    color: var(--sy-muted);
}

.sy-identity-card dl {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    padding-top: 13px;
    margin: 14px 0 0;
    border-top: 1px solid var(--sy-line-soft);
}

.sy-identity-card dl .is-wide {
    grid-column: 1 / -1;
}

.sy-identity-card dt {
    font-size: 9px;
    letter-spacing: 0.06em;
    color: var(--sy-muted);
}

.sy-identity-card dd {
    margin: 3px 0 0;
    font-size: 11px;
    line-height: 1.6;
    color: var(--sy-ink-soft);
}

@media (max-width: 1080px) {
    .sy-entry-grid {
        grid-template-columns: 1fr;
    }

    .sy-entry-aside {
        position: static;
        display: grid;
        grid-template-columns: 1fr 1fr;
    }
}

@media (max-width: 720px) {
    .sy-entry-aside {
        grid-template-columns: 1fr;
    }

    .sy-trace-bar {
        flex-direction: column;
    }

    .sy-trace-brief {
        grid-template-columns: 1fr 1fr;
    }

    .sy-trace-brief > div {
        padding: 10px 8px 0 0;
    }
}
</style>
