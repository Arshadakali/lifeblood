-- ========================================================
-- LifeBlood Database Initialization Schema (Microsoft SQL Server / SSMS)
-- Copy and execute this script inside SQL Server Management Studio (SSMS)
-- ========================================================

-- Create Database (Uncomment if you haven't created the DB in SSMS yet)
-- CREATE DATABASE lifeblood;
-- GO
-- USE lifeblood;
-- GO

-- Drop existing tables in reverse dependency order if resetting
IF OBJECT_ID('lb_blood_bags', 'U') IS NOT NULL DROP TABLE lb_blood_bags;
IF OBJECT_ID('lb_donations', 'U') IS NOT NULL DROP TABLE lb_donations;
IF OBJECT_ID('lb_requests', 'U') IS NOT NULL DROP TABLE lb_requests;
IF OBJECT_ID('lb_inventory', 'U') IS NOT NULL DROP TABLE lb_inventory;
IF OBJECT_ID('lb_staff', 'U') IS NOT NULL DROP TABLE lb_staff;
IF OBJECT_ID('lb_hospitals', 'U') IS NOT NULL DROP TABLE lb_hospitals;
IF OBJECT_ID('lb_donors', 'U') IS NOT NULL DROP TABLE lb_donors;

-- 1. Donors Table
CREATE TABLE lb_donors (
    id NVARCHAR(50) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    bloodType NVARCHAR(5) NOT NULL,
    contact NVARCHAR(50) NOT NULL,
    dob DATE NOT NULL,
    eligibility NVARCHAR(50) NOT NULL DEFAULT 'eligible'
);

-- 2. Hospitals Table
CREATE TABLE lb_hospitals (
    id NVARCHAR(50) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    location NVARCHAR(100) NOT NULL,
    contact NVARCHAR(50) NOT NULL
);

-- 3. Staff Table
CREATE TABLE lb_staff (
    id NVARCHAR(50) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    role NVARCHAR(100) NOT NULL,
    department NVARCHAR(100) NOT NULL,
    salary INT NOT NULL
);

-- 4. Inventory Table
CREATE TABLE lb_inventory (
    id NVARCHAR(50) PRIMARY KEY,
    bloodType NVARCHAR(5) UNIQUE NOT NULL,
    unitsAvailable INT NOT NULL DEFAULT 0,
    expiryDate DATE
);

-- 5. Donations Table
CREATE TABLE lb_donations (
    id NVARCHAR(50) PRIMARY KEY,
    donorId NVARCHAR(50) NOT NULL,
    hospitalId NVARCHAR(50) NOT NULL,
    units INT NOT NULL DEFAULT 1,
    date DATE NOT NULL
);

-- 6. Requests Table
CREATE TABLE lb_requests (
    id NVARCHAR(50) PRIMARY KEY,
    hospitalId NVARCHAR(50) NOT NULL,
    bloodType NVARCHAR(5) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    urgency NVARCHAR(50) NOT NULL DEFAULT 'normal',
    status NVARCHAR(50) NOT NULL DEFAULT 'pending',
    createdAt DATETIME2 NOT NULL DEFAULT GETDATE()
);

-- 7. Blood Bags Table
CREATE TABLE lb_blood_bags (
    id NVARCHAR(50) PRIMARY KEY,
    bloodType NVARCHAR(5) NOT NULL,
    donorId NVARCHAR(50),
    donorName NVARCHAR(100),
    source NVARCHAR(50) NOT NULL,
    units INT NOT NULL DEFAULT 1,
    donationDate DATE NOT NULL,
    expiryDate DATE NOT NULL,
    supplier NVARCHAR(100)
);

-- Seed Initial Mock Data
INSERT INTO lb_donors (id, name, bloodType, contact, dob, eligibility) VALUES
('1', 'John Smith', 'A+', '555-0101', '1990-05-15', 'eligible'),
('2', 'Sarah Johnson', 'O-', '555-0102', '1988-11-23', 'eligible'),
('3', 'Michael Chen', 'B+', '555-0103', '1995-02-10', 'eligible');

INSERT INTO lb_hospitals (id, name, location, contact) VALUES
('1', 'City General Hospital', 'Downtown', '555-2201'),
('2', 'St. Mary''s Medical Center', 'Eastside', '555-2202'),
('3', 'Memorial Hospital', 'Westside', '555-2203');

INSERT INTO lb_staff (id, name, role, department, salary) VALUES
('1', 'Dr. Amanda Ross', 'Medical Director', 'Hematology', 120000),
('2', 'Sarah Jenkins', 'Head Nurse', 'Donation Clinic', 75000),
('3', 'Robert Vance', 'Lab Technician', 'Inventory Control', 65000);

INSERT INTO lb_inventory (id, bloodType, unitsAvailable, expiryDate) VALUES
('1', 'A+', 25, '2026-07-15'),
('2', 'O-', 18, '2026-06-28'),
('3', 'B+', 32, '2026-08-10'),
('4', 'AB+', 15, '2026-07-22');

INSERT INTO lb_donations (id, donorId, hospitalId, units, date) VALUES
('1', '1', '1', 2, '2026-05-20'),
('2', '2', '2', 1, '2026-05-18'),
('3', '3', '3', 2, '2026-05-15'),
('4', '1', '2', 1, '2026-05-10');

INSERT INTO lb_requests (id, hospitalId, bloodType, quantity, urgency, status, createdAt) VALUES
('1', '1', 'O-', 3, 'urgent', 'pending', GETDATE()),
('2', '2', 'A+', 5, 'normal', 'pending', GETDATE());

INSERT INTO lb_blood_bags (id, bloodType, source, units, donationDate, expiryDate) VALUES
('BAG1', 'A+', 'initial_stock', 25, '2026-05-10', '2026-07-15'),
('BAG2', 'O-', 'initial_stock', 18, '2026-05-10', '2026-06-28'),
('BAG3', 'B+', 'initial_stock', 32, '2026-05-10', '2026-08-10'),
('BAG4', 'AB+', 'initial_stock', 15, '2026-05-10', '2026-07-22');
