window._mfrAlpineRegistered = window._mfrAlpineRegistered || {};

if (!window._mfrAlpineRegistered["MFRFeaturedProductTop"]) {
  document.addEventListener("alpine:init", () => {
    Alpine.data("MFRFeaturedProductTop", () => ({
      // Global Variables here
      // Price values share names with MFRProductTop so the reused
      // _product-top__price block works inside this component.
      selectors: {
        selectedVariant: "[data-selected-variable]",
        packOption: "[data-pack-option]",
        defaultPackOption: "[data-pack-option][data-default]",
        availablePackOption: "[data-pack-option]:not(:disabled)",
      },
      selectedPack: null,
      selectedLabel: "",
      variantId: null,
      quantity: 1,
      price: 0,
      compareAtPrice: 0,
      available: true,
      niceTitle: "",
      currentPriceValue: 0,
      currentCompareAtPrice: null,
      currentSavingsValue: null,
      stickyBarVisible: false,

      init() {
        const packOption =
          this.$el.querySelector(this.selectors.defaultPackOption) ||
          this.$el.querySelector(this.selectors.availablePackOption) ||
          this.$el.querySelector(this.selectors.packOption);

        if (packOption) {
          packOption.checked = true;
          this.selectPack(this.parsePack(packOption));
          return;
        }

        this.selectFallbackVariant();
      },

      // Global Functions here
      parsePack(element) {
        try {
          return JSON.parse(element.dataset.pack);
        } catch (error) {
          console.error("MFRFeaturedProductTop: invalid pack data", error);
          return null;
        }
      },

      // `price` and `compareAtPrice` are pack totals (already multiplied by
      // quantity and discounted in Liquid), in cents.
      selectPack(pack) {
        if (!pack) return;

        this.selectedPack = pack.key ?? null;
        this.selectedLabel = pack.label || "";
        this.variantId = pack.variantId;
        this.quantity = Number(pack.quantity) || 1;
        this.price = Number(pack.price) || 0;
        this.compareAtPrice = Number(pack.compareAtPrice) || 0;
        this.available = Boolean(pack.available);
        this.niceTitle = pack.niceTitle || "";
        this.setCurrentPrice();
      },

      selectFallbackVariant() {
        const script = this.$el.querySelector(this.selectors.selectedVariant);
        if (!script) return;

        try {
          const variant = JSON.parse(script.textContent);
          if (!variant) return;

          this.selectPack({
            key: null,
            label: "",
            variantId: variant.id,
            quantity: 1,
            price: variant.price,
            compareAtPrice: variant.compare_at_price || 0,
            available: variant.available,
            niceTitle: script.dataset.niceTitle || "",
          });
        } catch (error) {
          console.error("MFRFeaturedProductTop: invalid variant JSON", error);
        }
      },

      setCurrentPrice() {
        // Drop ".00" to match Liquid's money_without_trailing_zeros on the
        // pack cards (e.g. "$54.00" -> "$54", "$4.95" stays).
        const formatMoney = (value) => {
          const formatted = Alpine.store("cart")?.formatMoney(value);
          return typeof formatted === "string"
            ? formatted.replace(/[.,]00(?!\d)/, "")
            : formatted;
        };
        const price = this.price;
        const compareBase = this.compareAtPrice > price ? this.compareAtPrice : 0;
        const savings = compareBase - price;

        this.currentPriceValue = formatMoney(price);
        this.currentCompareAtPrice = compareBase ? formatMoney(compareBase) : null;
        this.currentSavingsValue = savings > 0 ? formatMoney(savings) : null;
      },

      // Mobile sticky bar: show once the main Add To Cart has scrolled
      // above the viewport, hide while it is visible or still below.
      updateStickyBar(element) {
        this.stickyBarVisible = element.getBoundingClientRect().bottom < 0;
      },
    }));
  });

  window._mfrAlpineRegistered["MFRFeaturedProductTop"] = true;
}
