<script setup>
defineProps({
    eyebrow: { type: String, default: '' },
    title: { type: String, required: true },
    desc: { type: String, default: '' }
});
</script>

<template>
    <header class="sy-page-head">
        <div class="sy-page-head-main">
            <p v-if="eyebrow" class="sy-page-eyebrow">{{ eyebrow }}</p>
            <h1 class="sy-page-title">{{ title }}</h1>
            <p v-if="desc" class="sy-page-desc">{{ desc }}</p>
        </div>
        <div class="sy-page-head-actions">
            <slot name="actions"></slot>
        </div>
    </header>
</template>
