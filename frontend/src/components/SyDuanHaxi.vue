<script setup>
import { computed } from 'vue';
import { ElMessage } from 'element-plus';
import { syDuanHaxi } from '../gongju/syGeshihua.js';

const props = defineProps({
    hash: { type: String, default: '' },
    qianChang: { type: Number, default: 12 },
    houChang: { type: Number, default: 8 },
    fuzhi: { type: Boolean, default: true }
});

const duan = computed(() => syDuanHaxi(props.hash, props.qianChang, props.houChang));

async function dianji() {
    if (!props.fuzhi || !props.hash) {
        return;
    }
    try {
        await navigator.clipboard.writeText(props.hash);
        ElMessage.success('哈希已复制');
    } catch (err) {
        ElMessage.warning('当前浏览器不允许自动复制');
    }
}
</script>

<template>
    <button v-if="hash" type="button" class="sy-hash" :title="hash" @click.stop="dianji">{{ duan }}</button>
    <span v-else class="sy-hash is-empty">—</span>
</template>
