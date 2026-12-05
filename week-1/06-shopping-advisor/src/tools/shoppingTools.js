import { tool } from "langchain";
import { z } from "zod";
import { PRODUCTS } from "../data/products.js";
import {
  calculateBundlePrice,
  checkStock,
  filterProducts,
  searchProduct,
} from "../services/catalogService.js";

function logToolCall(name, args, summary) {
  console.log(`[tool:${name}] args=${JSON.stringify(args)} -> ${summary}`);
}

/**
 * Factory creating the three required internal store tools plus the bonus
 * bundle-price calculation tool, all validated with Zod schemas.
 */
export function createShoppingTools(catalog = PRODUCTS) {
  const searchProductTool = tool(
    async ({ productName }) => {
      const result = searchProduct(productName, catalog);
      logToolCall(
        "search_product",
        { productName },
        result.found
          ? `found "${result.product.name}" (INR ${result.product.price}, stock=${result.product.stock})`
          : "not found"
      );
      return JSON.stringify(result);
    },
    {
      name: "search_product",
      description:
        "Looks up a single product in our internal store catalogue by name and returns its fictional store price (INR), category, RAM (if applicable), and stock count. Use this for routine store price or spec lookups.",
      schema: z.object({
        productName: z
          .string()
          .trim()
          .min(1, "productName must not be blank.")
          .describe(
            "The product name to search in the internal store catalogue (e.g., 'MacBook Air', 'ASUS Vivobook')."
          ),
      }),
    }
  );

  const filterProductsTool = tool(
    async ({ category, maxPrice, minRamGB }) => {
      const result = filterProducts({ category, maxPrice, minRamGB }, catalog);
      logToolCall(
        "filter_products",
        { category, maxPrice, minRamGB },
        `matched=${result.count} (inStock=${result.inStockCount}, outOfStock=${result.outOfStockCount})`
      );
      return JSON.stringify(result);
    },
    {
      name: "filter_products",
      description:
        "Filters internal store products by category, optional inclusive maxPrice in INR, and optional minRamGB. Returns all matching products INCLUDING their stock status so you must disclose out-of-stock items and never recommend them as purchasable.",
      schema: z.object({
        category: z
          .string()
          .trim()
          .min(1, "category must not be blank.")
          .describe("Product category to filter (e.g., 'laptop', 'accessories')."),
        maxPrice: z
          .number()
          .finite()
          .nonnegative("maxPrice must be non-negative.")
          .optional()
          .describe("Optional inclusive maximum price in INR."),
        minRamGB: z
          .number()
          .finite()
          .positive("minRamGB must be a positive number.")
          .optional()
          .describe("Optional minimum RAM capacity in GB (e.g., 8 or 16)."),
      }),
    }
  );

  const checkStockTool = tool(
    async ({ productName }) => {
      const result = checkStock(productName, catalog);
      logToolCall(
        "check_stock",
        { productName },
        result.found ? result.availability : "not found"
      );
      return JSON.stringify(result);
    },
    {
      name: "check_stock",
      description:
        "Checks internal store stock availability for a specific product by name.",
      schema: z.object({
        productName: z
          .string()
          .trim()
          .min(1, "productName must not be blank.")
          .describe("The product name to check stock for (e.g., 'Dell Inspiron')."),
      }),
    }
  );

  const calculateBundlePriceTool = tool(
    async ({ items, maxBudget }) => {
      const result = calculateBundlePrice({ items, maxBudget }, catalog);
      logToolCall(
        "calculate_bundle_price",
        { items, maxBudget },
        result.valid
          ? `total=INR ${result.totalPrice}, allInStock=${result.allItemsInStock}`
          : "invalid/missing items"
      );
      return JSON.stringify(result);
    },
    {
      name: "calculate_bundle_price",
      description:
        "Bonus tool that deterministically calculates the combined INR price, stock sufficiency, and optional budget fit for multiple selected store products and quantities.",
      schema: z.object({
        items: z
          .array(
            z.object({
              productName: z
                .string()
                .trim()
                .min(1, "productName must not be blank.")
                .describe("Store product name."),
              quantity: z
                .number()
                .int("quantity must be an integer.")
                .positive("quantity must be positive.")
                .default(1)
                .describe("Quantity of this product (defaults to 1)."),
            })
          )
          .min(1, "Provide at least one item.")
          .describe("List of store products and quantities to sum."),
        maxBudget: z
          .number()
          .finite()
          .nonnegative("maxBudget must be non-negative.")
          .optional()
          .describe("Optional maximum budget in INR to check against the combined total."),
      }),
    }
  );

  return [
    searchProductTool,
    filterProductsTool,
    checkStockTool,
    calculateBundlePriceTool,
  ];
}

export const shoppingTools = createShoppingTools();
