# HarvestLink — Backend

HarvestLink is a mobile-first platform that connects small food businesses
(buyers) with farmers and produce aggregators (suppliers) through pooled bulk orders.

Buyers combine their produce requirements into shared batches, helping them
access competitive prices and share delivery costs, while giving suppliers
more predictable demand.

This repository contains the backend API for the HarvestLink MVP.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Environment Variables](#environment-variables)
- [Database](#database)
- [Running the Server](#running-the-server)
- [Authentication](#authentication)
- [API Reference](#api-reference)
    - [Orders (Buyer)](#orders-buyer)
    - [Coordinator](#coordinator)
    - [Issues](#issues)
- [Background Jobs](#background-jobs)
- [Data Models Used](#data-models-used)
- [Branch Workflow](#branch-workflow)
- [Troubleshooting](#troubleshooting)

---

## Tech Stack

- **Runtime:** Node.js (v18+)
- **Framework:** Express.js (ES Modules)
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Auth:** JWT (jsonwebtoken)
- **Jobs:** node-cron / setInterval
- **Validation:** Manual checks in controllers (Zod to be added later)

## Project Structure
backend/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── config/
│   │   └── prisma.js   # Prisma Client singleton
│   ├── middlewares/
│   │   └── auth.js # protect + authorize(temporary JWT)
│   ├── modules/
│   │   ├── orders/
│   │   │   ├── orders.service.js
│   │   │   ├── orders.controller.js
│   │   │   └── orders.routes.js
│   │   └── coordinator/
│   │       ├── coordinator.service.js
│   │       ├── coordinator.controller.js
│   │       ├── coordinator.routes.js
│   │       ├── issues.service.js
│   │       └── issues.controller.js
│   ├── jobs/
│   │   └── batchDeadline.job.js # Hourly deadline checker
│   ├── app.js  # Express app + route registration
│   └── server.js  # Server entry + job starter
├── .env           # NEVER commit this
├── .env.example   # Safe template - commit this
├── package.json
└── README.md


## Prerequisites

- Node.js v18 or higher
- npm
- PostgreSQL (local or hosted e.g. Supabase / Neon / Railway)
- Git

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/FrancisBE-web/Harvest-Link-Web-App.git
cd Harvest-Link-Web-App/backend

