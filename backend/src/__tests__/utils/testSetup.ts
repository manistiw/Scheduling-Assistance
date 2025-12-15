import { generateToken } from '../../utils/auth';
import pool from '../../db/connection';
import { APIRequestContext } from '@playwright/test';

// Try to import axios, but don't fail if it's not available
let axios: any;
try {
  axios = require('axios');
} catch (e) {
  // axios will be undefined if not installed
}

/**
 * Test Data Setup and Teardown Utilities
 */

// SQL Query Constants
export const SQL = {
  EMPLOYEE: {
    INSERT: `INSERT INTO employees (employee_id, name, role) VALUES ($1, $2, $3)`,
    DELETE: `DELETE FROM employees WHERE employee_id = $1`,
    SELECT_BY_ID: `SELECT * FROM employees WHERE employee_id = $1`,
  },
  INACTIVE_PERIOD: {
    INSERT: `INSERT INTO inactive_periods (employee_id, start_date, end_date, reason) 
             VALUES ($1, $2, $3, $4)`,
    DELETE: `DELETE FROM inactive_periods WHERE employee_id = $1`,
    DELETE_BY_DATE: `DELETE FROM inactive_periods WHERE employee_id = $1 
                     AND start_date = $2 AND end_date = $3`,
  },
  WISHES: {
    INSERT: `INSERT INTO wishes (wish_id, employee_id, date, shift_id, is_active, created_at, updated_at)
             VALUES (gen_random_uuid(), $1, $2, $3, true, now(), now())`,
    DELETE_BY_DATE: `DELETE FROM wishes WHERE date = $1 AND employee_id IN ($2, $3)`,
    DELETE_BY_EMPLOYEE_DATE: `DELETE FROM wishes WHERE date = $1 AND employee_id = $2`,
  },
  SHIFT_REQUIREMENTS: {
    INSERT: `INSERT INTO shift_requirements (date, shift_id, required_employees) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
    DELETE: `DELETE FROM shift_requirements WHERE date = $1`,
    DELETE_BY_SHIFT: `DELETE FROM shift_requirements WHERE date = $1 AND shift_id = $2`,
  },
  SCHEDULES: {
    DELETE: `DELETE FROM schedules WHERE date = $1`,
  },
};

/**
 * Standard test employees
 */
export const TEST_EMPLOYEES = {
  ADMIN: { id: 'EMP005', name: 'Robert Brown', role: 'ADMIN' },
  EMP1: { id: 'EMP001', name: 'John Doe', role: 'EMPLOYEE' },
  EMP2: { id: 'EMP002', name: 'Jane Smith', role: 'EMPLOYEE' },
  EMP3: { id: 'EMP003', name: 'Mike Johnson', role: 'EMPLOYEE' },
  EMP4: { id: 'EMP004', name: 'Sarah Williams', role: 'EMPLOYEE' },
  EMP6: { id: 'EMP006', name: 'Serena Williams', role: 'EMPLOYEE' },
};

/**
 * Token generation for all employees
 */
export function generateAllTokens() {
  return {
    admin: generateToken(TEST_EMPLOYEES.ADMIN.id, TEST_EMPLOYEES.ADMIN.role),
    emp1: generateToken(TEST_EMPLOYEES.EMP1.id, TEST_EMPLOYEES.EMP1.role),
    emp2: generateToken(TEST_EMPLOYEES.EMP2.id, TEST_EMPLOYEES.EMP2.role),
    emp3: generateToken(TEST_EMPLOYEES.EMP3.id, TEST_EMPLOYEES.EMP3.role),
    emp4: generateToken(TEST_EMPLOYEES.EMP4.id, TEST_EMPLOYEES.EMP4.role),
    emp6: generateToken(TEST_EMPLOYEES.EMP6.id, TEST_EMPLOYEES.EMP6.role),
  };
}

/**
 * Generate a custom token for a specific employee
 */
export function generateTestToken(employeeId: string, role: string) {
  return generateToken(employeeId, role);
}

/**
 * Log request and response for debugging
 */
export function logRequestResponse(
  testName: string,
  method: string,
  endpoint: string,
  requestBody: any,
  status: number,
  responseBody: any
): void {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`📋 TEST: ${testName}`);
  console.log(`${'='.repeat(80)}`);
  console.log(`\n📤 REQUEST:`);
  console.log(`  Method: ${method}`);
  console.log(`  Endpoint: ${endpoint}`);
  console.log(`  Body: ${JSON.stringify(requestBody, null, 2)}`);
  console.log(`\n📥 RESPONSE:`);
  console.log(`  Status: ${status}`);
  console.log(`  Body: ${JSON.stringify(responseBody, null, 2)}`);
  console.log(`${'='.repeat(80)}\n`);
}

/**
 * Date generation helpers
 */
export function getDateString(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().split('T')[0];
}

export function getTodayString(): string {
  return getDateString(0);
}

export function getFutureDate(daysOffset: number): string {
  return getDateString(daysOffset);
}

/**
 * Timestamp helpers (for schedule tests)
 */
export function getFutureTimestamp(daysFromNow: number = 7): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

export function getPastTimestamp(daysAgo: number = 1): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

/**
 * Database operation utilities
 */
export async function insertEmployee(employeeId: string, name: string, role: string) {
  const client = await pool.connect();
  try {
    await client.query(SQL.EMPLOYEE.INSERT, [employeeId, name, role]);
  } finally {
    client.release();
  }
}

export async function deleteEmployee(employeeId: string) {
  const client = await pool.connect();
  try {
    // Delete dependent records first
    await client.query(SQL.INACTIVE_PERIOD.DELETE, [employeeId]);
    await client.query(SQL.EMPLOYEE.DELETE, [employeeId]);
  } finally {
    client.release();
  }
}

export async function insertInactivePeriod(
  employeeId: string,
  startDate: string,
  endDate: string,
  reason: string
) {
  const client = await pool.connect();
  try {
    await client.query(SQL.INACTIVE_PERIOD.INSERT, [employeeId, startDate, endDate, reason]);
  } finally {
    client.release();
  }
}

export async function deleteInactivePeriod(employeeId: string) {
  const client = await pool.connect();
  try {
    await client.query(SQL.INACTIVE_PERIOD.DELETE, [employeeId]);
  } finally {
    client.release();
  }
}

export async function createTestWish(employeeId: string, date: string, shiftId: number) {
  const client = await pool.connect();
  try {
    await client.query(SQL.WISHES.INSERT, [employeeId, date, shiftId]);
  } finally {
    client.release();
  }
}

export async function createTestWishAndReturnId(employeeId: string, date: string, shiftId: number) {
  const client = await pool.connect();
  try {
    const result = await client.query(
      `INSERT INTO wishes (wish_id, employee_id, date, shift_id, is_active, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3, true, now(), now())
       RETURNING wish_id`,
      [employeeId, date, shiftId]
    );
    return result.rows[0].wish_id;
  } finally {
    client.release();
  }
}

export async function deleteWishesByDate(date: string, ...employeeIds: string[]) {
  const client = await pool.connect();
  try {
    const placeholders = employeeIds.map((_, i) => `$${i + 2}`).join(',');
    const query = `DELETE FROM wishes WHERE date = $1 AND employee_id IN (${placeholders})`;
    await client.query(query, [date, ...employeeIds]);
  } finally {
    client.release();
  }
}

export async function deleteWishesByEmployeeAndDate(employeeId: string, date: string) {
  const client = await pool.connect();
  try {
    await client.query(SQL.WISHES.DELETE_BY_EMPLOYEE_DATE, [date, employeeId]);
  } finally {
    client.release();
  }
}

/**
 * Shift requirement utilities
 */
export async function insertShiftRequirement(date: string, shiftId: number, requiredEmployees: number) {
  const client = await pool.connect();
  try {
    await client.query(SQL.SHIFT_REQUIREMENTS.INSERT, [date, shiftId, requiredEmployees]);
  } finally {
    client.release();
  }
}

export async function deleteShiftRequirementsForDate(date: string) {
  const client = await pool.connect();
  try {
    await client.query(SQL.SHIFT_REQUIREMENTS.DELETE, [date]);
  } finally {
    client.release();
  }
}

export async function setupShiftRequirementsForDate(
  date: string,
  requirements: Array<{ shiftId: number; requiredEmployees: number }>
) {
  await deleteShiftRequirementsForDate(date);
  for (const req of requirements) {
    await insertShiftRequirement(date, req.shiftId, req.requiredEmployees);
  }
}

/**
 * Schedule utilities
 */
export async function deleteSchedulesForDate(date: string) {
  const client = await pool.connect();
  try {
    await client.query(SQL.SCHEDULES.DELETE, [date]);
  } finally {
    client.release();
  }
}

/**
 * Setup test data for a single test (creates fresh wishes and returns their IDs)
 * Use this in beforeEach to ensure each test has isolated data
 */
export async function setupTestDataForScheduleTest(
  date: string,
  wishConfig: Array<{ employeeId: string; shifts: number[] }>
): Promise<{ [employeeId: string]: string[] }> {
  // Delete any existing schedules and wishes for this date first
  await deleteSchedulesForDate(date);
  await deleteShiftRequirementsForDate(date);
  
  // Create fresh shift requirements
  await insertShiftRequirement(date, 1, 2);
  await insertShiftRequirement(date, 2, 2);

  // Create fresh wishes and collect IDs
  const wishIds: { [employeeId: string]: string[] } = {};

  for (const config of wishConfig) {
    const employeeId = config.employeeId;
    // Delete any existing wishes for this employee on this date
    await deleteWishesByEmployeeAndDate(employeeId, date);
    
    // Create new wishes for each shift
    wishIds[employeeId] = [];
    for (const shiftId of config.shifts) {
      const wishId = await createTestWishAndReturnId(employeeId, date, shiftId);
      wishIds[employeeId].push(wishId);
    }
  }

  return wishIds;
}

/**
 * Cleanup test data after a test
 */
export async function cleanupTestDataForScheduleTest(
  date: string,
  employeeIds: string[]
) {
  await deleteSchedulesForDate(date);
  await deleteWishesByDate(date, ...employeeIds);
  await deleteShiftRequirementsForDate(date);
}

/**
 * Setup wishes for multiple employees on a date and return wish IDs
 */
export async function setupWishesForDateAndReturnIds(
  date: string,
  wishes: Array<{ employeeId: string; shiftId: number }>
) {
  // First delete any existing wishes for these employees on this date
  const employeeIds = wishes.map(w => w.employeeId);
  if (employeeIds.length > 0) {
    await deleteWishesByDate(date, ...employeeIds);
  }

  // Then create the new wishes and collect their IDs
  const createdWishIds: string[] = [];
  for (const wish of wishes) {
    const wishId = await createTestWishAndReturnId(wish.employeeId, date, wish.shiftId);
    createdWishIds.push(wishId);
  }
  
  return createdWishIds;
}
export async function setupWishesForDate(
  date: string,
  wishes: Array<{ employeeId: string; shiftId: number }>
) {
  // First delete any existing wishes for these employees on this date
  const employeeIds = wishes.map(w => w.employeeId);
  if (employeeIds.length > 0) {
    await deleteWishesByDate(date, ...employeeIds);
  }

  // Then create the new wishes
  for (const wish of wishes) {
    await createTestWish(wish.employeeId, date, wish.shiftId);
  }
}

/**
 * Create multiple test employees with unique IDs
 * Used for schedule tests to have dedicated employees
 */
export async function createTestEmployees(
  count: number,
  prefix: string = 'TEST_EMP'
): Promise<string[]> {
  const employeeIds: string[] = [];
  const timestamp = Date.now();

  for (let i = 0; i < count; i++) {
    const employeeId = `${prefix}_${timestamp}_${i}`;
    await insertEmployee(employeeId, `Test Employee ${i + 1}`, 'EMPLOYEE');
    employeeIds.push(employeeId);
  }

  return employeeIds;
}

/**
 * Delete multiple test employees
 */
export async function deleteTestEmployees(employeeIds: string[]): Promise<void> {
  for (const employeeId of employeeIds) {
    await deleteEmployee(employeeId);
  }
}

/**
 * Setup dedicated test employees with wishes for a specific date
 * Returns employee IDs and wish ID mappings
 */
export async function setupDedicatedTestEmployeesWithWishes(
  date: string,
  employeeCount: number,
  shiftConfig: number[] = [1, 2]
): Promise<{
  employeeIds: string[];
  wishIds: { [employeeId: string]: string[] };
}> {
  // Create dedicated test employees
  const employeeIds = await createTestEmployees(employeeCount, 'SCHED_TEST');

  // Create shift requirements
  await insertShiftRequirement(date, 1, 2);
  await insertShiftRequirement(date, 2, 2);

  // Create wishes for each employee and collect their IDs
  const wishIds: { [employeeId: string]: string[] } = {};

  for (const employeeId of employeeIds) {
    wishIds[employeeId] = [];
    for (const shiftId of shiftConfig) {
      const wishId = await createTestWishAndReturnId(employeeId, date, shiftId);
      wishIds[employeeId].push(wishId);
    }
  }

  return { employeeIds, wishIds };
}

/**
 * Cleanup dedicated test employees and their data
 */
export async function cleanupDedicatedTestEmployees(
  employeeIds: string[],
  date?: string
): Promise<void> {
  // Delete schedules first if date is provided
  if (date) {
    await deleteSchedulesForDate(date);
    await deleteWishesByDate(date, ...employeeIds);
    await deleteShiftRequirementsForDate(date);
  }

  // Delete employees
  await deleteTestEmployees(employeeIds);
}

/**
 * Setup for inactive employee test
 */
export async function setupInactiveEmployeeTest() {
  const employeeId = 'EMP_INACTIVE_TEST_' + Date.now();
  const today = getTodayString();
  const tomorrow = getDateString(1);

  // Insert employee
  await insertEmployee(employeeId, 'Inactive Test Employee', 'EMPLOYEE');

  // Insert inactive period
  await insertInactivePeriod(employeeId, today, tomorrow, 'Test - On Leave');

  return {
    employeeId,
    token: generateTestToken(employeeId, 'EMPLOYEE'),
    today,
    tomorrow,
  };
}

/**
 * Cleanup for inactive employee test
 */
export async function cleanupInactiveEmployeeTest(employeeId: string) {
  await deleteEmployee(employeeId);
}

/**
 * ============================================================================
 * PLAYWRIGHT API REQUEST UTILITIES
 * ============================================================================
 * Utilities for making HTTP requests with Playwright's APIRequestContext
 */

interface APIResponse {
  status: number;
  body: any;
}

/**
 * Make a GET request using APIRequestContext
 */
export async function apiGet(
  request: APIRequestContext,
  endpoint: string,
  token: string,
  params?: Record<string, any>
): Promise<APIResponse> {
  const response = await request.get(`http://localhost:3000${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
    params,
  });

  let body;
  try {
    body = await response.json();
  } catch (e) {
    body = await response.text();
  }

  return {
    status: response.status(),
    body,
  };
}

/**
 * Make a POST request using APIRequestContext
 */
export async function apiPost(
  request: APIRequestContext,
  endpoint: string,
  token: string,
  body: any
): Promise<APIResponse> {
  const response = await request.post(`http://localhost:3000${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
    data: body,
  });

  let responseBody;
  try {
    responseBody = await response.json();
  } catch (e) {
    responseBody = await response.text();
  }

  return {
    status: response.status(),
    body: responseBody,
  };
}

/**
 * Make a PUT request using APIRequestContext
 */
export async function apiPut(
  request: APIRequestContext,
  endpoint: string,
  token: string,
  body: any
): Promise<APIResponse> {
  const response = await request.put(`http://localhost:3000${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
    data: body,
  });

  let responseBody;
  try {
    responseBody = await response.json();
  } catch (e) {
    responseBody = await response.text();
  }

  return {
    status: response.status(),
    body: responseBody,
  };
}

/**
 * Make a PATCH request using APIRequestContext
 */
export async function apiPatch(
  request: APIRequestContext,
  endpoint: string,
  token: string,
  body: any
): Promise<APIResponse> {
  const response = await request.patch(`http://localhost:3000${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
    data: body,
  });

  let responseBody;
  try {
    responseBody = await response.json();
  } catch (e) {
    responseBody = await response.text();
  }

  return {
    status: response.status(),
    body: responseBody,
  };
}

/**
 * Make a DELETE request using APIRequestContext
 */
export async function apiDelete(
  request: APIRequestContext,
  endpoint: string,
  token: string
): Promise<APIResponse> {
  const response = await request.delete(`http://localhost:3000${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  let responseBody;
  try {
    responseBody = await response.json();
  } catch (e) {
    responseBody = await response.text();
  }

  return {
    status: response.status(),
    body: responseBody,
  };
}

/**
 * Attach request/response to Playwright test report
 */
export function attachRequestResponse(
  testInfo: any,
  method: string,
  endpoint: string,
  requestBody: any,
  status: number,
  responseBody: any
): void {
  testInfo.attach('request-response', {
    body: JSON.stringify({
      method,
      endpoint,
      request: requestBody,
      response: { status, body: responseBody },
    }, null, 2),
    contentType: 'application/json',
  });
}

/**
 * ============================================================================
 * JEST HTTP REQUEST UTILITIES (using axios or node-fetch)
 * ============================================================================
 */

/**
 * Make a GET request (Jest compatible)
 */
export async function jestApiGet(
  endpoint: string,
  token: string,
  params?: Record<string, any>
): Promise<APIResponse> {
  try {
    const response = await axios.get(`http://localhost:3000${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` },
      params,
      validateStatus: () => true,
    });
    return {
      status: response.status,
      body: response.data,
    };
  } catch (error: any) {
    return {
      status: error.response?.status || 500,
      body: { error: error.message },
    };
  }
}

/**
 * Make a POST request (Jest compatible)
 */
export async function jestApiPost(
  endpoint: string,
  token: string,
  body: any
): Promise<APIResponse> {
  try {
    const response = await axios.post(`http://localhost:3000${endpoint}`, body, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return {
      status: response.status,
      body: response.data,
    };
  } catch (error: any) {
    return {
      status: error.response?.status || 500,
      body: { error: error.message },
    };
  }
}

/**
 * Make a PUT request (Jest compatible)
 */
export async function jestApiPut(
  endpoint: string,
  token: string,
  body: any
): Promise<APIResponse> {
  try {
    const response = await axios.put(`http://localhost:3000${endpoint}`, body, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return {
      status: response.status,
      body: response.data,
    };
  } catch (error: any) {
    return {
      status: error.response?.status || 500,
      body: { error: error.message },
    };
  }
}

/**
 * Make a PATCH request (Jest compatible)
 */
export async function jestApiPatch(
  endpoint: string,
  token: string,
  body: any
): Promise<APIResponse> {
  try {
    const response = await axios.patch(`http://localhost:3000${endpoint}`, body, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return {
      status: response.status,
      body: response.data,
    };
  } catch (error: any) {
    return {
      status: error.response?.status || 500,
      body: { error: error.message },
    };
  }
}

/**
 * Make a DELETE request (Jest compatible)
 */
export async function jestApiDelete(
  endpoint: string,
  token: string
): Promise<APIResponse> {
  try {
    const response = await axios.delete(`http://localhost:3000${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return {
      status: response.status,
      body: response.data,
    };
  } catch (error: any) {
    return {
      status: error.response?.status || 500,
      body: { error: error.message },
    };
  }
}


