-- Yeni kurulumlar için başlangıç şeması. Mevcut veritabanına gelişigüzel uygulamayın.
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(160) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('user','dealer') NOT NULL DEFAULT 'user',
    avatar LONGTEXT NULL,
    theme VARCHAR(40) NOT NULL DEFAULT 'blue',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cars (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    brand VARCHAR(100) NOT NULL,
    model VARCHAR(140) NOT NULL,
    year INT NOT NULL,
    generation VARCHAR(180) NULL,
    engine VARCHAR(200) NOT NULL,
    fuel VARCHAR(80) NOT NULL,
    transmission VARCHAR(60) NOT NULL,
    current_km INT UNSIGNED NOT NULL DEFAULT 0,
    plate VARCHAR(30) NOT NULL,
    image VARCHAR(255) NULL,
    power VARCHAR(150) NULL,
    torque VARCHAR(200) NULL,
    fuel_consumption VARCHAR(150) NULL,
    tire_size VARCHAR(100) NULL,
    triger_km VARCHAR(150) NULL,
    gearbox_oil_km VARCHAR(150) NULL,
    inspection_date DATE NULL,
    insurance_date DATE NULL,
    kasko_date DATE NULL,
    expertise_date DATE NULL,
    expertise_data LONGTEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user (user_id),
    CONSTRAINT fk_cars_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS car_maintenances (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    car_id INT UNSIGNED NOT NULL,
    maint_type VARCHAR(100) NOT NULL,
    maint_date DATE NOT NULL,
    maint_km INT UNSIGNED NOT NULL DEFAULT 0,
    note TEXT NULL,
    UNIQUE KEY uq_car_maintenance_type (car_id, maint_type),
    CONSTRAINT fk_maint_car FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS car_accidents (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    car_id INT UNSIGNED NOT NULL,
    accident_date DATE NOT NULL,
    description TEXT NULL,
    photos LONGTEXT NULL,
    INDEX idx_car_accidents (car_id),
    CONSTRAINT fk_accidents_car FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_session_user (user_id)
);
