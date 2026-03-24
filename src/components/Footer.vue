<script lang="ts" setup>
const links = {
  Nerfies: "https://github.com/nerfies/nerfies.github.io",
  Vue: "https://cn.vuejs.org/",
  Vite: "https://cn.vitejs.dev/",
  ElementPlus: "https://element-plus.org/zh-CN/",
}
</script>

<template>
  <div class="bg">
    <el-row justify="center">
      <p class="footer">
        This project page is inspired by
        <a :href="links.Nerfies">Nerfies</a>.<br />

        powered by
        <a :href="links.Vue">Vue</a>,
        <a :href="links.Vite">Vite</a>, and
        <a :href="links.ElementPlus">Element Plus</a>.<br />

        Code: Coming soon.
      </p>
    </el-row>
  </div>
</template>

<style scoped>

/* 页脚背景 */
.bg {
  background-color: rgb(235, 235, 235);
}

/* 页脚文字 */
.footer {
  text-align: center;
  margin: 20px;
  z-index: 1;
}

</style>