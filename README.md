# Only Face

A secure anonymous commenting application with face recognition authentication.

## Features

- Face recognition login and registration
- Anonymous commenting system
- Server-side data persistence
- Session-based authentication

## Setup

1. Open a terminal in the project root and install backend dependencies:
   ```bash
   cd backend
   npm install
   ```

2. Add your Face++ API keys to `backend/.env`:
   ```bash
   FACEPP_API_KEY=your_facepp_api_key
   FACEPP_API_SECRET=your_facepp_api_secret
   ```

3. Start the server from the backend folder:
   ```bash
   npm start
   ```

4. Open your browser and navigate to `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register with face recognition
- `POST /api/auth/login` - Login with face recognition
- `POST /api/auth/logout` - Logout
- `GET /api/auth/session/:sessionId` - Verify session

### Comments
- `GET /api/comments` - Get all comments
- `POST /api/comments` - Post a new comment (requires authentication)

### Health Check
- `GET /api/health` - Server health status

## Data Storage

- **Users**: Stored in `user.json` (array of user objects)
- **Comments**: Stored in `data/comments.json` (array of comment objects)
- **Sessions**: In-memory (not persisted)

## Development

For development with auto-restart:
```bash
npm run dev
```

## Security Notes

- Face descriptors are stored server-side
- Sessions expire after 24 hours
- Comments are anonymous but tied to authenticated users
- Face matching uses Euclidean distance with a threshold