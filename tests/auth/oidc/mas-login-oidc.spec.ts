import { test, expect } from '../../../fixtures/auth-fixture';
import {
  cleanupKeycloakTestUser,
  createKeycloakTestUser,
  generateTestUserData,
  performOidcLogin,
  type TestUser,
} from '../../../utils/auth-helpers';
import { updateKeycloakUserEmail } from '../../../utils/keycloak-admin';
import { MasAdminClient } from '../../../utils/mas-admin';
import { getUserDetails } from '../../../utils/synapse-admin';
import { STANDARD_EMAIL_DOMAIN } from '../../../utils/config';

test.describe('MAS Login OIDC', () => {
  test('match account by email', async ({ page, oidcUser, screenChecker }) => {
    // Create a user in MAS with the same email as the Keycloak user
    console.log(`Creating MAS user with same email as Keycloak user: ${oidcUser.email}`);
    const masAdminClient = await MasAdminClient.createDefaultMAS();
    oidcUser.masId = await masAdminClient.createUserWithPassword(
      oidcUser.username,
      oidcUser.email,
      'any'
    );

    try {
      // Perform the OIDC login flow
      await performOidcLogin(page, oidcUser, screenChecker);

      // Since the account already exists, we should be automatically logged in
      // Verify we're successfully logged in
      await expect(page.locator('text=Connecté')).toBeVisible();

      // Take a screenshot of the authenticated state
      await screenChecker(page, '/');

      // Verify the user in MAS is still the same (account was linked, not created new)
      const userAfterLogin = await masAdminClient.getUserByEmail(oidcUser.email);
      expect(userAfterLogin.id).toBe(oidcUser.masId);
      expect(await masAdminClient.oauthLinkExistsBySubject(oidcUser.username)).toBe(true);

      console.log(`Successfully verified account linking for user with email: ${oidcUser.email}`);
    } finally {
      // Clean up the MAS user
      await masAdminClient.deactivateUser(oidcUser.masId);
      console.log(`Cleaned up MAS user: ${oidcUser.username}`);
    }
  });

  test('match external account by email', async ({
    page,
    oidcExternalUserWitoutInvit: externalUser,
    screenChecker,
  }) => {
    // we use the fixture oidcExternalUserWitoutInvit because as long as the account is created,
    // there is no invitation pending in the identity server.
    const masAdminClient = await MasAdminClient.createDefaultMAS();

    // Create a user in MAS with the same email as the Keycloak user
    console.log(`Creating MAS user with same email as Keycloak user: ${externalUser.email}`);

    externalUser.masId = await masAdminClient.createUserWithPassword(
      externalUser.username,
      externalUser.email,
      externalUser.password
    );

    try {
      // Perform the OIDC login flow
      await performOidcLogin(page, externalUser, screenChecker);

      // Since the account already exists, we should be automatically logged in
      // Verify we're successfully logged in
      await expect(page.locator('text=Connecté')).toBeVisible();

      // Take a screenshot of the authenticated state
      await screenChecker(page, '/');

      // Verify the user in MAS is still the same (account was linked, not created new)
      const userAfterLogin = await masAdminClient.getUserByEmail(externalUser.email);
      expect(userAfterLogin.id).toBe(externalUser.masId);
      expect(await masAdminClient.oauthLinkExistsBySubject(externalUser.username)).toBe(true);

      console.log(
        `Successfully verified account linking for user with email: ${externalUser.email}`
      );
    } finally {
      // Clean up the MAS user
      await masAdminClient.deactivateUser(externalUser.masId);
      console.log(`Cleaned up MAS user: ${externalUser.username}`);
    }
  });

  test('match account by email with fallback rules', async ({
    page,
    oidcUserWithFallbackRules: oidcUser,
    screenChecker,
  }) => {
    const masAdminClient = await MasAdminClient.createDefaultMAS();

    const old_email_domain = '@beta.gouv.fr';
    const old_email = oidcUser.email.replace(/@.*/, old_email_domain);

    // Create a user in MAS with the same email as the Keycloak user
    console.log(
      `Creating MAS user with old email: ${old_email} whereas email in keycloak is : ${oidcUser.email}`
    );

    oidcUser.masId = await masAdminClient.createUserWithPassword(
      `${oidcUser.username}different_from_email`,
      old_email,
      oidcUser.password
    );

    try {
      // Perform the OIDC login flow
      await performOidcLogin(page, oidcUser, screenChecker);

      // Since the account already exists, we should be automatically logged in
      // Verify we're successfully logged in
      await expect(page.locator('text=Connecté')).toBeVisible();

      // Take a screenshot of the authenticated state
      await screenChecker(page, '/');

      // Verify the user in MAS is still the same (account was linked, not created new)
      const userAfterLogin = await masAdminClient.getUserByEmail(old_email);
      expect(userAfterLogin.id).toBe(oidcUser.masId);
      expect(await masAdminClient.oauthLinkExistsByUserId(oidcUser.masId)).toBe(true);

      console.log(`Successfully verified account linking for user with email: ${old_email}`);
    } finally {
      // Clean up the MAS user
      await masAdminClient.deactivateUser(oidcUser.masId);
      console.log(`Cleaned up MAS user: ${oidcUser.username}`);
    }
  });

  test('match account by username throw error when email does not match', async ({
    page,
    screenChecker,
  }) => {
    const masAdminClient = await MasAdminClient.createDefaultMAS();

    //create a user in keycloak with an `email` that matches a `localpart` in MAS
    //while the email in MAS is different
    //then linking will not be on the `email` but on the `localpart`
    //which is a failing edge case
    //we expect an error page
    const domain = STANDARD_EMAIL_DOMAIN;

    const randomSuffix = Math.floor(Math.random() * 10000000);
    const mas_user_email = `any-email-${randomSuffix}@${domain}`;

    const testUser: TestUser = {
      username: `test.user${randomSuffix}-${domain}`,
      email: `test.user${randomSuffix}@${domain}`,
      displayName: `Test User${randomSuffix}`,
      domain: domain,
      password: '1234!',
    };

    const user = await createKeycloakTestUser(testUser);

    user.masId = await masAdminClient.createUserWithPassword(
      user.username,
      mas_user_email,
      user.password
    );

    try {
      // Perform the OIDC login flow
      await performOidcLogin(page, user, screenChecker);

      // Get error
      //await expect(page.locator('text=unknown_error'));
      await expect(page.locator('text="invalid_data"')).toBeVisible();

      console.log(`Successfully verified account linking for user with email: ${user.email}`);
    } finally {
      // Clean up the MAS user
      await masAdminClient.deactivateUser(user.masId);
      console.log(`Cleaned up MAS user: ${user.username}`);
    }
  });

  test('email change at upstream keeps the same account and syncs the new email', async ({
    page,
    request,
    browser,
    screenChecker,
  }) => {
    test.setTimeout(60000);
    const masAdminClient = await MasAdminClient.createDefaultMAS();
    const domain = STANDARD_EMAIL_DOMAIN;

    const user = await createKeycloakTestUser(generateTestUserData(domain));
    const oldEmail = user.email;
    const newEmail = `renamed-${Date.now()}@${domain}`;

    try {
      // First login: creates the MAS account and the upstream link (same sub)
      await performOidcLogin(page, user, screenChecker);
      await expect(page.locator('text=Connecté')).toBeVisible();

      const firstUser = await masAdminClient.getUserByEmail(oldEmail);
      user.masId = firstUser.id;
      const localpart = firstUser.attributes.username;
      expect(await masAdminClient.oauthLinkExistsBySubject(user.username)).toBe(true);

      // Change the email on the upstream identity; the sub stays the same
      await updateKeycloakUserEmail(user.keycloakId!, newEmail);
      user.email = newEmail;

      // Second login with the same upstream account, in a fresh browser context
      page = await (await browser.newContext()).newPage();
      await performOidcLogin(page, user, screenChecker);
      await expect(page.locator('text=Connecté')).toBeVisible();

      // MAS: same account (no new identity), now carrying the new email, link unchanged
      const secondUser = await masAdminClient.getUserByEmail(newEmail);
      expect(secondUser.id).toBe(user.masId);
      expect(secondUser.attributes.username).toBe(localpart);
      expect(await masAdminClient.oauthLinkExistsBySubject(user.username)).toBe(true);

      // Synapse: the provision job is async, poll the admin API
      await expect
        .poll(async () => (await getUserDetails(request, localpart)).threepids, {
          timeout: 10000,
        })
        .toEqual(
          expect.arrayContaining([expect.objectContaining({ medium: 'email', address: newEmail })])
        );

    } finally {
      if (user.masId) {
        await masAdminClient.deactivateUser(user.masId);
      }
      await cleanupKeycloakTestUser(user);
      console.log(`Cleaned up user: ${user.username}`);
    }
  });
});
