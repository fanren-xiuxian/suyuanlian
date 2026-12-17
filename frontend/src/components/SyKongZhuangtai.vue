<script setup>
defineProps({
    title: { type: String, default: '暂无数据' },
    desc: { type: String, default: '' },
    jinju: { type: Boolean, default: false }
});
</script>

<template>
    <div class="sy-empty" :class="{ 'is-compact': jinju }">
        <div class="sy-empty-mark" aria-hidden="true">
            <span></span>
            <span></span>
            <span></span>
            <i></i>
        </div>
        <h3>{{ title }}</h3>
        <p v-if="desc">{{ desc }}</p>
        <slot></slot>
    </div>
</template>
