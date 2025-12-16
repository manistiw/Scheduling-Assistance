# Shift Scheduling API

A production-ready shift scheduling system built with Node.js and PostgreSQL, running in Docker containers. This application manages employee shift assignments with wish preferences, role-based access control, and schedule locking mechanisms.

## Application Overview

The Shift Scheduling API provides a complete backend service for managing:
- **Employee Shift Assignments**: Assign employees to shifts based on staffing requirements
- **Shift Preferences (Wishes)**: Employees express their shift preferences which must be validated before scheduling
- **Schedule Management**: Create, update, and lock schedules to prevent unauthorized modifications
- **Employee Status Tracking**: Monitor inactive periods and manage employee leave

## Services Architecture

This application runs two services in Docker containers:

### 1. Express.js API Server
**Container**: `shift_scheduling_api` (Node.js 18 Alpine)  
**Port**: 3000

Responsibilities:
- HTTP request handling and routing
- JWT token verification and role-based authorization
- Business logic for wish and schedule management
- Database query execution via connection pool
- API response validation and error handling

### 2. PostgreSQL Database
**Container**: `shift_scheduling_db` (PostgreSQL 15 Alpine)  
**Port**: 5432

Responsibilities:
- Persistent data storage for all application entities
- Data integrity validation with constraints
- Connection pooling for efficient queries
- Health monitoring and automatic restart on failure

## Testing Coverage

The application includes comprehensive Jest tests with **14 passing tests**:

### Wishes Service Tests (`src/__tests__/wishes.test.ts`)
Tests for employee shift preference management:
- ✓ Inactive employees cannot create wishes on leave dates
- ✓ Inactive employees can create wishes on non-leave dates
- ✓ Active employees can create and update wishes
- ✓ Wishes can be filtered by date, employee, and shift
- ✓ Bulk wish operations with conflict detection
- ✓ Admin can retrieve all wishes, employees see only their own
- ✓ Data validation for dates and shift IDs


### Schedule Service Tests (`src/__tests__/schedule.test.ts` - 14 Tests)

**Authentication & Authorization:**
- ✓ Non-admin employees cannot create schedules (403 error)
- ✓ Only admins can create schedules
- ✓ Backward compatibility with wishId and employeeIds

**Staffing Requirements:**
- ✓ Exactly 2 employees per shift requirement is enforced
- ✓ Reject 3+ employees when requirement is 2
- ✓ Reject 1 employee when requirement is 2

**Constraint Validation:**
- ✓ Same employee cannot be assigned to multiple shifts on same day
- ✓ Duplicate employee IDs are detected and rejected
- ✓ Invalid wish IDs are rejected

**Inactive Employee Validation:**
- ✓ Reject schedules with inactive employees
- ✓ Provide clear error messages about inactive status

**Schedule Locking:**
- ✓ Allow schedules with future `effectiveMoment`
- ✓ Reject schedules with past `effectiveMoment` (409 Locked)
- ✓ Allow updates when schedule is not locked
- ✓ Support null `effectiveMoment` for always-editable schedules

## Database Schema

### Core Tables

**employees**
- `employee_id`: Primary key
- `name`: Employee name
- `role`: ADMIN or EMPLOYEE
- 6 test employees included

**shifts**
- `shift_id`: Primary key (1, 2)
- Represents two work shifts per day

**wishes**
- `wish_id`: UUID primary key
- `employee_id`: FK to employees
- `date`: Shift date (YYYY-MM-DD)
- `shift_id`: FK to shifts
- **Unique constraint**: One wish per employee-date-shift combination

**schedules**
- `date`: Schedule date
- `shift_id`: FK to shifts
- `employee_id`: FK to employees
- `effective_moment`: Optional timestamp for schedule locking
- **Unique constraint**: One assignment per employee-shift-date

**inactive_periods**
- Track employee leave and unavailability periods
- Prevents scheduling during inactive dates

**shift_requirements**
- Define staffing levels per shift per date
- Validates that correct number of employees are assigned

## API Documentation

### Interactive API Explorer - Swagger UI
Access the interactive API documentation at:
```
http://localhost:3000/api-docs
```

The Swagger UI provides:
- Complete API specification with request/response examples
- Try-it-out feature to test endpoints directly
- Authentication headers for JWT tokens
- Schema validation and documentation

**File**: `api.yaml` - OpenAPI 3.0 specification with all endpoints, parameters, and response models

### Postman Collections

Three Postman collections are included for API testing:

#### 1. **Token Generator** (`Postman_Token_Generator.json`)
- Generates JWT authentication tokens
- Variables for ADMIN and different EMPLOYEE tokens
- Token expiry handling
- Pre-request scripts for token generation

#### 2. **Wishbook Collection** (`Postman_Wishbook_Collection.json`)
- Employee shift wish management
- Create wishes for multiple shifts
- Read, update, and filter wishes
- Test inactive employee constraints
- Environment variables for employee IDs and dates

#### 3. **Schedule Collection** (`Postman_Schedule_Collection.json`)
- Schedule assignment endpoints
- Create schedules with 2-shift requirements
- Update existing schedules
- Lock/unlock schedules with `effectiveMoment`
- Test authorization and validation

**How to Use**:
1. Import JSON files into Postman
2. Generate tokens using Token Generator collection
3. Use tokens in other collections' Authorization headers
4. Environment variables auto-populate from token response

## API Endpoints

### Wish Management
- `GET /wishes` - Retrieve wishes (filter by date, employee, shift)
- `PUT /wishes` - Create a new wish
- `PATCH /wishes/:wishId` - Update wish preference

### Schedule Management
- `POST /planning/assign` - Create schedule with wish validation
- `PATCH /planning/assign/:date` - Update existing schedule

## Starting the Application

### Prerequisites
- **Docker and Docker Compose** (automatically runs Node.js 18 and PostgreSQL 15)
- No manual installation of Node.js or PostgreSQL needed

### Quick Start

1. **Navigate to backend directory:**
   ```bash
   cd /Users/manishtiwari/Atoss/backend
   ```

2. **Start all services:**
   ```bash
   docker-compose up -d
   ```
   This automatically:
   - Builds the Node.js application image
   - Starts PostgreSQL (port 5432)
   - Starts the API server (port 3000)
   - Initializes database schema
   - Seeds test data

3. **Verify services are running:**
   ```bash
   docker ps
   ```
   You should see:
   - `shift_scheduling_api` - Status: running (health: starting → healthy)
   - `shift_scheduling_db` - Status: running (healthy)

4. **Access the API:**
   ```bash
   curl http://localhost:3000
   ```

### Stopping the Application

```bash
docker-compose down
```

### Restarting After Code Changes

```bash
docker-compose build backend
docker-compose up -d
```

## Running Tests

```bash
npm test                          # Run all tests
npm test -- schedule.test.ts      # Run schedule tests (14 tests)
npm test -- wishes.test.ts        # Run wish tests
npm test -- --watch              # Watch mode for development
```

All tests execute within the Docker container environment against the running PostgreSQL database.

## Environment Configuration

Application configuration via `.env`:

```env
PORT=3000
DB_HOST=postgres
DB_PORT=5432
DB_NAME=shift_scheduling_db
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=dev-secret-key-change-in-production
NODE_ENV=development
```

## Docker Architecture

```
┌────────────────────────────────────────┐
│      Docker Compose Network            │
├────────────────────────────────────────┤
│                                        │
│  ┌──────────────────────────────────┐ │
│  │   shift_scheduling_api           │ │
│  │   (Node.js 18 Alpine)            │ │
│  │   - Express.js server            │ │
│  │   - TypeScript compiled          │ │
│  │   - Jest testing framework       │ │
│  │   Port: 3000                     │ │
│  └──────────────────────────────────┘ │
│              ↕ (via DB_HOST)           │
│  ┌──────────────────────────────────┐ │
│  │   shift_scheduling_db            │ │
│  │   (PostgreSQL 15 Alpine)         │ │
│  │   - Data persistence             │ │
│  │   - Connection pooling           │ │
│  │   - Health checks                │ │
│  │   Port: 5432                     │ │
│  └──────────────────────────────────┘ │
│                                        │
└────────────────────────────────────────┘
```

## Key Features

### Authentication & Authorization
- JWT token-based authentication (24-hour expiry)
- Role-based access control (ADMIN/EMPLOYEE)
- Protected endpoints validate user permissions

### Business Rules
- Schedules must contain exactly 2 shifts (Shift 1 and Shift 2)
- Employees must have wishes before they can be scheduled
- No employee can be assigned to multiple shifts on the same day
- Schedules with past `effectiveMoment` are locked (409 error)
- Inactive employees cannot be scheduled during leave periods

### Data Validation
- Date format validation (YYYY-MM-DD)
- Shift ID validation (1, 2 only)
- Staffing requirement matching per shift
- Duplicate detection in assignments
- Employee status checks

## Technology Stack

| Component | Technology | Version |
|-----------|-----------|---------|
| Runtime | Node.js | 18 (Alpine) |
| Language | TypeScript | 5.2 |
| Web Framework | Express.js | 4.18 |
| Database | PostgreSQL | 15 |
| Database Client | pg | 8.10 |
| Testing | Jest | 29.7 |
| HTTP Client | axios | Latest |
| Containerization | Docker | Latest |
| Orchestration | Docker Compose | Latest |

## Troubleshooting

**Container fails to start:**
```bash
docker logs shift_scheduling_api
```

**Database connection errors:**
```bash
docker logs shift_scheduling_db
```

**Port already in use:**
```bash
docker ps  # Find conflicting containers
docker stop <container_id>
```

**Reset database (lose all data):**
```bash
docker-compose down -v
docker-compose up -d
```

## Notes

- Live code reloading is enabled in development mode
- All database migrations run automatically on startup
- Test data is seeded on first initialization
- Volumes persist database data across restarts
