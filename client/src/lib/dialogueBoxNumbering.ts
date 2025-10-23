import type { Image } from "@shared/schema";

/**
 * Assigns sequential dialogue box order numbers starting from 0 (displayed as 1)
 * For layered dialogues (box + text), all layers with the same dialogueId get the same number
 * For non-layered dialogues, they get assigned sequentially
 */
export function assignDialogueBoxNumbers<T extends Image>(images: T[]): T[] {
  // Group dialogue boxes by dialogueId
  const dialogueGroups = new Map<string | undefined, T[]>();
  const nonDialogues: T[] = [];
  
  images.forEach(img => {
    if (img.isDialogueBox) {
      const key = img.dialogueId || `legacy-${img.order}`;
      if (!dialogueGroups.has(key)) {
        dialogueGroups.set(key, []);
      }
      dialogueGroups.get(key)!.push(img);
    } else {
      nonDialogues.push(img);
    }
  });
  
  // Assign sequential numbers to dialogue groups based on first appearance in array
  const dialogueNumberMap = new Map<string, number>();
  let nextNumber = 0;
  
  images.forEach(img => {
    if (img.isDialogueBox) {
      const key = img.dialogueId || `legacy-${img.order}`;
      if (!dialogueNumberMap.has(key)) {
        dialogueNumberMap.set(key, nextNumber++);
      }
    }
  });
  
  // Apply numbers to all layers
  return images.map(img => {
    if (img.isDialogueBox) {
      const key = img.dialogueId || `legacy-${img.order}`;
      return {
        ...img,
        dialogueBoxOrderNumber: dialogueNumberMap.get(key)
      };
    }
    return img;
  });
}

/**
 * Renumbers dialogue boxes after one is removed or reordered
 * Maintains sequential numbering starting from 0
 * Ensures all layers of a dialogue (box + text) maintain the same number
 */
export function renumberDialogueBoxes<T extends Image>(images: T[]): T[] {
  return assignDialogueBoxNumbers(images);
}

/**
 * Gets the next dialogue box number for a new dialogue box
 * Counts unique dialogue groups (by dialogueId) rather than individual layers
 */
export function getNextDialogueBoxNumber<T extends Image>(images: T[]): number {
  // Count unique dialogue IDs to get the number of dialogue groups
  const uniqueDialogueIds = new Set<string>();
  
  images.forEach(img => {
    if (img.isDialogueBox) {
      const key = img.dialogueId || `legacy-${img.order}`;
      uniqueDialogueIds.add(key);
    }
  });
  
  return uniqueDialogueIds.size;
}

/**
 * Creates a new dialogue box with the correct order number
 */
export function createDialogueBoxWithNumber<T extends Partial<Image>>(
  images: Image[],
  dialogueBoxData: T
): T & { dialogueBoxOrderNumber: number } {
  const orderNumber = getNextDialogueBoxNumber(images);
  return {
    ...dialogueBoxData,
    dialogueBoxOrderNumber: orderNumber
  } as T & { dialogueBoxOrderNumber: number };
}
