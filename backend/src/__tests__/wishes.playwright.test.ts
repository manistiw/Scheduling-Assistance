import { test, expect } from '@playwright/test';
import {
  generateAllTokens,
  setupInactiveEmployeeTest,
  cleanupInactiveEmployeeTest,
  getFutureDate,
  setupWishesForDate,
  deleteWishesByDate,
  createTestWishAndReturnId,
  apiPut,
  apiGet,
  apiPatch,
  apiPost,
  attachRequestResponse,
} from './utils/testSetup';

test.describe('Wishes Endpoint - Inactive Employee Tests', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let inactiveEmployee: Awaited<ReturnType<typeof setupInactiveEmployeeTest>>;

  test.beforeAll(async () => {
    tokens = generateAllTokens();
    inactiveEmployee = await setupInactiveEmployeeTest();
  });

  test.afterAll(async () => {
    await cleanupInactiveEmployeeTest(inactiveEmployee.employeeId);
  });

  test('Inactive employee should NOT be able to create wish for leave date', async ({ request }, testInfo) => {
    const requestBody = {
      date: inactiveEmployee.today,
      shiftId: 1
    };

    const response = await apiPut(request, '/wishes', inactiveEmployee.token, requestBody);
    attachRequestResponse(testInfo, 'PUT', '/wishes', requestBody, response.status, response.body);
    expect(response.status).toBe(422);
    expect(response.body.message).toContain('inactive');
  });

  test('Inactive employee CAN create wish for non-leave date', async ({ request }) => {
    const requestBody = {
      date: getFutureDate(8),
      shiftId: 1
    };

    const response = await apiPut(request, '/wishes', inactiveEmployee.token, requestBody);

    expect([200, 201]).toContain(response.status);
  });

  test('Active employee SHOULD be able to create wish', async ({ request }, testInfo) => {
    const requestBody = {
      date: getFutureDate(1),
      shiftId: 2
    };

    const response = await apiPut(request, '/wishes', tokens.emp1, requestBody);
    attachRequestResponse(testInfo, 'PUT', '/wishes', requestBody, response.status, response.body);
    expect([200, 201]).toContain(response.status);
  });
});

test.describe('Wishes Endpoint - Access Control Tests', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let testDate: string;

  test.beforeAll(async () => {
    tokens = generateAllTokens();
    testDate = getFutureDate(20);

    await setupWishesForDate(testDate, [
      { employeeId: 'EMP001', shiftId: 1 },
      { employeeId: 'EMP002', shiftId: 2 }
    ]);
  });

  test.afterAll(async () => {
    await deleteWishesByDate(testDate, 'EMP001', 'EMP002');
  });

  test('Employee can only see their own wishes', async ({ request }) => {
    const response = await apiGet(request, '/wishes', tokens.emp1, { date: testDate });

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    response.body.forEach((wish: any) => {
      expect(wish.employeeId).toBe('EMP001');
    });
  });

  test('Employee can get all wishes without date filter', async ({ request }) => {
    const response = await apiGet(request, '/wishes', tokens.emp1);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    response.body.forEach((wish: any) => {
      expect(wish.employeeId).toBe('EMP001');
    });
  });

  test('Employee can filter by shift when viewing own wishes', async ({ request }) => {
    const response = await apiGet(request, '/wishes', tokens.emp1, { date: testDate, shiftId: 1 });

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    response.body.forEach((wish: any) => {
      expect(wish.employeeId).toBe('EMP001');
      expect(wish.shiftId).toBe(1);
    });
  });

  test('Employee cannot see another employee\'s wishes (403)', async ({ request }) => {
    const response = await apiGet(request, '/wishes', tokens.emp1, { date: testDate, employeeId: 'EMP002' });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.message).toContain('Cannot view other employees wishes');
  });

  test('Admin can see all wishes for a date (all shifts)', async ({ request }) => {
    const response = await apiGet(request, '/wishes', tokens.admin, { date: testDate });

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    const emp1Wish = response.body.find((w: any) => w.employeeId === 'EMP001');
    const emp2Wish = response.body.find((w: any) => w.employeeId === 'EMP002');
    expect(emp1Wish).toBeDefined();
    expect(emp2Wish).toBeDefined();
  });

  test('Admin can see all wishes without any filters', async ({ request }) => {
    const response = await apiGet(request, '/wishes', tokens.admin);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
  });

  test('Admin can filter wishes by specific shift', async ({ request }) => {
    const response = await apiGet(request, '/wishes', tokens.admin, { date: testDate, shiftId: 2 });

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    response.body.forEach((wish: any) => {
      expect(wish.shiftId).toBe(2);
    });
  });

  test('Admin can filter wishes by specific employee', async ({ request }) => {
    const response = await apiGet(request, '/wishes', tokens.admin, { date: testDate, employeeId: 'EMP002' });

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    response.body.forEach((wish: any) => {
      expect(wish.employeeId).toBe('EMP002');
    });
  });

  test('Employee can create wishes for multiple shifts on same date', async ({ request }) => {
    const multiShiftDate = getFutureDate(40);

    const response = await apiPut(request, '/wishes', tokens.emp1, {
      date: multiShiftDate,
      shiftIds: [1, 2]
    });

    expect(response.status).toBe(201);
    expect(response.body.wishes).toBeDefined();
    expect(Array.isArray(response.body.wishes)).toBe(true);
    expect(response.body.wishes.length).toBe(2);
    expect(response.body.wishes[0].shiftId).toBe(1);
    expect(response.body.wishes[1].shiftId).toBe(2);
  });

  test('Cannot update wish to shift that already has a wish', async ({ request }) => {
    const conflictTestDate = getFutureDate(50);

    await deleteWishesByDate(conflictTestDate, 'EMP001');

    // Create two wishes for the same employee on the same date with different shifts
    await createTestWishAndReturnId('EMP001', conflictTestDate, 1);
    const wish2Id = await createTestWishAndReturnId('EMP001', conflictTestDate, 2);

    // Try to update the second wish to shift 1 (which already has a wish)
    const updateResponse = await apiPatch(request, `/wishes/${wish2Id}`, tokens.emp1, {
      date: conflictTestDate,
      shiftId: 1,
      isActive: true
    });

    expect([400, 422]).toContain(updateResponse.status);
    if (updateResponse.body.message) {
      expect(updateResponse.body.message).toContain('already exists');
    }

    await deleteWishesByDate(conflictTestDate, 'EMP001');
  });

  test('Can update wish when only changing isActive flag', async ({ request }) => {
    const wishesResponse = await apiGet(request, '/wishes', tokens.emp1, { date: testDate });

    expect(wishesResponse.status).toBe(200);
    expect(wishesResponse.body.length).toBeGreaterThan(0);

    const wishToUpdate = wishesResponse.body[0];

    const updateResponse = await apiPatch(request, `/wishes/${wishToUpdate.wishId}`, tokens.emp1, {
      isActive: !wishToUpdate.isActive
    });

    expect([200, 201]).toContain(updateResponse.status);
    expect(updateResponse.body.isActive).toBe(!wishToUpdate.isActive);
    expect(updateResponse.body.shiftId).toBe(wishToUpdate.shiftId);
  });

  test('Bulk endpoint should accept shiftIds array and create wishes for multiple shifts', async ({ request }) => {
    const bulkTestDate = getFutureDate(60);

    // Clean up any existing wishes for this date/employee first
    await deleteWishesByDate(bulkTestDate, 'EMP001');

    const response = await apiPost(request, '/wishes/bulk', tokens.emp1, {
      wishes: [
        {
          date: bulkTestDate,
          shiftIds: [1, 2]
        }
      ]
    });

    expect(response.status).toBe(200);
    expect(response.body.results).toBeDefined();
    expect(Array.isArray(response.body.results)).toBe(true);
    expect(response.body.results.length).toBe(2);
    expect(response.body.results[0].status).toBe('CREATED');
    expect(response.body.results[0].wish).toBeDefined();
    expect(response.body.results[0].wish.shiftId).toBe(1);
    expect(response.body.results[1].status).toBe('CREATED');
    expect(response.body.results[1].wish).toBeDefined();
    expect(response.body.results[1].wish.shiftId).toBe(2);
  });
});
