document.addEventListener("alpine:init", () => {
  Alpine.store("cart", {
    cartData: {},
    cartCounter: 0,
    cartState: {
      updating: false,
    },
    cartCurrency: {
      iso_code: window.currencyVariables.iso_code,
      name: window.currencyVariables.name,
      symbol: window.currencyVariables.symbol,
      money_format: `${window.currencyVariables.symbol}{{amount}}`,
    },
    cartExclusions: [],

    init() {
      this.getCartData();
      interceptRequests("/cart.json", (data) => {
        this.getCartData(data);
      });

      window.mfrCart = this;
    },

    async getCartData(dataFromCart) {
      try {
        this.cartState.updating = true;
        let cart = dataFromCart;
        if (!cart) {
          const { data } = await axios.get("/cart.js", {
            headers: { Accept: "application/json" },
          });

          cart = data;
        }

        this.cartData = await this.syncPackProperties(cart);
        this.cartState.updating = false;
        this.cartCounterExclusion();

        const customCartEvent = new CustomEvent("cartReady", {
          detail: { cartData: this.cartData },
        });
        document.dispatchEvent(customCartEvent);
      } catch (error) {
        console.error("Failed to fetch cart data:", error);
        return null;
      }
    },

    async addToCart(
      id,
      quantity = 1,
      properties = {},
      sellingPlanId = null,
      onAdded = null
    ) {
      try {
        const payload = { id, quantity, properties };

        if (sellingPlanId) {
          payload.selling_plan = sellingPlanId;
        }

        const { data } = await axios.post("/cart/add.js", payload, {
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        });

        this.getCartData();

        if (typeof onAdded === "function") {
          onAdded(data);
        }
      } catch (error) {
        console.error("Shopify error:", error.response.data);
      }
    },

    async addMultipleToCart(items, onAdded = null) {
      try {
        const addedItems = [];

        for (const { id, quantity = 1, properties = {} } of items) {
          const { data } = await axios.post(
            "/cart/add.js",
            { id, quantity, properties },
            {
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
            }
          );

          addedItems.push(data);
        }

        this.getCartData();

        if (typeof onAdded === "function") {
          onAdded(addedItems);
        }

        // return addedItems
      } catch (error) {
        console.error("Shopify error:", error.response.data);
      }
    },

    async removeToCart(key, onRemoved = null) {
      try {
        const { data } = await axios.post(
          "/cart/change.js",
          { id: key, quantity: 0 },
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
            },
          }
        );

        this.getCartData();

        if (typeof onRemoved === "function") {
          onRemoved(data);
        }
      } catch (error) {
        console.error("Failed to remove item:", error.response);
      }
    },

    async updateLineItemQuantity(key, quantity, onQuantityUpdate = null) {
      try {
        const payload = { id: key, quantity: quantity };
        const item = this.cartData.items?.find((line) => line.key === key);
        const packProperties = item
          ? this.getPackProperties(item, quantity)
          : null;

        // Update the pack property in the same request as the quantity.
        if (quantity > 0 && packProperties) {
          payload.properties = packProperties;
        }

        const { data } = await axios.post(
          "/cart/change.js",
          payload,
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
            },
          }
        );

        this.getCartData();

        if (typeof onQuantityUpdate === "function") {
          onQuantityUpdate(data);
        }
      } catch (error) {
        console.error("Failed to update quantity:", error.response.data);
      }
    },

    // Pack line item property (Theme settings > Cart, e.g. "Pack: 2-pack"),
    // added by the Pack Selector cards. It follows the line quantity:
    // 1 = 1-pack, 2 = 2-pack, 7 = 7-pack.
    // Returns the line's properties with the pack value for `quantity`, or
    // null when the line has no pack property or it is already correct.
    getPackProperties(item, quantity = item.quantity, cart = this.cartData) {
      const { name, value } = window.packProperty || {};
      const current = item.properties?.[name];

      if (!name || !value || current == null || current === "") return null;

      const packValue = value.replaceAll("[quantity]", quantity);
      if (current === packValue) return null;

      const properties = { ...item.properties, [name]: packValue };

      // Shopify merges lines with the same variant and properties. When the
      // new value would match another line (a 1-pack raised to 2 next to a
      // 2-pack), a hidden group id keeps the two lines separate.
      if (this.hasMatchingLine(item, properties, cart)) {
        properties._mfr_pack_group = `${Date.now().toString(36)}${Math.random()
          .toString(36)
          .slice(2, 6)}`;
      }

      return properties;
    },

    // True when another line has the same variant, selling plan and
    // properties, i.e. Shopify would merge `item` into it.
    hasMatchingLine(item, properties, cart) {
      const normalize = (props) =>
        JSON.stringify(
          Object.entries(props || {})
            .filter(([, propertyValue]) => propertyValue != null && propertyValue !== "")
            .sort(([a], [b]) => a.localeCompare(b))
        );
      const sellingPlanId = (line) =>
        line.selling_plan_allocation?.selling_plan?.id ?? null;
      const target = normalize(properties);

      return (cart?.items || []).some(
        (line) =>
          line.key !== item.key &&
          line.variant_id === item.variant_id &&
          sellingPlanId(line) === sellingPlanId(item) &&
          normalize(line.properties) === target
      );
    },

    // Rewrites pack properties that no longer match their line quantity,
    // e.g. after adding a pack merges into an existing line. A property
    // change gives the line a new key, so lines are fixed one at a time
    // from each change's returned cart.
    async syncPackProperties(cart) {
      if (!Array.isArray(cart?.items)) return cart;

      const maxChanges = cart.items.length * 2;

      for (let i = 0; i < maxChanges; i++) {
        const change = cart.items
          .map((line) => ({
            item: line,
            properties: this.getPackProperties(line, line.quantity, cart),
          }))
          .find(({ properties }) => properties);
        if (!change) break;

        try {
          const { data } = await axios.post(
            "/cart/change.js",
            {
              id: change.item.key,
              quantity: change.item.quantity,
              properties: change.properties,
            },
            {
              headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
              },
            }
          );

          cart = data;
        } catch (error) {
          console.error("Failed to sync pack property:", error.response?.data);
          break;
        }
      }

      return cart;
    },

    async updateItemToSellingPlan(id) {
      // Update item into selling plan/subscription type
    },

    async clearCart() {
      try {
        const { data } = await axios.post("/cart/clear.js", null, {
          headers: { Accept: "application/json" },
        });

        console.log("Cart cleared:", data);
        this.getCartData();
      } catch (error) {
        console.error("Error clearing cart:", error);
      }
    },

    cartCounterExclusion() {
      if (this.cartExclusions.length <= 0) {
        this.cartCounter = this.cartData.item_count;
        return;
      }

      const exclusionLength = this.cartData.items.filter((item) =>
        this.cartExclusions.includes(item.product_type)
      );
      const finalItemsCount = this.cartData.item_count - exclusionLength.length;

      finalItemsCount < 0
        ? (this.cartCounter = 0)
        : (this.cartCounter = finalItemsCount);
    },

    formatMoney(price) {
      return window.Shopify.formatMoney(price, this.cartCurrency.money_format);
    },

    formatSellingplan(plan) {
      if (plan) {
        return `${plan}` || "";
      }

      return plan;
    },

    incrementQuantity(key, quantity) {
      this.updateLineItemQuantity(key, quantity + 1);
    },

    decrementQuantity(key, quantity) {
      const newQuantity = Math.max(0, quantity - 1);
      this.updateLineItemQuantity(key, newQuantity);
    },

    checkIsCartEmpty() {
      return (
        Array.isArray(this.cartData.items) &&
        !Boolean(this.cartData.items.length)
      );
    },

    checkIsCartNotEmpty() {
      return !(
        Array.isArray(this.cartData.items) &&
        !Boolean(this.cartData.items.length)
      );
    },
  });
});