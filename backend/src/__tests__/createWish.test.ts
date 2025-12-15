import {
  jestApiPut,
  generateAllTokens,
  getFutureDate,
  deleteWishesByDate,
} from './utils/testSetup';

describe('Wishes Endpoint - Employee Able to create Wishes', () => {
  let tokens: ReturnType<typeof generateAllTokens>;
  let testDate: string;

  beforeAll(() => {
    tokens = generateAllTokens();
    testDate = getFutureDate(1);
  });

  it('should allow employee to create wish', async () => {
    const requestBody = {
      date: testDate,
      shiftId: 1,
    };
    const response = await jestApiPut('/wishes', tokens.emp1, requestBody);
    expect([200, 201]).toContain(response.status);
  });

  afterAll(async () => {
    // Cleanup: Delete wishes created during the test
    await deleteWishesByDate(testDate, 'EMP001');
  });
});
