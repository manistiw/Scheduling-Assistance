import { test, expect } from '@playwright/test';
import {
  apiPut,
  generateAllTokens,
  getFutureDate,
  deleteWishesByDate,
} from './utils/testSetup';

test.describe('Wishes Endpoint - Employee Able to create Wishes', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let testDate: string;

  test.beforeAll(async () => {
    tokens = generateAllTokens();
    testDate = getFutureDate(1);
  });

  test('Employee should be able to create wish', async ({ request }, testInfo) => {
    const requestBody = {
      date: testDate,
      shiftId: 1,
    };
    const response = await apiPut(request, '/wishes', tokens.emp1, requestBody);
    testInfo.attach(`Created wish for date ${requestBody.date} with status ${response.status}`);
    expect(201).toContain(response.status);

  });

  test.afterAll(async () => {
    // Cleanup: Delete wishes created during the test
    await deleteWishesByDate(testDate, 'EMP001');
  });
});
