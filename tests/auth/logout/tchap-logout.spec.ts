import { test, expect } from '../../../fixtures/auth-fixture';
import { MasAdminClient } from '../../../utils/mas-admin';
import { loginWithPassword } from '../../../utils/auth-helpers';

test.describe('Tchap : logout', () => {
  test('tchap login-logout-login', async ({ page, userData, screenChecker }) => {
    test.setTimeout(5000);

    const masAdminClient = await MasAdminClient.createDefaultMAS();
    userData.masId = await masAdminClient.createUserWithPassword(
      userData.username,
      userData.email,
      userData.password
    );

    // First login
    await loginWithPassword(page, userData, screenChecker);

    // Success - Tchap home
    await expect(page.locator('text=Bienvenue')).toBeVisible({ timeout: 20000 });

    //logout
    await page.getByRole('button', { name: 'Menu utilisateur' }).click();
    //await screenChecker(page, `/`)
    await page.getByRole('button', { name: 'Supprimer cet appareil' }).click();
    await page.getByRole('button', { name: 'Supprimer cet appareil quand même' }).click();

    // Second login
    await page.getByRole('link').filter({ hasText: 'Se connecter' }).click();

    // Email precheck
    //await screenChecker(page, `#/email-precheck-sso`);
    await page.locator('input').fill(userData.email);
    await page.getByRole('button').filter({ hasText: 'Continuer' }).click();

    //user is still connected to MAS (logout is only on tchap web)

    // Consent page
    await screenChecker(page, `/consent`);
    await page.getByRole('button').filter({ hasText: 'Continuer' }).click();

    // Success - Confirm identity
    await expect(
      page.getByRole('button').filter({ hasText: 'Confirmation impossible ?' })
    ).toBeVisible({ timeout: 20000 });
    await screenChecker(page, `/`);
  });
});
