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

async function fetchCartoonImage(title: string): Promise<string> {
  const apiKey = process.env.PIXABAY_API_KEY;
  if (!apiKey) {
    console.log('No Pixabay API key found');
    return `https://placehold.co/400x600/FFE4E1/FF69B4?text=${encodeURIComponent(title.substring(0, 25))}`;
  }

  // Extract key words from title for better search
  const searchTerms = title
    .toLowerCase()
    .replace(/the |a |an |and |of |'s /g, '')
    .split(' ')
    .slice(0, 3)
    .join(' ');
  
  const cartoonKeywords = `${searchTerms} cartoon illustration children`;

  try {
    const url = `https://pixabay.com/api/?key=${apiKey}&q=${encodeURIComponent(cartoonKeywords)}&image_type=illustration&category=backgrounds&per_page=20&safesearch=true`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.hits && data.hits.length > 0) {
      const randomIndex = Math.floor(Math.random() * Math.min(5, data.hits.length));
      return data.hits[randomIndex].webformatURL;
    }
  } catch (error) {
    console.error(`Error fetching image for "${title}":`, error);
  }
  
  return `https://placehold.co/400x600/FFE4E1/FF69B4?text=${encodeURIComponent(title.substring(0, 25))}`;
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
    
    const imageUrl = await fetchCartoonImage(title);
    
    // Small delay to avoid hitting rate limits
    if (i > 0 && i % 5 === 0) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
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
