window._mfrAlpineRegistered = window._mfrAlpineRegistered || {};

if (!window._mfrAlpineRegistered["MFRProductTop"]) {
  document.addEventListener("alpine:init", () => {
    Alpine.data("MFRProductTop", () => ({
      // Global Variables here
      selectors: {
        selectedVariant: "[data-selected-variable]",
      },
      currentQuantity: 1,
      price: 0,
      compareAtPrice: 0,
      currentPriceValue: 0,
      currentPriceValueRaw: 0,
      currentCompareAtPrice: null,
      currentSavingsValue: null,
      discount: 0,
      selectedPack: null,
      selectedLabel: "",
      packDiscountType: "",
      packDiscountValue: 0,
      formLoading: false,
      stickyBarVisible: false,
      init() {
        this.selectedVariantScript = this.$el.querySelector(
          this.selectors.selectedVariant
        );
        this.setVariables(this.selectedVariantScript);
        this.setCurrentPrice();
        [
          "currentQuantity",
          "price",
          "compareAtPrice",
          "discount",
          "packDiscountType",
          "packDiscountValue",
        ].forEach((v) => {
          this.$watch(v, () => {
            this.setCurrentPrice();
          });
        });
      },
      // Global Functions here
      increaseQuantity() {
        this.currentQuantity += 1;
      },
      decreaseQuantity() {
        this.currentQuantity -= 1;
      },
      setQuantity(quantity) {
        this.currentQuantity = quantity;
      },
      setCurrentPrice() {
        const price = this.price * this.currentQuantity;
        const discountedPrice = price * this.discount;
        const packDiscount = this.getPackDiscount(
          this.currentQuantity,
          this.packDiscountType,
          this.packDiscountValue
        );
        const finalPrice = Math.max(price - discountedPrice - packDiscount, 0);

        this.currentPriceValue = this.formatPrice(finalPrice);

        const compareAtTotal =
          this.compareAtPrice > this.price
            ? this.compareAtPrice * this.currentQuantity
            : 0;

        const compareBase =
          this.discount > 0
            ? price
            : packDiscount > 0
              ? Math.max(price, compareAtTotal)
              : compareAtTotal;

        this.currentCompareAtPrice =
          compareBase > finalPrice ? this.formatPrice(compareBase) : null;

        const savings = compareBase - finalPrice;
        this.currentSavingsValue =
          savings > 0 ? this.formatPrice(savings) : null;
      },
      // Drops ".00" so prices match Liquid's money_without_trailing_zeros
      // (e.g. "$54.00" -> "$54", "$4.95" stays).
      formatPrice(value) {
        const formatted = Alpine.store("cart")?.formatMoney(value);
        return typeof formatted === "string"
          ? formatted.replace(/[.,]00(?!\d)/, "")
          : formatted;
      },
      // Pack cards (_product-top__pack-option). The pack discount is
      // display-only: checkout charges it only when a matching Shopify
      // discount is active.
      getPackDiscount(quantity, type, value) {
        const amount = Number(value) || 0;
        if (amount <= 0) return 0;

        if (type === "percentage") {
          return Math.round((this.price * quantity * Math.min(amount, 100)) / 100);
        }

        if (type === "fixed") return Math.round(amount * 100);

        return 0;
      },
      getPackTotals(quantity, type, value) {
        const base = this.price * quantity;
        const packPrice = Math.max(
          base - this.getPackDiscount(quantity, type, value),
          0
        );
        const compareAtTotal =
          this.compareAtPrice > this.price ? this.compareAtPrice * quantity : 0;
        const compare = Math.max(base, compareAtTotal);

        return {
          price: packPrice,
          compare,
          savings: Math.max(compare - packPrice, 0),
        };
      },
      initPacks(container) {
        const option =
          container.querySelector("[data-pack-option][data-default]") ||
          container.querySelector("[data-pack-option]");

        if (option) this.selectPack(option);
      },
      selectPack(input) {
        input.checked = true;
        this.selectedPack = input.value;
        this.selectedLabel = input.dataset.label || "";
        this.packDiscountType = input.dataset.discountType || "";
        this.packDiscountValue = Number(input.dataset.discountValue) || 0;
        this.currentQuantity = Number(input.dataset.quantity) || 1;
      },
      setVariables(script) {
        const jsonData = () => {
          try {
            const jsonString = script.textContent;
            const jsonData = JSON.parse(jsonString);
            return jsonData;
          } catch (error) {
            console.error("Error parsing JSON from script tag:", error);
            return null;
          }
        };

        if (!jsonData()) return;
        const variantID = jsonData().id;
        if (variantID) {
          if (
            document
              .querySelector("body")
              .classList.contains("template-product")
          ) {
            this.updateUrl("variant", variantID);
          }
        }

        this.price = jsonData().price;
        this.compareAtPrice = jsonData().compare_at_price || 0;
      },
      updateVariables(productFormData) {
        const root = productFormData ?? this;
        root.selectedVariantScript = root.$el.querySelector(
          root.selectors.selectedVariant
        );
        root.setVariables(root.selectedVariantScript);
      },
      startLoading() {
        this.formLoading = true;
      },
      endLoading() {
        this.formLoading = false;
      },
      replaceHTML(html) {
        const toReplaceElements = html.querySelectorAll("[data-replace]");

        toReplaceElements.forEach((element) => {
          const replacementID = element.dataset.replace;
          const elementToReplace = document.querySelector(
            `[data-replace="${replacementID}"]`
          );
          if (!elementToReplace) return;
          if (elementToReplace.innerHTML) elementToReplace.replaceWith(element);
          else if (elementToReplace.textContent)
            elementToReplace.textContent = element.textContent;

          Alpine.initTree(elementToReplace);
        });
      },
      setDiscount(discount) {
        this.discount = discount;
      },
      // Mobile sticky bar: show once the main Add To Cart has scrolled
      // above the viewport, hide while it is visible or still below.
      updateStickyBar(element) {
        this.stickyBarVisible = element.getBoundingClientRect().bottom < 0;
      },
      updateUrl(property, value) {
        if ("URLSearchParams" in window) {
          const url = new URL(window.location);
          if (value) {
            url.searchParams.set(property, value);
          } else {
            url.searchParams.delete(property);
          }
          history.replaceState(null, "", url);
        }
      },
    }));
  });

  window._mfrAlpineRegistered["MFRProductTop"] = true;
}