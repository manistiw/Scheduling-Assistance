import { generateToken } from './src/utils/auth';

// Generate sample tokens for testing
const tokens = {
  employee1: generateToken('EMP001', 'EMPLOYEE'),
  employee2: generateToken('EMP002', 'EMPLOYEE'),
  admin: generateToken('EMP005', 'ADMIN'),
};

console.log('Sample JWT Tokens for Testing:\n');
console.log('Employee 1 (EMP001):');
console.log(`Authorization: Bearer ${tokens.employee1}\n`);
console.log('Employee 2 (EMP002):');
console.log(`Authorization: Bearer ${tokens.employee2}\n`);
console.log('Admin (EMP005):');
console.log(`Authorization: Bearer ${tokens.admin}\n`);
