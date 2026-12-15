import { createHash } from 'node:crypto';

export interface AccountRecoveryPage {
  html: string;
  contentSecurityPolicy: string;
}

export function formatAccountRecoveryPage(): AccountRecoveryPage {
  const recoveryScript = `
const form = document.querySelector('form');
const status = document.querySelector('[role="status"]');
const token = location.hash.slice(1);
history.replaceState(null, '', location.pathname);
if (/^[A-Za-z0-9_-]{43}$/.test(token)) {
  form.hidden = false;
} else {
  status.textContent = 'Abra o link de recuperação recebido por e-mail.';
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const response = await fetch(location.pathname, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword: document.querySelector('#new-password').value }),
    });
    if (response.status === 204) {
      form.reset();
      form.hidden = true;
      status.textContent = 'Senha redefinida. Abra o Reuniva e entre com sua nova senha.';
    } else if (response.status === 400) {
      form.reset();
      form.hidden = true;
      status.textContent = 'Este link está indisponível. Solicite uma nova recuperação de acesso.';
    } else if (response.status === 429) {
      status.textContent = 'Muitas tentativas. Aguarde um minuto e tente novamente.';
    } else {
      status.textContent = 'A recuperação está temporariamente indisponível. Tente novamente.';
    }
  } catch {
    status.textContent = 'A recuperação está temporariamente indisponível. Tente novamente.';
  } finally {
    button.disabled = false;
  }
});
`;
  const scriptHash = createHash('sha256').update(recoveryScript).digest('base64');

  return {
    html: `<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Redefinir senha no Reuniva</title>
<main>
  <h1>Redefinir senha</h1>
  <p role="status"></p>
  <noscript>Ative o JavaScript para redefinir sua senha.</noscript>
  <form hidden>
    <label for="new-password">Nova senha de 12 a 128 caracteres</label>
    <input id="new-password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
    <button type="submit">Redefinir senha</button>
  </form>
</main>
<script>${recoveryScript}</script>
</html>`,
    contentSecurityPolicy: `default-src 'none'; script-src 'sha256-${scriptHash}'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`,
  };
}

export const accountRecoveryPage = formatAccountRecoveryPage();
