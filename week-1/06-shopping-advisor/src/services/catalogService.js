import { CURRENCY, PRODUCTS } from "../data/products.js";

function normalizeText(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * Safely parses RAM capacity strings such as "16GB" or "8 GB" into numeric GB.
 * Returns null for accessories or products without a valid RAM specification.
 */
export function parseRamGB(ram) {
  if (typeof ram !== "string") {
    return null;
  }
  const match = ram.trim().match(/^(\d+(?:\.\d+)?)\s*gb$/i);
  return match ? Number(match[1]) : null;
}

function formatProduct(product) {
  return {
    ...product,
    currency: CURRENCY,
    inStock: product.stock > 0,
    ramGB: parseRamGB(product.ram),
  };
}

function findProductByName(productName, catalog) {
  const query = normalizeText(productName);
  if (!query) {
    return { query, match: null, ambiguous: [] };
  }

  const exact = catalog.find((item) => normalizeText(item.name) === query);
  if (exact) {
    return { query, match: exact, ambiguous: [] };
  }

  const partialMatches = catalog.filter((item) =>
    normalizeText(item.name).includes(query)
  );
  if (partialMatches.length === 1) {
    return { query, match: partialMatches[0], ambiguous: [] };
  }

  return { query, match: null, ambiguous: partialMatches };
}

/**
 * Looks up a single product in the internal catalogue by name.
 */
export function searchProduct(productName, catalog = PRODUCTS) {
  const { query, match, ambiguous } = findProductByName(productName, catalog);

  if (!query) {
    return {
      found: false,
      source: "internal_store_catalog",
      currency: CURRENCY,
      message: "No product name was provided.",
      availableProducts: catalog.map((item) => item.name),
    };
  }

  if (ambiguous.length > 1) {
    return {
      found: false,
      source: "internal_store_catalog",
      currency: CURRENCY,
      query,
      message: `Multiple products matched "${query}". Please specify the exact product name.`,
      matches: ambiguous.map((item) => item.name),
    };
  }

  if (!match) {
    return {
      found: false,
      source: "internal_store_catalog",
      currency: CURRENCY,
      query,
      message: `No product named "${productName.trim()}" was found in the internal store catalogue.`,
      availableProducts: catalog.map((item) => item.name),
    };
  }

  return {
    found: true,
    source: "internal_store_catalog",
    currency: CURRENCY,
    product: formatProduct(match),
  };
}

/**
 * Filters catalogue products deterministically by category, inclusive maxPrice,
 * and optional minRamGB. Returns matching products INCLUDING stock metadata so
 * callers can disclose out-of-stock items instead of hiding or recommending them.
 */
export function filterProducts(
  { category, maxPrice, minRamGB },
  catalog = PRODUCTS
) {
  const normalizedCategory = normalizeText(category);

  const matches = catalog.filter((item) => {
    if (normalizeText(item.category) !== normalizedCategory) {
      return false;
    }

    if (maxPrice !== undefined && item.price > maxPrice) {
      return false;
    }

    if (minRamGB !== undefined) {
      const ramGB = parseRamGB(item.ram);
      if (ramGB === null || ramGB < minRamGB) {
        return false;
      }
    }

    return true;
  });

  const products = matches.map(formatProduct);
  const inStockCount = products.filter((item) => item.inStock).length;
  const outOfStockCount = products.length - inStockCount;

  return {
    source: "internal_store_catalog",
    currency: CURRENCY,
    filters: {
      category: normalizedCategory,
      maxPrice: maxPrice ?? null,
      minRamGB: minRamGB ?? null,
    },
    count: products.length,
    inStockCount,
    outOfStockCount,
    products,
  };
}

/**
 * Checks real-time internal store availability for a named product.
 */
export function checkStock(productName, catalog = PRODUCTS) {
  const lookup = searchProduct(productName, catalog);
  if (!lookup.found) {
    return lookup;
  }

  const { product } = lookup;
  return {
    found: true,
    source: "internal_store_catalog",
    currency: CURRENCY,
    name: product.name,
    price: product.price,
    stock: product.stock,
    inStock: product.inStock,
    availability: product.inStock
      ? `In stock (${product.stock} available)`
      : "Out of stock (0 available)",
  };
}

/**
 * Bonus: deterministically computes combined price, stock sufficiency, and
 * optional budget comparison for a bundle of selected products and quantities.
 */
export function calculateBundlePrice(
  { items, maxBudget },
  catalog = PRODUCTS
) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      valid: false,
      message: "At least one product item is required.",
    };
  }

  const lineItems = [];
  const missingProducts = [];
  const unavailableItems = [];
  let totalPrice = 0;

  for (const entry of items) {
    const quantity = entry.quantity ?? 1;
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return {
        valid: false,
        message: `Quantity for "${entry.productName}" must be a positive integer.`,
      };
    }

    const lookup = searchProduct(entry.productName, catalog);
    if (!lookup.found) {
      missingProducts.push(entry.productName);
      continue;
    }

    const { product } = lookup;
    const subtotal = product.price * quantity;
    const stockSufficient = product.stock >= quantity;

    if (!stockSufficient) {
      unavailableItems.push({
        name: product.name,
        requestedQuantity: quantity,
        availableStock: product.stock,
      });
    }

    totalPrice += subtotal;
    lineItems.push({
      name: product.name,
      unitPrice: product.price,
      quantity,
      subtotal,
      availableStock: product.stock,
      stockSufficient,
    });
  }

  const result = {
    valid: missingProducts.length === 0,
    source: "internal_store_catalog",
    currency: CURRENCY,
    lineItems,
    totalPrice,
    allItemsInStock: unavailableItems.length === 0 && missingProducts.length === 0,
    unavailableItems,
    missingProducts,
  };

  if (maxBudget !== undefined) {
    const remainingBudget = maxBudget - totalPrice;
    return {
      ...result,
      maxBudget,
      withinBudget: remainingBudget >= 0,
      remainingBudget,
      exceedsBudgetBy: remainingBudget < 0 ? Math.abs(remainingBudget) : 0,
    };
  }

  return result;
}
