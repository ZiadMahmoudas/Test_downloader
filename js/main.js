/**
 * VideoVault — Core JavaScript
 * Handles: API calls, URL processing, UI state, toast, accordion, nav
 */

"use strict";

/* ═══════════════════════════════════════════════
   CONFIG
═══════════════════════════════════════════════ */
const CONFIG = {
  // apiBase: "https://localhost:7270/api", // Update for production
  apiBase: "https://downloader10.runasp.net/api", // Update for production
  rateLimit: 5, // requests per minute per session
  rateLimitWindow: 60, // seconds
};

/* ═══════════════════════════════════════════════
   UTILITY HELPERS
═══════════════════════════════════════════════ */
const $ = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);

function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function formatDuration(seconds) {
  if (!seconds) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0)
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function sanitizeUrl(url) {
  try {
    const u = new URL(url.trim());
    if (!["http:", "https:"].includes(u.protocol)) return null;
    return u.href;
  } catch {
    return null;
  }
}

function detectPlatform(url) {
  if (!url) return null;
  const platforms = [
    {
      id: "youtube",
      label: "YouTube",
      icon: "▶",
      color: "#FF0000",
      pattern: /youtube\.com|youtu\.be/,
    },
    {
      id: "facebook",
      label: "Facebook",
      icon: "f",
      color: "#1877F2",
      pattern: /facebook\.com|fb\.watch/,
    },
    {
      id: "tiktok",
      label: "TikTok",
      icon: "♪",
      color: "#010101",
      pattern: /tiktok\.com/,
    },
    {
      id: "twitter",
      label: "X (Twitter)",
      icon: "𝕏",
      color: "#000000",
      pattern: /twitter\.com|x\.com/,
    },
    {
      id: "instagram",
      label: "Instagram",
      icon: "◎",
      color: "#E1306C",
      pattern: /instagram\.com/,
    },
    {
      id: "vimeo",
      label: "Vimeo",
      icon: "V",
      color: "#1AB7EA",
      pattern: /vimeo\.com/,
    },
  ];
  return platforms.find((p) => p.pattern.test(url)) || null;
}

/* ═══════════════════════════════════════════════
   RATE LIMITING (client-side, advisory only)
═══════════════════════════════════════════════ */
const rateStore = {
  count: 0,
  reset: Date.now() + CONFIG.rateLimitWindow * 1000,
};

function checkRateLimit() {
  const now = Date.now();
  if (now > rateStore.reset) {
    rateStore.count = 0;
    rateStore.reset = now + CONFIG.rateLimitWindow * 1000;
  }
  rateStore.count++;
  return rateStore.count <= CONFIG.rateLimit;
}

/* ═══════════════════════════════════════════════
   API CLIENT
═══════════════════════════════════════════════ */
const API = {
  async post(endpoint, body) {
    const res = await fetch(`${CONFIG.apiBase}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok)
      throw new APIError(
        data.message || "Request failed",
        res.status,
        data.errors,
      );
    return data;
  },
  async get(endpoint) {
    const res = await fetch(`${CONFIG.apiBase}${endpoint}`);
    const data = await res.json();
    if (!res.ok)
      throw new APIError(data.message || "Request failed", res.status);
    return data;
  },
};

class APIError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/* ═══════════════════════════════════════════════
   TOAST NOTIFICATIONS
═══════════════════════════════════════════════ */
const Toast = {
  _container: null,
  _init() {
    if (!this._container) {
      this._container = document.createElement("div");
      this._container.id = "toast-container";
      document.body.appendChild(this._container);
    }
  },
  show(message, type = "success", duration = 3500) {
    this._init();
    const icons = {
      success: `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clip-rule="evenodd"/></svg>`,
      error: `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd"/></svg>`,
      info: `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clip-rule="evenodd"/></svg>`,
    };
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span><span>${escapeHtml(message)}</span>`;
    this._container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add("removing");
      toast.addEventListener("animationend", () => toast.remove(), {
        once: true,
      });
    }, duration);
  },
};

/* ═══════════════════════════════════════════════
   URL FORM — MAIN FEATURE
═══════════════════════════════════════════════ */
const UrlForm = {
  form: null,
  input: null,
  submitBtn: null,
  clearBtn: null,
  consentCb: null,
  resultSec: null,
  errorSec: null,
  currentData: null,

  init() {
    this.form = $("url-form");
    this.input = $("url-input");
    this.submitBtn = $("url-submit");
    this.clearBtn = $("url-clear");
    this.consentCb = $("consent-checkbox");
    this.resultSec = $("result-section");
    this.errorSec = $("error-section");
    if (!this.form) return;

    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.handleSubmit();
    });
    this.clearBtn?.addEventListener("click", () => this.clearInput());
    this.input?.addEventListener("input", () => this.onInputChange());
    this.input?.addEventListener("paste", (e) => {
      setTimeout(() => this.onPaste(), 10);
    });
    $("retry-btn")?.addEventListener("click", () => this.handleSubmit());
    $("new-url-btn")?.addEventListener("click", () => {
      this.clearInput();
      this.hideResult();
      this.input.focus();
    });
    $("copy-link-btn")?.addEventListener("click", () => this.copyLink());
  },

  onInputChange() {
    const val = this.input.value.trim();
    if (this.clearBtn) this.clearBtn.classList.toggle("hidden", !val);
    // detect platform badge
    this.showPlatformHint(val);
  },

  onPaste() {
    const val = this.input.value.trim();
    if (val && sanitizeUrl(val)) {
      this.showPlatformHint(val);
    }
  },

  showPlatformHint(url) {
    const hint = $("platform-hint");
    if (!hint) return;
    const platform = detectPlatform(url);
    if (platform && url) {
      hint.innerHTML = `<span class="badge badge-platform">${escapeHtml(platform.icon)} ${escapeHtml(platform.label)} detected</span>`;
      hint.classList.remove("hidden");
    } else {
      hint.classList.add("hidden");
    }
  },

  clearInput() {
    if (this.input) {
      this.input.value = "";
      this.input.focus();
    }
    if (this.clearBtn) this.clearBtn.classList.add("hidden");
    const hint = $("platform-hint");
    if (hint) hint.classList.add("hidden");
  },

  hideResult() {
    if (this.resultSec) this.resultSec.classList.add("hidden");
    if (this.errorSec) this.errorSec.classList.add("hidden");
  },

  async handleSubmit() {
    const rawUrl = this.input?.value?.trim() || "";

    // Validate URL format
    const cleanUrl = sanitizeUrl(rawUrl);
    if (!cleanUrl) {
      this.showError(
        "invalidUrl",
        "Please enter a valid video URL (must start with http:// or https://).",
      );
      return;
    }

    // Check consent
    if (this.consentCb && !this.consentCb.checked) {
      Toast.show(
        "Please confirm you own or have rights to this content.",
        "error",
      );
      this.consentCb.closest(".checkbox-wrap").style.animation = "none";
      setTimeout(() => {
        this.consentCb.closest(".checkbox-wrap").style.animation =
          "shake .4s ease";
      }, 10);
      return;
    }

    // Rate limit check (advisory)
    if (!checkRateLimit()) {
      this.showError(
        "rateLimit",
        "Too many requests. Please wait a moment before trying again.",
      );
      return;
    }

    this.setLoading(true);
    this.hideResult();

    try {
      const response = await API.post("/video/info", {
        url: cleanUrl,
        consentGiven: this.consentCb?.checked === true,
      });
      this.currentData = response.data;
      this.renderResult(response.data);
      this.scrollToResult();
    } catch (err) {
      if (err instanceof APIError) {
        const codes = {
          400: "The URL could not be processed. Please check it and try again.",
          403: "Access to this content is restricted or not permitted.",
          404: "Video not found. The URL may be private or unavailable.",
          422:
            err.message ||
            "This content type or platform is not currently supported.",
          429: "Rate limit reached. Please try again in a moment.",
          503: "Service temporarily unavailable. Please try again shortly.",
        };
        this.showError(
          "api",
          codes[err.status] ||
            err.message ||
            "An error occurred. Please try again.",
        );
      } else {
        this.showError(
          "network",
          "Network error. Please check your connection and try again.",
        );
      }
    } finally {
      this.setLoading(false);
    }
  },

  setLoading(isLoading) {
    if (!this.submitBtn) return;
    this.submitBtn.classList.toggle("loading", isLoading);
    this.submitBtn.disabled = isLoading;
    if (this.input) this.input.disabled = isLoading;
    if (isLoading) {
      this.showSkeleton();
      this.resultSec?.classList.remove("hidden");
      this.errorSec?.classList.add("hidden");
    }
  },

  showSkeleton() {
    const resultSec = this.resultSec;
    if (!resultSec) return;
    resultSec.classList.remove("hidden");
    resultSec.innerHTML = `
      <div class="container">
        <div class="result-skeleton card card-elevated">
          <div class="skeleton skeleton-img" style="border-radius:var(--radius-lg) 0 0 var(--radius-lg); height:200px;"></div>
          <div class="result-skeleton-body">
            <div class="skeleton skeleton-text" style="width:40%; margin-bottom:12px;"></div>
            <div class="skeleton skeleton-title" style="width:85%;"></div>
            <div class="skeleton skeleton-title" style="width:65%; margin-bottom:20px;"></div>
            <div class="skeleton skeleton-text" style="width:30%; margin-bottom:8px;"></div>
            <div class="skeleton skeleton-text" style="width:50%; height:48px; border-radius:8px; margin-bottom:8px;"></div>
            <div class="skeleton skeleton-text" style="width:50%; height:48px; border-radius:8px;"></div>
          </div>
        </div>
      </div>
    `;
  },

  renderResult(data) {
    if (!this.resultSec) return;
    const platform = detectPlatform(data.originalUrl || "");
    const duration = formatDuration(data.durationSeconds);

    const formatsHtml =
      (data.formats || [])
        .map(
          (f) => `
      <div class="format-item">
        <div class="format-info">
          <div class="format-badge">${escapeHtml(f.extension?.toUpperCase() || "FILE")}</div>
          <div>
            <div class="format-name">${escapeHtml(f.qualityLabel || f.label || "Standard Quality")}</div>
            <div class="format-size">${escapeHtml(f.mimeType || "")} ${f.fileSize ? "· " + formatBytes(f.fileSize) : ""}</div>
          </div>
        </div>
<button class="btn btn-primary btn-sm format-btn"
  onclick="UrlForm.requestDownload(
    '${escapeHtml(f.url || "")}',
    '${escapeHtml(f.qualityLabel || "")}',
    '${escapeHtml(data.originalUrl || "")}',
    '${escapeHtml(data.platform || "")}'
  )">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor"><path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z"/><path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z"/></svg>
          Download
        </button>
      </div>
    `,
        )
        .join("") ||
      '<p class="t-small t-muted" style="padding:12px 0;">No downloadable formats available for this content.</p>';

    const platformBadge = platform
      ? `<span class="badge badge-platform">${escapeHtml(platform.icon)} ${escapeHtml(platform.label)}</span>`
      : `<span class="badge badge-platform">Unknown Platform</span>`;

    this.resultSec.innerHTML = `
      <div class="container">
        <div class="result-panel">
          <div class="result-card">
            <div class="result-thumbnail">
              ${
                data.thumbnailUrl
                  ? `<img src="${escapeHtml(data.thumbnailUrl)}" alt="Video thumbnail" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
                   <div class="result-thumbnail-placeholder" style="display:none;">${thumbnailPlaceholderSvg()}</div>`
                  : `<div class="result-thumbnail-placeholder">${thumbnailPlaceholderSvg()}</div>`
              }
              ${duration ? `<span class="result-duration">${escapeHtml(duration)}</span>` : ""}
            </div>
            <div class="result-body">
              <div class="result-platform-row">
                ${platformBadge}
                ${data.isPrivate ? '<span class="badge badge-warning">Private</span>' : ""}
              </div>
              <h2 class="result-title">${escapeHtml(data.title || "Untitled Video")}</h2>
              <div class="result-meta">
                ${data.author ? `<span class="result-meta-item">${userIconSvg()} ${escapeHtml(data.author)}</span>` : ""}
                ${data.viewCount ? `<span class="result-meta-item">${eyeIconSvg()} ${Number(data.viewCount).toLocaleString()} views</span>` : ""}
                ${data.uploadDate ? `<span class="result-meta-item">${calIconSvg()} ${escapeHtml(data.uploadDate)}</span>` : ""}
              </div>
              <h3 class="t-label" style="margin-bottom:10px; color:var(--color-text-3);">Available Formats</h3>
              <div class="format-grid">${formatsHtml}</div>
              <div class="result-actions">
                <button id="copy-link-btn" class="btn btn-secondary btn-sm">${copyIconSvg()} Copy URL</button>
                <button id="new-url-btn" class="btn btn-ghost btn-sm">Process another</button>
              </div>
            </div>
          </div>
          <div class="alert alert-info" style="margin-top:12px;">
            ${infoIconSvg()}
            <span>Download speed and quality depend on the source platform. VideoVault does not host any content — we only facilitate access to publicly available media you are authorized to use.</span>
          </div>
        </div>
      </div>
    `;
    this.resultSec.classList.remove("hidden");
    this.resultSec.style.display = "block";
    this.resultSec.style.minHeight = "300px";
    // Re-bind actions
    $("copy-link-btn")?.addEventListener("click", () => this.copyLink());
    $("new-url-btn")?.addEventListener("click", () => {
      this.clearInput();
      this.hideResult();
      this.input?.focus();
    });
  },

  showError(type, message) {
    if (!this.errorSec) return;
    const icons = {
      invalidUrl: "🔗",
      rateLimit: "⏱",
      api: "⚠️",
      network: "📡",
      default: "❌",
    };
    const icon = icons[type] || icons.default;
    this.errorSec.innerHTML = `
      <div class="container">
        <div class="card card-elevated" style="max-width:540px;margin:0 auto;text-align:center;padding:40px 32px;">
          <div style="font-size:2.5rem;margin-bottom:16px;">${icon}</div>
          <h3 style="margin-bottom:8px;font-size:1.1rem;">Unable to Process</h3>
          <p class="t-small t-muted" style="margin-bottom:24px;">${escapeHtml(message)}</p>
          <div style="display:flex;gap:8px;justify-content:center;">
            <button id="retry-btn" class="btn btn-primary btn-sm">Try Again</button>
            <button onclick="UrlForm.clearInput();UrlForm.hideResult();" class="btn btn-secondary btn-sm">Clear</button>
          </div>
        </div>
      </div>
    `;
    this.errorSec.classList.remove("hidden");
    if (this.resultSec) this.resultSec.classList.add("hidden");
    $("retry-btn")?.addEventListener("click", () => this.handleSubmit());
  },

  scrollToResult() {
    const el = this.resultSec || this.errorSec;
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  },

  copyLink() {
    const url = this.input?.value?.trim();
    if (!url) return;
    navigator.clipboard
      .writeText(url)
      .then(() => Toast.show("URL copied to clipboard!", "success"));
  },

  async requestDownload(formatUrl, label, sourcePageUrl, platform) {
    if (!formatUrl) {
      Toast.show("Download link unavailable for this format.", "error");
      return;
    }
    try {
      Toast.show(`Preparing "${label || "download"}"…`, "info");

      const params = new URLSearchParams({ url: formatUrl });
      if (sourcePageUrl) params.set("sourcePageUrl", sourcePageUrl);
      if (platform) params.set("platform", platform);

      const res = await fetch(`${CONFIG.apiBase}/video/download?${params}`);

      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || "Download failed.");
      }

      const blob = await res.blob();
      let fileName = "video.mp4";
      const disposition = res.headers.get("Content-Disposition");
      if (disposition) {
        const match = disposition.match(/filename="?([^"]+)"?/i);
        if (match?.[1]) fileName = match[1];
      }

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);

      Toast.show("Download started!", "success");
    } catch (err) {
      Toast.show(err.message || "Failed to download the file.", "error");
      console.error(err);
    }
  },
};

/* ── Inline SVG helpers ── */
function thumbnailPlaceholderSvg() {
  return `<svg viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="8" fill="var(--color-border)"/><path d="M20 16l12 8-12 8V16z" fill="var(--color-text-3)"/></svg>`;
}
function userIconSvg() {
  return `<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 8a3 3 0 100-6 3 3 0 000 6zm-5 6a5 5 0 1110 0H3z"/></svg>`;
}
function eyeIconSvg() {
  return `<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 3C4.5 3 1.5 5.7 1.5 8S4.5 13 8 13s6.5-2.7 6.5-5S11.5 3 8 3zm0 8a3 3 0 110-6 3 3 0 010 6z"/></svg>`;
}
function calIconSvg() {
  return `<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4.5 1a.5.5 0 00-1 0v1H2a1 1 0 00-1 1v10a1 1 0 001 1h12a1 1 0 001-1V3a1 1 0 00-1-1h-1.5V1a.5.5 0 00-1 0v1h-7V1zm-3 5h13v7H1.5V6z"/></svg>`;
}
function copyIconSvg() {
  return `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2a2 2 0 00-2 2v8a2 2 0 002 2h5a2 2 0 002-2V9.5a.5.5 0 00-.5-.5H10V4a2 2 0 00-2-2H4zm6 5.5V9h-1V4a.5.5 0 00-.5-.5H4a.5.5 0 00-.5.5v8a.5.5 0 00.5.5h5a.5.5 0 00.5-.5V7.5H10zm2-2.5a2 2 0 012 2v5a2 2 0 01-2 2H7a2 2 0 01-2-2v-.5h1v.5a1 1 0 001 1h5a1 1 0 001-1V7a1 1 0 00-1-1H9V5h3z"/></svg>`;
}
function infoIconSvg() {
  return `<svg class="alert-icon" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clip-rule="evenodd"/></svg>`;
}

/* ═══════════════════════════════════════════════
   FAQ ACCORDION
═══════════════════════════════════════════════ */
const FAQ = {
  init() {
    $$(".faq-trigger").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = btn.closest(".faq-item");
        const isOpen = item.classList.contains("open");
        // Close all
        $$(".faq-item.open").forEach((el) => el.classList.remove("open"));
        if (!isOpen) item.classList.add("open");
      });
    });
  },
};

/* ═══════════════════════════════════════════════
   MOBILE NAV
═══════════════════════════════════════════════ */
const Nav = {
  init() {
    const hamburger = document.querySelector(".nav-hamburger");
    const links = document.querySelector(".nav-links");
    if (!hamburger || !links) return;
    hamburger.addEventListener("click", () => links.classList.toggle("open"));
    document.addEventListener("click", (e) => {
      if (!hamburger.contains(e.target) && !links.contains(e.target)) {
        links.classList.remove("open");
      }
    });
    // Active link
    const path = window.location.pathname.split("/").pop() || "index.html";
    $$(".nav-links a").forEach((a) => {
      if (a.getAttribute("href") === path) a.classList.add("active");
    });
  },
};

/* ═══════════════════════════════════════════════
   CONTACT FORM
═══════════════════════════════════════════════ */
const ContactForm = {
  init() {
    const form = $("contact-form");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type="submit"]');
      const fd = new FormData(form);
      const payload = {
        name: fd.get("name"),
        email: fd.get("email"),
        subject: fd.get("subject"),
        message: fd.get("message"),
      };
      btn.disabled = true;
      btn.textContent = "Sending…";
      try {
        await API.post("/contact", payload);
        Toast.show(
          "Message sent successfully! We'll get back to you soon.",
          "success",
        );
        form.reset();
      } catch {
        Toast.show("Failed to send message. Please try again.", "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Send Message";
      }
    });
  },
};

/* ═══════════════════════════════════════════════
   SCROLL ANIMATIONS
═══════════════════════════════════════════════ */
const ScrollAnim = {
  init() {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("anim-visible");
            observer.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    $$("[data-anim]").forEach((el) => {
      el.classList.add("anim-ready");
      observer.observe(el);
    });
  },
};

/* ═══════════════════════════════════════════════
   ADMIN — JWT AUTH & DASHBOARD
═══════════════════════════════════════════════ */
const Admin = {
  token: localStorage.getItem("vv_admin_token"),

  init() {
    const loginForm = $("admin-login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(loginForm);
        try {
          const res = await API.post("/admin/auth/login", {
            username: fd.get("username"),
            password: fd.get("password"),
          });
          localStorage.setItem("vv_admin_token", res.data.token);
          window.location.href = "dashboard.html";
        } catch (err) {
          $("login-error").textContent = err.message || "Invalid credentials";
          $("login-error").classList.remove("hidden");
        }
      });
    }
    this.initDashboard();
    this.initNav();
  },

  async initDashboard() {
    if (!$("stats-grid")) return;
    if (!this.token) {
      window.location.href = "login.html";
      return;
    }
    try {
      const res = await this.authGet("/admin/stats");
      this.renderStats(res.data);
    } catch {
      /* handled */
    }
  },

  async authGet(path) {
    const res = await fetch(`${CONFIG.apiBase}${path}`, {
      headers: { Authorization: `Bearer ${this.token}` },
    });
    if (res.status === 401) {
      this.logout();
      throw new Error("Unauthorized");
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    return data;
  },

  async authPost(path, body) {
    const res = await fetch(`${CONFIG.apiBase}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.token}`,
      },
      body: JSON.stringify(body),
    });
    if (res.status === 401) {
      this.logout();
      throw new Error("Unauthorized");
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    return data;
  },

  renderStats(stats) {
    const grid = $("stats-grid");
    if (!grid || !stats) return;
    const items = [
      {
        label: "Total Requests",
        value: (stats.totalRequests || 0).toLocaleString(),
        change: stats.requestsChange,
      },
      {
        label: "Today's Requests",
        value: (stats.todayRequests || 0).toLocaleString(),
        change: null,
      },
      {
        label: "Active Platforms",
        value: stats.activePlatforms || 0,
        change: null,
      },
      {
        label: "Pending Messages",
        value: stats.pendingMessages || 0,
        change: null,
      },
    ];
    grid.innerHTML = items
      .map(
        (i) => `
      <div class="stat-card">
        <div class="stat-label">${escapeHtml(i.label)}</div>
        <div class="stat-value">${escapeHtml(String(i.value))}</div>
        ${i.change != null ? `<div class="stat-change ${i.change >= 0 ? "up" : "down"}">${i.change >= 0 ? "+" : ""}${i.change}% vs yesterday</div>` : ""}
      </div>
    `,
      )
      .join("");
  },

  initNav() {
    $$(".admin-nav-item[data-page]").forEach((item) => {
      item.addEventListener("click", () => {
        $$(".admin-nav-item").forEach((n) => n.classList.remove("active"));
        item.classList.add("active");
      });
    });
    $("admin-logout")?.addEventListener("click", () => this.logout());
  },

  logout() {
    localStorage.removeItem("vv_admin_token");
    window.location.href = "login.html";
  },
};

/* ═══════════════════════════════════════════════
   CSS SCROLL ANIMATION RULES (injected)
═══════════════════════════════════════════════ */
const animStyle = document.createElement("style");
animStyle.textContent = `
  .anim-ready { opacity:0; transform:translateY(24px); transition:opacity .55s cubic-bezier(.4,0,.2,1), transform .55s cubic-bezier(.4,0,.2,1); }
  .anim-visible { opacity:1; transform:none; }
  @keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 75%{transform:translateX(6px)} }
`;
document.head.appendChild(animStyle);

/* ═══════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  Nav.init();
  UrlForm.init();
  FAQ.init();
  ContactForm.init();
  ScrollAnim.init();
  if (document.body.dataset.page === "admin") Admin.init();
});
