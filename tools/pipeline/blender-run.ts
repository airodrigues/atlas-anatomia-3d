import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { BLENDER_PATH, ROOT, type SystemId } from './config.ts';

const SCRIPT = join(ROOT, 'tools', 'pipeline', 'blender', 'export_system.py');

/** Roda o Blender headless para um FBX; rejeita com a saída se o exit code ≠ 0. */
export function runBlender(fbxPath: string, system: SystemId, outDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = ['-b', '--factory-startup', '--python-exit-code', '1', '-P', SCRIPT, '--', fbxPath, system, outDir];
    const proc = spawn(BLENDER_PATH, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    proc.stdout.on('data', (d) => (out += d));
    proc.stderr.on('data', (d) => (out += d));
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0 && out.includes(`EXPORT_OK ${system}`)) resolve();
      else reject(new Error(`Blender falhou para ${system} (exit ${code}):\n${out.slice(-4000)}`));
    });
  });
}
