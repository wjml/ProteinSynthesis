# Guia de Deploy em Produção — ProteinSynthesis 3.0 (Render + PostgreSQL)

Este guia configura o deploy completo em produção usando **Render (Docker multi-stage)** com persistência gratuita de telemetria em **PostgreSQL (Neon ou Supabase)** e preparado para ativar um **domínio próprio** no futuro.

---

## 1. Criar banco PostgreSQL gratuito (Neon ou Supabase)

No plano gratuito do Render o disco local é efêmero (reinicia a cada redeploy). Para não perder os dados de telemetria do painel `/admin`:

### Opção A — Neon (recomendado, 1 clique)
1. Crie uma conta gratuita em [neon.tech](https://neon.tech) e crie um projeto (`proteinsynthesis`).
2. Copie a **Connection String** (PostgreSQL) no formato:
   ```text
   postgres://usuario:senha@ep-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
3. A tabela `telemetry_events` e seus índices são criados **automaticamente** no primeiro evento recebido.

### Opção B — Supabase
1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Vá em **Connect → Session Pooler** (recomendado para IPv4/Render) e copie a URI `postgresql://...`.

---

## 2. Gerar a senha administrativa (`ADMIN_PASSWORD_HASH`)

No terminal local do projeto, execute:

```bash
npm run admin:hash
```

Digite uma senha forte (`>= 8` caracteres) e copie a linha `ADMIN_PASSWORD_HASH=scrypt$16384$8$1$...`.
> Nunca versione `.env` nem salve a senha em texto puro no repositório.

---

## 3. Configurar o Render (`proteinsynthesis.onrender.com`)

### Se você já tem o serviço `proteinsynthesis` no Render:
1. Abra o serviço no painel do Render → **Settings**:
   - **Runtime / Environment:** `Docker`
   - **Dockerfile Path:** `./Dockerfile`
   - **Health Check Path:** `/healthz`
2. Vá em **Environment → Environment Variables** e defina:

| Variável | Valor | Observação |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Ativa modo produção |
| `SERVE_DIST` | `true` | Serve apenas bundles compilados/ofuscados em `dist/` |
| `TRUST_PROXY` | `1` | Necessário atrás do proxy do Render (IP real + HTTPS) |
| `ENABLE_HSTS` | `true` | Ativa Strict-Transport-Security |
| `WEB_CONCURRENCY` | `1` | Ideal para instâncias de 512 MB RAM |
| `OBFUSCATE_LEVEL` | `standard` | Proteção CSP-safe preservando 60 fps |
| `TELEMETRY_ENABLED` | `true` | Coleta first-party LGPD |
| `TELEMETRY_DRIVER` | `postgres` | Usa PostgreSQL externo |
| `POSTGRES_SSL` | `true` | TLS obrigatório no Neon/Supabase |
| `POSTGRES_POOL_MAX` | `5` | Limite seguro para bancos gratuitos |
| `SESSION_SECRET` | *(gerar 64 hex)* | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ADMIN_PASSWORD_HASH` | `scrypt$...` | Hash gerado no passo 2 |
| `DATABASE_URL` | `postgres://...` | Connection string do Neon/Supabase |

### Se estiver criando via Blueprint (`render.yaml`):
1. No Render, clique em **New → Blueprint** e aponte para o repositório GitHub.
2. O arquivo `render.yaml` já configura tudo automaticamente, pedindo apenas `ADMIN_PASSWORD_HASH` e `DATABASE_URL` (e gerando `SESSION_SECRET` sozinho).

---

## 4. Verificação pós-deploy

Após o deploy concluir, verifique:
1. `https://proteinsynthesis.onrender.com/healthz` → deve retornar `{"ok":true,"status":"healthy",...}`.
2. `https://proteinsynthesis.onrender.com/readyz` → confira `"servingDist": true` e `"telemetryDriver": "postgres"`.
3. `https://proteinsynthesis.onrender.com/assets/js/beta/app.js` → deve retornar **`404`** (código-fonte bruto bloqueado).
4. `https://proteinsynthesis.onrender.com/admin` → faça login com sua senha administrativa, confira KPIs/gráficos SVG e, se quiser usar o app 100% offline no seu dispositivo, clique em **"Autorizar Offline 100% neste dispositivo"**.

---

## 5. Como ativar domínio próprio no futuro

Quando conectar seu domínio próprio no Render (**Settings → Custom Domains**):

1. Em **Environment Variables**, adicione (incluindo o domínio `.onrender.com` enquanto migrar):
   - `ALLOWED_HOSTS=proteinsynthesis.onrender.com,seudominio.com.br,www.seudominio.com.br`
   - `ALLOWED_ORIGINS=https://proteinsynthesis.onrender.com,https://seudominio.com.br,https://www.seudominio.com.br`
   - *(Opcional)* `BUILD_DOMAIN_LOCK=proteinsynthesis.onrender.com,seudominio.com.br,www.seudominio.com.br`
2. As rotas internas `/healthz` e `/readyz` já são isentas da trava de `ALLOWED_HOSTS`, garantindo que o healthcheck do Render nunca falhe.
3. Dispare um **Manual Deploy → Clear build cache & deploy** para recompilar `dist/` com o novo `BUILD_DOMAIN_LOCK`.
