import 'dotenv/config';
import { db } from './server/db.js';
import { petAccessories } from './shared/schema.js';

async function seedFlowerShirt() {
  try {
    const result = await db.insert(petAccessories).values({
      name: "Pretty Flower Shirt",
      description: "A colorful flower-patterned shirt for your pet",
      imageUrl: "/monkeyflowshirt.png",
      accessoryType: "style",
      cost: 25,
    });

    console.log("✓ Pretty Flower Shirt accessory inserted successfully!");
    process.exit(0);
  } catch (error: any) {
    if (error.message?.includes('duplicate key')) {
      console.log("✓ Pretty Flower Shirt already exists in database");
      process.exit(0);
    }
    console.error("Error inserting accessory:", error);
    process.exit(1);
  }
}

seedFlowerShirt();
