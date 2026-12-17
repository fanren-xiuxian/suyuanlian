<template>
    <aside class="cebianlan">
        <!-- 顶部品牌标题区 -->
        <div class="dingbulogo">
            <img src="/pic2.png" alt="" class="logotupian" />
            <div class="logowenben">
                <div class="logobiaoti">自贸港跨境溯源链</div>
                <div class="logofubiaoti">区块链存证与多方协同台</div>
            </div>
        </div>

        <!-- 侧边菜单导航 -->
        <el-menu class="caidanzu" :default-active="dangqianLuyou" router>
            <el-menu-item index="/jiankong">
                <el-icon><Monitor /></el-icon>
                <span>联盟链节点监控</span>
            </el-menu-item>
            <el-menu-item index="/luru">
                <el-icon><EditPen /></el-icon>
                <span>跨境流转与存证</span>
            </el-menu-item>
            <el-menu-item index="/chaxun">
                <el-icon><Search /></el-icon>
                <span>扫描溯源与验真</span>
            </el-menu-item>
        </el-menu>

        <!-- 底部快捷刷新全网状态按钮 -->
        <div class="dibu-shuaxinqu">
            <el-button
                size="small"
                :icon="Refresh"
                :loading="shuaxinJiazaiZhong"
                type="primary"
                class="shuaxinquanwang-anniu"
                @click="chuliDianjiShuaxin"
            >
                刷新全网状态
            </el-button>
        </div>

        <!-- 底部业务后端连接状态指示 -->
        <button
            type="button"
            class="dibuzhuangtai sy-cursor"
            title="点击重新检测后端连通性"
            :aria-label="`业务后端4000端口状态: ${houduanZaixian ? '已连接' : '未连接'}, 点击重新检测`"
            @click="jianceHouduan"
        >
            <span
                :class="[
                    'zhuangtaidian',
                    houduanZaixian ? 'zaixian sy-maichong-lu' : 'lixian sy-maichong-hong'
                ]"
                aria-hidden="true"
            ></span>
            <span>业务后端（4000）: {{ houduanZaixian ? '已连接' : '未连接' }}</span>
        </button>
    </aside>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Refresh } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { syQuanwangShuaxinZhong, syChufaQuanwangShuaxin } from '../gongju/syShuaxinTongzhi.js';
import { jianchaHouduanJiankang } from '../api/syQingqiu.js';
import { huoquJiedianZhuangtai } from '../api/jiedianApi.js';

const route = useRoute();

const houduanZaixian = ref(false);
const dangqianLuyou = computed(() => route.path);
const dangqianShuaxinzhong = ref(false);
const shuaxinJiazaiZhong = computed(
    () => syQuanwangShuaxinZhong.value || dangqianShuaxinzhong.value
);

async function jianceHouduan() {
    try {
        const jieguo = await jianchaHouduanJiankang();
        houduanZaixian.value = jieguo?.zhuangtai === 'ok';
    } catch (error) {
        houduanZaixian.value = false;
    }
}

async function chuliDianjiShuaxin() {
    dangqianShuaxinzhong.value = true;
    try {
        await jianceHouduan();
        if (route.path === '/jiankong') {
            syChufaQuanwangShuaxin();
            return;
        }
        const jieguo = await huoquJiedianZhuangtai();
        const zaixianShu = (jieguo.jiedianLiebiao || []).filter((xiang) => xiang.zaixian).length;
        if (jieguo.quanwangYizhi && zaixianShu === 3) {
            ElMessage.success('全网3/3节点在线，账本一致通过');
        } else {
            ElMessage.warning(`当前${zaixianShu}/3节点在线，账本不一致`);
        }
    } catch (err) {
        ElMessage.error(err.message || '刷新全网状态失败');
    } finally {
        dangqianShuaxinzhong.value = false;
    }
}

onMounted(() => {
    jianceHouduan();
});
</script>

<style scoped>
.cebianlan {
    display: flex;
    flex-direction: column;
    height: 100%;
    color: #e9e1d1;
    background: transparent;
}

.dingbulogo {
    display: flex;
    gap: 11px;
    align-items: center;
    padding: 24px 18px 18px;
    border-bottom: 1px solid rgba(233, 225, 209, 0.12);
}

.logotupian {
    flex-shrink: 0;
    width: 34px;
    height: 40px;
    object-fit: contain;
}

.logowenben {
    min-width: 0;
}

.logobiaoti {
    font-family: var(--sy-serif);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.3;
    color: #f1e8d7;
    letter-spacing: 0.05em;
    white-space: nowrap;
}

.logofubiaoti {
    margin-top: 3px;
    font-size: 9.5px;
    line-height: 1.3;
    color: rgba(233, 225, 209, 0.44);
    letter-spacing: 0.04em;
    white-space: nowrap;
}

.caidanzu {
    flex: 1;
    padding: 14px 12px;
    background-color: transparent;
    border-right: none;
}

.caidanzu :deep(.el-menu-item) {
    height: 42px;
    padding: 0 12px !important;
    margin-bottom: 4px;
    font-size: 13px;
    font-weight: 400;
    line-height: 42px;
    color: rgba(233, 225, 209, 0.58);
    background-color: transparent;
    border-radius: 2px;
    transition: background-color 0.18s ease, color 0.18s ease;
}

.caidanzu :deep(.el-menu-item:hover) {
    color: #f1e8d7;
    background-color: rgba(255, 255, 255, 0.045);
}

.caidanzu :deep(.el-menu-item.is-active) {
    color: #f6efe1;
    font-weight: 500;
    background-color: rgba(255, 255, 255, 0.065);
    box-shadow: inset 2px 0 0 var(--sy-vermilion);
}

.caidanzu :deep(.el-menu-item .el-icon) {
    font-size: 15px;
    opacity: 0.7;
}

.caidanzu :deep(.el-menu-item.is-active .el-icon) {
    opacity: 1;
}

.dibu-shuaxinqu {
    padding: 10px 14px 12px;
}

.shuaxinquanwang-anniu.el-button {
    width: 100%;
    height: 34px;
    font-size: 10.5px;
    color: #e9e1d1;
    background-color: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(233, 225, 209, 0.22);
    border-radius: 2px;
}

.shuaxinquanwang-anniu.el-button:hover,
.shuaxinquanwang-anniu.el-button:focus-visible,
.shuaxinquanwang-anniu.el-button:active {
    color: #ffffff;
    background-color: rgba(255, 255, 255, 0.09);
    border-color: rgba(233, 225, 209, 0.38);
}

.dibuzhuangtai {
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;
    padding: 13px 16px;
    font-family: inherit;
    font-size: 10px;
    color: rgba(233, 225, 209, 0.58);
    text-align: left;
    background: transparent;
    border: none;
    border-top: 1px solid rgba(233, 225, 209, 0.1);
    transition: background-color 0.18s ease, color 0.18s ease;
}

.dibuzhuangtai:hover,
.dibuzhuangtai:focus-visible {
    color: #f1e8d7;
    background-color: rgba(255, 255, 255, 0.045);
    outline: none;
}

.zhuangtaidian {
    display: inline-block;
    flex-shrink: 0;
    width: 6px;
    height: 6px;
    border-radius: 50%;
}

.zhuangtaidian.zaixian {
    background-color: #82b28d;
}

.zhuangtaidian.lixian {
    background-color: #c0604c;
}

@media (max-width: 820px) {
    .cebianlan {
        height: auto;
        padding: 0 18px;
    }

    .dingbulogo {
        padding: 12px 0;
        border-bottom: none;
    }

    .logotupian {
        width: 28px;
        height: 32px;
    }

    .logobiaoti {
        font-size: 14px;
    }

    .logofubiaoti {
        font-size: 8.5px;
    }

    .caidanzu {
        display: flex;
        flex: none;
        padding: 0;
        overflow-x: auto;
        border-top: 1px solid rgba(233, 225, 209, 0.12);
    }

    .caidanzu :deep(.el-menu-item) {
        flex: 1 1 0;
        justify-content: center;
        min-width: 0;
        height: 44px;
        padding: 0 4px !important;
        margin-bottom: 0;
        font-size: 11px;
        line-height: 44px;
        white-space: nowrap;
    }

    .caidanzu :deep(.el-menu-item .el-icon) {
        display: none;
    }

    .caidanzu :deep(.el-menu-item.is-active) {
        box-shadow: inset 0 -2px 0 var(--sy-vermilion);
    }

    .dibu-shuaxinqu,
    .dibuzhuangtai {
        display: none;
    }
}
</style>
