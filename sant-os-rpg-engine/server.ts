import express from 'express';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

// Ensure data directory exists
const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir);
}

const db = new Database(path.join(dataDir, 'santos.db'));

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    salt TEXT NOT NULL,
    hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS saves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    data TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Helper for password hashing
function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, hash: string) {
  const verifyHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === verifyHash;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // AUTH ROUTES
  app.post('/api/auth/register', (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password required' });
      }

      const { salt, hash } = hashPassword(password);
      const stmt = db.prepare('INSERT INTO users (username, salt, hash) VALUES (?, ?, ?)');
      
      try {
        const info = stmt.run(username, salt, hash);
        res.json({ id: info.lastInsertRowid, username, success: true });
      } catch (e: any) {
        if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') {
          return res.status(409).json({ error: 'Username already exists' });
        }
        throw e;
      }
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ error: 'Registration failed' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { username, password } = req.body;
      const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
      const user = stmt.get(username) as any;

      if (!user || !verifyPassword(password, user.salt, user.hash)) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // In a real app, use JWT. Here we'll return the user ID to store in client state/localStorage
      // and send it in a header 'x-user-id' for simplicity in this prototype.
      res.json({ id: user.id, username: user.username, success: true });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  });

  // Middleware to check user_id
  const requireUser = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const userId = req.headers['x-user-id'];
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    // @ts-ignore
    req.userId = userId;
    next();
  };

  // SAVE GAME
  app.post('/api/saves', requireUser, (req, res) => {
    try {
      const { title, description, data } = req.body;
      // @ts-ignore
      const userId = req.userId;
      
      const stmt = db.prepare('INSERT INTO saves (user_id, title, description, data) VALUES (?, ?, ?, ?)');
      const info = stmt.run(userId, title, description, JSON.stringify(data));
      res.json({ id: info.lastInsertRowid, success: true });
    } catch (error) {
      console.error('Save error:', error);
      res.status(500).json({ error: 'Failed to save game' });
    }
  });

  // LIST SAVES
  app.get('/api/saves', requireUser, (req, res) => {
    try {
      // @ts-ignore
      const userId = req.userId;
      const stmt = db.prepare('SELECT id, title, description, created_at, updated_at FROM saves WHERE user_id = ? ORDER BY updated_at DESC');
      const saves = stmt.all(userId);
      res.json(saves);
    } catch (error) {
      console.error('List saves error:', error);
      res.status(500).json({ error: 'Failed to list saves' });
    }
  });

  // LOAD SAVE
  app.get('/api/saves/:id', requireUser, (req, res) => {
    try {
      // @ts-ignore
      const userId = req.userId;
      const stmt = db.prepare('SELECT * FROM saves WHERE id = ? AND user_id = ?');
      const save = stmt.get(req.params.id, userId);
      if (save) {
        // @ts-ignore
        save.data = JSON.parse(save.data);
        res.json(save);
      } else {
        res.status(404).json({ error: 'Save not found' });
      }
    } catch (error) {
      console.error('Load save error:', error);
      res.status(500).json({ error: 'Failed to load save' });
    }
  });

  // UPDATE SAVE
  app.put('/api/saves/:id', requireUser, (req, res) => {
    try {
      // @ts-ignore
      const userId = req.userId;
      const { data, description } = req.body;
      const stmt = db.prepare('UPDATE saves SET data = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?');
      const info = stmt.run(JSON.stringify(data), description, req.params.id, userId);
      
      if (info.changes === 0) {
        return res.status(404).json({ error: 'Save not found or unauthorized' });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error('Update save error:', error);
      res.status(500).json({ error: 'Failed to update save' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production static file serving would go here
    app.use(express.static('dist'));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
