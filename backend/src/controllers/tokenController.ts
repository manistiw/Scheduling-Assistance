import { Request, Response } from 'express';
import { generateToken } from '../utils/auth';

export async function generateTokenEndpoint(req: Request, res: Response) {
  try {
    const { employeeId, role } = req.body;

    // Validate input
    if (!employeeId || !role) {
      return res.status(400).json({ 
        error: 'Invalid request', 
        message: 'employeeId and role are required' 
      });
    }

    // Validate role
    if (!['EMPLOYEE', 'ADMIN'].includes(role)) {
      return res.status(400).json({ 
        error: 'Invalid request', 
        message: 'role must be EMPLOYEE or ADMIN' 
      });
    }

    // Generate token
    const token = generateToken(employeeId, role);

    res.json({
      employeeId,
      role,
      token,
      authorization: `Bearer ${token}`
    });
  } catch (err) {
    console.error('Error generating token:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
