import { getDb } from '../db/index';
import { books, users, bookRatings, bookComments } from '../shared/schema';
import bcrypt from 'bcryptjs';

const db = getDb();

const categories = [
  'Adventure',
  'Fantasy',
  'Animals',
  'Friendship',
  'Educational',
  'Bedtime Stories',
  'Science',
  'Mystery',
  'Fairy Tales',
  'Nature'
];

const bookTitles = [
  "The Magical Rainbow Adventure",
  "Benny the Brave Bunny",
  "The Secret Garden of Dreams",
  "Captain Whiskers and the Pirate Crew",
  "Luna's Moonlight Journey",
  "The Dancing Dinosaur Band",
  "Princess Sparkle's Castle",
  "Tommy the Talking Tree",
  "The Adventures of Super Squirrel",
  "Lily's Lemonade Stand",
  "The Giggling Giraffe",
  "Freddy's Flying Machine",
  "The Enchanted Forest Friends",
  "Bella's Balloon Ride",
  "The Underwater Kingdom",
  "Max and the Magic Paintbrush",
  "The Sleepy Dragon's Treasure",
  "Penny's Polka Dot Party",
  "The Lost Teddy Bear",
  "Charlie's Chocolate Factory Adventure",
  "The Singing Seahorse",
  "Rosie the Rocket Robot",
  "The Friendly Monster Next Door",
  "Oliver's Ocean Journey",
  "The Starlight Symphony",
  "Zoe's Zoo Day",
  "The Butterfly's Birthday Wish",
  "Henry's Homework Helper",
  "The Rainbow Bridge Adventure",
  "Molly's Magic Mirror",
  "The Curious Cloud",
  "Sammy's Space Adventure",
  "The Tiny Fairy's Big Heart",
  "Jasper's Jungle Quest",
  "The Musical Mermaid",
  "Daisy's Dream Machine",
  "The Bouncing Bunny Bakery",
  "Eddie's Elephant Friend",
  "The Wizard of Wonderland",
  "Sophie's Secret Superhero",
  "The Gigantic Jellybean Castle",
  "Marcus and the Moonbeam",
  "The Playful Penguin Party",
  "Amy's Amazing Alphabet",
  "The Clockwork Carousel",
  "Billy's Bedtime Balloon",
  "The Crystal Cave Mystery",
  "Nina's Nature Walk",
  "The Laughing Lighthouse",
  "Oscar's Outer Space Odyssey",
  "The Magical Music Box",
  "Ruby's Rainbow Robot",
  "The Silly Sunflower Garden",
  "Jake's Jungle Journey",
  "The Whispering Willow Tree",
  "Emma's Enchanted Evening",
  "The Puzzle Palace",
  "Leo's Lucky Lantern",
  "The Bouncing Ball Brigade",
  "Katie's Kite Adventure",
  "The Sparkling Snowflake",
  "Alex's Animal Alphabet",
  "The Treasure Map Mystery",
  "Mia's Magical Meadow",
  "The Brave Little Boat",
  "Noah's Nighttime Adventure",
  "The Candy Cane Kingdom",
  "Grace's Garden Party",
  "The Wonder Wheel",
  "Ethan's Eagle Flight"
];

const descriptions = [
  "A delightful tale of wonder and imagination",
  "An exciting journey filled with friendship and fun",
  "A heartwarming story about courage and kindness",
  "Join the adventure in this magical world",
  "Discover the joy of learning through play",
  "A charming story that will captivate young readers",
  "Perfect for bedtime or anytime reading",
  "An enchanting tale of discovery and dreams",
  "Laugh and learn with these lovable characters",
  "A wonderful story about believing in yourself"
];

const comments = [
  "My kids absolutely love this book! They ask me to read it every night.",
  "Such a beautiful story with amazing illustrations!",
  "This book teaches great values in a fun way.",
  "Perfect for young readers. Highly recommend!",
  "The characters are so lovable and relatable.",
  "A wonderful addition to our bedtime story collection.",
  "Educational and entertaining at the same time!",
  "The illustrations are stunning and colorful.",
  "My daughter can't get enough of this story!",
  "Great message for kids about friendship and kindness.",
  "This has become our favorite book!",
  "The story is engaging and keeps kids interested.",
  "Beautiful artwork and a touching story.",
  "My son asks for this book every single night!",
  "A delightful read for the whole family.",
  "The perfect balance of fun and learning.",
  "Absolutely charming from start to finish!",
  "This book sparked my child's imagination.",
  "We've read this dozens of times and never get tired of it.",
  "A must-have for any children's book collection!"
];

// Map of themed stock images for different book types
const bookImageThemes: { [key: string]: string } = {
  'rainbow': 'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?w=400&h=600&fit=crop',
  'bunny': 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=400&h=600&fit=crop',
  'garden': 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=400&h=600&fit=crop',
  'pirate': 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400&h=600&fit=crop',
  'moon': 'https://images.unsplash.com/photo-1509773896068-7fd415d91e2e?w=400&h=600&fit=crop',
  'dinosaur': 'https://images.unsplash.com/photo-1551396482-e9d9f33589be?w=400&h=600&fit=crop',
  'castle': 'https://images.unsplash.com/photo-1518717758536-85ae29035b6d?w=400&h=600&fit=crop',
  'tree': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=600&fit=crop',
  'squirrel': 'https://images.unsplash.com/photo-1603907087107-ff2a8b0b0fd2?w=400&h=600&fit=crop',
  'lemonade': 'https://images.unsplash.com/photo-1523677011781-c91d1bbe2f9d?w=400&h=600&fit=crop',
  'giraffe': 'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=400&h=600&fit=crop',
  'flying': 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=400&h=600&fit=crop',
  'forest': 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=400&h=600&fit=crop',
  'balloon': 'https://images.unsplash.com/photo-1526256262350-7da7584cf5eb?w=400&h=600&fit=crop',
  'underwater': 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400&h=600&fit=crop',
  'paint': 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=400&h=600&fit=crop',
  'dragon': 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=400&h=600&fit=crop',
  'polka': 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=400&h=600&fit=crop',
  'teddy': 'https://images.unsplash.com/photo-1579906095146-7c6fadf5a713?w=400&h=600&fit=crop',
  'chocolate': 'https://images.unsplash.com/photo-1511381939415-e44015466834?w=400&h=600&fit=crop',
  'seahorse': 'https://images.unsplash.com/photo-1535591273668-578e31182c4f?w=400&h=600&fit=crop',
  'robot': 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=400&h=600&fit=crop',
  'monster': 'https://images.unsplash.com/photo-1509670811615-d5e52e9d5e8f?w=400&h=600&fit=crop',
  'ocean': 'https://images.unsplash.com/photo-1505142468610-359e7d316be0?w=400&h=600&fit=crop',
  'star': 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=400&h=600&fit=crop',
  'zoo': 'https://images.unsplash.com/photo-1474511320723-9a56873867b5?w=400&h=600&fit=crop',
  'butterfly': 'https://images.unsplash.com/photo-1526336024174-e58f5cdd8e13?w=400&h=600&fit=crop',
  'homework': 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=400&h=600&fit=crop',
  'bridge': 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=400&h=600&fit=crop',
  'mirror': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=600&fit=crop',
  'cloud': 'https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?w=400&h=600&fit=crop',
  'space': 'https://images.unsplash.com/photo-1446776653964-20c1d3a81b06?w=400&h=600&fit=crop',
  'fairy': 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=400&h=600&fit=crop',
  'jungle': 'https://images.unsplash.com/photo-1516298773066-c48f8e9bd92b?w=400&h=600&fit=crop',
  'mermaid': 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400&h=600&fit=crop',
  'dream': 'https://images.unsplash.com/photo-1444703686981-a3abbc4d4fe3?w=400&h=600&fit=crop',
  'bakery': 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=600&fit=crop',
  'elephant': 'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=400&h=600&fit=crop',
  'wizard': 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=400&h=600&fit=crop',
  'superhero': 'https://images.unsplash.com/photo-1531907700752-62799b2a3e84?w=400&h=600&fit=crop',
  'jellybean': 'https://images.unsplash.com/photo-1582058091505-f87a2e55a40f?w=400&h=600&fit=crop',
  'moonbeam': 'https://images.unsplash.com/photo-1509773896068-7fd415d91e2e?w=400&h=600&fit=crop',
  'penguin': 'https://images.unsplash.com/photo-1551423959-67f5f80f08ce?w=400&h=600&fit=crop',
  'alphabet': 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=400&h=600&fit=crop',
  'carousel': 'https://images.unsplash.com/photo-1527224538127-2104bb04c874?w=400&h=600&fit=crop',
  'bedtime': 'https://images.unsplash.com/photo-1526256262350-7da7584cf5eb?w=400&h=600&fit=crop',
  'cave': 'https://images.unsplash.com/photo-1494500764479-0c8f2919a3d8?w=400&h=600&fit=crop',
  'nature': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=600&fit=crop',
  'lighthouse': 'https://images.unsplash.com/photo-1548919973-5cef591cdbc9?w=400&h=600&fit=crop',
  'music': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=600&fit=crop',
  'sunflower': 'https://images.unsplash.com/photo-1470509037663-253afd7f0f51?w=400&h=600&fit=crop',
  'willow': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=600&fit=crop',
  'enchanted': 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=400&h=600&fit=crop',
  'puzzle': 'https://images.unsplash.com/photo-1495364141860-b0d03eccd065?w=400&h=600&fit=crop',
  'lantern': 'https://images.unsplash.com/photo-1556316384-12c35d30afa4?w=400&h=600&fit=crop',
  'ball': 'https://images.unsplash.com/photo-1575361204480-aadea25e6e68?w=400&h=600&fit=crop',
  'kite': 'https://images.unsplash.com/photo-1509006074258-46369a26cc07?w=400&h=600&fit=crop',
  'snowflake': 'https://images.unsplash.com/photo-1491002052546-bf38f186af56?w=400&h=600&fit=crop',
  'treasure': 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=400&h=600&fit=crop',
  'meadow': 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=400&h=600&fit=crop',
  'boat': 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400&h=600&fit=crop',
  'nighttime': 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=400&h=600&fit=crop',
  'candy': 'https://images.unsplash.com/photo-1514517521153-1be72277b32f?w=400&h=600&fit=crop',
  'party': 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=400&h=600&fit=crop',
  'wheel': 'https://images.unsplash.com/photo-1527224538127-2104bb04c874?w=400&h=600&fit=crop',
  'eagle': 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400&h=600&fit=crop',
};

function getCartoonImage(title: string): string {
  const lowerTitle = title.toLowerCase();
  
  // Find matching theme
  for (const [key, url] of Object.entries(bookImageThemes)) {
    if (lowerTitle.includes(key)) {
      return url;
    }
  }
  
  // Default colorful image
  return 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=400&h=600&fit=crop';
}

function randomPrice(): string | null {
  // 3/4 of books should have a price
  if (Math.random() > 0.25) {
    const price = (Math.random() * 15 + 2.99).toFixed(2); // $2.99 to $17.99
    return price;
  }
  return null;
}

function randomRating(): number {
  // Weighted towards higher ratings
  const random = Math.random();
  if (random < 0.4) return 5;
  if (random < 0.7) return 4;
  if (random < 0.9) return 3;
  if (random < 0.97) return 2;
  return 1;
}

async function main() {
  console.log('Getting or creating demo users...');
  
  // Create demo users for ratings and comments
  const hashedPassword = await bcrypt.hash('demo123', 10);
  const userEmails = [
    'sarah.johnson@example.com',
    'michael.chen@example.com',
    'emma.davis@example.com',
    'james.wilson@example.com',
    'olivia.brown@example.com',
    'william.garcia@example.com',
    'sophia.martinez@example.com',
    'benjamin.anderson@example.com',
    'ava.taylor@example.com',
    'lucas.thomas@example.com'
  ];

  const userNames = [
    ['Sarah', 'Johnson'],
    ['Michael', 'Chen'],
    ['Emma', 'Davis'],
    ['James', 'Wilson'],
    ['Olivia', 'Brown'],
    ['William', 'Garcia'],
    ['Sophia', 'Martinez'],
    ['Benjamin', 'Anderson'],
    ['Ava', 'Taylor'],
    ['Lucas', 'Thomas']
  ];

  const createdUsers = [];
  for (let i = 0; i < userEmails.length; i++) {
    const existingUser = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.email, userEmails[i])
    });
    
    if (existingUser) {
      createdUsers.push(existingUser);
    } else {
      const [user] = await db.insert(users).values({
        email: userEmails[i],
        password: hashedPassword,
        firstName: userNames[i][0],
        lastName: userNames[i][1],
        userType: 'Reader',
        isAdmin: false
      }).returning();
      createdUsers.push(user);
    }
  }

  // Get or create author user
  let authorUser = await db.query.users.findFirst({
    where: (users, { eq }) => eq(users.email, 'author@storybooks.com')
  });
  
  if (!authorUser) {
    const [newAuthor] = await db.insert(users).values({
      email: 'author@storybooks.com',
      password: hashedPassword,
      firstName: 'Story',
      lastName: 'Author',
      pseudonym: 'The Story Teller',
      userType: 'Author',
      isAdmin: false
    }).returning();
    authorUser = newAuthor;
  }

  console.log('Creating 70 books with cartoonish images from Pixabay...');

  for (let i = 0; i < 70; i++) {
    const title = bookTitles[i];
    const category = categories[Math.floor(Math.random() * categories.length)];
    const description = descriptions[Math.floor(Math.random() * descriptions.length)];
    const price = randomPrice();
    
    console.log(`Creating book ${i + 1}/70: ${title}...`);
    
    const imageUrl = getCartoonImage(title);
    
    // Create book
    const [book] = await db.insert(books).values({
      title,
      description,
      coverImages: [{
        url: imageUrl,
        order: 0
      }],
      backgroundColor: '#FFFFFF',
      authorId: authorUser.id,
      isPublic: true,
      approvalStatus: 'approved',
      accessType: price ? 'purchase_only' : 'unlimited',
      category,
      price,
      bookLanguage: 'en'
    }).returning();

    // Create 3-8 ratings per book
    const numRatings = Math.floor(Math.random() * 6) + 3;
    for (let j = 0; j < numRatings; j++) {
      const randomUser = createdUsers[Math.floor(Math.random() * createdUsers.length)];
      await db.insert(bookRatings).values({
        bookId: book.id,
        userId: randomUser.id,
        rating: randomRating()
      });
    }

    // Create 2-6 comments per book
    const numComments = Math.floor(Math.random() * 5) + 2;
    for (let j = 0; j < numComments; j++) {
      const randomUser = createdUsers[Math.floor(Math.random() * createdUsers.length)];
      const randomComment = comments[Math.floor(Math.random() * comments.length)];
      await db.insert(bookComments).values({
        bookId: book.id,
        userId: randomUser.id,
        comment: randomComment
      });
    }
  }

  console.log('✅ Successfully created 70 books with ratings and comments!');
  process.exit(0);
}

main().catch((error) => {
  console.error('Error seeding database:', error);
  process.exit(1);
});
