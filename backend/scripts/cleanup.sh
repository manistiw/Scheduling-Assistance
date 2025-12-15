#!/bin/bash

# Cleanup script to remove all wishes and schedules from the database
# Usage: ./cleanup.sh

set -e

echo "🧹 Starting database cleanup..."

# Run the SQL cleanup script
docker-compose exec -T postgres psql -U postgres -d shift_scheduling_db < scripts/cleanup.sql

echo "✅ Database cleanup complete!"
echo "   - All schedules removed"
echo "   - All wishes removed"
echo "   - All frozen dates removed"
