import { Request, Response } from 'express';
import pool from '../db/connection';

export async function getSchedule(req: Request, res: Response) {
  try {
    const { date } = req.params;

    const result = await pool.query(
      `SELECT 
        s.date,
        s.shift_id as "shiftId",
        s.employee_id as "employeeId",
        s.effective_moment as "effectiveMoment",
        e.name as "employeeName",
        e.role as "employeeRole",
        e.created_at as "employeeCreatedAt"
       FROM schedules s
       JOIN employees e ON s.employee_id = e.employee_id
       WHERE s.date = $1
       ORDER BY s.shift_id, s.employee_id`,
      [date]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    const dateStr = result.rows[0].date;
    const effectiveMoment = result.rows[0].effectiveMoment;

    const shifts: Record<number, Array<{ id: string; name: string; role: string; createdAt: string }>> = {};
    for (const row of result.rows) {
      if (!shifts[row.shiftId]) {
        shifts[row.shiftId] = [];
      }
      shifts[row.shiftId].push({
        id: row.employeeId,
        name: row.employeeName,
        role: row.employeeRole,
        createdAt: row.employeeCreatedAt
      });
    }

    const shiftArray = Object.entries(shifts).map(([shiftId, employees]) => ({
      shiftId: parseInt(shiftId),
      employees
    }));

    res.json({
      date: dateStr,
      effectiveMoment,
      shifts: shiftArray
    });
  } catch (err) {
    console.error('Error fetching schedule:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
