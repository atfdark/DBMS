-- Advanced Queries and Demonstrations for Mini Amazon Database

-- 1. Total sales per category
SELECT
    c.name AS category_name,
    COUNT(oi.order_item_id) AS total_items_sold,
    SUM(oi.quantity * oi.price) AS total_sales,
    AVG(oi.price) AS avg_item_price
FROM Categories c
LEFT JOIN Products p ON c.category_id = p.category_id
LEFT JOIN Order_Items oi ON p.product_id = oi.product_id
GROUP BY c.category_id, c.name
ORDER BY total_sales DESC;

-- 2. Top-selling products
SELECT
    p.name AS product_name,
    c.name AS category_name,
    SUM(oi.quantity) AS total_quantity_sold,
    SUM(oi.quantity * oi.price) AS total_revenue,
    AVG(r.rating) AS avg_rating,
    COUNT(r.review_id) AS review_count
FROM Products p
JOIN Categories c ON p.category_id = c.category_id
LEFT JOIN Order_Items oi ON p.product_id = oi.product_id
LEFT JOIN Reviews r ON p.product_id = r.product_id
GROUP BY p.product_id, p.name, c.name
ORDER BY total_quantity_sold DESC
LIMIT 10;

-- 3. User order history with details
SELECT
    u.username,
    o.order_id,
    o.order_date,
    o.status,
    o.total_amount,
    GROUP_CONCAT(p.name || ' (x' || oi.quantity || ')') AS products_ordered,
    a.street || ', ' || a.city || ', ' || a.state || ' ' || a.zip_code AS shipping_address
FROM Users u
JOIN Orders o ON u.user_id = o.user_id
JOIN Order_Items oi ON o.order_id = oi.order_id
JOIN Products p ON oi.product_id = p.product_id
JOIN Addresses a ON o.shipping_address_id = a.address_id
GROUP BY o.order_id
ORDER BY u.username, o.order_date DESC;

-- 4. Monthly sales report
SELECT
    strftime('%Y-%m', o.order_date) AS month,
    COUNT(DISTINCT o.order_id) AS total_orders,
    COUNT(oi.order_item_id) AS total_items,
    SUM(o.total_amount) AS total_revenue,
    AVG(o.total_amount) AS avg_order_value
FROM Orders o
LEFT JOIN Order_Items oi ON o.order_id = oi.order_id
WHERE o.status = 'delivered'
GROUP BY strftime('%Y-%m', o.order_date)
ORDER BY month DESC;

-- 5. Seller performance
SELECT
    s.store_name,
    u.username AS seller_username,
    COUNT(DISTINCT p.product_id) AS products_offered,
    SUM(oi.quantity) AS total_units_sold,
    SUM(oi.quantity * oi.price) AS total_sales,
    AVG(r.rating) AS avg_product_rating
FROM Sellers s
JOIN Users u ON s.user_id = u.user_id
LEFT JOIN Products p ON s.seller_id = p.seller_id
LEFT JOIN Order_Items oi ON p.product_id = oi.product_id
LEFT JOIN Reviews r ON p.product_id = r.product_id
GROUP BY s.seller_id, s.store_name, u.username
ORDER BY total_sales DESC;

-- 6. Low inventory alert
SELECT
    p.name AS product_name,
    i.quantity AS current_stock,
    s.store_name,
    CASE
        WHEN i.quantity = 0 THEN 'Out of Stock'
        WHEN i.quantity < 10 THEN 'Low Stock'
        ELSE 'In Stock'
    END AS stock_status
FROM Products p
JOIN Inventory i ON p.product_id = i.product_id
JOIN Sellers s ON p.seller_id = s.seller_id
WHERE i.quantity < 10
ORDER BY i.quantity ASC;

-- 7. Customer lifetime value
SELECT
    u.username,
    COUNT(o.order_id) AS total_orders,
    SUM(o.total_amount) AS lifetime_value,
    AVG(o.total_amount) AS avg_order_value,
    MAX(o.order_date) AS last_order_date
FROM Users u
LEFT JOIN Orders o ON u.user_id = o.user_id
WHERE u.role = 'buyer'
GROUP BY u.user_id, u.username
ORDER BY lifetime_value DESC;

-- 8. Product recommendation based on category popularity
SELECT
    p.name AS product_name,
    c.name AS category_name,
    SUM(oi.quantity) AS category_total_sold,
    RANK() OVER (PARTITION BY c.category_id ORDER BY SUM(oi.quantity) DESC) AS rank_in_category
FROM Products p
JOIN Categories c ON p.category_id = c.category_id
LEFT JOIN Order_Items oi ON p.product_id = oi.product_id
GROUP BY p.product_id, p.name, c.category_id, c.name
ORDER BY c.name, rank_in_category;

-- 9. Pending payments
SELECT
    o.order_id,
    u.username,
    o.total_amount,
    p.method,
    p.status,
    o.order_date
FROM Orders o
JOIN Users u ON o.user_id = u.user_id
JOIN Payments p ON o.order_id = p.order_id
WHERE p.status != 'completed'
ORDER BY o.order_date DESC;

-- 10. Review analysis
SELECT
    p.name AS product_name,
    AVG(r.rating) AS avg_rating,
    COUNT(r.review_id) AS total_reviews,
    COUNT(CASE WHEN r.rating = 5 THEN 1 END) AS five_star_reviews,
    COUNT(CASE WHEN r.rating >= 4 THEN 1 END) AS positive_reviews,
    GROUP_CONCAT(r.comment, '; ') AS recent_comments
FROM Products p
LEFT JOIN Reviews r ON p.product_id = r.product_id
GROUP BY p.product_id, p.name
ORDER BY avg_rating DESC, total_reviews DESC;

-- Transaction Examples

-- Example 1: Atomic order placement with inventory update
-- This should be done in application code with transactions
-- SQL representation:
BEGIN TRANSACTION;

-- Check inventory
SELECT quantity FROM Inventory WHERE product_id = 1;
-- Assume sufficient stock

-- Insert order
INSERT INTO Orders (user_id, total_amount, shipping_address_id)
VALUES (1, 799.99, 1);

-- Insert order item
INSERT INTO Order_Items (order_id, product_id, quantity, price)
VALUES (last_insert_rowid(), 1, 1, 799.99);

-- Update inventory
UPDATE Inventory SET quantity = quantity - 1 WHERE product_id = 1;

COMMIT;

-- Example 2: Transfer payment status
BEGIN TRANSACTION;

UPDATE Payments SET status = 'completed', payment_date = CURRENT_TIMESTAMP
WHERE order_id = 1;

UPDATE Orders SET status = 'confirmed'
WHERE order_id = 1;

COMMIT;

-- Example 3: Bulk inventory update (rollback on error)
BEGIN TRANSACTION;

UPDATE Inventory SET quantity = quantity + 10 WHERE product_id = 1;
UPDATE Inventory SET quantity = quantity + 5 WHERE product_id = 2;
-- If error occurs here, all changes are rolled back
UPDATE Inventory SET quantity = quantity + 20 WHERE product_id = 3;

COMMIT;