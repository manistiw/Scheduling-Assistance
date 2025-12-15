#!/bin/bash

# Cleanup script to remove test data (wishes and schedules) before running tests

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}Starting cleanup of test data...${NC}"

# Check if Docker is running
if ! docker ps > /dev/null 2>&1; then
  echo -e "${RED}Docker is not running. Please start Docker first.${NC}"
  exit 1
fi

# Check if postgres container is running
if ! docker ps | grep -q postgres; then
  echo -e "${RED}PostgreSQL container is not running. Starting docker-compose...${NC}"
  docker-compose up -d
  sleep 5
fi

# Clean up wishes
echo -e "${YELLOW}Cleaning up wishes table...${NC}"
docker-compose exec -T postgres psql -U postgres -d shift_scheduling_db -c "DELETE FROM wishes;" 2>/dev/null
if [ $? -eq 0 ]; then
  echo -e "${GREEN}✓ Wishes table cleaned${NC}"
else
  echo -e "${RED}✗ Failed to clean wishes table${NC}"
  exit 1
fi

# Clean up schedules
echo -e "${YELLOW}Cleaning up schedules table...${NC}"
docker-compose exec -T postgres psql -U postgres -d shift_scheduling_db -c "DELETE FROM schedules;" 2>/dev/null
if [ $? -eq 0 ]; then
  echo -e "${GREEN}✓ Schedules table cleaned${NC}"
else
  echo -e "${RED}✗ Failed to clean schedules table${NC}"
  exit 1
fi

# Clean up shift requirements
echo -e "${YELLOW}Cleaning up shift_requirements table...${NC}"
docker-compose exec -T postgres psql -U postgres -d shift_scheduling_db -c "DELETE FROM shift_requirements;" 2>/dev/null
if [ $? -eq 0 ]; then
  echo -e "${GREEN}✓ Shift requirements table cleaned${NC}"
else
  echo -e "${RED}✗ Failed to clean shift requirements table${NC}"
  exit 1
fi

# Get row counts
WISHES_COUNT=$(docker-compose exec -T postgres psql -U postgres -d shift_scheduling_db -tc "SELECT COUNT(*) FROM wishes;" 2>/dev/null | tr -d ' ')
SCHEDULES_COUNT=$(docker-compose exec -T postgres psql -U postgres -d shift_scheduling_db -tc "SELECT COUNT(*) FROM schedules;" 2>/dev/null | tr -d ' ')
REQUIREMENTS_COUNT=$(docker-compose exec -T postgres psql -U postgres -d shift_scheduling_db -tc "SELECT COUNT(*) FROM shift_requirements;" 2>/dev/null | tr -d ' ')

echo -e "${GREEN}Cleanup completed successfully!${NC}"
echo -e "Final counts:"
echo -e "  Wishes: ${WISHES_COUNT}"
echo -e "  Schedules: ${SCHEDULES_COUNT}"
echo -e "  Shift Requirements: ${REQUIREMENTS_COUNT}"
