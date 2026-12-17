<script setup>
import { useRoute } from 'vue-router';
import Cebianlan from './components/Cebianlan.vue';
import { dangqianJuese, qiehuanJuese } from './api/jueseQingqiu.js';
import { jueseXuanxiangLieBiao } from './peizhi/jueseZidian.js';
import { syChufaQuanwangShuaxin } from './gongju/syShuaxinTongzhi.js';

const route = useRoute();

function qiehuan(jueseBiaoshi) {
    if (dangqianJuese.value === jueseBiaoshi) {
        return;
    }
    if (qiehuanJuese(jueseBiaoshi)) {
        syChufaQuanwangShuaxin();
    }
}
</script>

<template>
    <div class="sy-shell">
        <aside class="sy-aside">
            <Cebianlan />
        </aside>

        <div class="sy-main">
            <header class="sy-topbar">
                <div class="sy-topbar-title">
                    <span>联盟链</span>
                    <i>/</i>
                    <strong>{{ route.meta.duanming || route.meta.biaoti }}</strong>
                </div>

                <div class="sy-topbar-right">
                    <div class="sy-role-switch" role="group" aria-label="切换操作身份">
                        <span class="sy-role-label">操作身份</span>
                        <button
                            v-for="juese in jueseXuanxiangLieBiao"
                            :key="juese.juese"
                            type="button"
                            :class="{ 'is-active': dangqianJuese === juese.juese }"
                            @click="qiehuan(juese.juese)"
                        >
                            {{ juese.mingcheng }}
                            <em>{{ juese.bePort }}</em>
                        </button>
                    </div>
                </div>
            </header>

            <main class="sy-content">
                <RouterView v-slot="{ Component }">
                    <Transition name="sy-yemianqiehuan" mode="out-in">
                        <component :is="Component" />
                    </Transition>
                </RouterView>
            </main>
        </div>
    </div>
</template>
