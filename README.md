# Appointment Booking SaaS Platform
![Java](https://img.shields.io/badge/Java-17-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5.11-brightgreen)
![Spring Security](https://img.shields.io/badge/Spring%20Security-6.5.1-green)
![React](https://img.shields.io/badge/React-19-61DAFB)
![MySQL](https://img.shields.io/badge/MySQL-TiDB%20Cloud-blue)
![Docker](https://img.shields.io/badge/Docker-2496ED)
![License](https://img.shields.io/badge/License-Educational-lightgrey)

A full-stack multi-tenant SaaS platform that enables businesses to manage services, schedules, appointments, payments, and customer interactions while allowing customers to seamlessly discover businesses and book appointments online.

The platform supports multiple independent businesses operating within a single application through secure role-based access control, appointment management, payment processing, cloud-based media storage, and transactional email notifications.

Built using React, Spring Boot, Spring Security, JWT Authentication, MySQL (TiDB Cloud), Cloudinary, Razorpay, Brevo, and Docker. The application is deployed using Vercel (Frontend), Render (Backend), and TiDB Cloud (Database), with UptimeRobot monitoring the backend health endpoint to minimize Render cold starts and improve responsiveness.

The application is fully containerized using Docker and deployed to production with Vercel, Render, and TiDB Cloud.

---

## 🌐 Live Demo

🚀 **Website:** https://book-ease-hazel.vercel.app

Explore the live appointment booking platform with customer, business owner, and admin workflows.

## ⭐ Highlights

- Multi-Tenant SaaS Architecture
- JWT Access Token + Refresh Token Authentication
- Google OAuth2 Login
- Role-Based Access Control (Admin, Business Owner, Customer)
- Razorpay Payment Integration
- Brevo Transactional Email Integration
- Cloudinary Media Storage
- Cloud-Hosted MySQL Database (TiDB Cloud)
- Spring Security & BCrypt Password Encryption
- RESTful API Architecture
- Health Monitoring using UptimeRobot
- Docker Support
- Production Deployment on Vercel, Render, and TiDB Cloud
- Bucket4j Rate Limiting
- Reliable Email Delivery with Database Outbox + RabbitMQ Fallback

---

## ✨ Production-Ready Features

- Secure JWT Authentication with Refresh Tokens
- Multi-Tenant Architecture
- Reliable Email Delivery using the Database Outbox Pattern
- Optional RabbitMQ-based asynchronous email processing
- Automatic retry scheduling with exponential backoff
- Rate Limiting using Bucket4j
- Cloudinary media storage
- Google OAuth2 authentication
- Razorpay payment integration
- Render deployment with UptimeRobot monitoring
- Scheduled Background Jobs for Appointment & Payment Automation

---

## 🚀 Key Features

### Authentication & Security

- JWT Access Token Authentication
- Refresh Token Authentication
- Google OAuth2 Login
- Spring Security Integration
- Role-Based Access Control (RBAC)
- BCrypt Password Encryption
- HttpOnly Cookie Support
- API Rate Limiting using Bucket4j
- Request Validation using Spring Validation
- Secure Protected APIs
  
---

### Customer Features

- User Registration & Login
- Browse Businesses and Services
- Real-Time Appointment Booking
- Reschedule or Cancel Appointments
- View Appointment History
- Profile Management
- Submit Ratings and Reviews

---

### Business Owner Features

- Business Registration & Management
- Service Management
- Service Image Uploads
- Working Hours Configuration
- Holiday & Availability Management
- Approve or Reject Appointments
- Revenue Dashboard & Analytics

---

### Appointment Management

- Real-Time Slot Availability
- Appointment Scheduling
- Appointment Conflict Prevention
- Appointment Status Tracking
- Cancellation & Rescheduling Support

---

### Payments

- Razorpay Integration
- Advance Payment Collection
- Refund Workflow Support
- Secure Online Transactions

---

### Notifications

- Transactional Email Notifications
- Appointment Confirmations
- Appointment Status Updates
- User Registration Emails
- Brevo Email API Integration
- Asynchronous Email Processing using RabbitMQ (Optional)
- HTML Transactional Email Templates
- Reliable Email Delivery using Database Outbox Pattern
- Immediate Email Dispatch
- Optional RabbitMQ Queue-based Retry
- Automatic Retry Scheduler with Exponential Backoff

---

### Email Delivery Architecture

The platform implements a resilient email delivery system to maximize reliability.

- Database Outbox Pattern for durable email persistence
- Immediate email delivery attempt
- RabbitMQ-based asynchronous processing (optional)
- Automatic retry scheduler with exponential backoff
- Dead-letter handling for permanently failed emails
- SMTP and Brevo provider abstraction
  
---

### Media Management

- Cloudinary Image Storage
- Document Upload Support
- Secure Cloud-Based File Management

---

## ☁️ Infrastructure

The platform is deployed using a cloud-native architecture designed for scalability and cost-effective hosting.

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** TiDB Cloud (MySQL-Compatible Serverless Database)
- **Media Storage:** Cloudinary
- **Payments:** Razorpay
- **Transactional Emails:** Brevo
- **Monitoring:** UptimeRobot periodically invokes the `/api/health` endpoint to keep the backend responsive and reduce Render cold starts.
- **RabbitMQ** (optional) for asynchronous email processing.

---

## 🏗️ Architecture

```text
                Customer
                    │
                    ▼
        React + Vite Frontend (Vercel)
                    │
                    ▼
        Spring Boot REST API (Render)
                     │
 ┌──────┬────────────┬─────────────┬──────────────┬
 ▼      ▼            ▼             ▼              ▼
TiDB  Cloudinary   Razorpay      Brevo         UptimeRobot
Cloud                |                            │
(MySQL)              |                            ▼
                     |                       /api/health Monitoring
                     ▼
     Database Outbox + RabbitMQ (Optional)
```

---

## 🛠️ Tech Stack

### Frontend

- React.js
- Vite
- React Router
- Axios
- CSS

---

### Backend

- Java 17
- Spring Boot 3.5.11
- Spring Security 6.5.1
- Spring Data JPA
- Hibernate
- Spring Validation
- Spring Mail
- Spring Scheduler
- Bucket4j
- HikariCP
- RabbitMQ (Optional Queue Processing)
- Maven

---

### Database

- MySQL
- TiDB Cloud (Serverless MySQL-Compatible Database)

---

### Authentication

- JWT Access Tokens
- Refresh Tokens
- Google OAuth2
- BCrypt Password Encoding

---

### Third-Party Services

- Cloudinary
- Razorpay
- Brevo
- TiDB Cloud
- UptimeRobot

---

### Deployment

- Vercel (Frontend)
- Render (Backend)
- TiDB Cloud (Database)

---

### Containerization

- Docker

---

## 👥 User Roles

### CUSTOMER

- Browse Services
- Book Appointments
- Reschedule / Cancel Appointments
- Manage Bookings
- Submit Reviews

---

### BUSINESS_OWNER

- Manage Business Profile
- Manage Services
- Manage Appointments
- Manage Availability
- View Revenue Analytics

---

### ADMIN

- Manage Users
- Verify Businesses
- Monitor Platform Activity
- Moderate Reviews

---

## 🔐 Authentication Flow

```text
                 Login
                /     \
               /       \
      Email/Password   Google OAuth2
               \       /
                \     /
                 \   / 
        Access Token + Refresh Token Generated
                   │
                   ▼
        Access Token Used For API Requests
                   │
                   ▼
        Access Token Expires
                   │
                   ▼
        Refresh Token Generates New Access Token
                   │
                   ▼
        User Continues Without Re-Authentication
```

---

## 📋 Appointment Lifecycle

```text
PENDING
   │
   ▼
CONFIRMED
   │
   ▼
COMPLETED
```

Additional States

```text
CANCELLED
REJECTED
```

---

## 📂 Project Structure

```text
appointment-saas
│
├── .idea/                  # IDE configuration
├── .mvn/                   # Maven Wrapper
├── frontend/               # React + Vite Frontend
├── src/                    # Spring Boot Source Code
│   ├── main/
│   └── test/
├── target/                 # Compiled Build Artifacts
├── uploads/                # Local File Storage (Development)
│
├── .dockerignore           # Docker Ignore Rules
├── .gitattributes          # Git Attributes
├── .gitignore              # Git Ignore Rules
├── Dockerfile              # Docker Image Configuration
├── mvnw                    # Maven Wrapper (Linux/macOS)
├── mvnw.cmd                # Maven Wrapper (Windows)
├── pom.xml                 # Maven Project Configuration
└── README.md               # Project Documentation
```

---

## ⚙️ Configuration

### Backend Environment Variables

The application uses environment variables referenced inside `application.properties`.

```properties
MYSQL_URL=
MYSQL_USER=
MYSQL_PASSWORD=

JWT_SECRET=

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

MAIL_PROVIDER=
MAIL_USERNAME=
MAIL_PASSWORD=

BREVO_API_KEY=
MAIL_FROM_ADDRESS=
MAIL_FROM_NAME=

EMAIL_QUEUE_ENABLED=

RABBITMQ_HOST=
RABBITMQ_PORT=
RABBITMQ_USERNAME=
RABBITMQ_PASSWORD=
RABBITMQ_VHOST=
RABBITMQ_SSL_ENABLED=

RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

FRONTEND_URL=
```

---

### Frontend (.env)

```env
VITE_API_BASE_URL=
```

---

## 🚀 Running Locally

> **Note:** To use RabbitMQ locally, set `EMAIL_QUEUE_ENABLED=true` and ensure RabbitMQ is running. Otherwise, the application automatically falls back to the database-backed email retry scheduler.

### Clone Repository

```bash
git clone https://github.com/Vphere/appointment-saas.git
cd appointment-saas
```

---

### Backend Setup

```bash
mvn clean install
mvn spring-boot:run
```

Backend runs at:

```text
http://localhost:8080
```

---

### Frontend Setup

Open a new terminal.

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at:

```text
http://localhost:5173
```

---

## 🐳 Docker Support

Build Docker Image

```bash
docker build -t appointment-saas .
```

Run Docker Container

```bash
docker run -p 8080:8080 appointment-saas
```

---

## 📊 Monitoring & Background Processing

### Monitoring

- UptimeRobot periodically monitors the `/api/health` endpoint to reduce Render cold starts and improve backend responsiveness.

### Scheduled Background Services

- Appointment Reminder Scheduler
- Payment Timeout Scheduler
- Deposit Reminder Scheduler
- Email Retry Scheduler
- RabbitMQ Queue Processing (Optional)

---

## 📈 Planned Improvements

- Redis / Caffeine Caching
- CI/CD using GitHub Actions
- Kubernetes Deployment
- Enhanced Monitoring & Logging
- User Dispute Management
- Grafana & Prometheus Monitoring
- AI-Based Appointment Recommendations

---

## 📄 License

This project is developed for educational, portfolio, and demonstration purposes.

---

## 👨‍💻 Author

**Vaidik Patel**

Full Stack Developer passionate about building scalable backend systems, secure REST APIs, cloud-native applications, and modern full-stack web platforms using Java, Spring Boot, and React.

Feel free to raise issues, submit pull requests, or share suggestions.
