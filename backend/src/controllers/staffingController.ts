import { Request, Response } from 'express';
import pool from '../db/connection';

export async function getStaffingRequirements(req: Request, res: Response) {
  try {
    const { date } = req.params;

    const result = await pool.query(
      `SELECT date, shift_id as "shiftId", required_employees as "requiredCount"
       FROM shift_requirements WHERE date = $1`,
      [date]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    const requirements = result.rows.map((row: any) => ({
      shiftId: row.shiftId,
      requiredCount: row.requiredCount
    }));

    res.json({ date, requirements });
  } catch (err) {
    console.error('Error fetching staffing requirements:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function setStaffingRequirements(req: Request, res: Response) {
  try {
    const { date } = req.params;
    const { requirements } = req.body;

    if (!requirements || !Array.isArray(requirements)) {
      return res.status(400).json({ error: 'Invalid request', message: 'requirements must be an array' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Delete existing requirements for the date
      await client.query('DELETE FROM shift_requirements WHERE date = $1', [date]);

      // Insert new requirements
      for (const req of requirements) {
        const requiredCount = req.requiredCount || req.requiredEmployees;
        if (!requiredCount) {
          throw new Error('requiredCount is required for each requirement');
        }
        await client.query(
          'INSERT INTO shift_requirements (date, shift_id, required_employees) VALUES ($1, $2, $3)',
          [date, req.shiftId, requiredCount]
        );
      }

      await client.query('COMMIT');
      res.status(201).json({ 
        date, 
        message: 'Staffing requirements updated', 
        requirements: requirements.map(r => ({
          shiftId: r.shiftId,
          requiredCount: r.requiredCount || r.requiredEmployees
        }))
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Error setting staffing requirements:', err);
    res.status(400).json({ error: 'Invalid request', message: (err as any).message });
  }
}
