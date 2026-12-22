// Gera o hash da senha do admin de suporte para a variável ADMIN_SENHA_HASH.
// Uso: node scripts/hash-senha.mjs "SuaSenha"   (a senha não é gravada em lugar nenhum)
import { randomBytes, scryptSync } from "node:crypto";

const senha = process.argv[2];
if (!senha) {
  console.error('Uso: node scripts/hash-senha.mjs "SuaSenha"');
  process.exit(1);
}
const sal = randomBytes(16);
const h = scryptSync(senha, sal, 64);
console.log(`scrypt:${sal.toString("base64url")}:${h.toString("base64url")}`);
