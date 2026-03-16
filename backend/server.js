// server.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'your-very-secure-secret'; // Use environment variables

//enable CORS for frontend
app.use(cors({
    origin: ['http://127.0.0.1:5500', 'http://localhost:5508']
}));    

// Middleware to parse JSON
app.use(express.json());

// In-memory "database" (replace the MongoDB Later)
let users = [
    {id: 1, username: 'admin', password: '@dmin123...', role: 'admin' }, //pre- hashed
    {id: 2, username: 'alice', password: 'u$er123...', role: 'user'}
]

// Helper: Hash password {user once to to generate hashes}
// console.log(bcrypt.hashSync('admin123', 10)); // use this to generate real hashes

// Pre-hash known passwords for demo
if (!users[0].password.includes('$2a$')) {
    users[0].password = bcrypt.hashSync('admin123', 10);
    users[1].password = bcrypt.hashSync('user123', 10);
}

// AUTH-ROUTES

// POST /api/register
app.post('/api/register', async (req, res) => {
    const { username, password, role = 'user' } = req.body;

    if (!username || !password) {
        return res.status(400).json ({error: 'Username and Password required.'});
    }

    // check if user exist
    const existing = users.find(u => u.username === username);
    if (existing) {
        return res.status(409).json ({error: 'User already exists!'});
    }

    // Hash password 
    const hashedPassword = await bcrypt.hash(password, 15);
    const newUser = {
        id: users.length + 1,
        username,
        password: hashedPassword,
        role // Note: The role should not be set by client in real apps.
    };

    users.push(newUser);
    res.status(201).json({message: 'User Registered.', username, role });
});

// POST /api/login
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body

    const user = users.find(u => u.username === username);
    if (!user || !await bcrypt.compare(password, user.password)) {
        return res.status(401).json ({error: 'Invalid Credentials' });
    }

    // Genarate JWT Token
    const token = jwt.sign (
        {id: user.id, username: user.username, role: user.role},
        SECRET_KEY,
        { expiresIn: '20s'}
    );

    res.json({ token, user: { username: user.username, role: user.role }});
});

// PROTECTED ROUTE: Get user profile 
app.get('/api/profile', authenticateToken, (req, res) => {
    res.json({ user: req.user });
});

// ROLE-BASED PROTECTED ROUTE: Admin-only
app.get('/api/admin/dashboard', authenticateToken, authorizeRole('admin'), (req, res) => {
    res.json({ message: 'Welcome to Admin Dashboard!', data: 'Secret admin info'});
});

// PUBLIC ROUTE: Guest content
app.get('/api/content/guest', (req, res) => {
    res.json({ message: 'Public content for All Visitors' });
});

// MIDDLEWARE

//TOKEN AUTHENTICATION 
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split (' ')[1]; // bearer token

    if(!token) {
        return res.status(401).json({ error: 'Access Token Required' });    
    }

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid or Expired Token'});
        req.user = user;
        next();
    });
}

// ROLE AUTHORIZATION
function authorizeRole(role) {
    return (req, res, next) => {
        if (req.user.role !== role) {
            return res.status(403).json({ error: 'Access Denied: insufficient permissions' });
        }
        next();
    };
}

// START SERVER
app.listen(PORT, () => {
    console.log(` Backend running on http://localhost:${PORT}`);
    console.log(' Try logging in with:');
    console.log(' - Admin: username=admin, password=admin123');
    console.log(' - User: username=alice, password=user123');
});