<script setup>
import { RouterView } from 'vue-router'
import Menu from './components/Menu.vue'
import Footer from './components/Footer.vue'
</script>

<template>
  <div class="common-layout">
    <header class="header">
      <Menu />
    </header>
    <main class="main">
      <RouterView class="view" />
    </main>
    <div class="footer-shell">
      <Footer />
    </div>
  </div>
</template>

<style scoped>
.common-layout {
  display: flex;
  position: relative;
  flex-direction: column;
  min-height: 100vh;
  width: 100%;
  overflow-x: clip;
}

.header {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 60px;
  z-index: 1000;
}

.main {
  padding: 30px 20px 20px;
  margin-top: 80px;
  margin-bottom: 30px;
  justify-content: center;
  display: flex;
  width: 100%;
  min-width: 0;
}

.view {
  width: 80%;
  max-width: 1120px;
  min-width: 0;
}

.footer-shell {
  margin-top: auto;
  width: 100%;
}

@media (max-width: 768px) {
  .header {
    height: 54px;
  }

  .main {
    margin-top: 54px;
    margin-bottom: 16px;
    padding: 14px 12px 20px;
  }

  .view {
    width: 100%;
    max-width: 100%;
  }
}
</style>
