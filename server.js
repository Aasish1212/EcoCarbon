const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key'; // Use environment variable in production

// Middleware
app.use(cors());
app.use(bodyParser.json());

// SQLite Database Setup
const dbPath = path.resolve(__dirname, 'carbon_credits.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to SQLite database.');
        // Create tables
        db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL
            )
        `);
        db.run(`
            CREATE TABLE IF NOT EXISTS carbon_credits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT,
                type TEXT,
                location TEXT,
                price REAL NOT NULL,
                impact TEXT
            )
        `);
        db.run(`
            CREATE TABLE IF NOT EXISTS purchases (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                credit_id INTEGER NOT NULL,
                quantity INTEGER NOT NULL,
                total_cost REAL NOT NULL,
                purchase_date TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id),
                FOREIGN KEY (credit_id) REFERENCES carbon_credits(id)
            )
        `);
        // Insert sample carbon credits if not already present
        db.get('SELECT COUNT(*) AS count FROM carbon_credits', (err, row) => {
            if (err) {
                console.error('Error checking carbon_credits:', err.message);
                return;
            }
            if (row.count === 0) {
                const credits = [
                    {
                        title: 'Amazon Rainforest',
                        description: 'Supporting reforestation in Brazilian Amazon.',
                        type: 'Reforestation',
                        location: 'Brazil',
                        price: 15.50,
                        impact: '1 ton CO2 sequestered per credit'
                    },
                    {
                        title: 'North Sea Wind',
                        description: 'Wind energy generation in North Sea.',
                        type: 'Wind Energy',
                        location: 'Netherlands',
                        price: 18.75,
                        impact: '1 ton CO2 avoided per credit'
                    },
                    {
                        title: 'Sahel Solar',
                        description: 'Solar energy for Sahel communities.',
                        type: 'Solar Power',
                        location: 'Senegal',
                        price: 12.25,
                        impact: '1 ton CO2 avoided per credit'
                    }
                ];
                const stmt = db.prepare('INSERT INTO carbon_credits (title, description, type, location, price, impact) VALUES (?, ?, ?, ?, ?, ?)');
                credits.forEach(credit => {
                    stmt.run(credit.title, credit.description, credit.type, credit.location, credit.price, credit.impact);
                });
                stmt.finalize();
                console.log('Inserted sample carbon credits.');
            }
        });
    }
});

// Middleware to verify JWT
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
};

// Register endpoint
app.post('/api/register', async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    try {
        // Check if user already exists
        db.get('SELECT email FROM users WHERE email = ?', [email], async (err, row) => {
            if (err) {
                console.error('Error checking user:', err.message);
                return res.status(500).json({ error: 'Internal server error' });
            }
            if (row) {
                return res.status(400).json({ error: 'Email already exists' });
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);
            db.run('INSERT INTO users (name, email, password) VALUES (?, ?, ?)', [name, email, hashedPassword], function(err) {
                if (err) {
                    console.error('Error registering user:', err.message);
                    return res.status(500).json({ error: 'Failed to register user' });
                }
                res.status(201).json({ message: 'Registration successful', user: { id: this.lastID, name, email } });
            });
        });
    } catch (error) {
        console.error('Registration error:', error.message);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Login endpoint
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
        if (err) {
            console.error('Error fetching user:', err.message);
            return res.status(500).json({ error: 'Internal server error' });
        }
        if (!user) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        try {
            const isMatch = await bcrypt.compare(password, user.password);
            if (!isMatch) {
                return res.status(400).json({ error: 'Invalid credentials' });
            }

            const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '1h' });
            res.json({
                message: 'Login successful',
                user: { id: user.id, name: user.name, email: user.email },
                token
            });
        } catch (error) {
            console.error('Login error:', error.message);
            res.status(500).json({ error: 'Internal server error' });
        }
    });
});

// Get all carbon credits
app.get('/api/credits', (req, res) => {
    db.all('SELECT * FROM carbon_credits', [], (err, credits) => {
        if (err) {
            console.error('Error fetching credits:', err.message);
            return res.status(500).json({ error: 'Failed to fetch carbon credits' });
        }
        res.json(credits);
    });
});

// Purchase carbon credits
app.post('/api/purchase', authenticateToken, (req, res) => {
    const { credit_id, quantity } = req.body;
    const user_id = req.user.id;

    if (!credit_id || !quantity || quantity <= 0) {
        return res.status(400).json({ error: 'Credit ID and valid quantity are required' });
    }

    db.get('SELECT * FROM carbon_credits WHERE id = ?', [credit_id], (err, credit) => {
        if (err) {
            console.error('Error fetching credit:', err.message);
            return res.status(500).json({ error: 'Internal server error' });
        }
        if (!credit) {
            return res.status(404).json({ error: 'Carbon credit not found' });
        }

        const total_cost = credit.price * quantity;
        const purchase_date = new Date().toISOString();

        db.run(
            'INSERT INTO purchases (user_id, credit_id, quantity, total_cost, purchase_date) VALUES (?, ?, ?, ?, ?)',
            [user_id, credit_id, quantity, total_cost, purchase_date],
            function(err) {
                if (err) {
                    console.error('Error recording purchase:', err.message);
                    return res.status(500).json({ error: 'Failed to record purchase' });
                }
                res.json({
                    message: 'Purchase successful',
                    purchase: {
                        id: this.lastID,
                        credit: credit.title,
                        quantity,
                        total_cost,
                        purchase_date
                    }
                });
            }
        );
    });
});

// Get user purchase history
app.get('/api/purchases', authenticateToken, (req, res) => {
    const user_id = req.user.id;

    db.all(
        `SELECT p.*, c.title, c.type, c.location, c.price, c.impact
         FROM purchases p
         JOIN carbon_credits c ON p.credit_id = c.id
         WHERE p.user_id = ?`,
        [user_id],
        (err, purchases) => {
            if (err) {
                console.error('Error fetching purchases:', err.message);
                return res.status(500).json({ error: 'Failed to fetch purchase history' });
            }
            res.json(purchases);
        }
    );
});

// Get user profile
app.get('/api/profile', authenticateToken, (req, res) => {
    db.get('SELECT id, name, email FROM users WHERE id = ?', [req.user.id], (err, user) => {
        if (err) {
            console.error('Error fetching profile:', err.message);
            return res.status(500).json({ error: 'Failed to fetch profile' });
        }
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json({ user });
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});