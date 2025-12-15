import { Request, Response } from 'express';
import pool from '../db/connection';

async function isEmployeeInactive(employeeId: string, date: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT COUNT(*) FROM inactive_periods 
     WHERE employee_id = $1 AND start_date <= $2 AND end_date >= $2`,
    [employeeId, date]
  );
  return result.rows[0].count > 0;
}

async function checkScheduleLocked(date: string, effectiveMoment: string): Promise<boolean> {
  if (!effectiveMoment) return false;
  const now = new Date();
  const effectiveDate = new Date(effectiveMoment);
  return now >= effectiveDate;
}

async function getStaffingRequirement(date: string, shiftId: number): Promise<number | null> {
  const result = await pool.query(
    'SELECT required_employees FROM shift_requirements WHERE date = $1 AND shift_id = $2',
    [date, shiftId]
  );
  return result.rows.length > 0 ? result.rows[0].required_employees : null;
}

export async function assignSchedule(req: Request, res: Response) {
  try {
    // Only ADMIN can assign
    if (req.user?.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden', message: 'Admin access required' });
    }

    const { date, effectiveMoment, assignments } = req.body;

    if (!date || !assignments || !Array.isArray(assignments)) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    // Validate that exactly 2 shifts are provided (shift 1 and shift 2)
    if (assignments.length !== 2) {
      return res.status(422).json({ 
        error: 'Validation failed', 
        message: 'Schedule must have exactly 2 shifts (shift 1 and shift 2)' 
      });
    }

    const shiftIds = (assignments as any[]).map(a => a.shiftId).sort();
    if (shiftIds[0] !== 1 || shiftIds[1] !== 2) {
      return res.status(422).json({ 
        error: 'Validation failed', 
        message: 'Schedule must have shift 1 and shift 2' 
      });
    }

    // Check if locked
    if (await checkScheduleLocked(date, effectiveMoment)) {
      return res.status(409).json({ error: 'Locked', message: 'Schedule is locked' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const allEmployeeIds: Set<string> = new Set();
      const assignmentResults = [];

      for (const assignment of assignments) {
        const { shiftId, employeeIds: assignmentEmployeeIds, wishIds } = assignment;

        // Only wishIds supported - employees MUST have wishes to be assigned
        let idsToProcess: string[] = [];
        
        if (wishIds && Array.isArray(wishIds)) {
          idsToProcess = wishIds;
        } else if (assignmentEmployeeIds && Array.isArray(assignmentEmployeeIds)) {
          // Legacy employeeIds - convert to wish requirement
          // Check if these employees have wishes for this date/shift
          const wishChecks = await Promise.all(
            assignmentEmployeeIds.map(async (empId) => {
              const wishResult = await client.query(
                'SELECT wish_id FROM wishes WHERE employee_id = $1 AND date = $2 AND shift_id = $3',
                [empId, date, shiftId]
              );
              return wishResult.rows.length > 0 ? wishResult.rows[0].wish_id : null;
            })
          );

          // Check if all employees have wishes
          const missingWishes = assignmentEmployeeIds.filter((_, idx) => !wishChecks[idx]);
          if (missingWishes.length > 0) {
            await client.query('ROLLBACK');
            return res.status(422).json({ 
              error: 'Validation failed', 
              message: `Employees must have wishes to be assigned. Missing wishes for: ${missingWishes.join(', ')}` 
            });
          }

          idsToProcess = wishChecks.filter(id => id !== null) as string[];
        } else {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'Invalid request', message: 'Either employeeIds or wishIds is required' });
        }

        // Get staffing requirement
        const requiredCount = await getStaffingRequirement(date, shiftId);
        if (requiredCount === null) {
          await client.query('ROLLBACK');
          return res.status(422).json({ error: 'Invalid shift for date', message: `No staffing requirement found for shift ${shiftId}` });
        }

        // Check count matches
        if (idsToProcess.length !== requiredCount) {
          await client.query('ROLLBACK');
          return res.status(422).json({ error: 'Validation failed', message: `Shift ${shiftId} requires ${requiredCount} employees, got ${idsToProcess.length}` });
        }

        // Check unique within shift
        const uniqueSet = new Set(idsToProcess);
        if (uniqueSet.size !== idsToProcess.length) {
          await client.query('ROLLBACK');
          return res.status(422).json({ error: 'Validation failed', message: 'Duplicate entries within shift' });
        }

        // Validate and extract employee IDs from wishes
        const extractedEmployeeIds: string[] = [];
        const wishDetails: { [key: string]: { wishId: string; employeeId: string } } = {};

        for (const wishId of idsToProcess) {
          // Fetch wish details
          const wishResult = await client.query(
            'SELECT wish_id, employee_id FROM wishes WHERE wish_id = $1',
            [wishId]
          );
          if (wishResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(422).json({ error: 'Validation failed', message: `Wish ${wishId} not found` });
          }
          const { wish_id, employee_id } = wishResult.rows[0];
          extractedEmployeeIds.push(employee_id);
          wishDetails[employee_id] = { wishId: wish_id, employeeId: employee_id };
        }

        // Check unique across shifts
        for (const empId of extractedEmployeeIds) {
          if (allEmployeeIds.has(empId)) {
            await client.query('ROLLBACK');
            return res.status(422).json({ error: 'Validation failed', message: `Employee ${empId} assigned to multiple shifts on same day` });
          }
          allEmployeeIds.add(empId);
        }

        // Check all validations
        for (const empId of extractedEmployeeIds) {
          // Check employee exists
          const empExists = await client.query(
            'SELECT employee_id FROM employees WHERE employee_id = $1',
            [empId]
          );
          if (empExists.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(422).json({ error: 'Validation failed', message: `Employee ${empId} not found` });
          }

          // Check inactive
          if (await isEmployeeInactive(empId, date)) {
            await client.query('ROLLBACK');
            return res.status(422).json({ error: 'Validation failed', message: `Employee ${empId} is inactive on ${date}` });
          }
        }

        assignmentResults.push({ shiftId, employeeIds: extractedEmployeeIds, wishDetails });
      }

      // Check if schedule already exists
      const existingSchedule = await client.query(
        'SELECT COUNT(*) FROM schedules WHERE date = $1',
        [date]
      );

      let status = 'SCHEDULE_PREPARED';
      if (existingSchedule.rows[0].count > 0) {
        // Delete existing assignments
        await client.query('DELETE FROM schedules WHERE date = $1', [date]);
        status = 'SCHEDULE_UPDATED';
      }

      // Insert new assignments
      for (const assignment of assignmentResults) {
        for (const empId of assignment.employeeIds) {
          await client.query(
            `INSERT INTO schedules (date, shift_id, employee_id, effective_moment)
             VALUES ($1, $2, $3, $4)`,
            [date, assignment.shiftId, empId, effectiveMoment || null]
          );
        }
      }

      // Freeze wishes for this date
      await client.query(
        'INSERT INTO frozen_dates (date) VALUES ($1) ON CONFLICT DO NOTHING',
        [date]
      );

      await client.query('COMMIT');

      // Fetch employee details for response
      const assignmentsWithEmployees = await Promise.all(
        assignmentResults.map(async (assignment) => {
          const employees = await Promise.all(
            assignment.employeeIds.map(async (empId: string) => {
              const result = await pool.query(
                'SELECT employee_id as id, name, role, created_at as "createdAt" FROM employees WHERE employee_id = $1',
                [empId]
              );
              if (result.rows.length === 0) {
                throw new Error(`Employee ${empId} not found`);
              }
              const employee = result.rows[0];
              
              // Always add wishId since wishes are now required
              return {
                ...employee,
                wishId: assignment.wishDetails[empId].wishId
              };
            })
          );
          return {
            shiftId: assignment.shiftId,
            employees
          };
        })
      );

      res.json({
        date,
        effectiveMoment,
        status,
        totalShifts: assignmentsWithEmployees.length,
        totalAssignments: assignmentsWithEmployees.reduce((sum, a) => sum + a.employees.length, 0),
        assignments: assignmentsWithEmployees.map(a => ({
          ...a,
          assignmentCount: a.employees.length
        }))
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Error assigning schedule:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function updateSchedule(req: Request, res: Response) {
  try {
    if (req.user?.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { date } = req.params;
    const { effectiveMoment, assignments } = req.body;

    // Check if locked
    if (await checkScheduleLocked(date, effectiveMoment)) {
      return res.status(409).json({ error: 'Locked', message: 'Schedule is locked' });
    }

    // Check if exists
    const existing = await pool.query(
      'SELECT COUNT(*) FROM schedules WHERE date = $1',
      [date]
    );

    if (existing.rows[0].count === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    // Delegate to assignSchedule logic
    req.body.date = date;
    await assignSchedule(req, res);
  } catch (err) {
    console.error('Error updating schedule:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function bulkAssignSchedules(req: Request, res: Response) {
  try {
    if (req.user?.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { plans } = req.body;

    if (!plans || !Array.isArray(plans)) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const results = [];

    for (const plan of plans) {
      const { date, effectiveMoment, assignments } = plan;

      // Validate that exactly 2 shifts are provided
      if (!assignments || assignments.length !== 2) {
        results.push({ 
          date, 
          status: 'FAILED', 
          message: 'Schedule must have exactly 2 shifts (shift 1 and shift 2)' 
        });
        continue;
      }

      const shiftIds = (assignments as any[]).map(a => a.shiftId).sort();
      if (shiftIds[0] !== 1 || shiftIds[1] !== 2) {
        results.push({ 
          date, 
          status: 'FAILED', 
          message: 'Schedule must have shift 1 and shift 2' 
        });
        continue;
      }

      // Check if locked
      if (await checkScheduleLocked(date, effectiveMoment)) {
        results.push({ date, status: 'SKIPPED_LOCKED', message: 'Schedule is locked' });
        continue;
      }

      try {
        // Simulate assignment validation
        const client = await pool.connect();
        try {
          await client.query('BEGIN');

          const allEmployeeIds: Set<string> = new Set();
          const assignmentDetails = [];

          for (const assignment of assignments) {
            const { shiftId, employeeIds, wishIds } = assignment;

            // Only wishIds supported - employees MUST have wishes to be assigned
            let idsToProcess: string[] = [];
            
            if (wishIds && Array.isArray(wishIds)) {
              idsToProcess = wishIds;
            } else if (employeeIds && Array.isArray(employeeIds)) {
              // Legacy employeeIds - convert to wish requirement
              // Check if these employees have wishes for this date/shift
              const wishChecks = await Promise.all(
                employeeIds.map(async (empId) => {
                  const wishResult = await client.query(
                    'SELECT wish_id FROM wishes WHERE employee_id = $1 AND date = $2 AND shift_id = $3',
                    [empId, date, shiftId]
                  );
                  return wishResult.rows.length > 0 ? wishResult.rows[0].wish_id : null;
                })
              );

              // Check if all employees have wishes
              const missingWishes = employeeIds.filter((_, idx) => !wishChecks[idx]);
              if (missingWishes.length > 0) {
                throw new Error(`Employees must have wishes to be assigned. Missing wishes for: ${missingWishes.join(', ')}`);
              }

              idsToProcess = wishChecks.filter(id => id !== null) as string[];
            } else {
              throw new Error('Either employeeIds or wishIds is required');
            }

            const requiredCount = await getStaffingRequirement(date, shiftId);
            if (requiredCount === null || idsToProcess.length !== requiredCount) {
              throw new Error('Staffing requirement mismatch');
            }

            const uniqueSet = new Set(idsToProcess);
            if (uniqueSet.size !== idsToProcess.length) {
              throw new Error('Duplicate entries within shift');
            }

            // Validate and extract employee IDs from wishes
            const processedEmployeeIds: string[] = [];
            const wishDetails: { [key: string]: { wishId: string; employeeId: string } } = {};

            for (const id of idsToProcess) {
              // Fetch wish details
              const wishResult = await client.query(
                'SELECT wish_id, employee_id FROM wishes WHERE wish_id = $1',
                [id]
              );
              if (wishResult.rows.length === 0) {
                throw new Error(`Wish ${id} not found`);
              }
              const { wish_id, employee_id } = wishResult.rows[0];
              processedEmployeeIds.push(employee_id);
              wishDetails[employee_id] = { wishId: wish_id, employeeId: employee_id };
            }

            for (const empId of processedEmployeeIds) {
              if (allEmployeeIds.has(empId)) {
                throw new Error('Employee assigned to multiple shifts');
              }
              allEmployeeIds.add(empId);

              // Check employee exists
              const empExists = await client.query(
                'SELECT employee_id FROM employees WHERE employee_id = $1',
                [empId]
              );
              if (empExists.rows.length === 0) {
                throw new Error(`Employee ${empId} not found`);
              }

              if (await isEmployeeInactive(empId, date)) {
                throw new Error(`Employee ${empId} is inactive`);
              }
            }

            assignmentDetails.push({ shiftId, employeeIds: processedEmployeeIds, wishDetails });
          }

          const existing = await client.query(
            'SELECT COUNT(*) FROM schedules WHERE date = $1',
            [date]
          );

          let status = 'CREATED';
          if (existing.rows[0].count > 0) {
            await client.query('DELETE FROM schedules WHERE date = $1', [date]);
            status = 'UPDATED';
          }

          for (const detail of assignmentDetails) {
            for (const empId of detail.employeeIds) {
              await client.query(
                `INSERT INTO schedules (date, shift_id, employee_id, effective_moment)
                 VALUES ($1, $2, $3, $4)`,
                [date, detail.shiftId, empId, effectiveMoment || null]
              );
            }
          }

          await client.query(
            'INSERT INTO frozen_dates (date) VALUES ($1) ON CONFLICT DO NOTHING',
            [date]
          );

          await client.query('COMMIT');

          // Fetch employee details for response
          const assignmentsWithEmployees = await Promise.all(
            assignmentDetails.map(async (detail: any) => {
              const employees = await Promise.all(
                detail.employeeIds.map(async (empId: string) => {
                  const empResult = await pool.query(
                    'SELECT employee_id as id, name, role, created_at as "createdAt" FROM employees WHERE employee_id = $1',
                    [empId]
                  );
                  if (empResult.rows.length === 0) {
                    throw new Error(`Employee ${empId} not found`);
                  }
                  const employee = empResult.rows[0];
                  
                  // Always add wishId since wishes are now required
                  return {
                    ...employee,
                    wishId: detail.wishDetails[empId].wishId
                  };
                })
              );
              return {
                shiftId: detail.shiftId,
                employees
              };
            })
          );

          results.push({ 
            date, 
            status, 
            message: `Schedule ${status === 'CREATED' ? 'created' : 'updated'}`,
            totalShifts: assignmentsWithEmployees.length,
            totalAssignments: assignmentsWithEmployees.reduce((sum: number, a: any) => sum + a.employees.length, 0),
            assignments: assignmentsWithEmployees.map(a => ({
              ...a,
              assignmentCount: a.employees.length
            }))
          });
        } catch (err) {
          await client.query('ROLLBACK');
          results.push({ date, status: 'ERROR', message: String(err) });
        } finally {
          client.release();
        }
      } catch (err) {
        results.push({ date, status: 'ERROR', message: String(err) });
      }
    }

    res.json({ results });
  } catch (err) {
    console.error('Error bulk assigning schedules:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
