import jwt from 'jsonwebtoken';

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJlbXBsb3llZUlkIjoiRU1QMDAxIiwicm9sZSI6IkVNUExPWUVFIiwiaWF0IjoxNzY1Njk2MTk5LCJleHAiOjE3NjU3ODI1OTl9.JVKLk3CchCW8VpE13lFKashWIKQzA0amFSZt_ntsI9I';
const secret = process.env.JWT_SECRET || 'your-secret-key';

console.log('JWT_SECRET:', secret);
console.log('Token:', token);

try {
  const decoded = jwt.verify(token, secret);
  console.log('✓ Token is VALID');
  console.log('Decoded:', decoded);
} catch (err: any) {
  console.log('✗ Token is INVALID');
  console.log('Error:', err.message);
}
