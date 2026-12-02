<script setup>
import { RouterLink, RouterView } from 'vue-router'
// import Home from './components/Home.vue'
import Menu from './components/Menu.vue'
import Footar from './components/Footer.vue'

</script>

<template>
  <div class="common-layout">
    <el-container>
      <el-header class="header">

        <Menu />

      </el-header>
      <el-main class="main">
        <RouterView class="view" />
        <!-- <Home /> -->
      </el-main>
      <el-footer class="footer">
        <Footar />
      </el-footer>
    </el-container>
  </div>
</template>

<style scoped>
.header {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  z-index: 1000;
  justify-content: space-between;
  align-items: center;
  padding-left: 0px;
  padding-right: 0px;
}

.menu {
  width: 100%;
}

.common-layout {
  display: flex;
  position: relative;
  flex-direction: column;
  min-height: 100vh;
  width: 100%;
  overflow-x: clip;
}


.main {
  padding-top: 30px;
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

.footer {
  margin-top: auto;
  bottom: 0;
  height: auto !important;
  padding: 0;
}

@media (max-width: 768px) {
  .header {
    height: 54px !important;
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
