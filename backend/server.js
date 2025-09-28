const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const net = require('net');

const app = express();
const PORT = 3001;

// Function to find an available port
function findAvailablePort(startPort) {
    return new Promise((resolve, reject) => {
        const server = net.createServer();
        server.listen(startPort, () => {
            const port = server.address().port;
            server.close(() => resolve(port));
        });
        server.on('error', () => {
            // Port in use, try next
            findAvailablePort(startPort + 1).then(resolve).catch(reject);
        });
    });
}

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files from frontend directory
app.use(express.static(path.join(__dirname, '../frontend')));

// Database setup
const dbPath = path.join(__dirname, '../db/mini_amazon.db');
const db = new sqlite3.Database(dbPath);

// Initialize database
function initializeDatabase() {
    const schemaPath = path.join(__dirname, '../db/schema.sql');
    const triggersViewsPath = path.join(__dirname, '../db/triggers_views.sql');
    const dataPath = path.join(__dirname, '../db/data.sql');

    try {
        // Check if database is already initialized
        db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='Users'", (err, row) => {
            if (err) {
                console.error('Error checking database:', err);
                return;
            }

            if (row) {
                // Check if Cart table exists, if not, add it
                db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='Cart'", (err, cartRow) => {
                    if (err) {
                        console.error('Error checking Cart table:', err);
                        return;
                    }

                    if (!cartRow) {
                        // Create Cart table
                        const cartSchema = `
                            CREATE TABLE IF NOT EXISTS Cart (
                                cart_id INTEGER PRIMARY KEY AUTOINCREMENT,
                                user_id INTEGER NOT NULL,
                                product_id INTEGER NOT NULL,
                                quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
                                added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                                FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE,
                                FOREIGN KEY (product_id) REFERENCES Products(product_id) ON DELETE CASCADE,
                                UNIQUE(user_id, product_id)
                            );
                            CREATE INDEX IF NOT EXISTS idx_cart_user ON Cart(user_id);
                            CREATE INDEX IF NOT EXISTS idx_cart_product ON Cart(product_id);
                        `;
                        db.exec(cartSchema);
                        console.log('Cart table added');
                    }

                    // Check if Orders table exists, if not, add it
                    db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='Orders'", (err, ordersRow) => {
                        if (err) {
                            console.error('Error checking Orders table:', err);
                            return;
                        }

                        if (!ordersRow) {
                            // Create Orders and Order_Items tables
                            const ordersSchema = `
                                CREATE TABLE IF NOT EXISTS Orders (
                                    order_id INTEGER PRIMARY KEY AUTOINCREMENT,
                                    user_id INTEGER NOT NULL,
                                    order_date DATETIME DEFAULT CURRENT_TIMESTAMP,
                                    total_amount DECIMAL(10,2) NOT NULL CHECK (total_amount > 0),
                                    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
                                    FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
                                );

                                CREATE TABLE IF NOT EXISTS Order_Items (
                                    order_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
                                    order_id INTEGER NOT NULL,
                                    product_id INTEGER NOT NULL,
                                    quantity INTEGER NOT NULL CHECK (quantity > 0),
                                    price DECIMAL(10,2) NOT NULL CHECK (price > 0),
                                    FOREIGN KEY (order_id) REFERENCES Orders(order_id) ON DELETE CASCADE,
                                    FOREIGN KEY (product_id) REFERENCES Products(product_id) ON DELETE CASCADE
                                );

                                CREATE INDEX IF NOT EXISTS idx_orders_user ON Orders(user_id);
                                CREATE INDEX IF NOT EXISTS idx_orders_date ON Orders(order_date);
                                CREATE INDEX IF NOT EXISTS idx_order_items_order ON Order_Items(order_id);
                                CREATE INDEX IF NOT EXISTS idx_order_items_product ON Order_Items(product_id);
                            `;
                            db.exec(ordersSchema);
                            console.log('Orders and Order_Items tables added');
                        }
                    });
                });
                console.log('Database already initialized');
                return;
            }

            // Read and execute schema
            const schema = fs.readFileSync(schemaPath, 'utf8');
            db.exec(schema);

            // Read and execute triggers/views
            const triggersViews = fs.readFileSync(triggersViewsPath, 'utf8');
            db.exec(triggersViews);

            // Read and execute sample data
            const data = fs.readFileSync(dataPath, 'utf8');
            db.exec(data);

            console.log('Database initialized successfully');
        });
    } catch (error) {
        console.error('Error initializing database:', error);
    }
}

// Initialize database on startup
initializeDatabase();

// API Routes

// Initialize missing tables (for development)
app.post('/api/init-tables', (req, res) => {
    // Check if Orders table exists, if not, add it
    db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='Orders'", (err, ordersRow) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        if (!ordersRow) {
            // Create Orders and Order_Items tables
            const ordersSchema = `
                CREATE TABLE IF NOT EXISTS Orders (
                    order_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    order_date DATETIME DEFAULT CURRENT_TIMESTAMP,
                    total_amount DECIMAL(10,2) NOT NULL CHECK (total_amount > 0),
                    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
                    FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS Order_Items (
                    order_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id INTEGER NOT NULL,
                    product_id INTEGER NOT NULL,
                    quantity INTEGER NOT NULL CHECK (quantity > 0),
                    price DECIMAL(10,2) NOT NULL CHECK (price > 0),
                    FOREIGN KEY (order_id) REFERENCES Orders(order_id) ON DELETE CASCADE,
                    FOREIGN KEY (product_id) REFERENCES Products(product_id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_orders_user ON Orders(user_id);
                CREATE INDEX IF NOT EXISTS idx_orders_date ON Orders(order_date);
                CREATE INDEX IF NOT EXISTS idx_order_items_order ON Order_Items(order_id);
                CREATE INDEX IF NOT EXISTS idx_order_items_product ON Order_Items(product_id);
            `;
            db.exec(ordersSchema, (err) => {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                res.json({ message: 'Orders and Order_Items tables created successfully' });
            });
        } else {
            res.json({ message: 'Tables already exist' });
        }
    });
});

// 1. CRUD Operations
app.get('/api/dbms/crud', (req, res) => {
    res.json({
        message: 'CRUD Operations Demo',
        endpoints: {
            create: 'POST /api/products',
            read: 'GET /api/products',
            update: 'PUT /api/products/:id',
            delete: 'DELETE /api/products/:id'
        }
    });
});

// Create Product
app.post('/api/products', (req, res) => {
    const { name, description, price, category_id, seller_id } = req.body;
    const sql = 'INSERT INTO Products (name, description, price, category_id, seller_id) VALUES (?, ?, ?, ?, ?)';

    db.run(sql, [name, description, price, category_id, seller_id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Product created', product_id: this.lastID });
    });
});

// Read Products
app.get('/api/products', (req, res) => {
    const sql = `
        SELECT p.*, c.name as category_name, s.store_name
        FROM Products p
        JOIN Categories c ON p.category_id = c.category_id
        JOIN Sellers s ON p.seller_id = s.seller_id
    `;

    db.all(sql, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// Update Product
app.put('/api/products/:id', (req, res) => {
    const { name, description, price, category_id } = req.body;
    const sql = 'UPDATE Products SET name = ?, description = ?, price = ?, category_id = ? WHERE product_id = ?';

    db.run(sql, [name, description, price, category_id, req.params.id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Product updated', changes: this.changes });
    });
});

// Delete Product
app.delete('/api/products/:id', (req, res) => {
    const sql = 'DELETE FROM Products WHERE product_id = ?';

    db.run(sql, [req.params.id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Product deleted', changes: this.changes });
    });
});




// 5. Advanced Queries
app.get('/api/dbms/queries/complex', (req, res) => {
    const sql = `
        SELECT
            p.name,
            p.price,
            c.name as category,
            s.store_name
        FROM Products p
        JOIN Categories c ON p.category_id = c.category_id
        JOIN Sellers s ON p.seller_id = s.seller_id
        ORDER BY p.price DESC
    `;

    db.all(sql, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// Get categories
app.get('/api/categories', (req, res) => {
    db.all('SELECT * FROM Categories', [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// Get sellers
app.get('/api/sellers', (req, res) => {
    db.all('SELECT * FROM Sellers', [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// User registration
app.post('/api/auth/register', async (req, res) => {
    const { username, email, password, role } = req.body;

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const sql = 'INSERT INTO Users (username, email, password_hash, role) VALUES (?, ?, ?, ?)';

        db.run(sql, [username, email, hashedPassword, role], function(err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }

            // If seller, create seller record
            if (role === 'seller') {
                const storeName = `${username}'s Store`;
                db.run('INSERT INTO Sellers (user_id, store_name) VALUES (?, ?)', [this.lastID, storeName]);
            }

            res.json({ message: 'User registered successfully', user_id: this.lastID });
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// User login
app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;

    db.get('SELECT * FROM Users WHERE email = ?', [email], async (err, user) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isValidPassword = await bcrypt.compare(password, user.password_hash);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        res.json({
            message: 'Login successful',
            user: {
                user_id: user.user_id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });
    });
});

// Cart routes

// Add to cart
app.post('/api/cart/add', (req, res) => {
    const { user_id, product_id, quantity } = req.body;

    // Check if item already in cart
    db.get('SELECT * FROM Cart WHERE user_id = ? AND product_id = ?', [user_id, product_id], (err, row) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        if (row) {
            // Update quantity
            db.run('UPDATE Cart SET quantity = quantity + ? WHERE cart_id = ?', [quantity, row.cart_id], function(err) {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                res.json({ message: 'Cart updated', cart_id: row.cart_id });
            });
        } else {
            // Insert new
            db.run('INSERT INTO Cart (user_id, product_id, quantity) VALUES (?, ?, ?)', [user_id, product_id, quantity], function(err) {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                res.json({ message: 'Added to cart', cart_id: this.lastID });
            });
        }
    });
});

// Get cart
app.get('/api/cart/:user_id', (req, res) => {
    const user_id = req.params.user_id;

    const sql = `
        SELECT c.cart_id, c.quantity, c.added_at, p.product_id, p.name, p.price, p.description
        FROM Cart c
        JOIN Products p ON c.product_id = p.product_id
        WHERE c.user_id = ?
    `;

    db.all(sql, [user_id], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// Update cart item
app.put('/api/cart/update', (req, res) => {
    const { cart_id, quantity } = req.body;

    if (quantity <= 0) {
        return res.status(400).json({ error: 'Quantity must be positive' });
    }

    db.run('UPDATE Cart SET quantity = ? WHERE cart_id = ?', [quantity, cart_id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Cart updated', changes: this.changes });
    });
});

// Remove from cart
app.delete('/api/cart/remove/:cart_id', (req, res) => {
    const cart_id = req.params.cart_id;

    db.run('DELETE FROM Cart WHERE cart_id = ?', [cart_id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Removed from cart', changes: this.changes });
    });
});

// Order routes

// Place order
app.post('/api/orders', (req, res) => {
    const { user_id } = req.body;

    // Get cart items for the user
    const getCartSql = `
        SELECT c.cart_id, c.quantity, p.product_id, p.name, p.price
        FROM Cart c
        JOIN Products p ON c.product_id = p.product_id
        WHERE c.user_id = ?
    `;

    db.all(getCartSql, [user_id], (err, cartItems) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        if (cartItems.length === 0) {
            return res.status(400).json({ error: 'Cart is empty' });
        }

        // Calculate total
        const totalAmount = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

        // Insert order
        const insertOrderSql = 'INSERT INTO Orders (user_id, total_amount) VALUES (?, ?)';

        db.run(insertOrderSql, [user_id, totalAmount], function(err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }

            const orderId = this.lastID;

            // Insert order items
            const insertItemSql = 'INSERT INTO Order_Items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)';

            let completed = 0;
            const totalItems = cartItems.length;

            cartItems.forEach(item => {
                db.run(insertItemSql, [orderId, item.product_id, item.quantity, item.price], function(err) {
                    if (err) {
                        return res.status(500).json({ error: err.message });
                    }

                    completed++;
                    if (completed === totalItems) {
                        // Clear cart after successful order
                        db.run('DELETE FROM Cart WHERE user_id = ?', [user_id], function(err) {
                            if (err) {
                                return res.status(500).json({ error: err.message });
                            }

                            res.json({
                                message: 'Order placed successfully',
                                order_id: orderId,
                                total_amount: totalAmount
                            });
                        });
                    }
                });
            });
        });
    });
});

// Get user orders
app.get('/api/orders/:user_id', (req, res) => {
    const user_id = req.params.user_id;

    const sql = `
        SELECT o.order_id, o.order_date, o.total_amount, o.status,
               GROUP_CONCAT(p.name || ' (x' || oi.quantity || ')') AS products
        FROM Orders o
        LEFT JOIN Order_Items oi ON o.order_id = oi.order_id
        LEFT JOIN Products p ON oi.product_id = p.product_id
        WHERE o.user_id = ?
        GROUP BY o.order_id
        ORDER BY o.order_date DESC
    `;

    db.all(sql, [user_id], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});


// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Start server on available port
findAvailablePort(PORT).then(port => {
    app.listen(port, () => {
        console.log(`Mini Amazon server running on http://localhost:${port}`);
    });
}).catch(err => {
    console.error('Failed to find available port:', err);
});