import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const SECRET = process.env.JWT_SECRET || 'your-secret-key';

export function generateToken(employeeId: string, role: string): string {
  return jwt.sign({ employeeId, role }, SECRET, { expiresIn: '24h' });
}

export function verifyToken(token: string): { employeeId: string; role: string } | null {
  try {
    const decoded = jwt.verify(token, SECRET) as { employeeId: string; role: string };
    return decoded;
  } catch (err) {
    return null;
  }
}
