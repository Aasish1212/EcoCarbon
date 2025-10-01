-- Create database
CREATE DATABASE IF NOT EXISTS carbon_credits_db;
USE carbon_credits_db;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Carbon credits table
CREATE TABLE IF NOT EXISTS carbon_credits (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    type ENUM('Reforestation', 'Wind Energy', 'Solar Power', 'Other') NOT NULL,
    location VARCHAR(100) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    quantity INT NOT NULL,
    image_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    credit_id INT NOT NULL,
    quantity INT NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (credit_id) REFERENCES carbon_credits(id)
);

-- Insert sample carbon credits
INSERT INTO carbon_credits (title, description, type, location, price, quantity, image_url) VALUES
('Amazon Rainforest Initiative', 'Supporting reforestation efforts in the Brazilian Amazon basin.', 'Reforestation', 'Brazil', 15.50, 10000, 'reforestation.jpg'),
('North Sea Wind Farm', 'Funding renewable wind energy generation in the North Sea.', 'Wind Energy', 'Netherlands', 18.75, 5000, 'wind_farm.jpg'),
('Sahel Solar Project', 'Providing clean solar energy to communities in the Sahel region.', 'Solar Power', 'Senegal', 12.25, 7500, 'solar_project.jpg');