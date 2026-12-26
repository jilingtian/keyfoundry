<script setup lang="ts">
defineEmits<{ (e: "navigate", view: string): void }>();
</script>

<template>
  <section class="home">
    <header class="hero">
      <h1 class="title">{{ $t("app.title") }}</h1>
      <p class="tagline">{{ $t("app.tagline") }}</p>
    </header>

    <nav class="modes">
      <button class="mode-card" @click="$emit('navigate', 'practice')">
        <span class="mode-title">{{ $t("home.practice") }}</span>
        <span class="mode-desc">{{ $t("home.practiceDesc") }}</span>
      </button>
      <button class="mode-card" @click="$emit('navigate', 'endless')">
        <span class="mode-title">{{ $t("home.endless") }}</span>
        <span class="mode-desc">{{ $t("home.endlessDesc") }}</span>
      </button>
      <button class="mode-card" @click="$emit('navigate', 'chinese')">
        <span class="mode-title">{{ $t("home.chinese") }}</span>
        <span class="mode-desc">{{ $t("home.chineseDesc") }}</span>
      </button>
      <button class="mode-card" @click="$emit('navigate', 'progress')">
        <span class="mode-title">{{ $t("home.progress") }}</span>
        <span class="mode-desc">{{ $t("home.progressDesc") }}</span>
      </button>
      <button class="mode-card" @click="$emit('navigate', 'settings')">
        <span class="mode-title">{{ $t("home.settings") }}</span>
        <span class="mode-desc">{{ $t("home.settingsDesc") }}</span>
      </button>
    </nav>
  </section>
</template>

<style scoped>
.home {
  max-width: 720px;
  margin: 0 auto;
  padding: 72px 24px 48px;
}

.hero {
  margin-bottom: 40px;
}

.title {
  margin: 0 0 8px;
  font-size: 40px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.tagline {
  margin: 0;
  color: var(--ink-dim);
  font-size: 16px;
}

.modes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.mode-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 20px 22px;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: var(--radius);
  color: var(--ink);
  transition: border-color 0.15s ease, transform 0.15s ease;
}

.mode-card:hover {
  border-color: var(--accent);
  transform: translateY(-1px);
}

.mode-title {
  font-size: 18px;
  font-weight: 600;
}

.mode-desc {
  font-size: 13px;
  color: var(--ink-dim);
}

.mode-card:first-child {
  grid-column: 1 / -1;
  border-color: rgba(246, 196, 69, 0.4);
}
</style>
