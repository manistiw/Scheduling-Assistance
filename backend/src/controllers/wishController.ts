import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import pool from '../db/connection';
import { randomUUID } from 'crypto';

async function isEmployeeInactive(employeeId: string, date: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT COUNT(*) FROM inactive_periods 
     WHERE employee_id = $1 AND start_date <= $2 AND end_date >= $2`,
    [employeeId, date]
  );
  return result.rows[0].count > 0;
}

async function isFrozen(date: string): Promise<boolean> {
  const result = await pool.query(
    'SELECT COUNT(*) FROM frozen_dates WHERE date = $1',
    [date]
  );
  return result.rows[0].count > 0;
}

export async function createOrUpdateWish(req: Request, res: Response) {
  try {
    const { date, shiftId, shiftIds } = req.body;
    const currentUser = req.user;
    const employeeId = currentUser?.employeeId;

    // Validate required fields
    if (!date) {
      return res.status(400).json({ error: 'Invalid request', message: 'date is required' });
    }
    
    // Support both single shiftId and multiple shiftIds
    let shiftsToCreate: number[] = [];
    if (shiftIds && Array.isArray(shiftIds)) {
      shiftsToCreate = shiftIds;
    } else if (shiftId) {
      shiftsToCreate = [shiftId];
    } else {
      return res.status(400).json({ error: 'Invalid request', message: 'shiftId or shiftIds is required' });
    }

    if (!employeeId) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or missing authentication token' });
    }

    // Check if schedule is frozen
    if (await isFrozen(date)) {
      return res.status(409).json({ error: 'Frozen', message: 'Cannot create/update wish for frozen date' });
    }

    // Check if employee is inactive
    if (await isEmployeeInactive(employeeId, date)) {
      return res.status(422).json({ error: 'Employee inactive', message: 'Employee is inactive on this date' });
    }

    const now = new Date();
    const createdOrUpdatedWishes = [];

    for (const shiftIdValue of shiftsToCreate) {
      const existingWish = await pool.query(
        'SELECT wish_id FROM wishes WHERE employee_id = $1 AND date = $2 AND shift_id = $3',
        [employeeId, date, shiftIdValue]
      );

      if (existingWish.rows.length > 0) {
        // Update existing wish
        await pool.query(
          `UPDATE wishes SET is_active = true, updated_at = $1
           WHERE employee_id = $2 AND date = $3 AND shift_id = $4`,
          [now, employeeId, date, shiftIdValue]
        );
      } else {
        // Create new wish
        const wishId = uuidv4();
        await pool.query(
          `INSERT INTO wishes (wish_id, employee_id, date, shift_id, is_active, created_at, updated_at)
           VALUES ($1, $2, $3, $4, true, $5, $6)`,
          [wishId, employeeId, date, shiftIdValue, now, now]
        );
      }

      // Fetch the wish to return
      const wish = await pool.query(
        `SELECT wish_id as "wishId", employee_id as "employeeId", date, shift_id as "shiftId", 
                is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
         FROM wishes WHERE employee_id = $1 AND date = $2 AND shift_id = $3`,
        [employeeId, date, shiftIdValue]
      );
      
      if (wish.rows.length > 0) {
        createdOrUpdatedWishes.push(wish.rows[0]);
      }
    }

    // Return array if multiple shifts, single object if one shift
    if (shiftsToCreate.length === 1) {
      return res.status(201).json(createdOrUpdatedWishes[0]);
    } else {
      return res.status(201).json({ wishes: createdOrUpdatedWishes });
    }
  } catch (err) {
    console.error('Error creating/updating wish:', err);
    res.status(400).json({ error: 'Invalid request' });
  }
}

export async function getWishes(req: Request, res: Response) {
  try {
    const { date, shiftId, employeeId, isActive } = req.query;
    const currentUser = req.user;

    // If user is an employee, they can only see their own wishes
    if (currentUser?.role === 'EMPLOYEE') {
      if (employeeId && employeeId !== currentUser.employeeId) {
        return res.status(403).json({ error: 'Forbidden', message: 'Cannot view other employees wishes' });
      }
      
      // Build query based on provided parameters
      const params: any[] = [currentUser.employeeId];
      let query = `SELECT wish_id as "wishId", employee_id as "employeeId", date, shift_id as "shiftId", 
                          is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
                   FROM wishes WHERE employee_id = $1`;
      
      if (date) {
        query += ` AND date = $${params.length + 1}`;
        params.push(date);
      }
      
      if (shiftId) {
        query += ` AND shift_id = $${params.length + 1}`;
        params.push(shiftId);
      }

      if (isActive !== undefined) {
        const isActiveBoolean = String(isActive) === 'true' || String(isActive) === '1';
        query += ` AND is_active = $${params.length + 1}`;
        params.push(isActiveBoolean);
      }
      
      const result = await pool.query(query, params);
      return res.json(result.rows);
    }

    // If user is an admin, they can see all wishes or filter by date/employeeId/shiftId/isActive
    const params: any[] = [];
    let query = `SELECT wish_id as "wishId", employee_id as "employeeId", date, shift_id as "shiftId", 
                        is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
                 FROM wishes WHERE 1=1`;

    if (date) {
      query += ` AND date = $${params.length + 1}`;
      params.push(date);
    }

    if (shiftId) {
      query += ` AND shift_id = $${params.length + 1}`;
      params.push(shiftId);
    }

    if (employeeId) {
      query += ` AND employee_id = $${params.length + 1}`;
      params.push(employeeId);
    }

    if (isActive !== undefined) {
      const isActiveBoolean = String(isActive) === 'true' || String(isActive) === '1';
      query += ` AND is_active = $${params.length + 1}`;
      params.push(isActiveBoolean);
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching wishes:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function updateWish(req: Request, res: Response) {
  try {
    const { wishId } = req.params;
    const { date, shiftId, isActive } = req.body;
    const currentUser = req.user;

    // Fetch the current wish
    const wishResult = await pool.query(
      'SELECT employee_id, date as current_date, shift_id as current_shift FROM wishes WHERE wish_id = $1',
      [wishId]
    );

    if (wishResult.rows.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    const { employee_id: employeeId, current_date: currentDate, current_shift: currentShift } = wishResult.rows[0];

    // Check authorization
    if (currentUser?.employeeId !== employeeId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    // Use provided date or current date
    const updateDate = date || currentDate;
    const updateShift = shiftId !== undefined ? shiftId : currentShift;

    // Check if frozen
    if (updateDate && await isFrozen(updateDate)) {
      return res.status(409).json({ error: 'Frozen' });
    }

    // Check if employee is inactive
    if (updateDate && await isEmployeeInactive(employeeId, updateDate)) {
      return res.status(422).json({ error: 'Employee inactive' });
    }

    // Check if another wish exists for this employee/date/shift combination (when updating shift)
    if (shiftId !== undefined && (shiftId !== currentShift || date)) {
      const conflictWish = await pool.query(
        'SELECT wish_id FROM wishes WHERE employee_id = $1 AND date = $2 AND shift_id = $3 AND wish_id != $4',
        [employeeId, updateDate, updateShift, wishId]
      );
      if (conflictWish.rows.length > 0) {
        return res.status(422).json({ 
          error: 'Validation failed', 
          message: 'Another wish already exists for this date and shift' 
        });
      }
    }

    const now = new Date();
    await pool.query(
      `UPDATE wishes SET 
       shift_id = COALESCE($1, shift_id),
       is_active = COALESCE($2, is_active),
       date = COALESCE($3, date),
       updated_at = $4
       WHERE wish_id = $5`,
      [shiftId !== undefined ? shiftId : null, isActive !== undefined ? isActive : null, date || null, now, wishId]
    );

    // Fetch and return updated wish
    const updatedWish = await pool.query(
      `SELECT wish_id as "wishId", employee_id as "employeeId", date, shift_id as "shiftId", 
              is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
       FROM wishes WHERE wish_id = $1`,
      [wishId]
    );

    res.json(updatedWish.rows[0]);
  } catch (err) {
    console.error('Error updating wish:', err);
    if ((err as any).code === '23505') {
      return res.status(422).json({ error: 'Validation failed', message: 'Another wish already exists for this employee, date, and shift' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function bulkCreateWishes(req: Request, res: Response) {
  try {
    const { wishes } = req.body;
    const currentUser = req.user;
    const employeeId = currentUser?.employeeId;

    if (!employeeId || !wishes || !Array.isArray(wishes)) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const results = [];

    for (const wish of wishes) {
      const { date, shiftId, shiftIds } = wish;

      // Support both single shiftId and multiple shiftIds
      let shiftsToCreate: number[] = [];
      if (shiftIds && Array.isArray(shiftIds)) {
        shiftsToCreate = shiftIds;
      } else if (shiftId && Array.isArray(shiftId)) {
        shiftsToCreate = shiftId;
      } else if (shiftId) {
        shiftsToCreate = [shiftId];
      } else {
        results.push({ 
          status: 'ERROR', 
          message: 'date and (shiftId or shiftIds) are required for each wish',
          wish: null 
        });
        continue;
      }

      // Validate required fields for each wish
      if (!date) {
        results.push({ 
          status: 'ERROR', 
          message: 'date is required for each wish',
          wish: null 
        });
        continue;
      }

      if (await isFrozen(date)) {
        results.push({ 
          status: 'SKIPPED_FROZEN', 
          message: 'Schedule is frozen',
          wish: null 
        });
        continue;
      }

      if (await isEmployeeInactive(employeeId, date)) {
        results.push({ 
          status: 'SKIPPED_INACTIVE', 
          message: 'Employee is inactive',
          wish: null 
        });
        continue;
      }

      // Process each shift in shiftsToCreate
      for (const shiftIdValue of shiftsToCreate) {
        try {
          const existingWish = await pool.query(
            'SELECT wish_id FROM wishes WHERE employee_id = $1 AND date = $2 AND shift_id = $3',
            [employeeId, date, shiftIdValue]
          );

          const now = new Date();
          if (existingWish.rows.length > 0) {
            // Update existing wish
            await pool.query(
              `UPDATE wishes SET is_active = true, updated_at = $1
               WHERE employee_id = $2 AND date = $3 AND shift_id = $4`,
              [now, employeeId, date, shiftIdValue]
            );
            
            // Fetch and return updated wish
            const updatedWish = await pool.query(
              `SELECT wish_id as "wishId", employee_id as "employeeId", date, shift_id as "shiftId", 
                      is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
               FROM wishes WHERE employee_id = $1 AND date = $2 AND shift_id = $3`,
              [employeeId, date, shiftIdValue]
            );
            
            results.push({ 
              status: 'UPDATED', 
              message: 'Wish updated',
              wish: updatedWish.rows[0]
            });
          } else {
            // Create new wish
            const wishId = randomUUID();
            await pool.query(
              `INSERT INTO wishes (wish_id, employee_id, date, shift_id, is_active, created_at, updated_at)
               VALUES ($1, $2, $3, $4, true, $5, $6)`,
              [wishId, employeeId, date, shiftIdValue, now, now]
            );
            
            // Fetch and return created wish
            const createdWish = await pool.query(
              `SELECT wish_id as "wishId", employee_id as "employeeId", date, shift_id as "shiftId", 
                      is_active as "isActive", created_at as "createdAt", updated_at as "updatedAt"
               FROM wishes WHERE wish_id = $1`,
              [wishId]
            );
            
            results.push({ 
              status: 'CREATED', 
              message: 'Wish created',
              wish: createdWish.rows[0]
            });
          }
        } catch (err) {
          results.push({ 
            status: 'ERROR', 
            message: String(err),
            wish: null 
          });
        }
      }
    }

    res.json({ results });
  } catch (err) {
    console.error('Error bulk creating wishes:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
