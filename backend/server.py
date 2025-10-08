from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import sqlite3
import bcrypt
import os
import socket

app = Flask(__name__, static_folder='../frontend', static_url_path='')
CORS(app)
PORT = 3001

# Function to find an available port
def find_available_port(start_port):
    port = start_port
    while True:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.bind(('', port))
                return port
        except OSError:
            port += 1

# Database setup
db_path = os.path.join(os.path.dirname(__file__), '../db/mini_amazon.db')

def get_db():
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn

# Initialize database
def initialize_database():
    conn = get_db()
    cursor = conn.cursor()

    # Check if database is already initialized
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='Users'")
    row = cursor.fetchone()

    if row:
        # Check if Cart table exists
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='Cart'")
        cart_row = cursor.fetchone()

        if not cart_row:
            # Create Cart table
            cart_schema = '''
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
            '''
            cursor.executescript(cart_schema)
            print('Cart table added')

        # Check if Orders table exists
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='Orders'")
        orders_row = cursor.fetchone()

        if not orders_row:
            # Create Orders and Order_Items tables
            orders_schema = '''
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
            '''
            cursor.executescript(orders_schema)
            print('Orders and Order_Items tables added')

        conn.commit()
        print('Database already initialized')
        conn.close()
        return

    # Read and execute schema
    schema_path = os.path.join(os.path.dirname(__file__), '../db/schema.sql')
    with open(schema_path, 'r') as f:
        schema = f.read()
    cursor.executescript(schema)

    # Read and execute triggers/views
    triggers_views_path = os.path.join(os.path.dirname(__file__), '../db/triggers_views.sql')
    with open(triggers_views_path, 'r') as f:
        triggers_views = f.read()
    cursor.executescript(triggers_views)

    # Read and execute sample data
    data_path = os.path.join(os.path.dirname(__file__), '../db/data.sql')
    with open(data_path, 'r') as f:
        data = f.read()
    cursor.executescript(data)

    conn.commit()
    print('Database initialized successfully')
    conn.close()

# Initialize database on startup
initialize_database()

# API Routes

# Initialize missing tables (for development)
@app.route('/api/init-tables', methods=['POST'])
def init_tables():
    conn = get_db()
    cursor = conn.cursor()

    # Check if Orders table exists
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='Orders'")
    orders_row = cursor.fetchone()

    if not orders_row:
        # Create Orders and Order_Items tables
        orders_schema = '''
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
        '''
        cursor.executescript(orders_schema)
        conn.commit()
        conn.close()
        return jsonify({'message': 'Orders and Order_Items tables created successfully'})

    conn.close()
    return jsonify({'message': 'Tables already exist'})

# 1. CRUD Operations
@app.route('/api/dbms/crud', methods=['GET'])
def crud_demo():
    return jsonify({
        'message': 'CRUD Operations Demo',
        'endpoints': {
            'create': 'POST /api/products',
            'read': 'GET /api/products',
            'update': 'PUT /api/products/:id',
            'delete': 'DELETE /api/products/:id'
        }
    })

# Create Product
@app.route('/api/products', methods=['POST'])
def create_product():
    data = request.get_json()
    name = data.get('name')
    description = data.get('description')
    price = data.get('price')
    category_id = data.get('category_id')
    seller_id = data.get('seller_id')

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('INSERT INTO Products (name, description, price, category_id, seller_id) VALUES (?, ?, ?, ?, ?)',
                   (name, description, price, category_id, seller_id))
    conn.commit()
    product_id = cursor.lastrowid
    conn.close()

    return jsonify({'message': 'Product created', 'product_id': product_id})

# Read Products
@app.route('/api/products', methods=['GET'])
def get_products():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT p.*, c.name as category_name, s.store_name
        FROM Products p
        JOIN Categories c ON p.category_id = c.category_id
        JOIN Sellers s ON p.seller_id = s.seller_id
    ''')
    rows = cursor.fetchall()
    conn.close()

    products = [dict(row) for row in rows]
    return jsonify(products)

# Update Product
@app.route('/api/products/<int:product_id>', methods=['PUT'])
def update_product(product_id):
    data = request.get_json()
    name = data.get('name')
    description = data.get('description')
    price = data.get('price')
    category_id = data.get('category_id')

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('UPDATE Products SET name = ?, description = ?, price = ?, category_id = ? WHERE product_id = ?',
                   (name, description, price, category_id, product_id))
    conn.commit()
    changes = cursor.rowcount
    conn.close()

    return jsonify({'message': 'Product updated', 'changes': changes})

# Delete Product
@app.route('/api/products/<int:product_id>', methods=['DELETE'])
def delete_product(product_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM Products WHERE product_id = ?', (product_id,))
    conn.commit()
    changes = cursor.rowcount
    conn.close()

    return jsonify({'message': 'Product deleted', 'changes': changes})

# 5. Advanced Queries
@app.route('/api/dbms/queries/complex', methods=['GET'])
def complex_queries():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT
            p.name,
            p.price,
            c.name as category,
            s.store_name
        FROM Products p
        JOIN Categories c ON p.category_id = c.category_id
        JOIN Sellers s ON p.seller_id = s.seller_id
        ORDER BY p.price DESC
    ''')
    rows = cursor.fetchall()
    conn.close()

    results = [dict(row) for row in rows]
    return jsonify(results)

# Get categories
@app.route('/api/categories', methods=['GET'])
def get_categories():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM Categories')
    rows = cursor.fetchall()
    conn.close()

    categories = [dict(row) for row in rows]
    return jsonify(categories)

# Get sellers
@app.route('/api/sellers', methods=['GET'])
def get_sellers():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM Sellers')
    rows = cursor.fetchall()
    conn.close()

    sellers = [dict(row) for row in rows]
    return jsonify(sellers)

# User registration
@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    role = data.get('role')

    hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('INSERT INTO Users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
                   (username, email, hashed_password, role))
    user_id = cursor.lastrowid

    # If seller, create seller record
    if role == 'seller':
        store_name = f"{username}'s Store"
        cursor.execute('INSERT INTO Sellers (user_id, store_name) VALUES (?, ?)', (user_id, store_name))

    conn.commit()
    conn.close()

    return jsonify({'message': 'User registered successfully', 'user_id': user_id})

# User login
@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM Users WHERE email = ?', (email,))
    user = cursor.fetchone()
    conn.close()

    if not user:
        return jsonify({'error': 'Invalid credentials'}), 401

    if not bcrypt.checkpw(password.encode('utf-8'), user['password_hash'].encode('utf-8')):
        return jsonify({'error': 'Invalid credentials'}), 401

    return jsonify({
        'message': 'Login successful',
        'user': {
            'user_id': user['user_id'],
            'username': user['username'],
            'email': user['email'],
            'role': user['role']
        }
    })

# Cart routes

# Add to cart
@app.route('/api/cart/add', methods=['POST'])
def add_to_cart():
    data = request.get_json()
    user_id = data.get('user_id')
    product_id = data.get('product_id')
    quantity = data.get('quantity', 1)

    conn = get_db()
    cursor = conn.cursor()

    # Check if item already in cart
    cursor.execute('SELECT * FROM Cart WHERE user_id = ? AND product_id = ?', (user_id, product_id))
    row = cursor.fetchone()

    if row:
        # Update quantity
        cursor.execute('UPDATE Cart SET quantity = quantity + ? WHERE cart_id = ?', (quantity, row['cart_id']))
        cart_id = row['cart_id']
    else:
        # Insert new
        cursor.execute('INSERT INTO Cart (user_id, product_id, quantity) VALUES (?, ?, ?)', (user_id, product_id, quantity))
        cart_id = cursor.lastrowid

    conn.commit()
    conn.close()

    return jsonify({'message': 'Added to cart', 'cart_id': cart_id})

# Get cart
@app.route('/api/cart/<int:user_id>', methods=['GET'])
def get_cart(user_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT c.cart_id, c.quantity, c.added_at, p.product_id, p.name, p.price, p.description
        FROM Cart c
        JOIN Products p ON c.product_id = p.product_id
        WHERE c.user_id = ?
    ''', (user_id,))
    rows = cursor.fetchall()
    conn.close()

    cart_items = [dict(row) for row in rows]
    return jsonify(cart_items)

# Update cart item
@app.route('/api/cart/update', methods=['PUT'])
def update_cart():
    data = request.get_json()
    cart_id = data.get('cart_id')
    quantity = data.get('quantity')

    if quantity <= 0:
        return jsonify({'error': 'Quantity must be positive'}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('UPDATE Cart SET quantity = ? WHERE cart_id = ?', (quantity, cart_id))
    conn.commit()
    changes = cursor.rowcount
    conn.close()

    return jsonify({'message': 'Cart updated', 'changes': changes})

# Remove from cart
@app.route('/api/cart/remove/<int:cart_id>', methods=['DELETE'])
def remove_from_cart(cart_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM Cart WHERE cart_id = ?', (cart_id,))
    conn.commit()
    changes = cursor.rowcount
    conn.close()

    return jsonify({'message': 'Removed from cart', 'changes': changes})

# Order routes

# Place order
@app.route('/api/orders', methods=['POST'])
def place_order():
    data = request.get_json()
    user_id = data.get('user_id')

    conn = get_db()
    cursor = conn.cursor()

    # Get cart items for the user
    cursor.execute('''
        SELECT c.cart_id, c.quantity, p.product_id, p.name, p.price
        FROM Cart c
        JOIN Products p ON c.product_id = p.product_id
        WHERE c.user_id = ?
    ''', (user_id,))
    cart_items = cursor.fetchall()

    if not cart_items:
        conn.close()
        return jsonify({'error': 'Cart is empty'}), 400

    # Calculate total
    total_amount = sum(item['price'] * item['quantity'] for item in cart_items)

    # Insert order
    cursor.execute('INSERT INTO Orders (user_id, total_amount) VALUES (?, ?)', (user_id, total_amount))
    order_id = cursor.lastrowid

    # Insert order items
    for item in cart_items:
        cursor.execute('INSERT INTO Order_Items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
                       (order_id, item['product_id'], item['quantity'], item['price']))

    # Clear cart
    cursor.execute('DELETE FROM Cart WHERE user_id = ?', (user_id,))

    conn.commit()
    conn.close()

    return jsonify({
        'message': 'Order placed successfully',
        'order_id': order_id,
        'total_amount': total_amount
    })

# Get user orders
@app.route('/api/orders/<int:user_id>', methods=['GET'])
def get_user_orders(user_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        SELECT o.order_id, o.order_date, o.total_amount, o.status,
               GROUP_CONCAT(p.name || ' (x' || oi.quantity || ')') AS products
        FROM Orders o
        LEFT JOIN Order_Items oi ON o.order_id = oi.order_id
        LEFT JOIN Products p ON oi.product_id = p.product_id
        WHERE o.user_id = ?
        GROUP BY o.order_id
        ORDER BY o.order_date DESC
    ''', (user_id,))
    rows = cursor.fetchall()
    conn.close()

    orders = [dict(row) for row in rows]
    return jsonify(orders)

# Serve frontend
@app.route('/')
def index():
    return send_from_directory('../frontend', 'index.html')

if __name__ == '__main__':
    port = find_available_port(PORT)
    print(f'Mini Amazon server running on http://localhost:{port}')
    app.run(host='0.0.0.0', port=port, debug=True)