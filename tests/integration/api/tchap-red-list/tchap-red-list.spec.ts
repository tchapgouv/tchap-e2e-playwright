import { test, expect } from '@playwright/test';
import { AccessRulesEventType, type MatrixApi } from '../../../../utils/matrix-api';
import { MasAdminClient } from '../../../../utils/mas-admin';
import {
  loginWithNewUser,
  standardUserOptions,
} from '../room-access-rules/room-utils';
import { getRedListStatus } from '../../../../utils/synapse-admin';

test.describe('API - Red List', () => {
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

  test('Scenario 1: User setting himself on the red list and remove from the red list', async ({request}) => {
    const client = matrix.getClient();
    const userId = client.getUserId()!;

    // Add user to red list
    await client.setAccountData('im.vector.hide_profile' as any, { "hide_profile": true } as any);

    // Call the Synapse API to set account expiration
    let hide = await getRedListStatus(request, username);

    // Check if he is on the red list
    expect(hide).toStrictEqual({
        because_expired: false,
        hide_profile: true,
        user_id: userId
    });

    // Remove user to red list
    await client.setAccountData('im.vector.hide_profile' as any, { "hide_profile": false } as any);

    // Call the Synapse API to set account expiration
    hide = await getRedListStatus(request, username);

    // Check if he is not on the red list anymore
    expect(hide).toStrictEqual({
        because_expired: false,
        hide_profile: false,
        user_id: userId
    });
  });

  test.afterAll(async () => {
    await masAdminClient.deactivateUser(masId);
  });
});