import { createHash } from 'node:crypto';

export interface AccountInvitationPage {
  html: string;
  contentSecurityPolicy: string;
}

export function formatAccountInvitationPage(): AccountInvitationPage {
  const confirmationScript = `
const form = document.querySelector('form');
const status = document.querySelector('[role="status"]');
const token = location.hash.slice(1);
history.replaceState(null, '', location.pathname);
if (/^[A-Za-z0-9_-]{43}$/.test(token)) {
  form.hidden = false;
} else {
  status.textContent = 'Abra o link recebido por e-mail.';
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const response = await fetch(location.pathname, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password: document.querySelector('#password').value }),
    });
    if (response.status === 204) {
      form.reset();
      form.hidden = true;
      status.textContent = 'Confirmação concluída. Abra o Reuniva e entre com sua conta.';
    } else if (response.status === 410) {
      form.reset();
      form.hidden = true;
      status.textContent = 'Entre com sua conta ou solicite um novo convite pelo canal que iniciou seu ingresso.';
    } else if (response.status === 400) {
      status.textContent = 'Confira se a senha tem entre 12 e 128 caracteres e tente novamente.';
    } else {
      status.textContent = 'A confirmação está temporariamente indisponível. Tente novamente.';
    }
  } catch {
    status.textContent = 'A confirmação está temporariamente indisponível. Tente novamente.';
  } finally {
    button.disabled = false;
  }
});
`;
  const scriptHash = createHash('sha256').update(confirmationScript).digest('base64');

  return {
    html: `<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Criar conta no Reuniva</title>
<main>
  <h1>Criar conta no Reuniva</h1>
  <p role="status"></p>
  <noscript>Ative o JavaScript para confirmar seu convite.</noscript>
  <form hidden>
    <label for="password">Senha de 12 a 128 caracteres</label>
    <input id="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
    <button type="submit">Criar conta</button>
  </form>
</main>
<script>${confirmationScript}</script>
</html>`,
    contentSecurityPolicy: `default-src 'none'; script-src 'sha256-${scriptHash}'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`,
  };
}

export const accountInvitationPage = formatAccountInvitationPage();
