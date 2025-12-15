-- Cleanup script to remove all wishes and schedules from the database
-- Run this script when you need to reset the data

-- Delete all schedules
DELETE FROM schedules;

-- Delete all wishes
DELETE FROM wishes;

-- Delete all frozen dates
DELETE FROM frozen_dates;

-- Verify cleanup
SELECT 'Cleanup Complete' as status;
SELECT COUNT(*) as remaining_schedules FROM schedules;
SELECT COUNT(*) as remaining_wishes FROM wishes;
SELECT COUNT(*) as remaining_frozen_dates FROM frozen_dates;
