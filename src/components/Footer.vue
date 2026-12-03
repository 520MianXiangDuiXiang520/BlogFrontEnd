<script setup>
import { ref, onMounted } from 'vue'
import instance from "@/utils/request";
import { checkLogined as hasSessionCookie, removeCookie } from "@/utils/auth";
import { successMsg } from "@/utils/msg";
import { useRouter } from 'vue-router'

const router = useRouter()

const year = ref(new Date().getFullYear());
const logined = ref(false);
const adminLoginDialogVisible = ref(false);
const adminLoginReq = ref({
    username: "",
    password: "",
})

function openAdminLoginDialog() {
    adminLoginDialogVisible.value = true;
}

function closeAdminLoginDialog() {
    adminLoginDialogVisible.value = false;
}

function checkLogined() {
    logined.value = hasSessionCookie();
}

function doAdminLoginReq() {
    var api = "/auth/login";
    var params = {
        "username": adminLoginReq.value.username,
        "password": adminLoginReq.value.password,
    }

    instance.post(api, params).then((res) => {
        if (res["code"] == 200) {
            successMsg("login success!!!");
            checkLogined();
        }
    }).catch((err) => {
        console.log(err)
    })
    adminLoginDialogVisible.value = false;
}

function doAdminLogoutReq() {
    var api = "/auth/logout";
    instance.post(api, {}).then((res) => {
        if (res["code"] == 200) {
            removeCookie('SESSION_ID');
            checkLogined();
            successMsg("logout success!!!");
        }
    }).catch((err) => {
        console.log(err)
    })
}

function goNewArticle() {
    router.push("/editor/0")
}

onMounted(() => {
    checkLogined();
})
</script>

<template>
    <footer class="footer">
        <div class="footer-container">
            <!-- 主要内容区域 -->
            <div class="footer-main">
                <!-- 品牌和链接区域 -->
                <div class="footer-content">
                    <div class="brand-section">
                        <h3 class="brand-name">JuneBao</h3>
                        <div class="all-links">
                            <a href="https://github.com/520MianXiangDuiXiang520" target="_blank" rel="noopener noreferrer" class="footer-link">
                                GitHub
                            </a>
                            <span class="separator">|</span>
                            <a href="https://blog.csdn.net/zjbyough" target="_blank" rel="noopener noreferrer" class="footer-link">
                                CSDN
                            </a>
                            <span class="separator">|</span>
                            <a href="mailto:15364968962@163.com" class="footer-link">
                                Email
                            </a>
                            <span class="separator">|</span>
                            <a href="/sitemap.xml" class="footer-link">
                                SiteMap
                            </a>

                            <template v-if="!logined">
                                <span class="separator">|</span>
                                <button type="button" @click="openAdminLoginDialog()" class="footer-link footer-link-btn">
                                    AdminLogin
                                </button>
                            </template>

                            <template v-else>
                                <span class="separator">|</span>
                                <button type="button" @click="doAdminLogoutReq()" class="footer-link footer-link-btn">
                                    Logout
                                </button>
                                <span class="separator">|</span>
                                <button type="button" @click="goNewArticle()" class="footer-link footer-link-btn">
                                    NewArticle
                                </button>
                            </template>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 底部信息区域 -->
            <div class="footer-bottom">
                <div class="bottom-content">
                    <div class="copyright-info">
                        <span class="copyright-text">© 2019-{{ year }} JuneBao</span>
                    </div>
                    <div class="beian-info">
                        <div class="beian-item">
                            <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer" class="beian-link">
                                陇ICP备20000438号-1
                            </a>
                        </div>
                        <div class="beian-item gongan-beian">
                            <img src="/beian.png" alt="公安备案图标" width="14" height="14" loading="lazy" class="beian-icon" />
                            <a href="https://beian.mps.gov.cn/#/query/webSearch?code=51010702043658" rel="noreferrer" target="_blank" class="beian-link">
                                川公网安备51010702043658号
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </footer>

    <!-- 轻量原生管理员登录弹窗（不拖入 Element Plus Dialog/Form/Input 到首屏） -->
    <div v-if="adminLoginDialogVisible" class="modal-backdrop" @click.self="closeAdminLoginDialog">
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="AdminLogin">
            <div class="modal-header">
                <span class="modal-title">AdminLogin</span>
                <button type="button" class="modal-close" aria-label="关闭" @click="closeAdminLoginDialog">×</button>
            </div>
            <form class="modal-body" @submit.prevent="doAdminLoginReq">
                <label class="modal-field">
                    <span>UserName</span>
                    <input v-model="adminLoginReq.username" type="text" autocomplete="username" class="modal-input" />
                </label>
                <label class="modal-field">
                    <span>Password</span>
                    <input v-model="adminLoginReq.password" type="password" placeholder="Please input password" autocomplete="current-password" class="modal-input" />
                </label>
                <div class="modal-footer">
                    <button type="button" class="modal-btn" @click="closeAdminLoginDialog">Cancel</button>
                    <button type="submit" class="modal-btn modal-btn-primary">Login</button>
                </div>
            </form>
        </div>
    </div>
</template>

<style scoped>
.footer {
    margin-top: 40px;
    background-color: var(--bPageBgColor);
    border-top: 1px solid var(--menuBorderColor);
    color: var(--bTextColor);
    position: relative;
}

.footer-container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 20px 20px;
}

.footer-main {
    padding: 30px 0 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
}

.brand-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 15px;
}

.brand-name {
    font-size: 22px;
    font-weight: 700;
    margin: 0;
    color: var(--titleColor);
}

.all-links {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    justify-content: center;
}

.separator {
    color: var(--bTextColor);
    opacity: 0.4;
    font-size: 11px;
    margin: 0 2px;
}

.footer-bottom {
    padding: 0;
    background-color: transparent;
}

.bottom-content {
    display: flex;
    justify-content: center;
    align-items: center;
    flex-wrap: wrap;
    gap: 20px;
}

.copyright-info {
    order: 2;
}

.copyright-text {
    font-size: 12px;
    color: var(--bTextColor);
    opacity: 0.7;
}

.beian-info {
    display: flex;
    gap: 15px;
    align-items: center;
    order: 1;
}

.footer-link {
    color: var(--bTextColor);
    font-size: 13px;
    text-decoration: none;
    transition: color 0.25s ease, opacity 0.25s ease, transform 0.25s ease;
    display: inline-flex;
    align-items: center;
    padding: 2px 0;
    opacity: 0.8;
}

.footer-link-btn {
    border: none;
    background: transparent;
    cursor: pointer;
    font-family: inherit;
}

.footer-link:hover {
    color: var(--titleColor);
    opacity: 1;
    transform: translateX(2px);
}

.beian-item {
    display: flex;
    align-items: center;
    gap: 4px;
}

.gongan-beian {
    gap: 6px;
}

.beian-link {
    color: var(--bTextColor);
    font-size: 12px;
    text-decoration: none;
    transition: color 0.25s ease;
    opacity: 0.8;
}

.beian-link:hover {
    color: var(--titleColor);
    opacity: 1;
}

.beian-icon {
    width: 14px;
    height: 14px;
    opacity: 0.8;
}

.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
    padding: 16px;
}

.modal-card {
    width: min(380px, 92vw);
    border-radius: 10px;
    background: var(--surfaceCardBg);
    color: var(--bTextColor);
    border: 1px solid var(--menuBorderColor);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.28);
    overflow: hidden;
}

.modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    border-bottom: 1px solid var(--menuBorderColor);
}

.modal-title {
    font-size: 16px;
    font-weight: 600;
}

.modal-close {
    border: none;
    background: transparent;
    color: var(--bTextColor);
    font-size: 20px;
    cursor: pointer;
    line-height: 1;
}

.modal-body {
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.modal-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
}

.modal-input {
    width: 100%;
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid var(--menuBorderColor);
    background: var(--bPageBgColor);
    color: var(--bTextColor);
    font-size: 14px;
    outline: none;
}

.modal-input:focus {
    border-color: var(--titleColor);
}

.modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 6px;
}

.modal-btn {
    padding: 7px 14px;
    border-radius: 6px;
    border: 1px solid var(--menuBorderColor);
    background: transparent;
    color: var(--bTextColor);
    font-size: 13.5px;
    cursor: pointer;
}

.modal-btn-primary {
    background: var(--titleColor);
    border-color: var(--titleColor);
    color: #ffffff;
}

@media (max-width: 768px) {
    .footer-main {
        padding: 25px 0 16px;
        gap: 15px;
    }

    .brand-section {
        gap: 12px;
    }

    .all-links {
        gap: 8px;
    }

    .brand-name {
        font-size: 20px;
    }

    .bottom-content {
        flex-direction: column;
        text-align: center;
        gap: 12px;
    }

    .beian-info {
        flex-direction: column;
        gap: 8px;
        order: 1;
    }

    .copyright-info {
        order: 2;
    }
}

@media (max-width: 480px) {
    .footer-container {
        padding: 0 15px 16px;
    }

    .footer-main {
        padding: 20px 0 14px;
        gap: 12px;
    }

    .brand-name {
        font-size: 18px;
    }

    .all-links {
        gap: 6px;
    }

    .footer-link {
        font-size: 12px;
    }

    .bottom-content {
        gap: 10px;
    }
}
</style>
