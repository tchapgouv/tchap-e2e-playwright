import { test, expect, type ScreenCheckerFixture } from '../../../fixtures/auth-fixture';
import type { Page } from '@playwright/test';
import { createMasTestUser, generateTestUserData } from '../../../utils/auth-helpers';
import { ELEMENT_URL, NOT_INVITED_EMAIL_DOMAIN, STANDARD_EMAIL_DOMAIN, TEST_USER_PASSWORD, WRONG_SERVER_EMAIL_DOMAIN } from '../../../utils/config';
import { MasAdminClient } from '../../../utils/mas-admin';
import { getLatestVerificationCode } from '../../../utils/mailpit';

/**
 * Tests for the `login/proconnect_only` policy entrypoint.
 *
 * The `login_proconnect_only_domains` policy data (list of regexes matched
 * against the lowercased email domain of the `login_hint`) hides the password
 * form on the MAS login page and shows a ProConnect-only notice instead.
 */

// In the policy data, domains are regexes: the dots must be escaped
const domainToRegex = (domain: string) => domain.replace(/\./g, '\\.');


test.describe('Tchap : login with ProConnect-only domain', () => {
  // The policy data is global to the MAS instance: save it before each test
  // and restore it afterwards so that other tests are not impacted.
  let masAdminClient: MasAdminClient | undefined;

  test.beforeEach(async () => {
    masAdminClient = await MasAdminClient.createDefaultMAS();
    // Save the current policy data, then reset it before each test
    await masAdminClient.setPolicyData({});
  });

  test.afterEach(async () => {
    if (masAdminClient) {
      await masAdminClient.setPolicyData({});
    }
  });



  test('password form is hidden', async ({
    page,
    screenChecker,
    userData
  }) => {

    await masAdminClient?.setPolicyData({
      login_proconnect_only_domains: [domainToRegex(STANDARD_EMAIL_DOMAIN)],
    });
    
    userData.masId = await masAdminClient?.createUserWithPassword(
      userData.username,
      userData.email,
      userData.password
    );

    await page.goto(`${ELEMENT_URL}/#/welcome`, { waitUntil: 'networkidle' });

    await screenChecker(page, `#/welcome`);
    await page.getByRole('link').filter({ hasText: 'Se connecter' }).click();

    await screenChecker(page, `#/email-precheck-sso`);
    await page.locator('input').fill(userData.email);
    await page.getByRole('button').filter({ hasText: 'Continuer' }).click();

    //login
    await screenChecker(page, `/login`);

    // The ProConnect button is shown whereas password is hiddent
    await expect(page.locator('.proconnect-button')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeHidden();
  });

  test('password form is shown', async ({
    page,
    screenChecker,
    userData
  }) => {
    
    await masAdminClient?.setPolicyData({
      login_proconnect_only_domains: [],
    });
    
    userData.masId = await masAdminClient?.createUserWithPassword(
      userData.username,
      userData.email,
      userData.password
    );

    await page.goto(`${ELEMENT_URL}/#/welcome`, { waitUntil: 'networkidle' });

    await screenChecker(page, `#/welcome`);
    await page.getByRole('link').filter({ hasText: 'Se connecter' }).click();

    await screenChecker(page, `#/email-precheck-sso`);
    await page.locator('input').fill(userData.email);
    await page.getByRole('button').filter({ hasText: 'Continuer' }).click();

    //login
    await screenChecker(page, `/login`);

    // The ProConnect button is shown as well as password
    await expect(page.locator('.proconnect-button')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();

    // No ProConnect-only notice
    await expect(
      page.getByText(
        "La connexion par mot de passe n'est pas disponible pour l'adresse",
      ),
    ).toHaveCount(0);
  });

});
