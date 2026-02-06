# Storylife-Final

An interactive children's storybook application that enables users to create, manage, and read digital storybooks with integrated audio narration and interactive sound elements.

## Getting Started

### Prerequisites

Before cloning the repository, ensure you have the following installed:
- [Git](https://git-scm.com/downloads)
- [Node.js](https://nodejs.org/) (version 20 or higher recommended)
- [npm](https://www.npmjs.com/) (comes with Node.js)

### Cloning the Repository

There are two methods to clone this repository from GitHub:

#### Method 1: Using HTTPS (Recommended for most users)

1. Open your terminal or command prompt
2. Navigate to the directory where you want to clone the repository:
   ```bash
   cd /path/to/your/projects
   ```
3. Clone the repository using HTTPS:
   ```bash
   git clone https://github.com/eburns7513-creator/Storylife-Final.git
   ```
4. Navigate into the cloned repository:
   ```bash
   cd Storylife-Final
   ```

#### Method 2: Using SSH (For users with SSH keys configured)

1. Open your terminal or command prompt
2. Navigate to the directory where you want to clone the repository:
   ```bash
   cd /path/to/your/projects
   ```
3. Clone the repository using SSH:
   ```bash
   git clone git@github.com:eburns7513-creator/Storylife-Final.git
   ```
4. Navigate into the cloned repository:
   ```bash
   cd Storylife-Final
   ```

### Post-Clone Setup

After cloning the repository, follow these steps to set up the project:

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   - Create a `.env` file in the root directory
   - Configure your database connection and other required environment variables
   - Refer to `.env.example` (if available) for required variables

3. **Set up the database:**
   ```bash
   npm run db:push
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. **Access the application:**
   - Open your browser and navigate to the local development URL (typically `http://localhost:5000` or as specified in the console output)

## Available Scripts

- `npm run dev` - Run the development server
- `npm run build` - Build the application for production
- `npm start` - Start the production server
- `npm run check` - Run TypeScript type checking
- `npm run db:push` - Push database schema changes

## Project Structure

- `client/` - Frontend React application
- `server/` - Backend Express.js API
- `db/` - Database schemas and migrations
- `shared/` - Shared types and utilities
- `public/` - Static assets

## Documentation

For more detailed information about the application architecture, features, and implementation details, see:
- [replit.md](./replit.md) - Comprehensive project documentation
- [design_guidelines.md](./design_guidelines.md) - Design guidelines and UI/UX decisions
- [mobile_api.md](./mobile_api.md) - Mobile API documentation
- [future_suggestions.md](./future_suggestions.md) - Future feature suggestions

## License

MIT

## Support

For issues or questions, please open an issue on the [GitHub repository](https://github.com/eburns7513-creator/Storylife-Final/issues).
