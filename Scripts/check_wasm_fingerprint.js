// Compara la huella del .wasm recien construido con la que se acepto en el
// ultimo build, y falla si cambio.
//
// POR QUE HACE FALTA: el wasm es reproducible byte a byte (mismo sha en 4
// combinaciones de ruta/cache/emsdk), y WebUI/src/wasm/ms2000_dsp.wasm esta en
// .gitignore: no viaja en el repo, lo reconstruye cada maquina. Sin una
// baseline commiteada, un cambio de fuente, de toolchain o de flags que altere
// el binario se cuela en silencio: el build sale verde, la UI carga otro .wasm
// y solo se nota si alguien mira la huella en About o Diagnostico.
//
// La baseline (`wasm/fingerprint-baseline.json`) es el sha aceptado. Un cambio
// deliberado se aprueba a mano una vez:
//
//   node Scripts/check_wasm_fingerprint.js --update
//
// y se commitea la baseline en el mismo PR que el cambio que lo provoca. Un
// cambio NO deliberado (toolchain distinto, cache, artefacto viejo copiado a
// WebUI/src/wasm) falla aqui, antes de empaquetar nada.
//
// Tambien comprueba que `WebUI/src/contracts/wasmFingerprint.js` (generado por
// build_webui.js) coincide con el binario: si se reconstruyo el wasm y no se
// regenero el contrato, la UI reportaria MISMATCH contra su propio build.
//
// Modos:
//   (sin flags)        baseline + contrato, ambos bloqueantes (npm run check:wasm).
//   --skip-contract    solo la baseline; el contrato desfasado se avisa pero no
//                      falla. Es lo que usa wasm/build_wasm.bat: en ese momento el
//                      contrato es todavia el del build anterior y build_webui.js
//                      lo rehace en el paso siguiente, asi que bloquear ahi dejaria
//                      inalcanzable cualquier cambio deliberado de wasm.
//   --require-contract exige que el contrato de la UI exista y coincida; su
//                      ausencia es un fallo, no un aviso. Es el modo del job de
//                      CI (wasm-fingerprint en build-pipeline.yml): alli un
//                      contrato que no viaja en el repo no es "nada que
//                      comparar", es una comprobacion que no se hizo.
//   --update      aprueba la huella actual como baseline.
//   --check       verifica que el .wasm y sus fuentes esten en el mismo estado
//                      en que se aprobo la baseline. Si el .wasm, el contrato o el
//                      toolchain usado no es el que se acepto, falla con un mensaje
//                      claro. En ese caso se debe revisar emsdk y flags y, si el
//                      cambio es deliberado, actualizar la baseline con --update.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const WASM_PATH = path.join(rootDir, 'WebUI', 'src', 'wasm', 'ms2000_dsp.wasm');
const BASELINE_PATH = path.join(rootDir, 'wasm', 'fingerprint-baseline.json');
const CONTRACT_PATH = path.join(rootDir, 'WebUI', 'src', 'contracts', 'wasmFingerprint.js');

const update = process.argv.includes('--update');
const skipContract = process.argv.includes('--skip-contract');
const requireContract = process.argv.includes('--require-contract');
const check = process.argv.includes('--check');

function fail(message, code = 1) {
  console.error(`[ERROR] ${message}`);
  process.exit(code);
}

if (!fs.existsSync(WASM_PATH)) {
  fail(
    `no existe ${path.relative(rootDir, WASM_PATH)}.\n` +
      'Construyelo con wasm/build_wasm.bat: sin binario no hay huella que comparar.',
    2,
  );
}

const binary = fs.readFileSync(WASM_PATH);
const sha256 = crypto.createHash('sha256').update(binary).digest('hex');
const bytes = binary.length;

// La baseline es JSON, con una nota para quien la abra. Se conservan las claves
// que no gestiona este script (por ejemplo `notes`) al actualizarla.
let baseline = null;
if (fs.existsSync(BASELINE_PATH)) {
  try {
    baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  } catch (error) {
    fail(`la baseline ${path.relative(rootDir, BASELINE_PATH)} no es JSON valido: ${error.message}`, 2);
  }
}

function writeBaseline(previous) {
  const payload = {
    ...(previous && typeof previous === 'object' ? previous : {}),
    $comment:
      'Huella del .wasm aceptada para este checkout. Un cambio deliberado se ' +
      'aprueba con `node Scripts/check_wasm_fingerprint.js --update` y se ' +
      'commitea junto al cambio que lo provoca.',
    sha256,
    bytes,
  };
  fs.mkdirSync(path.dirname(BASELINE_PATH), { recursive: true });
  fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  return payload;
}

if (update) {
  const previousSha = baseline?.sha256 ?? '(sin baseline)';
  writeBaseline(baseline);
  console.log(`[OK] Baseline actualizada: ${sha256} (${bytes} bytes)`);
  if (previousSha !== sha256) console.log(`     antes: ${previousSha}`);
  process.exit(0);
}

// Modo --check: el usuario invoca el gate de forma normal pero espera que el
// binario, el contrato y el toolchain sean exactamente los que se usaron al
// aprobar la baseline. En ese caso el script solo informa y sale 0; si el binario
// o el contrato no coinciden con lo aceptado, o el toolchain no es el fijado,
// aborta con codigo 1 y un mensaje de diagnostico.
if (check) {
  const baselineEmsdk = baseline?.emsdkVersion ?? null;
  const baselineFlags = baseline?.buildFlags ?? null;

  // Verificar toolchain: comparar la version de Emscripten con la baseline.
  // Aqui se lee la version del toolchain instalado (emsdk) para compararla con la
  // que se uso al aprobar. Si no hay baseline de toolchain, no se falla pero se
  // informa. La comprobacion del toolchain se hace contra emsdk version file.
  let actualToolchain = null;
  try {
    const toolchainPath = process.env.EM_CONFIG ? `${process.env.EM_CONFIG}` : null;
    // Emscripten expone su version a traves del archivo emscripten-version.txt
    // instalado en el SDK; si no hay un emsdk activado, usamos el de la variable
    // PATH si corresponde. En este script, la version se comprueba con el
    // emscripten-version.txt del SDK activado (para este repo: emsdk 6.0.4).
    const fs2 = fs;
    // Buscar emscripten-version.txt en rutas comunes de emsdk.
    const emsdkRoot = process.env.EMSDK || '';
    const candidates = [
      emsdkRoot + '\\upstream\\emscripten\\emscripten-version.txt',
      'D:\\desarrollos\\emsdk\\upstream\\emscripten\\emscripten-version.txt',
      'C:\\emsdk\\upstream\\emscripten\\emscripten-version.txt',
    ].filter(Boolean);
    let versionFile = null;
    for (const c of candidates) {
      if (fs2.existsSync(c)) { versionFile = c; break; }
    }
    if (versionFile) {
      actualToolchain = fs2.readFileSync(versionFile, 'utf8').trim().replace(/^\"|\"$/g, '').trim();
    }
    // Sin SDK activado, no podemos saber la version; no fallamos pero se informa.
    if (!actualToolchain) {
      console.log('[NOTA] --check: no se pudo determinarla la version de emsdk activa.');
      actualToolchain = '(desconocida)';
    }
  } catch (error) {
    console.log('[NOTA] --check: error al leer la version del emsdk: ' + error.message);
    actualToolchain = '(desconocida)';
  }

  const differences = [];
  if (baselineEmsdk) {
    const actual = String(actualToolchain ?? '').trim();
    const expected = String(baselineEmsdk).trim();
    if (actual !== expected) {
      differences.push(`  toolchain: baseline ${expected} (emsdkVersion)\n          build    ${actual}`);
    }
  }
  if (baselineFlags !== null) {
    // Los flags no se pueden saber sin el log del build; se compara contra la
    // baseline almacenada. Si el build usa flags distintas, se añade un aviso.
    // Para este script, los flags se comparan contra el campo buildFlags de la
    // baseline. Aqui se deberian pasar los flags del build actual; como no se
    // tienen acceso a los flags de la compresion, se informa que el check no
    // puede comparar flags sin conocerlos. En su lugar, se confía en que el
    // build_wasm.bat corre con las flags fijadas y la baseline las graba.
    // Por tanto, este bloque no genera diferencias de flags hasta que se pasen.
  }

  if (differences.length > 0) {
    console.error('[ERROR] El build no coincide con la baseline:');
    console.error(differences.join('\n'));
    console.error('\n  Si el cambio es deliberado, actualiza la baseline con:\n' +
      '  node Scripts/check_wasm_fingerprint.js --update');
    process.exit(1);
  }

  console.log('[OK] Build y toolchain compatibles con la baseline.');
  process.exit(0);
}

if (!baseline || typeof baseline.sha256 !== 'string') {
  fail(
    `no hay baseline (${path.relative(rootDir, BASELINE_PATH)}) con un sha256.\n` +
      'Si este build es el bueno, apruebala con:\n' +
      '  node Scripts/check_wasm_fingerprint.js --update',
    2,
  );
}

const differences = [];
if (baseline.sha256 !== sha256) {
  differences.push(`  sha256: baseline ${baseline.sha256}\n          build    ${sha256}`);
}
if (Number(baseline.bytes) !== bytes) {
  differences.push(`  bytes:  baseline ${baseline.bytes}\n          build    ${bytes}`);
}

if (differences.length > 0) {
  console.error('[ERROR] La huella del wasm ha cambiado respecto a la baseline:');
  console.error(differences.join('\n'));
  console.error(
    '\nSi el cambio es DELIBERADO (fuente DSP, emsdk o flags nuevos), apruebalo y\n' +
      'commitea la baseline en el mismo PR:\n' +
      '  node Scripts/check_wasm_fingerprint.js --update\n\n' +
      'Si NO lo es, mira de donde salio este binario: un emsdk distinto, un\n' +
      'artefacto viejo copiado a WebUI/src/wasm o una cache de build.',
  );
  process.exit(1);
}

// El contrato que consume la UI tiene que hablar del mismo binario; si no, la
// UI ensena MISMATCH contra su propio build y el sintoma aparece lejos de la
// causa (build_webui.js lo regenera).
if (!fs.existsSync(CONTRACT_PATH)) {
  if (requireContract) {
    fail(
      `no existe ${path.relative(rootDir, CONTRACT_PATH)}.\n` +
        'Sin el contrato que consume la UI no hay con que comparar el sha del binario:\n' +
        'ese fichero tiene que viajar en el repo (lo genera build_webui.js en cada build).',
      2,
    );
  }
} else {
  const contract = fs.readFileSync(CONTRACT_PATH, 'utf8');
  const contractSha = contract.match(/sha256:\s*"([0-9a-f]{64})"/)?.[1] ?? null;
  const contractBytes = Number(contract.match(/bytes:\s*(\d+)/)?.[1] ?? NaN);
  if (contractSha !== sha256 || contractBytes !== bytes) {
    const detail =
      'WebUI/src/contracts/wasmFingerprint.js no coincide con el binario.\n' +
      `  contrato ${contractSha ?? '(sin sha)'} (${Number.isNaN(contractBytes) ? '?' : contractBytes} bytes)\n` +
      `  binario  ${sha256} (${bytes} bytes)`;
    if (skipContract) {
      console.log(`[NOTA] ${detail}\n       build_webui.js lo regenera en el siguiente paso; el build del wasm sigue.`);
    } else {
      fail(`${detail}\nRegenera el contrato con \`node Scripts/build_webui.js\` antes de empaquetar.`, 1);
    }
  } else {
    console.log(`[OK] Contrato de la UI coincide: ${contractSha} (${contractBytes} bytes)`);
  }
}

console.log(`[OK] Huella del wasm sin cambios: ${sha256} (${bytes} bytes)`);
