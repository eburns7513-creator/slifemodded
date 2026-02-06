import { db } from "../server/db.js";
import { petAccessories } from "../shared/schema.js";

async function seedAccessories() {
  try {
    // Insert Pretty Flower Shirt
    const result = await db.insert(petAccessories).values({
      name: "Pretty Flower Shirt",
      description: "A colorful flower-patterned shirt for your pet",
      imageUrl: "/monkeyflowshirt.png",
      accessoryType: "style",
      cost: 25,
    });

    console.log("✓ Pretty Flower Shirt accessory seeded successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Error seeding accessories:", error);
    process.exit(1);
  }
}

seedAccessories();
