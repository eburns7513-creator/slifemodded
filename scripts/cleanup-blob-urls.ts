import { getDb } from "../db";
import { books, sections, sectionPages } from "@shared/schema";
import { sql } from "drizzle-orm";

async function cleanupBlobUrls() {
  const db = getDb();
  
  console.log("Starting blob URL cleanup...");
  
  // Find and log books with blob URLs in cover images
  const booksWithBlobUrls = await db.execute(sql`
    SELECT id, title, cover_images
    FROM books
    WHERE cover_images::text LIKE '%blob:%'
  `);
  
  const booksRows = booksWithBlobUrls as any[];
  console.log(`Found ${booksRows.length} books with blob URLs in cover images`);
  
  for (const book of booksRows) {
    console.log(`\nBook: ${book.title} (${book.id})`);
    const coverImages = book.cover_images as any[];
    
    if (coverImages && Array.isArray(coverImages)) {
      const blobImages = coverImages.filter(img => img.url && img.url.startsWith('blob:'));
      console.log(`  - Found ${blobImages.length} blob URLs in cover images`);
      
      for (const blobImg of blobImages) {
        console.log(`    * ${blobImg.fileName || 'unknown'}: ${blobImg.url}`);
      }
      
      // Remove images with blob URLs
      const cleanedImages = coverImages.filter(img => !img.url || !img.url.startsWith('blob:'));
      
      await db.update(books)
        .set({ coverImages: cleanedImages })
        .where(sql`id = ${book.id}`);
      
      console.log(`  ✓ Removed ${blobImages.length} blob URL images from cover`);
    }
  }
  
  // Find and log sections with blob URLs
  const sectionsWithBlobUrls = await db.execute(sql`
    SELECT id, title, images
    FROM sections
    WHERE images::text LIKE '%blob:%'
  `);
  
  const sectionsRows = sectionsWithBlobUrls as any[];
  console.log(`\nFound ${sectionsRows.length} sections with blob URLs in images`);
  
  for (const section of sectionsRows) {
    console.log(`\nSection: ${section.title} (${section.id})`);
    const images = section.images as any[];
    
    if (images && Array.isArray(images)) {
      const blobImages = images.filter(img => img.url && img.url.startsWith('blob:'));
      console.log(`  - Found ${blobImages.length} blob URLs`);
      
      // Remove images with blob URLs
      const cleanedImages = images.filter(img => !img.url || !img.url.startsWith('blob:'));
      
      await db.update(sections)
        .set({ images: cleanedImages })
        .where(sql`id = ${section.id}`);
      
      console.log(`  ✓ Removed ${blobImages.length} blob URL images`);
    }
  }
  
  // Find and log section pages with blob URLs
  const pagesWithBlobUrls = await db.execute(sql`
    SELECT id, page_number, images
    FROM section_pages
    WHERE images::text LIKE '%blob:%'
  `);
  
  const pagesRows = pagesWithBlobUrls as any[];
  console.log(`\nFound ${pagesRows.length} pages with blob URLs in images`);
  
  for (const page of pagesRows) {
    console.log(`\nPage: ${page.page_number} (${page.id})`);
    const images = page.images as any[];
    
    if (images && Array.isArray(images)) {
      const blobImages = images.filter(img => img.url && img.url.startsWith('blob:'));
      console.log(`  - Found ${blobImages.length} blob URLs`);
      
      // Remove images with blob URLs
      const cleanedImages = images.filter(img => !img.url || !img.url.startsWith('blob:'));
      
      await db.update(sectionPages)
        .set({ images: cleanedImages })
        .where(sql`id = ${page.id}`);
      
      console.log(`  ✓ Removed ${blobImages.length} blob URL images`);
    }
  }
  
  console.log("\n✅ Cleanup complete!");
  console.log("\n⚠️  Note: Images with blob URLs have been removed.");
  console.log("   Users will need to re-upload these images in the respective editors.");
}

cleanupBlobUrls()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Error during cleanup:", error);
    process.exit(1);
  });
