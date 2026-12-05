import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { PRODUCTS } from "../src/data/products.js";
import { buildShoppingSystemPrompt } from "../src/prompts/shoppingPrompt.js";
import {
  calculateBundlePrice,
  checkStock,
  filterProducts,
  parseRamGB,
  searchProduct,
} from "../src/services/catalogService.js";
import { createShoppingTools } from "../src/tools/shoppingTools.js";
import {
  extractFinalAgentText,
  inspectAgentTrace,
} from "../src/utils/agentOutput.js";
import { validateShoppingRequest } from "../src/validation/shoppingValidation.js";

let activeServer = null;

async function startTestServer(askAdvisor) {
  const app = createApp({ askAdvisor });
  activeServer = await new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
  const { port } = activeServer.address();
  return `http://127.0.0.1:${port}`;
}

afterEach(async () => {
  if (activeServer) {
    await new Promise((resolve, reject) => {
      activeServer.close((err) => (err ? reject(err) : resolve()));
    });
    activeServer = null;
  }
});

describe("catalogService business rules", () => {
  it("searches existing and unknown products without mutating PRODUCTS", () => {
    const snapshot = JSON.stringify(PRODUCTS);

    const mac = searchProduct("  macbook air ");
    assert.equal(mac.found, true);
    assert.equal(mac.product.price, 90000);
    assert.equal(mac.product.inStock, true);

    const unknown = searchProduct("Surface Laptop");
    assert.equal(unknown.found, false);
    assert.ok(Array.isArray(unknown.availableProducts));

    assert.equal(JSON.stringify(PRODUCTS), snapshot);
  });

  it("filters by category, inclusive maxPrice, and minRamGB while keeping stock metadata", () => {
    const under60k = filterProducts({ category: "laptop", maxPrice: 60000 });
    assert.equal(under60k.count, 3);
    assert.equal(under60k.inStockCount, 2);
    assert.equal(under60k.outOfStockCount, 1);
    assert.deepEqual(
      under60k.products.map((p) => p.name),
      ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]
    );

    // Inclusive boundary: Dell Inspiron costs exactly 60000 and has 16GB RAM, but stock is 0.
    const ram16Under60k = filterProducts({
      category: "laptop",
      maxPrice: 60000,
      minRamGB: 16,
    });
    assert.equal(ram16Under60k.count, 2);
    const dell = ram16Under60k.products.find((p) => p.name === "Dell Inspiron");
    assert.equal(dell.inStock, false);
    assert.equal(dell.stock, 0);

    // Accessories have no RAM field, so minRamGB excludes them cleanly.
    assert.equal(parseRamGB("16 GB"), 16);
    assert.equal(parseRamGB(undefined), null);
    assert.equal(
      filterProducts({ category: "accessories", minRamGB: 8 }).count,
      0
    );

    // Unavailable RAM requirement.
    assert.equal(
      filterProducts({ category: "laptop", minRamGB: 64 }).count,
      0
    );
  });

  it("checks stock accurately including zero stock", () => {
    const dell = checkStock("Dell Inspiron");
    assert.equal(dell.found, true);
    assert.equal(dell.stock, 0);
    assert.equal(dell.inStock, false);
    assert.match(dell.availability, /Out of stock/i);

    const asus = checkStock("ASUS Vivobook");
    assert.equal(asus.inStock, true);
    assert.equal(asus.stock, 5);
  });

  it("calculates bonus bundle pricing, stock sufficiency, and budget comparison", () => {
    const bundle = calculateBundlePrice({
      items: [
        { productName: "ASUS Vivobook", quantity: 1 },
        { productName: "Logitech Mouse", quantity: 1 },
        { productName: "Mechanical Keyboard", quantity: 1 },
      ],
      maxBudget: 60000,
    });

    assert.equal(bundle.valid, true);
    assert.equal(bundle.totalPrice, 60000);
    assert.equal(bundle.withinBudget, true);
    assert.equal(bundle.remainingBudget, 0);
    assert.equal(bundle.allItemsInStock, true);

    const withOutOfStock = calculateBundlePrice({
      items: [{ productName: "Dell Inspiron", quantity: 1 }],
      maxBudget: 50000,
    });
    assert.equal(withOutOfStock.allItemsInStock, false);
    assert.equal(withOutOfStock.withinBudget, false);
    assert.equal(withOutOfStock.exceedsBudgetBy, 10000);
  });
});

describe("shoppingTools (Zod validation & execution)", () => {
  it("registers 3 required tools + bonus bundle tool and validates schemas", async () => {
    const tools = createShoppingTools();
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

    assert.ok(byName.search_product);
    assert.ok(byName.filter_products);
    assert.ok(byName.check_stock);
    assert.ok(byName.calculate_bundle_price);

    assert.equal(
      JSON.parse(await byName.search_product.invoke({ productName: "MacBook Air" }))
        .product.price,
      90000
    );
    assert.equal(
      JSON.parse(
        await byName.filter_products.invoke({
          category: "laptop",
          maxPrice: 60000,
          minRamGB: 16,
        })
      ).count,
      2
    );
    assert.equal(
      JSON.parse(await byName.check_stock.invoke({ productName: "Dell Inspiron" }))
        .inStock,
      false
    );
    assert.equal(
      JSON.parse(
        await byName.calculate_bundle_price.invoke({
          items: [
            { productName: "Lenovo IdeaPad", quantity: 1 },
            { productName: "Logitech Mouse", quantity: 1 },
          ],
          maxBudget: 50000,
        })
      ).totalPrice,
      46500
    );

    // Zod validation errors
    await assert.rejects(() =>
      byName.search_product.invoke({ productName: 123 })
    );
    await assert.rejects(() =>
      byName.filter_products.invoke({ category: "laptop", maxPrice: -100 })
    );
    await assert.rejects(() =>
      byName.filter_products.invoke({ category: "laptop", minRamGB: 0 })
    );
    await assert.rejects(() =>
      byName.calculate_bundle_price.invoke({
        items: [{ productName: "Logitech Mouse", quantity: 0 }],
      })
    );
  });
});

describe("shoppingPrompt & agentOutput", () => {
  it("distinguishes internal tools, Tavily usage, stock rules, and direct answers", () => {
    const prompt = buildShoppingSystemPrompt();
    assert.ok(prompt.includes("Do NOT call Tavily Search for routine store-only"));
    assert.ok(prompt.includes("NEVER recommend an out-of-stock product"));
    assert.ok(prompt.includes("Answer directly without calling any tool"));
    assert.ok(prompt.includes("like-for-like"));
    assert.ok(prompt.includes("calculate_bundle_price"));
  });

  it("extracts final AI text and reports internal vs Tavily tool usage", () => {
    const internalOnly = {
      messages: [
        { type: "human", content: "Price of MacBook Air?" },
        {
          type: "ai",
          content: "",
          tool_calls: [{ name: "search_product", args: { productName: "MacBook Air" } }],
        },
        { type: "tool", content: '{"price":90000}' },
        { type: "ai", content: "The MacBook Air costs INR 90,000 in our store." },
      ],
    };

    assert.equal(
      extractFinalAgentText(internalOnly),
      "The MacBook Air costs INR 90,000 in our store."
    );
    const t1 = inspectAgentTrace(internalOnly);
    assert.equal(t1.usedInternalTools, true);
    assert.equal(t1.usedTavily, false);

    const comparison = {
      messages: [
        { type: "human", content: "Compare ASUS Vivobook online" },
        {
          type: "ai",
          content: "",
          tool_calls: [
            { name: "search_product", args: { productName: "ASUS Vivobook" } },
            { name: "tavily_search", args: { query: "ASUS Vivobook price India" } },
          ],
        },
        { type: "tool", content: '{"price":55000}' },
        { type: "tool", content: '{"results":[]}' },
        { type: "ai", content: "Store price is INR 55,000; online prices vary." },
      ],
    };

    const t2 = inspectAgentTrace(comparison);
    assert.equal(t2.usedInternalTools, true);
    assert.equal(t2.usedTavily, true);
  });
});

describe("validateShoppingRequest", () => {
  it("trims valid prompts and rejects blank/non-string/non-object payloads", () => {
    assert.deepEqual(
      validateShoppingRequest({ prompt: "  Price of MacBook Air?  " }),
      { valid: true, data: { prompt: "Price of MacBook Air?" } }
    );
    for (const bad of [null, [], {}, { prompt: "   " }, { prompt: 42 }]) {
      assert.equal(validateShoppingRequest(bad).valid, false);
    }
  });
});

describe("POST /shopping/chat", () => {
  it("returns HTTP 200 with only the response field for valid prompts", async () => {
    const baseUrl = await startTestServer(
      async () => "  The ASUS Vivobook is INR 55,000 and in stock.  "
    );

    const res = await fetch(`${baseUrl}/shopping/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: "Recommend an available 16GB laptop within INR 60,000.",
      }),
    });

    const json = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(json), ["response"]);
    assert.equal(json.response, "The ASUS Vivobook is INR 55,000 and in stock.");
  });

  it("returns HTTP 400 without invoking agent for blank or malformed JSON", async () => {
    let called = false;
    const baseUrl = await startTestServer(async () => {
      called = true;
      return "Should not happen";
    });

    const blankRes = await fetch(`${baseUrl}/shopping/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "   " }),
    });
    assert.equal(blankRes.status, 400);

    const badJsonRes = await fetch(`${baseUrl}/shopping/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(badJsonRes.status, 400);
    assert.equal((await badJsonRes.json()).error, "Invalid JSON payload.");
    assert.equal(called, false);
  });

  it("returns generic HTTP 502 on agent failure or empty response", async () => {
    const errUrl = await startTestServer(async () => {
      throw new Error("Sensitive upstream error");
    });

    const errRes = await fetch(`${errUrl}/shopping/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Price of MacBook Air?" }),
    });
    const errJson = await errRes.json();
    assert.equal(errRes.status, 502);
    assert.ok(!JSON.stringify(errJson).includes("Sensitive"));

    await new Promise((resolve) => activeServer.close(resolve));
    activeServer = null;

    const emptyUrl = await startTestServer(async () => "   ");
    const emptyRes = await fetch(`${emptyUrl}/shopping/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Price of MacBook Air?" }),
    });
    assert.equal(emptyRes.status, 502);
  });

  it("exposes GET /health", async () => {
    const baseUrl = await startTestServer(async () => "ok");
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok" });
  });
});
