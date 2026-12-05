import {
  calculateBundlePrice,
  checkStock,
  filterProducts,
  parseRamGB,
  searchProduct,
} from "../src/services/catalogService.js";
import { createShoppingTools } from "../src/tools/shoppingTools.js";

console.log("=== Step 3: Business Rules Check ===");
console.log("parseRamGB('16GB'):", parseRamGB("16GB"));
console.log("parseRamGB(undefined) [accessory]:", parseRamGB(undefined));
console.log("Existing product ('MacBook Air'):", searchProduct("MacBook Air"));
console.log("Unknown product ('Surface Laptop'):", searchProduct("Surface Laptop"));
console.log("Zero stock ('Dell Inspiron'):", checkStock("Dell Inspiron"));
console.log(
  "Laptops <= INR 60,000 (inclusive):",
  filterProducts({ category: "laptop", maxPrice: 60000 })
);
console.log(
  "Laptops <= INR 60,000 & >= 16GB RAM:",
  filterProducts({ category: "laptop", maxPrice: 60000, minRamGB: 16 })
);
console.log(
  "Unavailable RAM (>= 64GB):",
  filterProducts({ category: "laptop", minRamGB: 64 })
);
console.log(
  "Accessories with minRamGB=8 (should be 0):",
  filterProducts({ category: "accessories", minRamGB: 8 })
);
console.log(
  "Bonus bundle (ASUS Vivobook + Mouse + Keyboard, budget 60000):",
  calculateBundlePrice({
    items: [
      { productName: "ASUS Vivobook", quantity: 1 },
      { productName: "Logitech Mouse", quantity: 1 },
      { productName: "Mechanical Keyboard", quantity: 1 },
    ],
    maxBudget: 60000,
  })
);

console.log("\n=== Step 4: Custom Tool invoke() & Zod Validation ===");
const tools = createShoppingTools();
const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
console.log(
  "search_product:",
  await byName.search_product.invoke({ productName: "macbook air" })
);

try {
  await byName.filter_products.invoke({ category: "laptop", maxPrice: -500 });
  console.error("Expected Zod validation failure, but call succeeded.");
  process.exitCode = 1;
} catch (error) {
  console.log("Zod validation rejected negative maxPrice as expected:", error.message);
}
