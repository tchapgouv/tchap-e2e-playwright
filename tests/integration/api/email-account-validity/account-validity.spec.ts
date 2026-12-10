import { test, expect } from '@playwright/test';
import { AccessRulesEventType, type MatrixApi } from '../../../../utils/matrix-api';
import { MasAdminClient } from '../../../../utils/mas-admin';
import {
  loginWithNewUser,
  standardUserOptions,
} from '../room-access-rules/room-utils';
import { setAccountExpiration } from '../../../../utils/synapse-admin';

test.describe('API - Account Validity', () => {
  let matrix: MatrixApi;
  let masId: string;
  let username: string;
  let masAdminClient: MasAdminClient;

  test.beforeAll(async () => {
    masAdminClient = await MasAdminClient.createDefaultMAS();
    const user = await loginWithNewUser(masAdminClient, standardUserOptions());
    matrix = user.matrix;
    masId = user.masId;
    username = user.username
  });

  test('Scenario 1: should send a 403 error when account is expired', async ({request}) => {
    // Set an expiration timestamp in the past to make the account expired
    const expirationTs = Math.floor(Date.now()) - 3600000; // 1 hour in the past
    console.log(`Setting expiration timestamp to: ${expirationTs} (1 hour in the past)`);

    // Call the Synapse API to set account expiration
    await setAccountExpiration(request, username, expirationTs, true);

    // Should get a 403 error when calling /_matrix/client/v3/account/whoami
    await expect(async () => {
      await expect(matrix.getClient().whoami()).rejects.toMatchObject({
        httpStatus: 403,
        errcode: 'ORG_MATRIX_EXPIRED_ACCOUNT',
      });
    }).toPass({
      timeout: 5_000,
      intervals: [500, 1000, 2000],
    });
  });

  test.afterAll(async () => {
    await masAdminClient.deactivateUser(masId);
  });
});
