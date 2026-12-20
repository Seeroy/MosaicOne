# Security, sessions and API keys

Sign-in to the web is confirmed in Telegram; the Mini App signs in by itself. The second factor (TOTP) with ten
recovery codes is optional; when it is on it guards dangerous actions for 10 minutes after a code (when it is off
they run without one): creating API keys, switching the factor off, export, deletion, installing modules, showing the
encryption key. The second factor and the sessions are in Settings → Account → Security, the encryption key is in
Settings → About the hub → Encryption key (administrators only).

Settings → API keys makes `mo_` keys for programs with rights by section, a choice of modules and a term. The same
screen has the address of the API with a copy button and a link to the API reference, which opens outside the hub
(rest.wiki). No tools: the assistant never changes any of this and never shows secrets.
