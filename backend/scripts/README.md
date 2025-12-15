# Database Cleanup Scripts

This directory contains scripts to clean up and reset the database.

## Files

### `cleanup.sh` - Shell Script (Recommended)
Easy-to-use shell script that runs the SQL cleanup.

**Usage:**
```bash
cd /Users/manishtiwari/Atoss/backend
./scripts/cleanup.sh
```

**What it does:**
- Deletes all schedules
- Deletes all wishes
- Deletes all frozen dates
- Verifies cleanup

### `cleanup.sql` - SQL Script
Direct SQL script for cleanup.

**Usage:**
```bash
docker-compose exec -T postgres psql -U postgres -d shift_scheduling_db < scripts/cleanup.sql
```

Or from Adminer/pgAdmin:
- Copy the content of `cleanup.sql`
- Paste into the query editor
- Execute

## When to Use

Use these scripts when you need to:
- Reset all wishes and schedules
- Start fresh with clean data
- Remove test data
- Prepare for new testing

## What Gets Deleted

| Table | Description |
|-------|-------------|
| `schedules` | All employee schedule assignments |
| `wishes` | All employee wishes |
| `frozen_dates` | All frozen schedule dates |

## What Does NOT Get Deleted

These tables remain untouched:
- `employees` - Employee master data
- `shifts` - Shift definitions
- `shift_requirements` - Staffing requirements
- `inactive_periods` - Employee leave/inactive periods

## Quick Reference

```bash
# From backend directory
./scripts/cleanup.sh
```

That's it! 🎉

## Notes

- The script uses `docker-compose` to connect to the database
- Must be run from the `/backend` directory
- Make sure Docker containers are running before executing
- The script is safe and won't delete employee or shift data
