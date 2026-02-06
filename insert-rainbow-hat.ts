import 'dotenv/config';
import { db } from './server/db.ts';
import { petAccessories } from './shared/schema.ts';

async function seedRainbowHat() {
  try {
    const result = await db.insert(petAccessories).values({
      name: "Rainbow Hat",
      description: "A colorful rainbow hat for your pet",
      imageUrl: "/rainbowhat.png",
      accessoryType: "style",
      cost: 25,
    });

    console.log("✓ Rainbow Hat accessory inserted successfully!");
    process.exit(0);
  } catch (error: any) {
    if (error.message?.includes('duplicate key')) {
      console.log("✓ Rainbow Hat already exists in database");
      process.exit(0);
    }
    console.error("Error inserting accessory:", error);
    process.exit(1);
  }
}

seedRainbowHat();
