CREATE DATABASE IF NOT EXISTS fashion_loft CHARACTER SET utf8mb4;
USE fashion_loft;

CREATE TABLE IF NOT EXISTS products (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    gender ENUM('Men','Women') NOT NULL,
    category ENUM('Casual','Formal') NOT NULL,
    price DECIMAL(10,2) UNSIGNED NOT NULL,
    stock INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

INSERT IGNORE INTO products (slug, name, description, gender, category, price, stock) VALUES
('linen-shirt', 'Relaxed Linen Shirt', 'A breathable linen shirt with a relaxed fit.', 'Men', 'Casual', 2490, 12),
('tailored-blazer', 'Tailored Blazer', 'A structured blazer with a single-button closure.', 'Women', 'Formal', 5490, 8),
('straight-leg-trousers', 'Straight-Leg Trousers', 'Clean lines and a straight fit for formal occasions.', 'Men', 'Formal', 3290, 10),
('cotton-dress', 'Cotton Day Dress', 'An easy cotton dress for everyday wear.', 'Women', 'Casual', 2890, 6);
