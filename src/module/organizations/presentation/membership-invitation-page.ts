import { createHash } from 'node:crypto';

const script = `
const token = location.hash.slice(1);
history.replaceState(null, '', location.pathname);
const form = document.querySelector('form');
const status = document.querySelector('[role="status"]');
const createAccount = document.querySelector('#create-account');
if (/^[A-Za-z0-9_-]{43}$/.test(token)) {
  form.hidden = false;
  createAccount.hidden = false;
} else {
  status.textContent = 'Abra o link recebido por e-mail.';
}
function post(path, body, accessToken) {
  const headers = { 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
  return fetch(path, { method: 'POST', headers, body: JSON.stringify(body) });
}
createAccount.addEventListener('click', async () => {
  createAccount.disabled = true;
  try {
    const response = await post('/api/v1/membership-invitations/account-requests', { token });
    status.textContent = response.ok
      ? 'Confira seu e-mail. Se criar uma conta, volte ao convite original para aceitar o vínculo.'
      : 'Não foi possível iniciar o cadastro. Confira se o convite ainda está válido.';
  } catch {
    status.textContent = 'O serviço está temporariamente indisponível.';
  } finally {
    createAccount.disabled = false;
  }
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const session = await post('/api/v1/identity/sessions', {
      email: document.querySelector('#email').value,
      password: document.querySelector('#password').value,
    });
    if (!session.ok) {
      status.textContent = 'Não foi possível entrar. Confira seu e-mail e sua senha.';
      return;
    }
    const { accessToken } = await session.json();
    const response = await post(location.pathname, { token }, accessToken);
    if (response.status === 204) {
      form.reset();
      form.hidden = true;
      createAccount.hidden = true;
      status.textContent = 'Convite aceito.';
    } else {
      status.textContent = 'Não foi possível aceitar. Confira a validade do convite e o e-mail da conta.';
    }
  } catch {
    status.textContent = 'O serviço está temporariamente indisponível.';
  } finally {
    button.disabled = false;
  }
});
`;

const scriptHash = createHash('sha256').update(script).digest('base64');

export const membershipInvitationPage = {
  contentSecurityPolicy: `default-src 'none'; script-src 'sha256-${scriptHash}'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`,
  html: `<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aceitar convite no Reuniva</title>
<main>
  <h1>Aceitar convite no Reuniva</h1>
  <p role="status"></p>
  <noscript>Ative o JavaScript para aceitar seu convite.</noscript>
  <form hidden>
    <label for="email">E-mail da conta</label>
    <input id="email" type="email" autocomplete="username" required>
    <label for="password">Senha</label>
    <input id="password" type="password" autocomplete="current-password" required>
    <button type="submit">Entrar e aceitar</button>
  </form>
  <button id="create-account" type="button" hidden>Criar conta</button>
</main>
<script>${script}</script>
</html>`,
};
