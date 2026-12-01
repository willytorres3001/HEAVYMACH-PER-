# Acceso de clientes con Google

El cliente OAuth de tipo aplicación web usa el origen https://heavymach-peru.vercel.app y el callback https://heavymach-peru.vercel.app/api/auth/callback/google. Si Google OAuth está en modo de prueba, agrega las cuentas autorizadas como usuarios de prueba.

- Render: configura GOOGLE_CLIENT_ID con el ID del mismo cliente OAuth. El backend no necesita el secreto del cliente OAuth.
- Vercel Production: configura GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET. Tras desplegar el backend y confirmar la configuración de Render, activa GOOGLE_AUTH_BACKEND_READY=true y despliega Vercel. Mantén NEXTAUTH_URL en el origen de producción.
- Antes del intercambio, NextAuth aplica PKCE, state y nonce. Su callback envía un ID token solamente desde el servidor al backend. El intermediario del navegador no publica esta operación.
- Express valida el token mediante google-auth-library y comprueba el correo verificado. Usa sub como identidad de Google. Un registro nuevo recibe CLIENT. Si el correo ya pertenece a otra cuenta, devuelve 409 y conserva la cuenta sin vincular. Una identidad previamente asociada usa el rol vigente, y una cuenta inactiva recibe 403.
- POST /api/auth/google recibe exclusivamente idToken. Devuelve el mismo sobre que el login por contraseña: data.user, data.accessToken, data.tokenType y data.expiresIn. El JWT de HeavyMach permanece dentro de la sesión cifrada de NextAuth, fuera de la respuesta pública de sesión.
- Prueba con una cuenta autorizada de Google cuyo correo no pertenezca a una cuenta HeavyMach previa. Verifica el panel de CLIENT, Mis cotizaciones y Mis reservas. Comprueba aparte que el login por contraseña sigue disponible.