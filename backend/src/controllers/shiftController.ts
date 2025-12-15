import { Request, Response } from 'express';
import pool from '../db/connection';

export async function getShifts(req: Request, res: Response) {
  try {
    const result = await pool.query(
      'SELECT shift_id as "shiftId", name, start_time as "startTime", end_time as "endTime", is_active as "isActive" FROM shifts WHERE is_active = true'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching shifts:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
