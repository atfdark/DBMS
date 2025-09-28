// API Base URL
const API_BASE = 'http://localhost:3001/api';

// DOM Elements
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
const authSection = document.getElementById('authSection');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const productsSection = document.getElementById('productsSection');
const adminSection = document.getElementById('adminSection');
const productsContainer = document.getElementById('productsContainer');

// Auth Forms
const loginFormData = document.getElementById('loginFormData');
const registerFormData = document.getElementById('registerFormData');
const loginMessage = document.getElementById('loginMessage');
const registerMessage = document.getElementById('registerMessage');

// Admin elements
const tabBtns = document.querySelectorAll('.tab-btn');
const crudTab = document.getElementById('crudTab');
const viewsTab = document.getElementById('viewsTab');
const queriesTab = document.getElementById('queriesTab');

// Modal
const createProductModal = document.getElementById('createProductModal');
const createProductForm = document.getElementById('createProductForm');
const cartModal = document.getElementById('cartModal');
const cartItems = document.getElementById('cartItems');
const cartTotal = document.getElementById('cartTotal');
const cartCount = document.getElementById('cartCount');
const placeOrderBtn = document.getElementById('placeOrderBtn');
const closeModal = document.querySelectorAll('.close');

// Current user
let currentUser = null;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    initTables();
    loadProducts();
    loadCategoriesAndSellers();
});

// Initialize missing database tables
async function initTables() {
    try {
        const response = await fetch(`${API_BASE}/init-tables`, {
            method: 'POST'
        });
        const data = await response.json();
        console.log('Table initialization:', data.message);
    } catch (error) {
        console.error('Error initializing tables:', error);
    }
}

// Event Listeners
loginBtn.addEventListener('click', () => {
    authSection.classList.remove('hidden');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
});

registerBtn.addEventListener('click', () => {
    authSection.classList.remove('hidden');
    registerForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
});

document.getElementById('cartBtn').addEventListener('click', () => {
    if (!currentUser) {
        alert('Please login to view cart');
        return;
    }
    loadCart();
    cartModal.classList.remove('hidden');
});

placeOrderBtn.addEventListener('click', () => {
    placeOrder();
});


// Auth form submissions
loginFormData.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();
        if (response.ok) {
            currentUser = data.user;
            loginMessage.textContent = 'Login successful!';
            loginMessage.style.color = 'green';
            authSection.classList.add('hidden');

            if (currentUser.role === 'seller') {
                adminSection.classList.remove('hidden');
            }
            updateCartCount();
        } else {
            loginMessage.textContent = data.error;
            loginMessage.style.color = 'red';
        }
    } catch (error) {
        loginMessage.textContent = 'Login failed';
        loginMessage.style.color = 'red';
    }
});

registerFormData.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;
    const role = document.getElementById('regRole').value;

    try {
        const response = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password, role })
        });

        const data = await response.json();
        if (response.ok) {
            registerMessage.textContent = 'Registration successful! Please login.';
            registerMessage.style.color = 'green';
            registerFormData.reset();
        } else {
            registerMessage.textContent = data.error;
            registerMessage.style.color = 'red';
        }
    } catch (error) {
        registerMessage.textContent = 'Registration failed';
        registerMessage.style.color = 'red';
    }
});

// Load products
async function loadProducts() {
    try {
        const response = await fetch(`${API_BASE}/products`);
        const products = await response.json();
        displayProducts(products);
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

// Display products
function displayProducts(products) {
    productsContainer.innerHTML = '';

    if (products.length === 0) {
        productsContainer.innerHTML = '<p>No products available.</p>';
        return;
    }

    products.forEach(product => {
        const productCard = document.createElement('div');
        productCard.className = 'product-card';

        productCard.innerHTML = `
            <div class="product-info">
                <div class="product-name">${product.name}</div>
                <div class="product-description">${product.description || 'No description'}</div>
                <div class="product-price">₹${product.price}</div>
                <div class="product-meta">
                    <span>Category: ${product.category_name}</span>
                    <span>Store: ${product.store_name}</span>
                </div>
                <button class="add-to-cart-btn" data-product-id="${product.product_id}">Add to Cart</button>
            </div>
        `;

        // Add event listener for add to cart
        const addBtn = productCard.querySelector('.add-to-cart-btn');
        addBtn.addEventListener('click', () => addToCart(product.product_id));

        productsContainer.appendChild(productCard);
    });
}

// Load categories and sellers for forms
async function loadCategoriesAndSellers() {
    try {
        const [categoriesRes, sellersRes] = await Promise.all([
            fetch(`${API_BASE}/categories`),
            fetch(`${API_BASE}/sellers`)
        ]);

        const categories = await categoriesRes.json();
        const sellers = await sellersRes.json();

        populateSelect('productCategory', categories, 'name');
        populateSelect('productSeller', sellers, 'store_name');
    } catch (error) {
        console.error('Error loading categories/sellers:', error);
    }
}

function populateSelect(selectId, data, displayField) {
    const select = document.getElementById(selectId);
    select.innerHTML = '<option value="">Select...</option>';

    data.forEach(item => {
        const option = document.createElement('option');
        option.value = item.category_id || item.seller_id;
        option.textContent = item[displayField];
        select.appendChild(option);
    });
}

// Tab switching
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.add('hidden');
        });

        const tabId = btn.dataset.tab + 'Tab';
        document.getElementById(tabId).classList.remove('hidden');
    });
});

// CRUD Operations
document.getElementById('createProductBtn').addEventListener('click', () => {
    createProductModal.classList.remove('hidden');
});

document.getElementById('viewProductsBtn').addEventListener('click', async () => {
    try {
        const response = await fetch(`${API_BASE}/products`);
        const products = await response.json();
        displayResults('crudResults', products, 'Products');
    } catch (error) {
        console.error('Error loading products:', error);
    }
});

// Create product form
createProductForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const productData = {
        name: document.getElementById('productName').value,
        description: document.getElementById('productDescription').value,
        price: parseFloat(document.getElementById('productPrice').value),
        category_id: parseInt(document.getElementById('productCategory').value),
        seller_id: parseInt(document.getElementById('productSeller').value)
    };

    try {
        const response = await fetch(`${API_BASE}/products`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(productData)
        });

        const data = await response.json();
        if (response.ok) {
            alert('Product created successfully!');
            createProductForm.reset();
            createProductModal.classList.add('hidden');
            loadProducts(); // Refresh products
        } else {
            alert('Error creating product: ' + data.error);
        }
    } catch (error) {
        alert('Error creating product');
    }
});


// Cart functions
async function addToCart(productId) {
    if (!currentUser) {
        alert('Please login to add items to cart');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/cart/add`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: currentUser.user_id, product_id: productId, quantity: 1 })
        });

        const data = await response.json();
        if (response.ok) {
            alert('Added to cart');
            updateCartCount();
        } else {
            alert('Error: ' + data.error);
        }
    } catch (error) {
        alert('Error adding to cart');
    }
}

async function loadCart() {
    try {
        const response = await fetch(`${API_BASE}/cart/${currentUser.user_id}`);
        const items = await response.json();

        cartItems.innerHTML = '';
        let total = 0;

        if (items.length === 0) {
            cartItems.innerHTML = '<p>Your cart is empty</p>';
        } else {
            items.forEach(item => {
                const itemDiv = document.createElement('div');
                itemDiv.className = 'cart-item';
                itemDiv.innerHTML = `
                    <div>${item.name} - ₹${item.price} x ${item.quantity} = ₹${item.price * item.quantity}</div>
                    <button class="remove-btn" data-cart-id="${item.cart_id}">Remove</button>
                `;
                cartItems.appendChild(itemDiv);
                total += item.price * item.quantity;

                // Add remove listener
                itemDiv.querySelector('.remove-btn').addEventListener('click', () => removeFromCart(item.cart_id));
            });
        }

        cartTotal.textContent = `Total: ₹${total}`;
    } catch (error) {
        console.error('Error loading cart:', error);
    }
}

async function removeFromCart(cartId) {
    try {
        const response = await fetch(`${API_BASE}/cart/remove/${cartId}`, {
            method: 'DELETE'
        });

        const data = await response.json();
        if (response.ok) {
            loadCart();
            updateCartCount();
        } else {
            alert('Error: ' + data.error);
        }
    } catch (error) {
        alert('Error removing item');
    }
}


async function updateCartCount() {
    if (!currentUser) {
        cartCount.textContent = '0';
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/cart/${currentUser.user_id}`);
        const items = await response.json();
        cartCount.textContent = items.length;
    } catch (error) {
        cartCount.textContent = '0';
    }
}

async function placeOrder() {
    if (!currentUser) {
        alert('Please login to place an order');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: currentUser.user_id })
        });

        const data = await response.json();
        if (response.ok) {
            alert(`Order placed successfully! Order ID: ${data.order_id}, Total: ₹${data.total_amount}`);
            cartModal.classList.add('hidden');
            updateCartCount();
        } else {
            alert('Error placing order: ' + data.error);
        }
    } catch (error) {
        alert('Error placing order');
    }
}

// Display results helper
function displayResults(containerId, data, title) {
    const container = document.getElementById(containerId);
    container.innerHTML = `<h4>${title}</h4>`;

    if (data.length === 0) {
        container.innerHTML += '<p>No data found.</p>';
        return;
    }

    data.forEach(item => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'result-item';
        itemDiv.innerHTML = '<pre>' + JSON.stringify(item, null, 2) + '</pre>';
        container.appendChild(itemDiv);
    });
}

// Modal close
closeModal.forEach(close => {
    close.addEventListener('click', () => {
        createProductModal.classList.add('hidden');
        cartModal.classList.add('hidden');
    });
});

window.addEventListener('click', (e) => {
    if (e.target === createProductModal) {
        createProductModal.classList.add('hidden');
    }
    if (e.target === cartModal) {
        cartModal.classList.add('hidden');
    }
});