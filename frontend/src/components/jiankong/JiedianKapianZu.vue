<template>
    <el-row :gutter="16" class="jiediankapianzu">
        <el-col
            v-for="jiedian in jiedianLiebiao"
            :key="jiedian.juese"
            :xs="24"
            :md="8"
            class="kapianlie"
        >
            <el-card
                shadow="hover"
                :class="[
                    'jiediankapian',
                    'sy-kapian',
                    {
                        'kapian-yichang': jiedian.zaixian && !jiedian.valid,
                        'kapian-lixian': !jiedian.zaixian
                    }
                ]"
            >
                <template #header>
                    <div class="kapian-toubu">
                        <div>
                            <div class="jiedianming">{{ jiedian.mingcheng }}</div>
                            <div class="jiedianduankou sy-shuzidenkuan">
                                API {{ jiedian.apiPort || '-' }} · P2P {{ jiedian.p2pPort || '-' }}
                            </div>
                        </div>
                        <span
                            :class="[
                                'zhuangtaijiaonang',
                                !jiedian.zaixian
                                    ? 'jiaonang-lixian'
                                    : jiedian.valid
                                      ? 'jiaonang-zaixian'
                                      : 'jiaonang-yichang'
                            ]"
                        >
                            <span
                                :class="[
                                    'jiaonangdian',
                                    !jiedian.zaixian
                                        ? ''
                                        : jiedian.valid
                                          ? 'sy-maichong-lu'
                                          : 'sy-maichong-hong'
                                ]"
                                aria-hidden="true"
                            ></span>
                            <span>{{ huoquZhuangtaiWenben(jiedian) }}</span>
                        </span>
                    </div>
                </template>

                <div class="zhibiaowangge">
                    <div class="zhibiaoxiang">
                        <span class="zhibiao-biaoqian">当前块高</span>
                        <span class="zhibiao-shuzi kuaigaoshu sy-shuzidenkuan">
                            {{ jiedian.zaixian ? jiedian.blockCount : '-' }}
                        </span>
                    </div>
                    <div class="zhibiaoxiang">
                        <span class="zhibiao-biaoqian">P2P 邻居</span>
                        <span class="zhibiao-shuzi sy-shuzidenkuan">
                            {{ jiedian.zaixian ? jiedian.peerCount : '-' }}
                        </span>
                    </div>
                </div>

                <div class="haxihang">
                    <span class="biaoqian">最新哈希</span>
                    <span class="neirong sy-dengkuan" :title="jiedian.latestHash || ''">
                        {{ jiedian.zaixian ? syDuanHaxi(jiedian.latestHash, 10, 8) : '-' }}
                    </span>
                </div>

                <div v-if="!jiedian.zaixian || !jiedian.valid" class="yichangtishi" role="alert">
                    {{ jiedian.jiaoyanYuanyin || jiedian.cuowu || '节点状态异常' }}
                </div>

                <div class="kapian-dibu">
                    <span
                        class="jiaoyanwenzi"
                        :class="{
                            'wenzi-zhengchang': jiedian.zaixian && jiedian.valid,
                            'wenzi-yichang': jiedian.zaixian && !jiedian.valid
                        }"
                    >
                        {{
                            jiedian.zaixian
                                ? jiedian.valid
                                    ? '账本完整性已校验'
                                    : `区块 #${jiedian.invalidIndex} 校验异常`
                                : '无法校验'
                        }}
                    </span>
                    <el-button
                        :type="jiedian.zaixian && !jiedian.valid ? 'warning' : 'primary'"
                        :plain="jiedian.valid"
                        size="small"
                        :disabled="!jiedian.zaixian"
                        :loading="tongbuZhongJuese === jiedian.juese"
                        @click="dianjiTongbu(jiedian.juese)"
                    >
                        {{ jiedian.zaixian && !jiedian.valid ? '一键同步恢复' : '手动同步' }}
                    </el-button>
                </div>
            </el-card>
        </el-col>
    </el-row>
</template>

<script setup>
import { syDuanHaxi } from '../../gongju/syGeshihua.js';

defineProps({
    jiedianLiebiao: {
        type: Array,
        default: () => []
    },
    tongbuZhongJuese: {
        type: String,
        default: ''
    }
});

const emit = defineEmits(['tongbu']);

function huoquZhuangtaiWenben(jiedian) {
    if (!jiedian.zaixian) {
        return '离线';
    }
    return jiedian.valid ? '在线' : `区块 #${jiedian.invalidIndex} 异常`;
}

function dianjiTongbu(juese) {
    emit('tongbu', juese);
}
</script>

<style scoped>
.jiediankapianzu {
    margin-bottom: 2px;
}

.kapianlie {
    margin-bottom: 16px;
}

.jiediankapian {
    height: 100%;
}

.jiediankapian.kapian-yichang {
    border-color: rgba(168, 58, 47, 0.45);
    background-color: #f8ece7;
}

.jiediankapian.kapian-lixian {
    opacity: 0.78;
}

.kapian-toubu {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    justify-content: space-between;
}

.jiedianming {
    font-family: var(--sy-serif);
    font-size: 17px;
    font-weight: 600;
    color: var(--sy-ink);
    letter-spacing: 0.02em;
}

.jiedianduankou {
    margin-top: 3px;
    font-family: var(--sy-mono);
    font-size: 9px;
    color: var(--sy-muted);
}

.zhuangtaijiaonang {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    padding: 3px 8px;
    font-size: 9.5px;
    font-weight: 500;
    border: 1px solid transparent;
    border-radius: 2px;
    white-space: nowrap;
}

.jiaonangdian {
    display: inline-block;
    width: 5px;
    height: 5px;
    border-radius: 50%;
}

.jiaonang-zaixian {
    color: var(--sy-ok);
    background-color: rgba(47, 107, 78, 0.07);
    border-color: rgba(47, 107, 78, 0.2);
}

.jiaonang-zaixian .jiaonangdian {
    background-color: var(--sy-ok);
}

.jiaonang-yichang {
    color: var(--sy-bad);
    background-color: rgba(168, 58, 47, 0.08);
    border-color: rgba(168, 58, 47, 0.25);
}

.jiaonang-yichang .jiaonangdian {
    background-color: var(--sy-bad);
}

.jiaonang-lixian {
    color: #6c6a62;
    background-color: rgba(127, 136, 129, 0.1);
    border-color: rgba(127, 136, 129, 0.24);
}

.jiaonang-lixian .jiaonangdian {
    background-color: #8e8e93;
}

.zhibiaowangge {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
    margin-bottom: 12px;
}

.zhibiaoxiang {
    display: flex;
    flex-direction: column;
    padding: 10px 12px;
    background-color: #f5efe3;
    border: 1px solid var(--sy-line-soft);
    border-radius: 2px;
}

.zhibiao-biaoqian {
    font-size: 9.5px;
    color: var(--sy-muted);
    letter-spacing: 0.06em;
}

.zhibiao-shuzi {
    margin-top: 3px;
    font-family: var(--sy-serif);
    font-size: 23px;
    font-weight: 600;
    color: var(--sy-ink);
}

.kuaigaoshu {
    color: var(--sy-pine);
}

.haxihang {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
}

.biaoqian {
    flex-shrink: 0;
    color: var(--sy-muted);
}

.neirong {
    overflow: hidden;
    font-size: 9.5px;
    color: var(--sy-ink-soft);
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.yichangtishi {
    padding: 8px 10px;
    margin-top: 10px;
    font-size: 10.5px;
    line-height: 1.5;
    color: var(--sy-bad);
    background-color: rgba(168, 58, 47, 0.07);
    border-left: 2px solid var(--sy-bad);
}

.kapian-dibu {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    padding-top: 12px;
    margin-top: 14px;
    border-top: 1px solid var(--sy-line-soft);
}

.jiaoyanwenzi {
    font-size: 10px;
    color: var(--sy-muted);
}

.wenzi-zhengchang {
    color: var(--sy-ok);
}

.wenzi-yichang {
    font-weight: 600;
    color: var(--sy-bad);
}
</style>
