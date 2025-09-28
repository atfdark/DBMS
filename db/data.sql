-- Sample Data Insertion for Mini Amazon Database

-- Insert Categories
INSERT OR IGNORE INTO Categories (name, description) VALUES
('Electronics', 'Electronic devices and gadgets'),
('Books', 'Books and publications'),
('Clothing', 'Apparel and fashion items'),
('Home & Garden', 'Home improvement and garden supplies'),
('Sports', 'Sports equipment and accessories');

-- Insert Users
-- Passwords are: buyerpassword, sellerpassword
INSERT OR IGNORE INTO Users (user_id, username, email, password_hash, role) VALUES
(1, 'buyer1', 'buyer@example.com', '$2a$10$sdsNlUaXgvVEEWL0KEBFgO52VruF/GjrLg.kvaWNxU5kBfK8W135S', 'buyer'),
(2, 'seller1', 'seller@example.com', '$2a$10$CQY8YBwwWpLofVo7Qmun6uKAn66Wf3CU0KyM.FRLDLfn6XL8qd2.K', 'seller');

-- Insert Sellers
INSERT OR IGNORE INTO Sellers (seller_id, user_id, store_name) VALUES
(1, 2, 'Super Electronics');

-- Insert Products
INSERT OR IGNORE INTO Products (product_id, name, description, price, category_id, seller_id) VALUES
(1, 'Laptop', 'A high-performance laptop', 75000.00, 1, 1),
(2, 'Smartphone', 'A latest model smartphone', 50000.00, 1, 1),
(3, 'T-shirt', 'A comfortable cotton t-shirt', 800.00, 3, 1),
(4, 'The Great Gatsby', 'A classic novel', 500.00, 2, 1),
(5, 'Saree', 'A traditional Indian garment for women', 2500.00, 3, 1),
(6, 'Kurta', 'A traditional Indian garment for men', 1200.00, 3, 1),
(7, 'Biryani Masala', 'A blend of spices for making biryani', 150.00, 4, 1),
(8, 'Cricket Bat', 'A high-quality cricket bat', 3500.00, 5, 1),
(9, 'Pressure Cooker', 'A kitchen appliance for fast cooking', 1800.00, 4, 1),
(10, 'To Kill a Mockingbird', 'A Pulitzer Prize-winning novel', 600.00, 2, 1);
