# Shift Scheduling API

A robust Node.js backend service for managing employee shift scheduling with wish preferences, built with TypeScript, Express.js, and PostgreSQL.

## Features

- **Employee Shift Management**: Assign employees to shifts with staffing requirements
- **Wish-Based Scheduling**: Employees can express shift preferences that are validated before assignment
- **Role-Based Access Control**: Admin and employee access levels
- **Schedule Locking**: Prevent modifications after effective moment using `effectiveMoment` validation
- **Inactive Period Tracking**: Manage employee leave and unavailability periods
- **Authentication**: JWT-based token authentication with 24-hour expiry
- **Database Validation**: UNIQUE constraints on employee-date-shift combinations

## Technology Stack

- **Runtime**: Node.js 18 (Alpine)
- **Language**: TypeScript 5.2
- **Framework**: Express.js 4.18
- **Database**: PostgreSQL 15
- **Testing**: Jest 29.7
- **Container**: Docker & Docker Compose

## Prerequisites

- Node.js 18+
- PostgreSQL 15+ (or Docker)
- Docker and Docker Compose

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment:
   ```bash
   cp .env.example .env
   ```

3. Start services:
   ```bash
   docker-compose up -d
   ```

4. Initialize database:
   ```bash
   npm run db:migrate
   ```

5. Start development server:
   ```bash
   npm run dev
   ```

API runs on `http://localhost:3000`

## Available Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start dev server with hot reload |
| `npm run build` | Compile TypeScript |
| `npm start` | Run compiled app |
| `npm test` | Run test suite (28 tests) |
| `npm run db:migrate` | Initialize database |
| `npm run generate-tokens` | Generate test tokens for all employees |

## Project Structure

```
src/
├── controllers/      # Request handlers
├── routes/          # API endpoints
├── db/              # Database setup & migrations
├── middleware/      # Auth & validation middleware
└── index.ts         # Entry point
```

## Database Schema

### Employees
- `employee_id`: VARCHAR(50) PRIMARY KEY
- `name`: VARCHAR(100)
- `role`: EMPLOYEE | ADMIN
- 6 employees (EMP001-EMP006, EMP005 is admin)

### Wishes
- `wish_id`: UUID PRIMARY KEY
- `employee_id`: FK to employees
- `date`: DATE
- `shift_id`: FK to shifts
- **Constraint**: UNIQUE(employee_id, date, shift_id)

### Schedules
- `id`: SERIAL PRIMARY KEY
- `date`: DATE
- `shift_id`: FK to shifts
- `employee_id`: FK to employees
- `effective_moment`: TIMESTAMP (schedule lock)
- **Constraint**: UNIQUE(date, shift_id, employee_id)

### Key Features
- **No Wish = No Assignment**: Employees must create wishes before assignment
- **2-Shift Requirement**: Schedules must have exactly 2 shifts per date
- **Inactive Periods**: Prevents assignment during leave
- **Frozen Dates**: Admin can freeze schedules to prevent modifications

## API Endpoints

### Authentication
- `POST /auth/generate-token` - Generate JWT token (public)

### Wishes
- `PUT /wishes` - Create/update wishes (supports single or array of shifts)
- `POST /wishes/bulk` - Bulk create wishes with `shiftId: [1,2]` format
- `GET /wishes` - Get wishes (employee: own, admin: all)
- `PATCH /wishes/:wishId` - Update wish status

### Schedules
- `POST /planning/assign` - Create schedule with wish validation
- `PATCH /planning/assign/:date` - Update schedule
- `PATCH /planning/bulk-assign` - Bulk assign schedules

## Testing

Run the test suite:
```bash
npm test
```

All 28 tests passing:
- Wishes: 15 tests
- Schedules: 13 tests

## Deployment

1. Build Docker image:
   ```bash
   docker build -t shift-scheduling-api .
   ```

2. Run with compose:
   ```bash
   docker-compose up
   ```

## Cleanup

Remove test data:
```bash
./scripts/cleanup.sh
```

## License

Proprietary
