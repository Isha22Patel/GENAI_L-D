import { lookupUniversityInformation } from "../src/services/universityLookup.js";
import { universityInfoTool } from "../src/tools/universityInfoTool.js";

console.log("=== Step 2: Direct lookup function ===");
console.log("Existing topic ('attendance'):", lookupUniversityInformation("attendance"));
console.log("Mixed case/spaces ('  FEES  '):", lookupUniversityInformation("  FEES  "));
console.log("Unknown topic ('hostel wifi'):", lookupUniversityInformation("hostel wifi"));

console.log("\n=== Step 4: Custom LangChain tool invoke() ===");
console.log("Valid topic:", await universityInfoTool.invoke({ topic: "library" }));
console.log("Unknown topic:", await universityInfoTool.invoke({ topic: "parking" }));

console.log("\n=== Step 4: Invalid argument type (Zod validation) ===");
try {
  await universityInfoTool.invoke({ topic: 123 });
  console.error("Expected Zod validation failure, but call succeeded.");
  process.exitCode = 1;
} catch (error) {
  console.log("Validation failed as expected:", error.message);
}
