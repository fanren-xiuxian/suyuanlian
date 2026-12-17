<script setup>
import { computed } from 'vue';
import { huanjieMingchengZidian, huanjieShunxuLieBiao } from '../peizhi/jueseZidian.js';
import { syGeshihuaShijian } from '../gongju/syGeshihua.js';

const props = defineProps({
    shijian: { type: Array, default: () => [] },
    fangxiang: { type: String, default: 'vertical' }
});

// 同一环节若出现多次（历史数据），只展示第一次上链记录
const hang = computed(() => {
    const suoyin = new Map();
    props.shijian.forEach((xiang) => {
        if (xiang?.huanjie && !suoyin.has(xiang.huanjie)) {
            suoyin.set(xiang.huanjie, xiang);
        }
    });

    return huanjieShunxuLieBiao.map((daima, weizhi) => ({
        daima,
        mingcheng: huanjieMingchengZidian[daima],
        shunxu: weizhi + 1,
        shijian: suoyin.get(daima) || null
    }));
});

const zuihouShunxu = computed(() =>
    hang.value.reduce((zuid, xiang) => (xiang.shijian ? Math.max(zuid, xiang.shunxu) : zuid), 0)
);

const xiayigeShunxu = computed(() => zuihouShunxu.value + 1);
</script>

<template>
    <ol class="sy-rail" :class="`is-${fangxiang}`">
        <li
            v-for="xiang in hang"
            :key="xiang.daima"
            :class="{
                'is-done': Boolean(xiang.shijian),
                'is-next': !xiang.shijian && xiang.shunxu === xiayigeShunxu
            }"
        >
            <span class="sy-rail-no">{{ String(xiang.shunxu).padStart(2, '0') }}</span>
            <span class="sy-rail-dot" aria-hidden="true"></span>
            <div class="sy-rail-body">
                <strong>{{ xiang.mingcheng }}</strong>
                <em v-if="xiang.shijian">
                    #{{ xiang.shijian.kuaiIndex }} · {{ syGeshihuaShijian(xiang.shijian.shangLianShijian) }}
                </em>
                <em v-else>{{ xiang.shunxu === xiayigeShunxu ? '当前待登记' : '尚未发生' }}</em>
            </div>
        </li>
    </ol>
</template>
