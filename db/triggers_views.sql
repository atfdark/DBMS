-- Triggers, Views, and Procedures for Mini Amazon Database

-- Views

-- 1. Active Products View
CREATE VIEW Active_Products AS
SELECT
    p.product_id,
    p.name,
    p.description,
    p.price,
    c.name AS category_name,
    s.store_name,
    i.quantity,
    AVG(r.rating) AS avg_rating,
    COUNT(r.review_id) AS review_count
FROM Products p
JOIN Categories c ON p.category_id = c.category_id
JOIN Sellers s ON p.seller_id = s.seller_id
JOIN Inventory i ON p.product_id = i.product_id
LEFT JOIN Reviews r ON p.product_id = r.product_id
WHERE i.quantity > 0
GROUP BY p.product_id, p.name, p.description, p.price, c.name, s.store_name, i.quantity;

-- 2. User Order Summary View
CREATE VIEW User_Order_Summary AS
SELECT
    u.user_id,
    u.username,
    u.email,
    COUNT(o.order_id) AS total_orders,
    SUM(o.total_amount) AS total_spent,
    AVG(o.total_amount) AS avg_order_value,
    MAX(o.order_date) AS last_order_date
FROM Users u
LEFT JOIN Orders o ON u.user_id = o.user_id
WHERE u.role = 'buyer'
GROUP BY u.user_id, u.username, u.email;

-- 3. Seller Performance View
CREATE VIEW Seller_Performance AS
SELECT
    s.seller_id,
    s.store_name,
    u.username AS seller_username,
    COUNT(DISTINCT p.product_id) AS products_listed,
    SUM(oi.quantity) AS total_units_sold,
    SUM(oi.quantity * oi.price) AS total_revenue,
    AVG(r.rating) AS avg_product_rating
FROM Sellers s
JOIN Users u ON s.user_id = u.user_id
LEFT JOIN Products p ON s.seller_id = p.seller_id
LEFT JOIN Order_Items oi ON p.product_id = oi.product_id
LEFT JOIN Reviews r ON p.product_id = r.product_id
GROUP BY s.seller_id, s.store_name, u.username;

-- 4. Order Details View
CREATE VIEW Order_Details AS
SELECT
    o.order_id,
    o.order_date,
    o.status,
    o.total_amount,
    u.username AS customer_name,
    a.street || ', ' || a.city || ', ' || a.state || ' ' || a.zip_code AS shipping_address,
    p.method AS payment_method,
    p.status AS payment_status,
    GROUP_CONCAT(pr.name || ' (x' || oi.quantity || ' @ $' || oi.price || ')') AS products
FROM Orders o
JOIN Users u ON o.user_id = u.user_id
JOIN Addresses a ON o.shipping_address_id = a.address_id
LEFT JOIN Payments p ON o.order_id = p.order_id
LEFT JOIN Order_Items oi ON o.order_id = oi.order_id
LEFT JOIN Products pr ON oi.product_id = pr.product_id
GROUP BY o.order_id;

-- Triggers

-- 1. Trigger to update inventory after order placement
CREATE TRIGGER update_inventory_after_order
AFTER INSERT ON Order_Items
FOR EACH ROW
BEGIN
    UPDATE Inventory
    SET quantity = quantity - NEW.quantity,
        last_updated = CURRENT_TIMESTAMP
    WHERE product_id = NEW.product_id;
END;

-- 2. Trigger to update seller rating after new review
CREATE TRIGGER update_seller_rating_after_review
AFTER INSERT ON Reviews
FOR EACH ROW
BEGIN
    UPDATE Sellers
    SET rating = (
        SELECT AVG(r.rating)
        FROM Reviews r
        JOIN Products p ON r.product_id = p.product_id
        WHERE p.seller_id = Sellers.seller_id
    )
    WHERE seller_id IN (
        SELECT p.seller_id
        FROM Products p
        WHERE p.product_id = NEW.product_id
    );
END;

-- 3. Trigger to prevent negative inventory
CREATE TRIGGER prevent_negative_inventory
BEFORE UPDATE ON Inventory
FOR EACH ROW
WHEN NEW.quantity < 0
BEGIN
    SELECT RAISE(ABORT, 'Inventory cannot be negative');
END;

-- 4. Trigger to log order status changes
CREATE TABLE Order_Status_Log (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    old_status VARCHAR(20),
    new_status VARCHAR(20),
    changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES Orders(order_id)
);

CREATE TRIGGER log_order_status_change
AFTER UPDATE OF status ON Orders
FOR EACH ROW
WHEN OLD.status != NEW.status
BEGIN
    INSERT INTO Order_Status_Log (order_id, old_status, new_status)
    VALUES (NEW.order_id, OLD.status, NEW.status);
END;

-- 5. Trigger to update product last_updated on inventory change
CREATE TRIGGER update_product_timestamp
AFTER UPDATE ON Inventory
FOR EACH ROW
BEGIN
    UPDATE Products
    SET created_at = created_at  -- This will trigger the ON UPDATE CURRENT_TIMESTAMP if set
    WHERE product_id = NEW.product_id;
END;

-- Note: SQLite doesn't support stored procedures like MySQL/PostgreSQL
-- For complex logic, use application code or multiple triggers

-- Example of complex trigger: Auto-cancel unpaid orders after 30 days
CREATE TRIGGER auto_cancel_unpaid_orders
AFTER UPDATE OF payment_date ON Payments
FOR EACH ROW
WHEN NEW.status = 'pending' AND
     julianday('now') - julianday(NEW.payment_date) > 30
BEGIN
    UPDATE Orders
    SET status = 'cancelled'
    WHERE order_id = NEW.order_id;

    -- Restore inventory
    UPDATE Inventory
    SET quantity = quantity + (
        SELECT SUM(oi.quantity)
        FROM Order_Items oi
        WHERE oi.order_id = NEW.order_id
    )
    WHERE product_id IN (
        SELECT oi.product_id
        FROM Order_Items oi
        WHERE oi.order_id = NEW.order_id
    );
END;

-- Indexes for better performance (additional to schema.sql)
CREATE INDEX idx_order_items_product ON Order_Items(product_id);
CREATE INDEX idx_orders_date ON Orders(order_date);
CREATE INDEX idx_payments_status ON Payments(status);
CREATE INDEX idx_inventory_quantity ON Inventory(quantity);