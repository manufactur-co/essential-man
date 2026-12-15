window._mfrAlpineRegistered = window._mfrAlpineRegistered || {};

if (!window._mfrAlpineRegistered["MFRAnnouncementFade"]) {
  document.addEventListener("alpine:init", () => {
    Alpine.data("MFRAnnouncementFade", () => ({
      // Global Variables here
      active: 0,
      total: 0,
      interval: 4000,
      timer: null,
      selectors: {
        slide: "[data-fade-slide]",
      },

      init() {
        this.total = this.$el.querySelectorAll(this.selectors.slide).length;
        this.interval = (parseFloat(this.$el.dataset.interval) || 4) * 1000;

        this.start();
      },

      destroy() {
        this.stop();
      },

      // Global Functions here
      start() {
        this.stop();
        if (this.total < 2) return;

        this.timer = setInterval(() => this.next(), this.interval);
      },

      stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
      },

      next() {
        this.active = (this.active + 1) % this.total;
      },

      pause() {
        this.stop();
      },

      resume() {
        this.start();
      },

      selectBlock(blockId) {
        const slides = Array.from(this.$el.querySelectorAll(this.selectors.slide));
        const index = slides.findIndex((slide) => slide.dataset.blockId === blockId);
        if (index === -1) return;

        this.active = index;
        this.stop();
      },
    }));
  });

  window._mfrAlpineRegistered["MFRAnnouncementFade"] = true;
}
