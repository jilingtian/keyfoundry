<script setup lang="ts">
import { ref } from "vue";
import { openUrl } from "@tauri-apps/plugin-opener";
import { APP_LINKS } from "@/lib/links";

const emit = defineEmits<{ (e: "back"): void }>();

const copied = ref(false);
/** Set when the optional donation QR image fails to load. */
const qrMissing = ref(false);

const FEEDBACK_EMAIL = APP_LINKS.email;

interface Platform {
  key: "afdian" | "buyMeACoffee";
  label: string;
  url: string;
}

// Only offer platforms that actually have a URL configured.
const ALL_PLATFORMS: Platform[] = [
  { key: "afdian", label: "爱发电", url: APP_LINKS.afdian },
  { key: "buyMeACoffee", label: "Buy Me a Coffee", url: APP_LINKS.buyMeACoffee },
];
const PLATFORMS = ALL_PLATFORMS.filter((p) => Boolean(p.url));

// The donation QR image is optional. Drop a file at public/donate-qr.png and
// it shows up here automatically; otherwise the section falls back to text.
const QR_IMAGE = "/donate-qr.png";

async function copyEmail(): Promise<void> {
  try {
    await navigator.clipboard.writeText(FEEDBACK_EMAIL);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    // Clipboard unavailable (e.g. insecure context); the address is shown
    // on screen either way.
  }
}

function open(url: string): void {
  void openUrl(url).catch(() => {});
}
</script>

<template>
  <section class="donate">
    <header class="topbar">
      <button class="ghost" @click="emit('back')">{{ $t("donate.back") }}</button>
      <h2 class="title">{{ $t("donate.title") }}</h2>
    </header>

    <div class="card">
      <h3 class="card-title">{{ $t("donate.heading") }}</h3>
      <p class="body">{{ $t("donate.body") }}</p>
      <p class="body dim">{{ $t("donate.privacy") }}</p>
    </div>

    <div class="card">
      <h3 class="card-title">{{ $t("donate.qrTitle") }}</h3>
      <div class="qr">
        <img
          v-if="!qrMissing"
          :src="QR_IMAGE"
          alt=""
          @error="qrMissing = true"
        />
        <p v-else class="body dim">{{ $t("donate.qrPlaceholder") }}</p>
      </div>
    </div>

    <div v-if="PLATFORMS.length" class="card">
      <h3 class="card-title">{{ $t("donate.platforms") }}</h3>
      <button
        v-for="p in PLATFORMS"
        :key="p.key"
        class="action"
        @click="open(p.url)"
      >
        <span class="label">{{ p.label }}</span>
        <span class="desc">{{ p.url }}</span>
      </button>
    </div>

    <div class="card">
      <h3 class="card-title">{{ $t("donate.emailTitle") }}</h3>
      <p class="body dim">{{ $t("donate.emailDesc") }}</p>
      <button class="action" @click="copyEmail">
        <span class="label">{{ copied ? $t("donate.copied") : FEEDBACK_EMAIL }}</span>
        <span class="desc">{{ $t("donate.copy") }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.donate {
  max-width: 640px;
  margin: 0 auto;
  min-height: 100vh;
  padding: 24px 28px 48px;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.card {
  padding: 20px 22px;
  margin-bottom: 20px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: var(--radius);
}

.card-title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
}

.body {
  margin: 0 0 8px;
  font-size: 14px;
  line-height: 1.75;
}

.body.dim {
  color: var(--ink-dim);
}

.body:last-child {
  margin-bottom: 0;
}

.qr {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

.qr img {
  width: 200px;
  height: 200px;
  border-radius: 10px;
  background: #fff;
}

.action {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
  padding: 12px 0;
  background: transparent;
  color: var(--ink);
  text-align: left;
  border-bottom: 1px solid var(--hairline);
}

.action:last-child {
  border-bottom: none;
}

.action:hover .label {
  color: var(--accent);
}

.label {
  font-size: 14px;
  color: var(--ink);
}

.desc {
  font-size: 12px;
  color: var(--ink-faint);
  margin-top: 2px;
  word-break: break-all;
}

.ghost {
  padding: 8px 16px;
  border-radius: 10px;
  background: transparent;
  border: 1px solid var(--hairline);
  color: var(--ink-dim);
}

.ghost:hover {
  border-color: var(--ink-dim);
  color: var(--ink);
}
</style>
