const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

const FACEPP_API_KEY = process.env.FACEPP_API_KEY || process.env.API_KEY;
const FACEPP_API_SECRET = process.env.FACEPP_API_SECRET || process.env.API_SECRET;
const FACEPP_FACESET_OUTER_ID = process.env.FACEPP_FACESET_OUTER_ID || 'only_face_faceset';
const FACEPP_API_BASE_URL = process.env.FACEPP_API_BASE_URL || 'https://api-us.faceplusplus.com/facepp/v3';

async function faceppPost(endpoint, params) {
    const url = `${FACEPP_API_BASE_URL}/${endpoint}`;
    const body = new URLSearchParams({
        api_key: FACEPP_API_KEY,
        api_secret: FACEPP_API_SECRET,
        ...params
    });

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body
    });

    return response.json();
}

async function initializeFaceSet() {
    try {
        const result = await faceppPost('faceset/create', {
            display_name: 'Only Face User Set',
            outer_id: FACEPP_FACESET_OUTER_ID,
            force_merge: '1'
        });

        if (result.error_message && result.error_message !== 'FACESET_EXIST') {
            console.error('Error initializing Face++ faceset:', result.error_message);
            throw new Error(result.error_message);
        }

        console.log('Face++ faceset initialized');
    } catch (error) {
        console.error('Error initializing Face++ faceset:', error);
    }
}

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve frontend static files from the frontend directory
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// In-memory storage (in production, use a database)
// Data is persisted to JSON files: user.json and data/comments.json
let users = [];
let comments = [];
let sessions = new Map();

// File paths
const usersFile = path.join(__dirname, 'user.json');
const commentsFile = path.join(__dirname, 'data', 'comments.json');

// Create data directory if it doesn't exist
if (!fs.existsSync(path.join(__dirname, 'data'))) {
    fs.mkdirSync(path.join(__dirname, 'data'));
}

// Load existing data
try {
    if (fs.existsSync(usersFile)) {
        users = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
    }
} catch (error) {
    console.log('No existing users data found');
}

try {
    if (fs.existsSync(commentsFile)) {
        comments = JSON.parse(fs.readFileSync(commentsFile, 'utf8'));
    }
} catch (error) {
    console.log('No existing comments data found');
}

// Save data functions
function saveUsers() {
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
}

function saveComments() {
    fs.writeFileSync(commentsFile, JSON.stringify(comments, null, 2));
}

// Initialize Face++ faceset
async function initializeFaceSet() {
    try {
        const result = await faceppPost('faceset/create', {
            display_name: 'Only Face User Set',
            outer_id: FACEPP_FACESET_OUTER_ID,
            force_merge: '1'
        });

        if (result.error_message && result.error_message !== 'FACESET_EXIST') {
            console.error('Error initializing Face++ faceset:', result.error_message);
            throw new Error(result.error_message);
        }

        console.log('Face++ faceset initialized');
    } catch (error) {
        console.error('Error initializing Face++ faceset:', error);
    }
}

// API Routes

// Register user with face image
app.post('/api/auth/register', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No image provided' });
        }

        const imageBuffer = req.file.buffer;
        const displayName = req.body.displayName || 'Anonymous';
        const imageBase64 = imageBuffer.toString('base64');

        const detectResponse = await faceppPost('detect', {
            image_base64: imageBase64,
            return_landmark: '0'
        });

        if (detectResponse.error_message) {
            console.error('Face++ detect error:', detectResponse.error_message);
            return res.status(500).json({ error: 'Face detection failed' });
        }

        const faces = detectResponse.faces || [];
        if (faces.length === 0) {
            return res.status(400).json({ error: 'No face detected in the image' });
        }
        if (faces.length > 1) {
            return res.status(400).json({ error: 'Multiple faces detected. Please provide an image with only one face' });
        }

        const faceToken = faces[0].face_token;
        const addFaceResponse = await faceppPost('faceset/addface', {
            outer_id: FACEPP_FACESET_OUTER_ID,
            face_tokens: faceToken
        });

        if (addFaceResponse.error_message || addFaceResponse.face_added === 0) {
            console.error('Face++ addface error:', addFaceResponse.error_message || addFaceResponse);
            return res.status(500).json({ error: 'Could not register face' });
        }

        const userId = uuidv4();
        const user = {
            id: userId,
            name: displayName,
            faceToken,
            createdAt: new Date().toISOString()
        };

        users.push(user);
        saveUsers();

        const sessionId = uuidv4();
        sessions.set(sessionId, { userId, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });

        res.json({
            success: true,
            userId,
            faceId: faceToken,
            name: displayName,
            sessionId,
            message: 'Registration successful'
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Registration failed' });
    }
});

// Login with face image
app.post('/api/auth/login', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No image provided' });
        }

        const imageBuffer = req.file.buffer;
        const imageBase64 = imageBuffer.toString('base64');

        const searchResponse = await faceppPost('search', {
            outer_id: FACEPP_FACESET_OUTER_ID,
            image_base64: imageBase64,
            return_result_count: '1'
        });

        if (searchResponse.error_message) {
            console.error('Face++ search error:', searchResponse.error_message);
            return res.status(500).json({ error: 'Face recognition failed' });
        }

        const results = searchResponse.results || [];
        if (results.length === 0) {
            return res.status(401).json({ error: 'Face not recognized' });
        }

        const match = results[0];
        const faceToken = match.face_token;
        const confidence = match.confidence;

        if (confidence < 50) {
            return res.status(401).json({ error: 'Face not recognized' });
        }

        const user = users.find(u => u.faceToken === faceToken);
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        const sessionId = uuidv4();
        sessions.set(sessionId, { userId: user.id, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });

        res.json({
            success: true,
            userId: user.id,
            sessionId,
            user: { name: user.name },
            confidence: confidence
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

// Logout
app.post('/api/auth/logout', (req, res) => {
    try {
        const { sessionId } = req.body;
        if (sessionId) {
            sessions.delete(sessionId);
        }
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Logout failed' });
    }
});

// Verify session
app.get('/api/auth/session/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    const session = sessions.get(sessionId);

    if (!session || session.expiresAt < Date.now()) {
        sessions.delete(sessionId);
        return res.status(401).json({ error: 'Invalid session' });
    }

    const user = users.find(u => u.id === session.userId);
    if (!user) {
        sessions.delete(sessionId);
        return res.status(401).json({ error: 'User not found' });
    }

    res.json({
        valid: true,
        user: { id: user.id, name: user.name }
    });
});

// Get comments
app.get('/api/comments', (req, res) => {
    try {
        // Sort by date, most recent first
        const sortedComments = comments
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 50); // Limit to 50 most recent

        res.json(sortedComments);
    } catch (error) {
        console.error('Get comments error:', error);
        res.status(500).json({ error: 'Failed to load comments' });
    }
});

// Post comment
app.post('/api/comments', (req, res) => {
    try {
        const { text, sessionId } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({ error: 'Comment text required' });
        }

        // Verify session
        const session = sessions.get(sessionId);
        if (!session || session.expiresAt < Date.now()) {
            return res.status(401).json({ error: 'Invalid session' });
        }

        const user = users.find(u => u.id === session.userId);
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        const comment = {
            id: uuidv4(),
            text: text.trim(),
            author: user.name,
            date: new Date().toISOString(),
            userId: user.id
        };

        comments.push(comment);
        saveComments();

        res.json({
            success: true,
            comment
        });

    } catch (error) {
        console.error('Post comment error:', error);
        res.status(500).json({ error: 'Failed to post comment' });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        users: users.length,
        comments: comments.length,
        sessions: sessions.size
    });
});

// Serve index.html for all other routes (SPA)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// Start server
initializeFaceSet().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
        console.log(`Loaded ${users.length} users and ${comments.length} comments`);
    });
}).catch(error => {
    console.error('Failed to initialize Face++ faceset:', error);
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT} (faceset initialization failed, but server is up)`);
        console.log(`Loaded ${users.length} users and ${comments.length} comments`);
    });
});

module.exports = app;