# Atoss - Shift Scheduling System

A comprehensive shift scheduling and employee wish management system for supermarket checkout staffing. This project demonstrates a complete implementation of a modern distributed application with role-based access control, automated scheduling, and comprehensive testing.

## Project Overview

**Atoss** is a production-ready shift scheduling platform that automates employee shift assignments based on staffing requirements and employee preferences. Built with Node.js, Express, TypeScript, and PostgreSQL, the entire application runs in Docker containers for seamless deployment.

### Key Features

- **Employee Wish Management**: Employees express shift preferences before scheduling
- **Intelligent Scheduling**: Admins create schedules matching staffing requirements and employee wishes
- **Schedule Locking**: Prevent modifications to past schedules using `effectiveMoment` timestamps
- **Inactive Employee Management**: Track employee leave and prevent scheduling conflicts
- **Role-Based Access Control**: ADMIN and EMPLOYEE roles with granular permissions
- **JWT Authentication**: Secure token-based API authentication
- **API Documentation**: Interactive Swagger UI and Postman collections

## Project Structure

```
Atoss/
├── README.md                          # This file
├── api.yaml                           # OpenAPI 3.0 specification
├── backend/                           # Node.js Express application
│   ├── README.md                      # Backend-specific documentation
│   ├── src/
│   │   ├── index.ts                   # Express app entry point
│   │   ├── controllers/               # Request handlers
│   │   ├── models/                    # TypeScript interfaces
│   │   ├── routes/                    # API endpoint definitions
│   │   ├── database/
│   │   │   ├── schema.sql             # Database initialization
│   │   │   └── seedData.sql           # Test data
│   │   └── __tests__/
│   │       ├── schedule.test.ts       # 14 schedule tests
│   │       ├── wishes.test.ts         # Wish management tests
│   │       └── utils/testSetup.ts     # Shared test utilities
│   ├── Postman_Token_Generator.json   # Token generation collection
│   ├── Postman_Wishbook_Collection.json
│   ├── Postman_Schedule_Collection.json
│   ├── docker-compose.yml             # Multi-container orchestration
│   ├── Dockerfile                     # Node.js 18 Alpine image
│   ├── package.json                   # Dependencies and scripts
│   └── tsconfig.json                  # TypeScript configuration
└── .git/                              # Version control

```

## Services Architecture

The application consists of two containerized services:

### 1. Express.js API Server
- **Language**: TypeScript (compiled to JavaScript)
- **Framework**: Express.js 4.18
- **Container**: Node.js 18 Alpine
- **Port**: 3000
- **Purpose**: REST API, JWT authentication, business logic

### 2. PostgreSQL Database
- **Version**: PostgreSQL 15
- **Container**: Alpine Linux
- **Port**: 5432
- **Purpose**: Data persistence, referential integrity

## Quick Start

### Prerequisites
- **Docker** and **Docker Compose** (no need to install Node.js or PostgreSQL separately)

### 1. Start the Application

Navigate to the backend directory and start all services:

```bash
cd Atoss/backend
docker-compose up -d
```

This command:
- Builds the Node.js application image
- Starts PostgreSQL on port 5432
- Starts the API server on port 3000
- Automatically initializes the database
- Seeds test data

### 2. Verify Services

```bash
docker ps
```

You should see both containers running with healthy status.

### 3. Access the API

**Swagger UI** (Interactive Documentation):
```
http://localhost:3000/api-docs
```

**Direct API Call**:
```bash
curl http://localhost:3000
```

### 4. Stop the Application

```bash
docker-compose down
```

## Testing

The application includes **14 passing schedule tests** plus additional wish management tests:

```bash
cd backend
npm test                          # Run all tests
npm test -- schedule.test.ts      # Run schedule tests (14 tests)
npm test -- wishes.test.ts        # Run wish tests
npm test -- --watch              # Watch mode for development
```

### Test Coverage

**Schedule Service Tests (14 tests)**:
- Authentication & Authorization (3 tests)
- Staffing Requirements Validation (3 tests)
- Employee Assignment Constraints (2 tests)
- Inactive Employee Handling (2 tests)
- Schedule Locking with effectiveMoment (4 tests)

**Wishes Service Tests**:
- Wish creation and management
- Inactive employee constraints
- Filtering and bulk operations
- Permission-based access control

## API Documentation

### Swagger/OpenAPI

Access the interactive API explorer at `http://localhost:3000/api-docs` when services are running.

**Specification File**: `api.yaml` (OpenAPI 3.0)
- Complete endpoint documentation
- Request/response schemas
- Authentication requirements
- Try-it-out functionality

### Postman Collections

Three Postman collections for API testing:

1. **Postman_Token_Generator.json** - Generate JWT authentication tokens
2. **Postman_Wishbook_Collection.json** - Wish management operations
3. **Postman_Schedule_Collection.json** - Schedule assignment operations

**How to Use**:
1. Import JSON files into Postman
2. Use Token Generator to create authentication tokens
3. Set tokens in Authorization headers for other collections

## Core Workflows

### Employee Shift Preferences (Wishbook)

1. **Create Wish**: Employee submits preference for a shift on a specific date
2. **Retrieve Wishes**: Employees see their wishes, admins see all wishes
3. **Update Wish**: Modify preference if not yet scheduled
4. **Constraints**: Cannot create wishes for leave dates (inactive periods)

### Schedule Creation & Management

1. **Create Schedule**: Admin assigns employees to shifts based on wishes
2. **Validation**: 
   - Exactly 2 employees per shift required
   - No employee can work 2 shifts same day
   - All employees must be active
3. **Lock Schedule**: Admin sets `effectiveMoment` to prevent future modifications
4. **Update Schedule**: Modify unlocked schedules
5. **View Schedule**: Employees see their assigned shifts, admins see all

### Employee Inactive Periods

1. **Define Inactive Periods**: Mark employee as unavailable (leave, training, etc.)
2. **Automatic Validation**: Prevents scheduling during inactive dates
3. **Wish Restrictions**: Cannot submit wishes for inactive dates

## Technology Stack

| Component | Technology | Version |
|-----------|-----------|---------|
| **Runtime** | Node.js | 18 (Alpine) |
| **Language** | TypeScript | 5.2 |
| **Web Framework** | Express.js | 4.18 |
| **Database** | PostgreSQL | 15 |
| **Database Client** | pg | 8.10 |
| **Testing Framework** | Jest | 29.7 |
| **HTTP Client** | axios | Latest |
| **API Documentation** | Swagger UI | 5.0 |
| **Containerization** | Docker | Latest |
| **Orchestration** | Docker Compose | Latest |

## Database Schema

### Core Tables

**employees**
- `employee_id`: UUID primary key
- `name`: Employee name
- `role`: ADMIN or EMPLOYEE
- 6 test employees (admin, emp1-4, emp6)

**shifts**
- `shift_id`: 1 (early: 7:00-15:30), 2 (late: 11:30-20:00)

**wishes**
- `wish_id`: UUID primary key
- `employee_id`: FK to employees
- `date`: YYYY-MM-DD format
- `shift_id`: FK to shifts
- Unique: One wish per employee-date-shift combination

**schedules**
- Composite key: date + shift_id + employee_id
- `effective_moment`: Timestamp for schedule locking
- Null = always editable, Past = locked (409 error)

**inactive_periods**
- Track employee leave and unavailability
- Prevents scheduling on inactive dates

**shift_requirements**
- Define staffing levels (typically 2 employees per shift)
- Validates schedule assignments

## Environment Configuration

Default `.env` configuration:

```env
PORT=3000
DB_HOST=postgres          # Docker service name
DB_PORT=5432
DB_NAME=shift_scheduling_db
DB_USER=postgres
DB_PASSWORD=postgres
JWT_SECRET=dev-secret-key-change-in-production
NODE_ENV=development
```

## Key Business Rules

1. **Two-Shift System**:
   - Early Shift: 7:00 AM - 3:30 PM
   - Late Shift: 11:30 AM - 8:00 PM

2. **Staffing Requirements**:
   - Exactly 2 employees per shift
   - Admin must schedule both shifts (cannot schedule partial)

3. **Employee Constraints**:
   - One shift per day maximum
   - Cannot schedule during inactive periods
   - Must be active employee (not on leave)

4. **Wishes**:
   - Optional (not required for scheduling)
   - One wish per employee-date-shift combination
   - Cannot submit for inactive dates

5. **Schedule Locking**:
   - `effectiveMoment` in past = locked (read-only, 409 error on update)
   - `effectiveMoment` in future = unlocked (editable)
   - `effectiveMoment` null = always editable

## Troubleshooting

### Container Issues

**Check container status**:
```bash
docker ps -a
```

**View logs**:
```bash
docker logs shift_scheduling_api
docker logs shift_scheduling_db
```

**Restart services**:
```bash
docker-compose restart
```

### Port Conflicts

**Find process using port 3000**:
```bash
lsof -i :3000
kill -9 <PID>
```

### Database Reset

**Clear all data and reinitialize**:
```bash
docker-compose down -v
docker-compose up -d
```

### Test Failures

**Run tests with verbose output**:
```bash
cd backend
npm test -- --verbose
```

**Run specific test file**:
```bash
npm test -- schedule.test.ts
```

## Development Workflow

### Code Changes

1. Edit TypeScript files in `backend/src/`
2. Changes auto-compile in development mode
3. Restart services if needed:
   ```bash
   docker-compose down
   docker-compose up -d
   ```

### Rebuilding After Dependencies Change

```bash
docker-compose build backend
docker-compose up -d
```

### Adding New Tests

1. Create test file in `backend/src/__tests__/`
2. Use utilities from `testSetup.ts`
3. Run tests: `npm test`

## Implementation Highlights

### Authentication & Authorization
- JWT tokens with 24-hour expiry
- Role-based access control (ADMIN/EMPLOYEE)
- Protected endpoints with permission validation

### Data Validation
- Date format validation (YYYY-MM-DD)
- Shift ID validation (1, 2 only)
- Staffing requirement matching
- Duplicate detection in assignments
- Status and constraint checks

### Error Handling
- HTTP status codes: 400 (bad request), 403 (forbidden), 404 (not found), 409 (conflict/locked), 422 (validation error)
- Descriptive error messages
- Proper exception handling

### Testing Strategy
- Jest framework with axios for HTTP testing
- Database setup/teardown per test
- Test employees and roles
- Integration tests against running PostgreSQL

## Performance Considerations

- Connection pooling for database efficiency
- Docker container resource limits
- Health checks for automatic restart
- Indexed database queries

## Security Notes

- Change `JWT_SECRET` in production
- Use HTTPS in production (reverse proxy)
- Implement rate limiting for production
- Validate all user inputs
- Regular database backups

## Project Context

This project was created as a **QA Homework Assignment** for a Supermarket Checkout Staffing Planner, demonstrating:
- Full-stack application design
- Automated test implementation (14 passing tests)
- API documentation (Swagger + Postman)
- Docker containerization
- TypeScript best practices

## Further Documentation

For detailed backend-specific information, see [backend/README.md](backend/README.md)

## Support

For issues or questions:
1. Check the [Troubleshooting](#troubleshooting) section
2. Review test files for usage examples
3. Check Swagger documentation at http://localhost:3000/api-docs
4. Consult backend/README.md for backend-specific details
